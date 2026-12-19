import { Channel, invoke } from "@tauri-apps/api/core";
export const isHost = (base: string) => base.startsWith("efir-host://");
export const isPeer = (base: string) =>
  base.startsWith("efir://") || isHost(base);
export function parseInvite(raw: string) {
  const m = /^efir:\/\/([0-9a-f]{64})\/#([0-9a-f]{32})\/([0-9a-f]{32})$/.exec(
    raw.trim(),
  );
  if (!m) return;
  return { base: "efir://" + m[1], office: m[2], code: m[3] };
}
export class PeerSession {
  readonly session = crypto.randomUUID();
  readyState = 1;
  onmessage: ((msg: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  message = "";
  private events = new Channel<Record<string, unknown>>();
  constructor(server: string, auth: object) {
    this.events.onmessage = (v) => {
      if (this.readyState !== 1) return;
      if (v.type === "closed") {
        this.close();
        return;
      }
      if (v.type === "failure") {
        this.message = String(v.msg);
        return;
      }
      this.onmessage?.({ data: JSON.stringify(v) });
    };
    void invoke("office_connect", {
      server,
      auth,
      session: this.session,
      events: this.events,
    }).catch((e) => {
      this.message = String(e);
      this.close();
    });
  }
  send(s: string) {
    void invoke("office_send", {
      session: this.session,
      value: JSON.parse(s),
    }).catch(() => this.close());
  }
  close() {
    if (this.readyState !== 1) return;
    this.readyState = 3;
    void invoke("office_send", { session: this.session });
    this.onclose?.();
  }
}
