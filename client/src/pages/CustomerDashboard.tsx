import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { api, errMsg } from "../lib/api";
import { payForBooking } from "../lib/pay";
import { useSocketEvent } from "../lib/useSocketEvent";
import { Booking } from "../types";
import ReviewModal from "../components/ReviewModal";
import SosModal from "../components/SosModal";
import { Empty, fmtDateTime, Modal, Spinner, StatusPill, StatusTimeline, tradeLabel } from "../components/ui";

export default function CustomerDashboard() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Booking[] | null>(null);
  const [review, setReview] = useState<Booking | null>(null);
  const [dispute, setDispute] = useState<Booking | null>(null);
  const [reason, setReason] = useState("");
  const [sos, setSos] = useState(false);

  const load = useCallback(() => api.get<Booking[]>("/bookings/mine").then((r) => setRows(r.data)).catch((e) => toast.error(errMsg(e))), []);
  useEffect(() => { load(); }, [load]);

  useSocketEvent<Booking>("booking:update", (b) => {
    setRows((cur) => (cur ? cur.map((x) => (x.id === b.id ? { ...x, ...b } : x)) : cur));
    if (b.noProviders) toast.error("No professionals are available right now. Try again shortly.");
    else if (b.status === "ACCEPTED") toast.success(`${b.provider?.name ?? "Your pro"} accepted your request!`);
    else if (b.status === "ON_THE_WAY") toast(`${b.provider?.name ?? "Your pro"} is on the way 🚗`);
    else if (b.status === "COMPLETED") toast.success("Job completed. Please rate your pro.");
    else if (b.status === "REJECTED") toast.error("Your request was declined.");
    if (b.status === "REQUESTED") load(); // SOS reassigned to a new provider
  });

  const setStatus = async (b: Booking, status: string) => {
    try { await api.patch(`/bookings/${b.id}/status`, { status }); toast.success("Booking cancelled"); load(); } catch (e) { toast.error(errMsg(e)); }
  };

  if (!rows) return <Spinner />;
  const active = rows.filter((b) => ["REQUESTED", "ACCEPTED", "ON_THE_WAY"].includes(b.status)).length;
  const done = rows.filter((b) => b.status === "COMPLETED");
  const spent = rows.filter((b) => b.paymentStatus === "PAID").reduce((s, b) => s + b.price, 0);

  return (
    <div className="container-x py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-bold">My Bookings</h1><p className="text-sm text-muted">Track requests, chat with your pro, pay and rate completed jobs.</p></div>
        <div className="flex gap-2"><button className="btn btn-danger btn-sm" onClick={() => setSos(true)}>🚨 SOS</button><Link to="/find" className="btn btn-volt btn-sm">+ New booking</Link></div>
      </div>

      <div className="my-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["Total", rows.length], ["Active", active], ["Completed", done.length], ["Spent", `₹${spent}`]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-line p-4"><div className="font-display text-2xl font-bold">{v}</div><div className="text-xs text-muted">{k}</div></div>
        ))}
      </div>

      {rows.length === 0 ? <Empty>No bookings yet. <Link to="/find" className="font-semibold text-steel underline">Find a professional</Link> to get started.</Empty> : rows.map((b) => (
        <div key={b.id} className="mb-3 rounded-xl border border-line p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2"><b>{b.issue}</b>{b.sos && <span className="pill bg-[#FBE1E4] text-bad">SOS</span>}</div>
              <div className="text-sm text-muted">
                {b.provider ? `${b.provider.name} · ${tradeLabel(b.provider.trade)}` : b.noProviders ? "No professionals available" : `Finding the nearest ${tradeLabel(b.trade).toLowerCase()}…`}
                {" · "}{fmtDateTime(b.scheduledAt)}
              </div>
              <div className="text-sm text-muted">{b.address}{b.price > 0 && ` · ₹${b.price}`}</div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <StatusPill status={b.status} />
              {b.paymentStatus === "PAID" && <span className="pill bg-[#DFF5E8] text-good">Paid</span>}
            </div>
          </div>
          <StatusTimeline status={b.status} />
          <div className="mt-3 flex flex-wrap gap-2">
            {b.provider && <Link to={`/chat/${b.provider.userId}`} className="btn btn-outline btn-sm">Chat</Link>}
            {b.provider && ["ACCEPTED", "ON_THE_WAY"].includes(b.status) && <Link to={`/track/${b.id}`} className="btn btn-steel btn-sm">Track live</Link>}
            {b.paymentStatus === "UNPAID" && b.price > 0 && ["ACCEPTED", "ON_THE_WAY", "COMPLETED"].includes(b.status) && user &&
              <button className="btn btn-good btn-sm" onClick={() => payForBooking(b, user, load)}>Pay ₹{b.price}</button>}
            {b.status === "COMPLETED" && !b.review && b.provider && <button className="btn btn-volt btn-sm" onClick={() => setReview(b)}>Rate</button>}
            {b.review && <span className="self-center text-xs text-muted">Rated {b.review.rating}★</span>}
            {["REQUESTED", "ACCEPTED"].includes(b.status) && <button className="btn btn-outline btn-sm" onClick={() => setStatus(b, "CANCELLED")}>Cancel</button>}
            {["ACCEPTED", "ON_THE_WAY", "COMPLETED"].includes(b.status) && <button className="btn btn-outline btn-sm" onClick={() => { setDispute(b); setReason(""); }}>Report a problem</button>}
          </div>
        </div>
      ))}

      {review && review.provider && <ReviewModal bookingId={review.id} proName={review.provider.name} onClose={() => setReview(null)} onDone={load} />}
      {sos && <SosModal onClose={() => { setSos(false); load(); }} />}
      {dispute && (
        <Modal title="Report a problem" onClose={() => setDispute(null)}>
          <p className="-mt-2 mb-3 text-sm text-muted">Our team reviews every report and will step in to resolve it.</p>
          <textarea className="input" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What went wrong?" />
          <button className="btn btn-danger mt-4 w-full" onClick={async () => {
            if (reason.trim().length < 10) return toast.error("Please explain the problem (10+ characters)");
            try { await api.post(`/bookings/${dispute.id}/dispute`, { reason: reason.trim() }); toast.success("Report submitted. We'll be in touch."); setDispute(null); } catch (e) { toast.error(errMsg(e)); }
          }}>Submit report</button>
        </Modal>
      )}
    </div>
  );
}
