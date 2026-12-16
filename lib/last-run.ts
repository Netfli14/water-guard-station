import { validateTelemetry, type Reading, type Telemetry } from "./robot-protocol";

// The ESP32 chooses a new bootId at power-on. Older firmware has only seq,
// so a counter reset between connections is our fallback boundary.
export const MAX_RUN_SAMPLES = 900;
export const snapshotKey = "waterguard.rc-01.last-reading.v1";

export function appendReading(history: Reading[], sample: Reading): Reading[] {
  const previous = history.at(-1);
  if (!previous) return [sample];
  if (sample.receivedAt < previous.receivedAt) return history;
  if (sample.bootId !== previous.bootId || (!sample.bootId && sample.seq < previous.seq)) return [sample];
  if (sample.seq <= previous.seq) return history;
  return [...history.slice(1 - MAX_RUN_SAMPLES), sample];
}

// Never restore a command acknowledgement or infer a connection from a cache.
export function readSnapshot(raw: string | null, now: number): Reading | null {
  if (!raw) return null;
  try {
    const { receivedAt, source, packet } = JSON.parse(raw);
    if (!Number.isSafeInteger(receivedAt) || receivedAt < 1 || receivedAt > now ||
      !["bluetooth", "network", "cloud"].includes(source)) return null;
    const reading = validateTelemetry(packet);
    delete reading.ack;
    return { ...reading, source, receivedAt };
  } catch { return null; }
}

export function writeSnapshot({ source, receivedAt, ...packet }: Reading) {
  delete packet.ack;
  return JSON.stringify({ source, receivedAt, packet });
}

export function cloudReading(packet: unknown, receivedAt: number, now: number): Reading {
  if (!Number.isSafeInteger(receivedAt) || receivedAt <= 0 || receivedAt > now) throw new Error("invalid_timestamp");
  const reading: Telemetry = validateTelemetry(packet);
  return { ...reading, source: "cloud", receivedAt };
}
