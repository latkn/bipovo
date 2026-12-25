// Keep the full endpoint, village ID and one-day token. The fragment is case sensitive.
const prefix = "bipovo://join/#";
const legacy = /^efir:\/\/([0-9a-f]{64})\/#([0-9a-f]{32})\/([0-9a-f]{32})$/;

function encode(hex: string) {
  const bytes = hex.match(/../g)!.map(pair => parseInt(pair,16));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
}

export function inviteLink(base: string, office: string, code: string) {
  const host = /^efir-host:\/\/([0-9a-f]{64})$/.exec(base);
  if (!host) return base + "/#" + office + "/" + code;
  if (![office,code].every(v => /^[0-9a-f]{32}$/.test(v)))
    throw Error("Неверное приглашение");
  return prefix + encode(host[1] + office + code);
}

export function parseInvite(raw: string) {
  // A single-line input strips newlines when a whole chat invitation is pasted.
  const text = raw.trim();
  const link = text.includes("https://latkn.github.io/bipovo/")
    ? text.match(/(?:bipovo:\/\/join\/#|efir:\/\/)[^\s]+$/)?.[0] ?? ""
    : text;
  const old = legacy.exec(link);
  if (old) return {base:"efir://" + old[1],office:old[2],code:old[3]};
  if (!link.startsWith(prefix)) return;
  const token = link.slice(prefix.length);
  if (!/^[A-Za-z0-9_-]{86}$/.test(token)) return;
  const bytes = atob(token.replaceAll("-","+").replaceAll("_","/")+"==");
  const hex = Array.from(bytes, c => c.charCodeAt(0).toString(16).padStart(2,"0")).join("");
  if (encode(hex) !== token) return;
  return {base:"efir://" + hex.slice(0,64),office:hex.slice(64,96),code:hex.slice(96)};
}
