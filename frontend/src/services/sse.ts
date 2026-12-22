import { API_BASE_URL } from "./api";

export type LiveEventName =
  | "connected"
  | "lead:created"
  | "lead:updated"
  | "provider:updated"
  | "notification:updated"
  | "payment:updated";

/**
 * Opens a Server-Sent Events connection to the Express backend so dashboards
 * update automatically whenever leads, quotas, payments, or emails change.
 */
export function subscribeToLiveEvents(handlers: {
  onStatusChange?: (status: "connected" | "reconnecting") => void;
  onEvent?: (eventName: LiveEventName, payload: unknown) => void;
}): () => void {
  const source = new EventSource(`${API_BASE_URL}/events/stream`);

  const handleNamedEvent = (name: LiveEventName) => (event: MessageEvent) => {
    if (name === "connected") {
      handlers.onStatusChange?.("connected");
    }

    let parsed: unknown = null;
    try {
      parsed = JSON.parse(event.data);
    } catch {
      parsed = event.data;
    }

    handlers.onEvent?.(name, parsed);
  };

  source.onopen = () => {
    handlers.onStatusChange?.("connected");
  };

  source.onerror = () => {
    handlers.onStatusChange?.("reconnecting");
  };

  const eventNames: LiveEventName[] = [
    "connected",
    "lead:created",
    "lead:updated",
    "provider:updated",
    "notification:updated",
    "payment:updated",
  ];

  for (const name of eventNames) {
    source.addEventListener(name, handleNamedEvent(name) as EventListener);
  }

  return () => {
    source.close();
  };
}
