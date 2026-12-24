/**
 * CellRoom — one Durable Object instance per H3 cell.
 * WebSocket hub with hibernation; connects the GoVisible flow.
 *
 * BACKEND GOES HERE (owned by the team):
 *  - accept WS upgrades from visible profiles in this cell
 *  - broadcast nearby/match events
 *  - clean up on session expiry (paired with the cron in index.ts)
 */
export class CellRoom {
  state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const pair = new WebSocketPair();
      this.state.acceptWebSocket(pair[1]);
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    return new Response("CellRoom", { status: 200 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    // TODO(backend): handle JSON frames — join, ping, match announcements.
    void ws;
    void message;
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    // TODO(backend): drop the profile from the cell roster.
    void ws;
  }
}
