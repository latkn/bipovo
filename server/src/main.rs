use axum::{
    extract::{
        ws::{Message, WebSocket},
        State, WebSocketUpgrade,
    },
    response::IntoResponse,
    routing::get,
    Router,
};
use efir_server::{serve, Shared};
use serde_json::Value;
use tokio::{
    sync::mpsc,
    time::{timeout, Duration},
};
const CONTROL_LIMIT: usize = 4096;
const MESSAGE_LIMIT: usize = 200_512;
async fn send(ws: &mut WebSocket, v: Value) -> bool {
    matches!(
        timeout(
            Duration::from_secs(5),
            ws.send(Message::Text(v.to_string().into()))
        )
        .await,
        Ok(Ok(()))
    )
}
async fn session(mut ws: WebSocket, h: Shared) {
    let Ok(Some(Ok(Message::Text(line)))) = timeout(Duration::from_secs(8), ws.recv()).await else {
        return;
    };
    if line.len() > CONTROL_LIMIT {
        return;
    }

    let (input, rx) = mpsc::channel(16);
    let (tx, mut output) = mpsc::channel(64);
    tokio::spawn(serve(
        h,
        serde_json::from_str(&line).unwrap_or_default(),
        rx,
        tx,
        true,
    ));
    loop {
        tokio::select! {
         frame=ws.recv()=>{
            let Some(Ok(Message::Text(s)))=frame else{break};
            let value: Value = serde_json::from_str(&s).unwrap_or_default();
            if (s.len() > CONTROL_LIMIT && value["op"] != "tapePut") || input.try_send(value).is_err(){break}
         }
         v=output.recv()=>{let Some(v)=v else{break};if !send(&mut ws,v).await{break}}
        }
    }
}
async fn upgrade(State(h): State<Shared>, ws: WebSocketUpgrade) -> impl IntoResponse {
    ws.max_message_size(MESSAGE_LIMIT)
        .max_frame_size(MESSAGE_LIMIT)
        .on_upgrade(move |s| session(s, h))
}
#[tokio::main]
async fn main() {
    let (addr, hub) = efir_server::standalone().await;
    let app = Router::new()
        .route("/health", get(|| async { "ok" }))
        .route("/ws", get(upgrade))
        .with_state(hub);
    axum::serve(tokio::net::TcpListener::bind(addr).await.unwrap(), app)
        .await
        .unwrap()
}
