use super::*;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD as B, Engine};
use hmac::{Hmac, Mac};
pub fn grant(id: &str, name: &str, room: &str) -> Option<Value> {
    let url = env::var("LIVEKIT_URL").ok()?;
    let key = env::var("LIVEKIT_API_KEY").ok()?;
    let secret = env::var("LIVEKIT_API_SECRET").ok()?;
    if secret.len() < 32
        || key.is_empty()
        || (!url.starts_with("wss://")
            && !(url == "ws://127.0.0.1:7880" && env::args().any(|a| a == "--memory")))
    {
        return None;
    }
    let claims = json!({"iss":key,"sub":id,"name":name,"exp":now()+90,"nbf":now()-5,"video":{"room":room,"roomJoin":true,"canPublish":true,"canPublishData":false,"canPublishSources":["microphone"],"canSubscribe":true}});
    let body = format!(
        "{}.{}",
        B.encode(br#"{"alg":"HS256","typ":"JWT"}"#),
        B.encode(claims.to_string())
    );
    let mut mac = Hmac::<Sha256>::new_from_slice(secret.as_bytes()).ok()?;
    mac.update(body.as_bytes());
    Some(json!({"url":url,"token":format!("{body}.{}",B.encode(mac.finalize().into_bytes()))}))
}
