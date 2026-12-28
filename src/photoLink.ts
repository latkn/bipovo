// Ordered reliable connection, one unacknowledged photo fragment per direction.
// RTP and control packets bypass the bulk queue, even during a slow transfer.
import type { Packet } from "./officeProtocol";
const fragmentSize = 2048;
const fragmentLimit = 1024;

// Inspect the scene fields before serializing. A reference to an existing
// photo doesn't carry any image data and needs no fragment queue.
function carriesPrint({ data, toyChange }: Packet) {
  const isPrint = (item: unknown) =>
    !!item && typeof item === "object" && "printView" in item;
  if (toyChange && typeof toyChange === "object" && "value" in toyChange)
    return isPrint(toyChange.value);
  return !!data && typeof data === "object" && "library" in data &&
    Array.isArray(data.library) && data.library.some(isPrint);
}

export class PhotoLink {
  private enabled = false;
  private sending = "";
  private offset = 0;
  private sequence = 0;
  private incoming: string[] = [];
  private received = 0;
  private pending: Packet[] = [];
  private write: (packet: Packet) => void;

  constructor(write: (packet: Packet) => void) { this.write = write; }

  send(packet: Packet) {
    if (!this.enabled || (packet.op !== "studioSave" && packet.op !== "studioImport"))
      return this.write(packet);
    if (this.sending) {
      // The editor can mutate its live layout while the previous save is in flight.
      this.pending.push(structuredClone(packet));
      return;
    }
    this.start(packet);
  }

  private start(packet: Packet) {
    if (!carriesPrint(packet)) return this.write(packet);
    const raw = JSON.stringify(packet);
    if (raw.length <= fragmentSize) return this.write(packet);
    this.sending = raw;
    this.offset = 0;
    this.part();
  }

  private part() {
    let end = Math.min(this.offset + fragmentSize, this.sending.length);
    const last = this.sending.charCodeAt(end - 1);
    if (last >= 0xd800 && last <= 0xdbff) end--;
    const data = this.sending.slice(this.offset, end);
    this.offset = end;
    this.write({ op: "photoPart", seq: ++this.sequence, data, end: end === this.sending.length });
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
    if (typeof packet.data !== "string" || packet.data.length > fragmentSize ||
        ++this.received !== packet.seq || this.incoming.length >= fragmentLimit)
      throw Error("Invalid photo fragment");
    this.incoming.push(packet.data);
    this.write({ op: "photoAck", seq: packet.seq });
    if (!packet.end) return null;
    const scene = JSON.parse(this.incoming.join(""));
    this.incoming = [];
    if (scene.type !== "studio") throw Error("Invalid photo message");
    return scene;
  }
}
