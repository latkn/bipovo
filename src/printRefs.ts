// Decode before handing the scene to the renderer. The previous revision
// itself is the cache: no extra storage, and no photos retained after exit.
export function restorePrints(
  packet: { photoBase: number; data: { rev: number; library: unknown[] } },
  current?: { rev?: number; library?: unknown[] } | null,
) {
  if (!current || current.rev !== packet.photoBase || packet.data?.rev !== packet.photoBase + 1 ||
      !Array.isArray(packet.data.library) || !Array.isArray(current.library)) return false;
  const resolved = [];
  for (const entry of packet.data.library) {
    if (entry && typeof entry === "object" && "printRef" in entry) {
      const i = entry.printRef;
      if (typeof i !== "number" || !Number.isSafeInteger(i) || i < 0) return false;
      const photo = current.library[i];
      if (!photo || typeof photo !== "object" || !("printView" in photo) ||
          typeof photo.printView !== "string") return false;
      resolved.push(photo);
    } else resolved.push(entry);
  }
  packet.data.library = resolved;
  return true;
}
