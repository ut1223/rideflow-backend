import { Response } from "express";

// In-memory SSE connection registry, keyed by userId. Fine for a single-process deployment
// (no Redis/pub-sub in this phase — see README Future Improvements); connections are lost on
// server restart, which is acceptable since clients reconnect automatically.
const connections = new Map<string, Set<Response>>();

export function addConnection(userId: string, res: Response): void {
  if (!connections.has(userId)) {
    connections.set(userId, new Set());
  }
  connections.get(userId)!.add(res);
}

export function removeConnection(userId: string, res: Response): void {
  const userConnections = connections.get(userId);
  if (!userConnections) return;
  userConnections.delete(res);
  if (userConnections.size === 0) {
    connections.delete(userId);
  }
}

export function sendEventToUser(userId: string, event: string, data: unknown): void {
  const userConnections = connections.get(userId);
  if (!userConnections || userConnections.size === 0) return;

  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of userConnections) {
    res.write(payload);
  }
}
