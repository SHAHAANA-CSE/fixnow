import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { Provider } from "../types";
import BookingModal from "./BookingModal";
import { AvailDot, Avatar, tradeLabel } from "./ui";

export default function ProviderCard({ p }: { p: Provider }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const [booking, setBooking] = useState(false);

  const book = () => {
    if (!user) { toast("Please log in to book a service"); return nav("/login", { state: { from: "/find" } }); }
    if (user.role !== "CUSTOMER") return toast.error("Only customer accounts can book services");
    setBooking(true);
  };

  return (
    <div className="card flex flex-col gap-3">
      <div className="flex gap-3">
        <Avatar name={p.name} trade={p.trade} size={52} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold">{p.name}</h3>
            {p.verified && <span className="text-xs font-bold text-good">✓ Verified</span>}
          </div>
          <div className="text-xs text-muted">{tradeLabel(p.trade)} · {p.area}{p.distanceKm !== undefined && ` · ${p.distanceKm} km away`}</div>
          <div className="text-sm font-bold">★ {p.ratingAvg || "New"} <span className="font-normal text-muted">({p.ratingCount} reviews)</span></div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {p.skills.map((s) => <span key={s} className="rounded-md border border-line bg-panel px-2 py-0.5 text-xs">{s}</span>)}
      </div>
      <AvailDot value={p.availability} />
      <div className="mt-auto flex items-center justify-between gap-2">
        <div className="font-display font-bold">₹{p.pricePerVisit}<span className="font-body text-xs font-normal text-muted">/visit</span></div>
        <div className="flex gap-2">
          <Link to={`/pro/${p.id}`} className="btn btn-outline btn-sm">View Profile</Link>
          <button className="btn btn-volt btn-sm" onClick={book} disabled={p.availability === "OFFLINE"}>Book</button>
        </div>
      </div>
      {booking && <BookingModal provider={p} onClose={() => setBooking(false)} />}
    </div>
  );
}
