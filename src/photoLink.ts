// Ordered reliable connection, one unacknowledged photo fragment per direction.
// RTP and control packets bypass the bulk queue, even during a slow transfer.
type Packet = Record<string, unknown>;
export class PhotoLink {
  private enabled = false;
  private sending = "";
  private offset = 0;
  private sequence = 0;
  private incoming: string[] = [];
  private received = 0;
  private pending: string[] = [];
  private write: (raw: string) => void;

  constructor(write: (raw: string) => void) { this.write = write; }

  send(packet: Packet) {
    const raw = JSON.stringify(packet);
    if (!this.enabled || (packet.op !== "studioSave" && packet.op !== "studioImport"))
      return this.write(raw);
    if (this.sending) {
      this.pending.push(raw);
      return;
    }
    this.start(raw);
  }

  private start(raw: string) {
    if (raw.length <= 2048 || !raw.includes('"printView"')) return this.write(raw);
    this.sending = raw;
    this.offset = 0;
    this.part();
  }

  private part() {
    let end = Math.min(this.offset + 2048, this.sending.length);
    const last = this.sending.charCodeAt(end - 1);
    if (last >= 0xd800 && last <= 0xdbff) end--;
    const data = this.sending.slice(this.offset, end);
    this.offset = end;
    this.write(JSON.stringify({op:"photoPart", seq:++this.sequence, data, end:end === this.sending.length}));
  }

  receive(packet: Packet): Packet | null {
    if (packet.type === "welcome") this.enabled = packet.photoChunks === true;
    if (!this.enabled) return packet;
    if (packet.type === "photoAck") {
      if (!this.sending || packet.seq !== this.sequence) return null;
      if (this.offset < this.sending.length) this.part();
      else {
        this.sending = "";
        while (!this.sending && this.pending.length) this.start(this.pending.shift()!);
      }
      return null;
    }
    if (packet.type !== "photoPart") return packet;
    if (typeof packet.data !== "string" || packet.data.length > 2048 ||
        ++this.received !== packet.seq || this.incoming.length >= 1024)
      throw Error("Invalid photo fragment");
    this.incoming.push(packet.data);
    this.write(JSON.stringify({op:"photoAck",seq:packet.seq}));
    if (!packet.end) return null;
    const scene = JSON.parse(this.incoming.join(""));
    this.incoming = [];
    if (scene.type !== "studio") throw Error("Invalid photo message");
    return scene;
  }
}
