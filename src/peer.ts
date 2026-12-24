import { Channel, invoke } from "@tauri-apps/api/core";
import { voiceFault } from "./voiceDiagnostics";
export const isHost = (base: string) => base.startsWith("efir-host://");
export const isPeer = (base: string) =>
  base.startsWith("efir://") || isHost(base);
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
      auth: { ...auth, air: true, initialTable: true },
      session: this.session,
      events: this.events,
    }).catch((e) => {
      this.message = String(e);
      this.close();
    });
  }
  send(s: string) {
    const value = JSON.parse(s);
    const voice = value.op === "rtp";
    void invoke("office_send", {
      session: this.session,
      value,
    }).catch(() => {
      if (voice && this.readyState === 1) voiceFault("voiceSend");
      this.close();
    });
  }
  close() {
    if (this.readyState !== 1) return;
    this.readyState = 3;
    void invoke("office_send", { session: this.session });
    this.onclose?.();
  }
}
