import type { Response } from "express";

type SSEClient = {
  id: number;
  res: Response;
};

let nextClientId = 1;
const clients: SSEClient[] = [];

export function addSseClient(res: Response): number {
  const id = nextClientId++;
  clients.push({ id, res });
  return id;
}

export function removeSseClient(id: number): void {
  const index = clients.findIndex((client) => client.id === id);
  if (index !== -1) {
    clients.splice(index, 1);
  }
}

export function broadcastEvent(eventName: string, data: unknown): void {
  console.log(`[SSE] Broadcasting '${eventName}' to ${clients.length} client(s):`, data);
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;

  for (let i = clients.length - 1; i >= 0; i--) {
    const client = clients[i];
    if (!client) continue;

    try {
      client.res.write(payload);
    } catch {
      clients.splice(i, 1);
    }
  }
}

export function getConnectedClientCount(): number {
  return clients.length;
}
