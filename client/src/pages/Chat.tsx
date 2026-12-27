import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { api, errMsg } from "../lib/api";
import { getSocket } from "../lib/socket";
import { useSocketEvent } from "../lib/useSocketEvent";
import { Message } from "../types";
import { Empty, initials } from "../components/ui";

interface Convo { user: { id: string; name: string; role: string }; last: Message }
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export default function Chat() {
  const { userId } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [convos, setConvos] = useState<Convo[]>([]);
  const [other, setOther] = useState<{ id: string; name: string } | null>(null);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const loadConvos = useCallback(() => api.get<Convo[]>("/chat/conversations").then((r) => setConvos(r.data)).catch(() => {}), []);
  useEffect(() => { loadConvos(); }, [loadConvos]);

  useEffect(() => {
    if (!userId) { setOther(null); setMsgs([]); return; }
    api.get<{ user: { id: string; name: string }; messages: Message[] }>(`/chat/${userId}/messages`)
      .then((r) => { setOther(r.data.user); setMsgs(r.data.messages); })
      .catch((e) => { toast.error(errMsg(e)); nav("/chat", { replace: true }); });
  }, [userId, nav]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  useSocketEvent<Message>("chat:message", (m) => {
    if (userId && (m.senderId === userId || m.receiverId === userId)) setMsgs((c) => (c.some((x) => x.id === m.id) ? c : [...c, m]));
    else if (m.senderId !== user?.id) toast("💬 New message");
    loadConvos();
  });

  const send = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || !userId) return;
    setText("");
    getSocket().emit("chat:send", { toUserId: userId, text: t }, (r: { ok: boolean; error?: string }) => {
      if (!r?.ok) { toast.error(r?.error ?? "Message failed to send"); setText(t); }
    });
  };

  return (
    <div className="container-x py-6">
      <div className="grid h-[calc(100vh-170px)] min-h-[480px] overflow-hidden rounded-xl border border-line md:grid-cols-[300px_1fr]">
        <aside className={`${userId ? "hidden md:block" : "block"} overflow-y-auto border-r border-line`}>
          <div className="border-b border-line p-4 font-bold">Messages</div>
          {convos.length === 0 && <div className="p-4 text-sm text-muted">No conversations yet. Open a professional's profile and tap Chat.</div>}
          {convos.map((c) => (
            <Link key={c.user.id} to={`/chat/${c.user.id}`} className={`flex items-center gap-3 border-b border-panel p-3 ${c.user.id === userId ? "bg-panel" : ""}`}>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{initials(c.user.name)}</div>
              <div className="min-w-0"><b className="block truncate text-sm">{c.user.name}</b><span className="block truncate text-xs text-muted">{c.last.senderId === user?.id ? "You: " : ""}{c.last.text}</span></div>
            </Link>
          ))}
        </aside>

        <section className={`${userId ? "flex" : "hidden md:flex"} min-h-0 flex-col`}>
          {!userId || !other ? <div className="m-auto p-6"><Empty>Select a conversation to start chatting.</Empty></div> : (
            <>
              <div className="flex items-center gap-3 border-b border-line p-3">
                <Link to="/chat" className="px-2 text-lg md:hidden" aria-label="Back">←</Link>
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{initials(other.name)}</div>
                <b>{other.name}</b>
              </div>
              <div className="flex flex-1 flex-col gap-2 overflow-y-auto bg-panel p-4">
                {msgs.length === 0 && <p className="m-auto text-sm text-muted">Say hello 👋</p>}
                {msgs.map((m) => (
                  <div key={m.id} className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${m.senderId === user?.id ? "self-end rounded-br-sm bg-ink text-white" : "self-start rounded-bl-sm border border-line bg-white"}`}>
                    {m.text}<span className="mt-0.5 block text-[10px] opacity-60">{time(m.createdAt)}</span>
                  </div>
                ))}
                <div ref={bottom} />
              </div>
              <form onSubmit={send} className="flex gap-2 border-t border-line p-3">
                <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message…" autoComplete="off" maxLength={1000} />
                <button className="btn btn-volt">Send</button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
