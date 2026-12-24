import { useEffect, useRef, useState } from "react";
import { GhostAvatar } from "../components/hex";
import { SectionLabel } from "../components/ui";
import type { Connection, Message } from "../../lib/types";
import * as api from "../../lib/api";

export function Connections({
  onBack,
  onOpen,
}: {
  onBack: () => void;
  onOpen: (c: Connection) => void;
}) {
  const [list, setList] = useState<Connection[]>([]);
  useEffect(() => {
    api.connections().then(setList);
  }, []);

  return (
    <div className="enter flex h-full flex-col" style={{ minHeight: "100dvh" }}>
      <header className="flex items-center gap-3 px-5" style={{ height: 56 }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 15 }}>
          ‹
        </button>
        <span className="t-display" style={{ fontSize: 20 }}>
          Connections
        </span>
      </header>

      {list.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-5 text-center">
          <h2 className="t-display" style={{ fontSize: 24 }}>
            No connections yet.
          </h2>
          <p className="t-ui" style={{ fontSize: 13, color: "var(--muted)" }}>
            Go visible to meet someone.
          </p>
        </div>
      ) : (
        <div>
          {list.map((c, i) => (
            <div
              key={c.id}
              onClick={() => onOpen(c)}
              className="flex items-center gap-3 px-5 cursor-pointer"
              style={{
                height: 72,
                borderTop: i === 0 ? "none" : "1px solid var(--hairline)",
                borderBottom: "1px solid var(--hairline)",
              }}
            >
              <GhostAvatar seed={c.avatar_seed} size={40} initials={c.trade.slice(0, 2).toUpperCase()} />
              <div className="flex-1 min-w-0">
                <div className="t-ui truncate" style={{ fontSize: 15 }}>
                  {c.trade}
                </div>
                <div className="t-ui truncate" style={{ fontSize: 13, color: "var(--muted)" }}>
                  {c.preview}
                </div>
              </div>
              <span className="t-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
                {c.status === "pending" ? "pending" : relTime(c.updated_at)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function relTime(ts: number): string {
  const s = Math.floor(Date.now() / 1000) - ts;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  return `${Math.floor(s / 3600)}h`;
}

export function Chat({
  connection,
  archived,
  onBack,
}: {
  connection: Connection;
  archived: boolean;
  onBack: () => void;
}) {
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.messages(connection.id).then(setMsgs);
    const t = setInterval(() => api.messages(connection.id).then(setMsgs), 3000);
    return () => clearInterval(t);
  }, [connection.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs.length]);

  const submit = async () => {
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    await api.send(connection.id, body);
    setMsgs(await api.messages(connection.id));
  };

  return (
    <div className="enter flex h-full flex-col" style={{ minHeight: "100dvh" }}>
      <header className="flex items-center gap-3 px-5" style={{ height: 56, borderBottom: "1px solid var(--hairline)" }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 15 }}>
          ‹
        </button>
        <GhostAvatar seed={connection.avatar_seed} size={32} initials={connection.trade.slice(0, 2).toUpperCase()} />
        <div>
          <div className="t-ui" style={{ fontSize: 15 }}>
            {connection.trade}
          </div>
          <div className="t-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
            connected · {relTime(connection.updated_at)}
          </div>
        </div>
      </header>

      {archived && (
        <div
          className="t-ui px-5 py-3"
          style={{ fontSize: 13, color: "var(--muted)", borderTop: "1px solid var(--hairline)", borderBottom: "1px solid var(--hairline)" }}
        >
          Session ended. This connection is archived.
        </div>
      )}

      <div className="flex-1 px-5 py-4 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="flex-1 h-px" style={{ background: "var(--hairline)" }} />
          <span className="section-label">Today</span>
          <div className="flex-1 h-px" style={{ background: "var(--hairline)" }} />
        </div>
        {msgs.map((m) => {
          const mine = m.sender_id === "me";
          return (
            <div key={m.id} className={mine ? "flex flex-col items-end" : "flex flex-col items-start"}>
              <div
                className="t-ui"
                style={
                  mine
                    ? { background: "var(--surface)", borderRadius: 2, padding: "8px 12px", fontSize: 15, color: "var(--ink)" }
                    : { fontSize: 15, color: "var(--ink)" }
                }
              >
                {m.body}
              </div>
              <span className="t-mono" style={{ fontSize: 13, color: "var(--faint)", marginTop: 2 }}>
                {new Date(m.created_at * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="flex items-center gap-3 px-5 pb-6" style={{ borderTop: "1px solid var(--hairline)" }}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Message"
          className="t-ui flex-1 outline-none"
          style={{ background: "transparent", border: "none", borderBottom: "1px solid var(--hairline-2)", borderRadius: 0, padding: "12px 0", fontSize: 15, color: "var(--ink)" }}
        />
        <button onClick={submit} className="t-ui" style={{ background: "none", border: "none", color: "var(--ember)", fontSize: 13 }}>
          Send
        </button>
      </div>
    </div>
  );
}
