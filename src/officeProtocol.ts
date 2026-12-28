// Fields consumed by the office client. The studio receives the original
// packet (including extra fields) for the messages it owns.
export type Packet = Record<string, unknown>;

export type Peer = {
  id: string;
  name: string;
  role: string;
  presence: string;
  availability: string;
  room: string;
  mood: string;
  radio?: boolean;
  quiet?: boolean;
  rhythm?: string;
  breakAt?: number;
  breakDeadline?: number;
};

export type EventFrame = { name: string; kind: string; from: string; expires: number };
export type CatVisit = { room: string; start: number; rise: number };
export type Scene = { rev?: number; title?: string; library?: unknown[] };
type Grant = { url: string; token: string };
type Welcome = {
  type: "welcome";
  id: string;
  office: string;
  home: string;
  title: string;
  token: string;
  air?: boolean;
  toyEditing?: boolean;
  ballSpot?: boolean;
  photoChunks?: boolean;
  initialTable?: boolean;
};
type Snapshot = {
  type: "snapshot";
  title?: string;
  peers: Peer[];
  rooms: Record<string, string>;
  roomIcons?: Record<string, string>;
  open: boolean;
  serverNow?: number;
  alarms?: Record<string, unknown>;
  ball?: unknown;
  party?: unknown;
  cat?: CatVisit | null;
};

// A compact update can only be decoded against its exact base revision.
type StudioMessage = { type: "studio"; conflict?: boolean } & (
  | { photoBase?: undefined; data?: Scene | null }
  | { photoBase: number; data: Scene & { rev: number; library: unknown[] } }
);

export type OfficeMessage =
  | Welcome
  | Snapshot
  | StudioMessage
  | { type: "host"; server: string }
  | { type: "network"; online: boolean }
  | { type: "denied"; msg: string }
  | { type: "error"; msg: string; op?: string; code?: string }
  | { type: "listener" | "tapes" | "tapeData" | "tapeSaved" | "reaction" | "meow"; room: string }
  | { type: "music" | "toy" | "party" }
  | { type: "pong"; nudgeActive?: boolean; tableRev?: number }
  | { type: "catVisit"; visit: CatVisit | null }
  | { type: "ball"; ball: unknown }
  | { type: "invite"; code: string }
  | { type: "ok"; op: string }
  | { type: "home"; room: string }
  | { type: "nudge"; from: string; id: string }
  | ({ type: "social" } & EventFrame)
  | { type: "rtp"; scope: "room" | "hall"; room: string; from: string; data: string; repair?: string }
  | { type: "voice"; scope: "room" | "hall"; room: string; grant: Grant }
  | { type: "private"; name: string; grant: Grant };
