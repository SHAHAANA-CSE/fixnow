import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api, errMsg } from "../lib/api";
import { getPosition } from "../lib/geo";
import { getSocket } from "../lib/socket";
import { useSocketEvent } from "../lib/useSocketEvent";
import { Availability, Booking, OwnProvider } from "../types";
import { Empty, fmtDateTime, Spinner, StatusPill } from "../components/ui";

interface Call { id: string; status: string; createdAt: string; customer: { id: string; name: string } }

export default function ProDashboard() {
  const { refreshMe } = useAuth();
  const [me, setMe] = useState<OwnProvider | null>(null);
  const [rows, setRows] = useState<Booking[] | null>(null);
  const [calls, setCalls] = useState<Call[]>([]);
  const [tab, setTab] = useState<"new" | "active" | "history">("new");
  const [edit, setEdit] = useState({ bio: "", skills: "", price: "", area: "", years: "" });
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const [m, b, c] = await Promise.all([api.get<OwnProvider>("/providers/me"), api.get<Booking[]>("/bookings/mine"), api.get<Call[]>("/providers/me/calls")]);
      setMe(m.data); setRows(b.data); setCalls(c.data);
      setEdit({ bio: m.data.bio, skills: m.data.skills.join(", "), price: String(m.data.pricePerVisit), area: m.data.area, years: String(m.data.yearsExp) });
    } catch (e) { toast.error(errMsg(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  useSocketEvent("booking:new", () => { toast("🔔 New job request!"); load(); });
  useSocketEvent("booking:update", () => load());
  useSocketEvent("booking:released", () => load());
  useSocketEvent<{ customerName: string }>("call:requested", (d) => { toast(`📞 ${d.customerName} requested a call`); load(); });

  // Share live GPS with customers while on the way
  const onTheWay = (rows ?? []).filter((b) => b.status === "ON_THE_WAY").map((b) => b.id).join(",");
  useEffect(() => {
    if (!onTheWay || !navigator.geolocation) return;
    const ids = onTheWay.split(",");
    let last = 0;
    const watch = navigator.geolocation.watchPosition((p) => {
      if (Date.now() - last < 4000) return;
      last = Date.now();
      ids.forEach((bookingId) => getSocket().emit("location:update", { bookingId, lat: p.coords.latitude, lng: p.coords.longitude }));
    }, () => {}, { enableHighAccuracy: true });
    return () => navigator.geolocation.clearWatch(watch);
  }, [onTheWay]);

  const setAvail = async (availability: Availability) => {
    try { const { data } = await api.patch<OwnProvider>("/providers/me", { availability }); setMe(data); toast.success(`You're now ${availability.toLowerCase()}`); } catch (e) { toast.error(errMsg(e)); }
  };

  const act = async (b: Booking, status: string, msg: string) => {
    try { await api.patch(`/bookings/${b.id}/status`, { status }); toast.success(msg); load(); } catch (e) { toast.error(errMsg(e)); }
  };

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const skills = edit.skills.split(",").map((s) => s.trim()).filter(Boolean);
    if (!skills.length) return toast.error("Add at least one skill");
    if (!(Number(edit.price) >= 50)) return toast.error("Enter a valid price (min ₹50)");
    try {
      await api.patch("/providers/me", { bio: edit.bio, skills, pricePerVisit: Math.round(Number(edit.price)), area: edit.area.trim(), yearsExp: Math.round(Number(edit.years) || 0) });
      toast.success("Profile updated"); load();
    } catch (err) { toast.error(errMsg(err)); }
  };

  const useMyLocation = async () => {
    const p = await getPosition();
    if (!p.gps) return toast.error("Couldn't read your GPS location");
    try { await api.patch("/providers/me", { lat: p.lat, lng: p.lng }); toast.success("Service location updated"); load(); } catch (e) { toast.error(errMsg(e)); }
  };

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    setUploading(true);
    try { await api.post("/providers/me/id-document", fd); toast.success("ID uploaded. Our team will review it shortly."); await load(); await refreshMe(); } catch (err) { toast.error(errMsg(err)); } finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  };

  if (!me || !rows) return <Spinner />;
  const list = rows.filter((b) => tab === "new" ? b.status === "REQUESTED" : tab === "active" ? ["ACCEPTED", "ON_THE_WAY"].includes(b.status) : ["COMPLETED", "REJECTED", "CANCELLED"].includes(b.status));
  const earned = rows.filter((b) => b.paymentStatus === "PAID").reduce((s, b) => s + b.price, 0);
  const pending = rows.filter((b) => b.status === "REQUESTED").length;
  const pendingCalls = calls.filter((c) => c.status === "PENDING");
  const tabBtn = (t: typeof tab, l: string) => <button key={t} onClick={() => setTab(t)} className={`border-b-2 px-1 py-3 text-sm font-semibold ${tab === t ? "border-ink text-ink" : "border-transparent text-muted"}`}>{l}</button>;

  return (
    <div className="container-x py-8">
      <h1 className="text-2xl font-bold">Pro Dashboard</h1>

      {me.verification !== "VERIFIED" && (
        <div className={`mt-4 rounded-xl p-4 text-sm ${me.verification === "REJECTED" ? "bg-[#FBE1E4]" : "bg-[#FFF3D6]"}`}>
          <b>{me.verification === "REJECTED" ? "Your verification was rejected." : "Your profile is pending verification."}</b>{" "}
          Customers can't see you until our team approves your ID. {me.idDocUrl ? "Your document is uploaded." : "Upload a government ID to get started."}
          <div className="mt-3"><input ref={fileRef} type="file" accept="image/*,application/pdf" onChange={upload} className="hidden" />
            <button className="btn btn-sm" disabled={uploading} onClick={() => fileRef.current?.click()}>{uploading ? "Uploading…" : me.idDocUrl ? "Replace ID document" : "Upload ID document"}</button></div>
        </div>
      )}

      <div className="my-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["New requests", pending], ["Jobs done", me.jobsDone], ["Rating", me.ratingCount ? `${me.ratingAvg}★` : "-"], ["Earned", `₹${earned}`]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-line p-4"><div className="font-display text-2xl font-bold">{v}</div><div className="text-xs text-muted">{k}</div></div>
        ))}
      </div>

      <div className="mb-6 max-w-xs">
        <label className="label">My availability</label>
        <select className="input" value={me.availability} onChange={(e) => setAvail(e.target.value as Availability)} disabled={me.verification !== "VERIFIED"}>
          <option value="ONLINE">🟢 Online - accepting jobs</option><option value="BUSY">🟡 Busy - on a job</option><option value="OFFLINE">⚪ Offline</option>
        </select>
        {me.verification !== "VERIFIED" && <p className="mt-1 text-xs text-muted">Available once you're verified.</p>}
      </div>

      {pendingCalls.length > 0 && (
        <div className="mb-6 rounded-xl border border-line p-4">
          <h3 className="mb-2 font-bold">📞 Call requests</h3>
          {pendingCalls.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-2 border-b border-panel py-2 text-sm last:border-0">
              <span>{c.customer.name} · {fmtDateTime(c.createdAt)}</span>
              <span className="flex gap-2"><Link to={`/chat/${c.customer.id}`} className="btn btn-outline btn-sm">Chat</Link>
                <button className="btn btn-sm" onClick={async () => { await api.patch(`/providers/me/calls/${c.id}/done`); load(); }}>Mark called</button></span>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-5 border-b border-line">{tabBtn("new", `New requests (${pending})`)}{tabBtn("active", "Active")}{tabBtn("history", "History")}</div>
      <div className="mt-4">
        {list.length === 0 ? <Empty>Nothing here right now.</Empty> : list.map((b) => (
          <div key={b.id} className="mb-3 rounded-xl border border-line p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2"><b>{b.issue}</b>{b.sos && <span className="pill bg-[#FBE1E4] text-bad">SOS</span>}{b.urgent && !b.sos && <span className="pill bg-[#FFF3D6] text-warn">Urgent</span>}</div>
                <div className="text-sm text-muted">{b.customer.name} · {fmtDateTime(b.scheduledAt)}</div>
                <div className="text-sm text-muted">{b.address} · ₹{b.price}{b.paymentStatus === "PAID" && " · Paid"}</div>
              </div>
              <StatusPill status={b.status} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {b.status === "REQUESTED" && <><button className="btn btn-good btn-sm" onClick={() => act(b, "ACCEPTED", "Request accepted")}>Accept</button><button className="btn btn-danger btn-sm" onClick={() => act(b, "REJECTED", "Request rejected")}>Reject</button></>}
              {b.status === "ACCEPTED" && <button className="btn btn-steel btn-sm" onClick={() => act(b, "ON_THE_WAY", "Sharing your live location with the customer")}>I'm on the way</button>}
              {b.status === "ON_THE_WAY" && <button className="btn btn-good btn-sm" onClick={() => act(b, "COMPLETED", "Job marked as completed")}>Mark completed</button>}
              {b.status !== "REQUESTED" && <Link to={`/chat/${b.customerId}`} className="btn btn-outline btn-sm">Chat</Link>}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={saveProfile} className="mt-10 max-w-xl space-y-4 rounded-xl border border-line p-5">
        <h3 className="font-bold">Edit profile</h3>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Price / visit (₹)</label><input className="input" inputMode="numeric" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} /></div>
          <div><label className="label">Years of experience</label><input className="input" inputMode="numeric" value={edit.years} onChange={(e) => setEdit({ ...edit, years: e.target.value })} /></div>
        </div>
        <div><label className="label">Service area</label><input className="input" value={edit.area} onChange={(e) => setEdit({ ...edit, area: e.target.value })} /></div>
        <div><label className="label">Skills (comma separated)</label><input className="input" value={edit.skills} onChange={(e) => setEdit({ ...edit, skills: e.target.value })} /></div>
        <div><label className="label">Bio</label><textarea className="input" rows={3} value={edit.bio} onChange={(e) => setEdit({ ...edit, bio: e.target.value })} /></div>
        <div className="flex flex-wrap gap-2"><button className="btn">Save changes</button><button type="button" className="btn btn-outline" onClick={useMyLocation}>📍 Set service location to here</button></div>
      </form>
    </div>
  );
}
