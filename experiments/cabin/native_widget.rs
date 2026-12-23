//! Windows lab. One topmost layered HWND, no widget WebView or browser profile.
use std::{
    ptr::{null, null_mut},
    sync::{
        atomic::{AtomicBool, AtomicIsize, Ordering::SeqCst},
        Mutex, OnceLock,
    },
};
use tauri::{AppHandle, Emitter};
use windows_sys::{
    core::w,
    Win32::{
        Foundation::*,
        Graphics::Gdi::*,
        System::LibraryLoader::GetModuleHandleW,
        UI::{
            HiDpi::GetDpiForWindow,
            Input::KeyboardAndMouse::{ReleaseCapture, SetCapture},
            WindowsAndMessaging::*,
        },
    },
};
static APP: OnceLock<AppHandle> = OnceLock::new();
static HWND_ID: AtomicIsize = AtomicIsize::new(0);
static OPEN: AtomicBool = AtomicBool::new(false);
static FRAME: Mutex<Vec<u8>> = Mutex::new(Vec::new());
const DRAW: u32 = WM_APP + 10;
const HIDE: u32 = WM_APP + 11;
const DIMS: [(i32, i32); 3] = [(158, 198), (140, 160), (140, 70)];
const SKINS: [&[u8]; 3] = [
    include_bytes!("../normal.rgba"),
    include_bytes!("../small.rgba"),
    include_bytes!("../tiny.rgba"),
];
pub fn exists() -> bool {
    OPEN.load(SeqCst)
}
fn notify(op: &str) {
    if let Some(a) = APP.get() {
        let _ = a.emit_to("main", "native-mini", op);
    }
}
pub fn init(app: AppHandle) {
    APP.set(app).ok();
    std::thread::spawn(|| unsafe {
        let name = w!("BipovoNativeMiniLab");
        let module = GetModuleHandleW(null());
        let mut wc: WNDCLASSW = std::mem::zeroed();
        wc.hInstance = module;
        wc.lpfnWndProc = Some(proc);
        wc.lpszClassName = name;
        wc.hCursor = LoadCursorW(null_mut(), IDC_HAND);
        if RegisterClassW(&wc) == 0 {
            return;
        }
        let mut area = RECT::default();
        SystemParametersInfoW(SPI_GETWORKAREA, 0, (&mut area as *mut RECT).cast(), 0);
        let hwnd = CreateWindowExW(
            WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
            name,
            w!("Бипово · Мини Rust"),
            WS_POPUP,
            area.right - 240,
            area.bottom - 300,
            1,
            1,
            null_mut(),
            null_mut(),
            module,
            null(),
        );
        if hwnd.is_null() {
            return;
        }
        HWND_ID.store(hwnd as isize, SeqCst);
        let mut msg = MSG::default();
        while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    });
}
pub fn toggle(show: bool, size: &str) {
    OPEN.store(show, SeqCst);
    if show {
        notify(match size {
            "tiny" => "tiny",
            "small" => "small",
            _ => "normal",
        });
    } else {
        unsafe {
            PostMessageW(HWND_ID.load(SeqCst) as HWND, HIDE, 0, 0);
        }
        notify("hide");
    }
}
#[tauri::command]
pub fn mini_frame(window: tauri::WebviewWindow, request: tauri::ipc::Request<'_>) {
    if !exists() || window.label() != "main" {
        return;
    }
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return;
    };
    if bytes.len() < 8 {
        return;
    }
    let Some(&(w, h)) = DIMS.get(bytes[0] as usize) else {
        return;
    };
    let total = 8 + (w * h * 4) as usize;
    let Ok(mut f) = FRAME.lock() else { return };
    let mut expanded;
    let bytes = if matches!(bytes[6], 1 | 2) {
        if bytes.len() > total {
            return;
        }
        expanded = if bytes[6] == 2 {
            if f.len() != total || f[0] != bytes[0] {
                return;
            }
            f.clone()
        } else {
            vec![0u8; total]
        };
        expanded[..8].copy_from_slice(&bytes[..8]);
        let mut spans = &bytes[8..];
        let mut previous = 8;
        while !spans.is_empty() {
            if spans.len() < 4 {
                return;
            }
            let start = 8 + 4 * u16::from_le_bytes([spans[0], spans[1]]) as usize;
            let len = 4 * u16::from_le_bytes([spans[2], spans[3]]) as usize;
            if start < previous || len == 0 || start + len > total || spans.len() < 4 + len {
                return;
            }
            expanded[start..start + len].copy_from_slice(&spans[4..4 + len]);
            previous = start + len;
            spans = &spans[4 + len..];
        }
        expanded.as_slice()
    } else {
        bytes.as_slice()
    };
    if bytes.len() != total || bytes[1] > 4 {
        return;
    }
    f.clear();
    f.extend_from_slice(bytes);
    drop(f);
    unsafe {
        PostMessageW(HWND_ID.load(SeqCst) as HWND, DRAW, 0, 0);
    }
}
#[derive(Default)]
struct Ui {
    size: usize,
    flags: u8,
    snow: (i32, i32),
    down: Option<(POINT, POINT, &'static str)>,
    drag: bool,
    talking: bool,
    animate: bool,
}
thread_local! {static UI:std::cell::RefCell<Ui>=Default::default();}
fn hit(x: i32, y: i32, u: &Ui) -> &'static str {
    let tiny = u.size == 2;
    if y < if tiny { 31 } else { 36 } && u.flags & 1 != 0 {
        return "dismiss";
    }
    if u.flags & 4 != 0 && (x - u.snow.0).abs() < 17 && (y - u.snow.1).abs() < 17 {
        return "snow";
    }
    if tiny {
        return if x < 30 {
            if u.flags & 2 != 0 {
                "rest"
            } else {
                "edit"
            }
        } else if x >= 104 {
            "press"
        } else {
            "clock"
        };
    }
    let (x, y) = if u.size == 1 {
        (((x - 70) * 100 / 76) + 79, ((y - 155) * 100 / 76) + 193)
    } else {
        (x, y)
    };
    if x >= 111 && (53..115).contains(&y) {
        return if y < 83 { "close" } else { "mute" };
    }
    if x < 48 && y < 66 {
        return "edit";
    }
    if y >= 165 {
        return if u.flags & 2 != 0 && x < 60 {
            "rest"
        } else {
            "clock"
        };
    }
    if y >= 127 {
        return "press";
    }
    "office"
}
unsafe fn draw(hwnd: HWND) {
    let Ok(f) = FRAME.lock() else { return };
    if f.len() < 8 || !exists() {
        return;
    }
    let size = f[0] as usize;
    let (w, h) = DIMS[size];
    let n = (w * h * 4) as usize;
    let scale = GetDpiForWindow(hwnd).max(96) as i32;
    let (dw, dh) = ((w * scale + 48) / 96, (h * scale + 48) / 96);
    UI.with(|ui| {
        let mut u = ui.borrow_mut();
        u.size = size;
        u.flags = f[2];
        u.snow = (f[4] as i32, f[5] as i32);
        let anim = f[3] != 0;
        if u.animate != anim {
            u.animate = anim;
            if anim {
                SetTimer(hwnd, 1, 33, None);
            } else {
                KillTimer(hwnd, 1);
            }
        }
    });
    let mut info = BITMAPINFO::default();
    info.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
    info.bmiHeader.biWidth = dw;
    info.bmiHeader.biHeight = -dh;
    info.bmiHeader.biPlanes = 1;
    info.bmiHeader.biBitCount = 32;
    let dc = CreateCompatibleDC(null_mut());
    if dc.is_null() {
        return;
    }
    let mut bits = null_mut();
    let bm = CreateDIBSection(dc, &info, DIB_RGB_COLORS, &mut bits, null_mut(), 0);
    if bm.is_null() {
        DeleteDC(dc);
        return;
    }
    let prev = SelectObject(dc, bm);
    let pix = std::slice::from_raw_parts_mut(bits as *mut u8, (dw * dh * 4) as usize);
    let atlas = SKINS[size];
    let front = &f[8..];
    for y in 0..dh {
        let sy = y * h / dh;
        for x in 0..dw {
            let sx = x * w / dw;
            let i = ((sy * w + sx) * 4) as usize;
            let j = ((y * dw + x) * 4) as usize;
            let mode = if size != 2 && sy < if size == 0 { 126 } else { 105 } {
                (f[2] & 8 != 0) as usize
            } else {
                f[1] as usize
            };
            let b = &atlas[mode * n + i..];
            let a = front[i + 3] as u32;
            let k = b[3] as u32 * (255 - a) / 255;
            for c in 0..3 {
                pix[j + 2 - c] = ((front[i + c] as u32 * a + b[c] as u32 * k) / 255) as u8;
            }
            pix[j + 3] = (a + k) as u8;
        }
    }
    let blend = BLENDFUNCTION {
        BlendOp: 0,
        BlendFlags: 0,
        SourceConstantAlpha: 255,
        AlphaFormat: 1,
    };
    UpdateLayeredWindow(
        hwnd,
        null_mut(),
        null(),
        &SIZE { cx: dw, cy: dh },
        dc,
        &POINT::default(),
        0,
        &blend,
        ULW_ALPHA,
    );
    SelectObject(dc, prev);
    DeleteObject(bm);
    DeleteDC(dc);
    drop(f);
    if IsWindowVisible(hwnd) == 0 {
        ShowWindow(hwnd, SW_SHOWNOACTIVATE);
    }
}
unsafe extern "system" fn proc(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    match msg {
        DRAW => draw(hwnd),
        HIDE => {
            KillTimer(hwnd, 2);
            KillTimer(hwnd, 1);
            UI.with(|u| *u.borrow_mut() = Ui::default());
            ReleaseCapture();
            ShowWindow(hwnd, SW_HIDE);
        }
        WM_TIMER if wp == 2 => {
            KillTimer(hwnd, 2);
            if UI.with(|u| {
                let mut ui = u.borrow_mut();
                ui.talking = matches!(ui.down, Some((_, _, "press"))) && !ui.drag && exists();
                ui.talking
            }) {
                notify("press")
            }
        }
        WM_TIMER => {
            if exists() {
                notify("animate")
            }
        }
        WM_CLOSE => notify("close"),
        WM_LBUTTONDOWN => {
            let mut p = POINT::default();
            let mut r = RECT::default();
            GetCursorPos(&mut p);
            GetWindowRect(hwnd, &mut r);
            let dpi = GetDpiForWindow(hwnd).max(96) as i32;
            let action = UI.with(|u| {
                let mut ui = u.borrow_mut();
                let a = hit((p.x - r.left) * 96 / dpi, (p.y - r.top) * 96 / dpi, &ui);
                ui.drag = false;
                ui.down = Some((
                    p,
                    POINT {
                        x: r.left,
                        y: r.top,
                    },
                    a,
                ));
                a
            });
            SetCapture(hwnd);
            if action == "press" {
                SetTimer(hwnd, 2, 160, None);
            }
        }
        WM_MOUSEMOVE => {
            let mut p = POINT::default();
            GetCursorPos(&mut p);
            let pos = UI.with(|u| {
                let mut ui = u.borrow_mut();
                let (start, base, _) = ui.down?;
                if ui.talking {
                    return None;
                }
                let dx = p.x - start.x;
                let dy = p.y - start.y;
                ui.drag |= dx.abs() + dy.abs() > 5;
                ui.drag.then_some((base.x + dx, base.y + dy))
            });
            if let Some((x, y)) = pos {
                SetWindowPos(hwnd, HWND_TOPMOST, x, y, 0, 0, SWP_NOACTIVATE | SWP_NOSIZE);
            }
        }
        WM_LBUTTONUP | WM_CAPTURECHANGED | WM_CANCELMODE => {
            KillTimer(hwnd, 2);
            let op = UI.with(|u| {
                let mut ui = u.borrow_mut();
                let (_, _, a) = ui.down.take()?;
                if a == "press" {
                    ui.talking = false;
                    Some("release")
                } else if !ui.drag && msg == WM_LBUTTONUP {
                    Some(a)
                } else {
                    None
                }
            });
            if msg != WM_CAPTURECHANGED {
                ReleaseCapture();
            }
            if let Some(a) = op {
                notify(a)
            }
        }
        WM_DPICHANGED => {
            PostMessageW(hwnd, DRAW, 0, 0);
        }
        _ => return DefWindowProcW(hwnd, msg, wp, lp),
    }
    0
}
