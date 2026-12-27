import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { api, errMsg } from "../lib/api";
import { Verification } from "../types";
import { Empty, fmtDateTime, Spinner } from "../components/ui";

interface Stats { customers: number; providers: number; pending: number; bookings: number; completed: number; openDisputes: number; revenue: number }
interface AdminProvider { id: string; trade: string; area: string; skills: string[]; verification: Verification; idDocUrl: string | null; ratingAvg: number; user: { name: string; email: string; phone: string } }
interface AdminDispute { id: string; reason: string; status: "OPEN" | "RESOLVED"; createdAt: string; raisedBy: { name: string }; booking: { issue: string; price: number; provider: { user: { name: string } } | null } }
interface AdminBooking { id: string; issue: string; status: string; price: number; createdAt: string; customer: { name: string }; provider: { user: { name: string } } | null }

const pillFor = (v: string) => v === "VERIFIED" ? "bg-[#DFF5E8] text-good" : v === "REJECTED" ? "bg-[#FBE1E4] text-bad" : "bg-[#FFF3D6] text-warn";

export default function AdminDashboard() {
  const [tab, setTab] = useState<"verify" | "providers" | "disputes" | "bookings">("verify");
  const [stats, setStats] = useState<Stats | null>(null);
  const [pros, setPros] = useState<AdminProvider[]>([]);
  const [disputes, setDisputes] = useState<AdminDispute[]>([]);
  const [bookings, setBookings] = useState<AdminBooking[]>([]);

  const load = useCallback(async () => {
    try {
      const [s, p, d, b] = await Promise.all([api.get("/admin/stats"), api.get("/admin/providers"), api.get("/admin/disputes"), api.get("/admin/bookings")]);
      setStats(s.data); setPros(p.data); setDisputes(d.data); setBookings(b.data);
    } catch (e) { toast.error(errMsg(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const verify = async (p: AdminProvider, verification: Verification) => {
    try { await api.patch(`/admin/providers/${p.id}/verification`, { verification }); toast.success(`${p.user.name} ${verification === "VERIFIED" ? "approved" : verification === "REJECTED" ? "rejected" : "reset"}`); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const resolve = async (d: AdminDispute) => {
    try { await api.patch(`/admin/disputes/${d.id}/resolve`); toast.success("Dispute resolved"); load(); } catch (e) { toast.error(errMsg(e)); }
  };

  if (!stats) return <Spinner />;
  const queue = pros.filter((p) => p.verification === "PENDING");
  const tabBtn = (t: typeof tab, l: string) => <button key={t} onClick={() => setTab(t)} className={`whitespace-nowrap border-b-2 px-1 py-3 text-sm font-semibold ${tab === t ? "border-ink text-ink" : "border-transparent text-muted"}`}>{l}</button>;

  return (
    <div className="container-x py-8">
      <h1 className="text-2xl font-bold">Admin Dashboard</h1>
      <p className="text-sm text-muted">Verify professionals, monitor activity and resolve disputes.</p>
      <div className="my-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["Customers", stats.customers], ["Professionals", stats.providers], ["Pending verification", stats.pending], ["Bookings", stats.bookings], ["Completed", stats.completed], ["Open disputes", stats.openDisputes], ["Revenue", `₹${stats.revenue}`]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-line p-4"><div className="font-display text-2xl font-bold">{v}</div><div className="text-xs text-muted">{k}</div></div>
        ))}
      </div>

      <div className="flex gap-5 overflow-x-auto border-b border-line">
        {tabBtn("verify", `Verification queue (${queue.length})`)}{tabBtn("providers", "All professionals")}{tabBtn("disputes", `Disputes (${stats.openDisputes})`)}{tabBtn("bookings", "Recent bookings")}
      </div>

      <div className="mt-4">
        {tab === "verify" && (queue.length === 0 ? <Empty>No professionals awaiting verification.</Empty> : queue.map((p) => (
          <div key={p.id} className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4">
            <div className="min-w-0"><b>{p.user.name}</b> <span className="text-sm text-muted">· {p.trade === "ELECTRICIAN" ? "Electrician" : "Mechanic"} · {p.area}</span>
              <div className="text-xs text-muted">{p.user.email} · {p.user.phone} · {p.skills.join(", ")}</div>
              <div className="mt-1 text-xs">{p.idDocUrl ? <a href={p.idDocUrl} target="_blank" rel="noreferrer" className="font-semibold text-steel underline">View ID document ↗</a> : <span className="text-warn">No ID document uploaded yet</span>}</div></div>
            <div className="flex gap-2"><button className="btn btn-good btn-sm" onClick={() => verify(p, "VERIFIED")}>Approve</button><button className="btn btn-danger btn-sm" onClick={() => verify(p, "REJECTED")}>Reject</button></div>
          </div>
        )))}

        {tab === "providers" && (
          <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="p-3">Name</th><th>Trade</th><th>Area</th><th>Rating</th><th>Status</th><th /></tr></thead>
            <tbody>{pros.map((p) => (
              <tr key={p.id} className="border-b border-panel">
                <td className="p-3 font-semibold">{p.user.name}</td><td>{p.trade === "ELECTRICIAN" ? "Electrician" : "Mechanic"}</td><td>{p.area}</td><td>{p.ratingAvg || "-"}</td>
                <td><span className={`pill ${pillFor(p.verification)}`}>{p.verification}</span></td>
                <td className="text-right">{p.verification === "VERIFIED" ? <button className="btn btn-outline btn-sm" onClick={() => verify(p, "REJECTED")}>Revoke</button> : <button className="btn btn-good btn-sm" onClick={() => verify(p, "VERIFIED")}>Approve</button>}</td>
              </tr>))}</tbody></table></div>
        )}

        {tab === "disputes" && (disputes.length === 0 ? <Empty>No disputes.</Empty> : disputes.map((d) => (
          <div key={d.id} className="mb-3 rounded-xl border border-line p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><b>{d.booking.issue}</b><div className="text-sm text-muted">Raised by {d.raisedBy.name}{d.booking.provider && ` against ${d.booking.provider.user.name}`} · {fmtDateTime(d.createdAt)}</div></div>
              <span className={`pill ${d.status === "OPEN" ? "bg-[#FFF3D6] text-warn" : "bg-panel text-ink-soft"}`}>{d.status}</span>
            </div>
            <p className="mt-2 text-sm text-ink-soft">"{d.reason}"</p>
            {d.status === "OPEN" && <button className="btn btn-good btn-sm mt-3" onClick={() => resolve(d)}>Mark resolved</button>}
          </div>
        )))}

        {tab === "bookings" && (bookings.length === 0 ? <Empty>No bookings yet.</Empty> : bookings.map((b) => (
          <div key={b.id} className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
            <span><b>{b.issue}</b> <span className="text-muted">· {b.customer.name} → {b.provider?.user.name ?? "unassigned"} · {fmtDateTime(b.createdAt)}</span></span>
            <span className="pill bg-panel text-ink-soft">{b.status}</span>
          </div>
        )))}
      </div>
    </div>
  );
}
