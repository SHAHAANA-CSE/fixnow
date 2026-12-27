import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { api, errMsg } from "../lib/api";
import { Provider } from "../types";
import BookingModal from "../components/BookingModal";
import { AvailDot, Avatar, Empty, Spinner, Stars, tradeLabel } from "../components/ui";

export default function ProviderPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [p, setP] = useState<Provider | null>(null);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    api.get<Provider>(`/providers/${id}`).then((r) => setP(r.data)).catch(() => setP(null)).finally(() => setLoading(false));
  }, [id]);

  const guard = (): boolean => {
    if (!user) { toast("Please log in first"); nav("/login", { state: { from: `/pro/${id}` } }); return false; }
    if (user.role !== "CUSTOMER") { toast.error("Only customer accounts can do this"); return false; }
    return true;
  };

  if (loading) return <Spinner />;
  if (!p) return <div className="container-x py-20 text-center"><h1 className="text-2xl font-bold">Professional not found</h1><Link to="/find" className="btn mt-5">Back to search</Link></div>;

  return (
    <div className="container-x py-8">
      <Link to="/find" className="text-sm text-muted">← Back to results</Link>
      <div className="mt-4 flex flex-wrap items-start gap-5 border-b border-line pb-8">
        <Avatar name={p.name} trade={p.trade} size={84} />
        <div className="min-w-[220px] flex-1">
          <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold">{p.name}</h1>{p.verified && <span className="text-sm font-bold text-good">✓ Verified</span>}</div>
          <div className="text-sm text-muted">{tradeLabel(p.trade)} · {p.area} · {p.yearsExp} yrs experience</div>
          <div className="mt-1 text-sm font-bold">★ {p.ratingAvg || "New"} <span className="font-normal text-muted">({p.ratingCount} reviews · {p.jobsDone} jobs)</span></div>
          <div className="mt-1"><AvailDot value={p.availability} /></div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn btn-volt" disabled={p.availability === "OFFLINE"} onClick={() => guard() && setBooking(true)}>Book Service</button>
            <button className="btn btn-steel" onClick={() => guard() && nav(`/chat/${p.userId}`)}>Chat</button>
            <button className="btn btn-outline" onClick={async () => {
              if (!guard()) return;
              try { await api.post(`/providers/${p.id}/call-request`); toast.success(`Call request sent. ${p.name.split(" ")[0]} will call you back shortly.`); } catch (e) { toast.error(errMsg(e)); }
            }}>Call Request</button>
          </div>
        </div>
      </div>

      <div className="grid gap-8 py-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          {p.bio && <section className="mb-7"><h3 className="mb-2 border-b border-line pb-2 font-bold">About</h3><p className="text-sm text-ink-soft">{p.bio}</p></section>}
          <section className="mb-7"><h3 className="mb-3 border-b border-line pb-2 font-bold">Skills & specialities</h3>
            <div className="flex flex-wrap gap-1.5">{p.skills.map((s) => <span key={s} className="rounded-md border border-line bg-panel px-2.5 py-1 text-xs">{s}</span>)}</div></section>
          <section><h3 className="mb-3 border-b border-line pb-2 font-bold">Reviews ({p.reviews?.length ?? 0})</h3>
            {p.reviews?.length ? p.reviews.map((r) => (
              <div key={r.id} className="border-b border-panel py-3 last:border-0">
                <div className="flex justify-between text-sm font-bold"><span>{r.customer.name}</span><Stars value={r.rating} /></div>
                <p className="mt-1 text-sm text-ink-soft">{r.comment}</p>
              </div>
            )) : <Empty>No reviews yet.</Empty>}
          </section>
        </div>
        <aside className="h-fit rounded-xl border border-line p-4">
          <h4 className="mb-3 text-sm font-bold">At a glance</h4>
          {[["Rate", `₹${p.pricePerVisit} / visit`], ["Area", p.area], ["Jobs completed", String(p.jobsDone)], ["Experience", `${p.yearsExp} years`]].map(([k, v]) => (
            <div key={k} className="flex justify-between border-b border-dashed border-panel py-2 text-sm last:border-0"><span className="text-muted">{k}</span><b>{v}</b></div>
          ))}
          <p className="mt-3 text-xs text-muted">ID and address verified by the FixNow trust & safety team.</p>
        </aside>
      </div>
      {booking && <BookingModal provider={p} onClose={() => setBooking(false)} />}
    </div>
  );
}
