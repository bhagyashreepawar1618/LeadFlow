import type { Request, Response } from "express";
import {
  addSseClient,
  getConnectedClientCount,
  removeSseClient,
} from "../services/event.service";

export function eventStreamController(req: Request, res: Response) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");

  res.flushHeaders();

  const clientId = addSseClient(res);
  console.log("[SSE] Client connected:", {
    clientId,
    connectedClients: getConnectedClientCount(),
  });

  res.write(
    `event: connected\ndata: ${JSON.stringify({
      clientId,
      connectedClients: getConnectedClientCount(),
      timestamp: new Date().toISOString(),
    })}\n\n`,
  );

  // Keep-alive heartbeat every 25 seconds so proxies keep the stream open
  const heartbeat = setInterval(() => {
    try {
      res.write(`event: heartbeat\ndata: ${JSON.stringify({ t: Date.now() })}\n\n`);
    } catch {
      clearInterval(heartbeat);
      removeSseClient(clientId);
    }
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    removeSseClient(clientId);
    console.log("[SSE] Client disconnected:", {
      clientId,
      remainingClients: getConnectedClientCount(),
    });
  });
}
