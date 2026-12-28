//! In-memory relay for the two-browser photo/Opus benchmark and football demo.
use efir_server::{serve, Hub};
use serde_json::{json, Value};
use tokio::{
    io::{self, AsyncBufReadExt},
    sync::mpsc,
};
async fn wait(rx: &mut mpsc::Receiver<Value>, kind: &str) -> Value {
    loop {
        let m = rx.recv().await.unwrap();
        assert_ne!(m["type"], "denied", "{}", m["msg"]);
        if m["type"] == kind {
            return m;
        }
    }
}
#[tokio::main]
async fn main() {
    let air = std::env::args().any(|arg| arg == "--air");
    let h = Hub::local(rusqlite::Connection::open_in_memory().unwrap()).unwrap();
    let (a, ar) = mpsc::channel(128);
    let (at, mut ax) = mpsc::channel(128);
    let (b, br) = mpsc::channel(128);
    let (bt, mut bx) = mpsc::channel(128);
    tokio::spawn(serve(
        h.clone(),
        json!({"op":"create","name":"Owner","title":"Test","air":air,"photoChunks":true,"photoRefs":true}),
        ar,
        at,
        true,
    ));
    let w = wait(&mut ax, "welcome").await;
    let football = std::env::args().any(|arg| arg == "--football");
    let room = &w["home"];
    a.send(json!({"op":"invite"})).await.unwrap();
    let invite = wait(&mut ax, "invite").await;
    tokio::spawn(serve(
        h,
        json!({"op":"join","office":w["office"],"code":invite["code"],"name":"Guest","air":air,"photoChunks":true,"photoRefs":true}),
        br,
        bt,
        false,
    ));
    let guest = wait(&mut bx, "welcome").await;
    let mut second = room.clone();
    if football {
        a.send(json!({"op":"add","title":"Kitchen"})).await.unwrap();
        loop {
            let frame = wait(&mut ax, "snapshot").await;
            if let Some(key) = frame["rooms"]
                .as_object()
                .unwrap()
                .keys()
                .find(|k| room.as_str() != Some(k.as_str()))
            {
                second = json!(key);
                break;
            }
        }
    }
    let peers = [a, b];
    for (p, room) in peers.iter().zip([room, &second]) {
        p.send(json!({"op":"move","room":room})).await.unwrap();
        p.send(json!({"op":"state","radio":true,"quiet":false,"presence":"online","availability":"available","room":room})).await.unwrap();
    }
    if football {
        peers[1].send(json!({"op":"ping"})).await.unwrap();
        wait(&mut bx, "pong").await;
        peers[0].send(json!({"op":"state","radio":false,"quiet":false,"presence":"online","availability":"available"})).await.unwrap();
        let state = wait(&mut ax, "snapshot").await;
        println!("{}", json!({"rooms":[room,second],"ball":state["ball"]}));
    } else {
        println!("{}", json!({"room":room,"ids":[w["id"],guest["id"]]}));
    }
    let mut input = io::BufReader::new(io::stdin()).lines();
    loop {
        let (i, m) = tokio::select! {
        line=input.next_line()=>{let Some(raw)=line.unwrap() else{break};let (i,m):(usize,Value)=serde_json::from_str(&raw).unwrap();peers[i].send(m).await.unwrap();continue},
        Some(m)=ax.recv()=>(0,m),
        Some(m)=bx.recv()=>(1,m),
        };
        if matches!(
            m["type"].as_str(),
            Some("party" | "toy" | "ball" | "rtp" | "music" | "photoAck" | "photoPart" | "studio" | "error")
        ) {
            println!("{}", json!([i, m]));
        }
    }
}
