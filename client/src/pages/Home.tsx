import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { getPosition } from "../lib/geo";
import { Provider, Trade } from "../types";
import SosModal from "../components/SosModal";

export default function Home() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [live, setLive] = useState<Provider[]>([]);
  const [sos, setSos] = useState<Trade | null>(null);

  useEffect(() => {
    getPosition().then((p) =>
      api.get<Provider[]>("/providers", { params: { lat: p.lat, lng: p.lng, available: "true", sort: "distance" } })
        .then((r) => setLive(r.data.slice(0, 4))).catch(() => {})
    );
  }, []);

  const openSos = () => {
    if (!user) { toast("Log in to send an SOS"); return nav("/login", { state: { from: "/" } }); }
    if (user.role !== "CUSTOMER") return toast.error("SOS is available for customer accounts");
    setSos("ELECTRICIAN");
  };

  return (
    <>
      <section className="bg-ink py-14 text-white">
        <div className="container-x grid items-center gap-10 md:grid-cols-[1.1fr_.9fr]">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/25 px-3 py-1.5 text-xs text-[#D9DEE8]">
              <span className="h-2 w-2 rounded-full bg-good" /> {live.length ? `${live.length}+ verified pros online near you` : "Verified pros, near you"}
            </div>
            <h1 className="max-w-[16ch] text-4xl font-bold leading-tight text-white sm:text-5xl">A wiring fault or a dead battery doesn't wait. Neither should you.</h1>
            <p className="mt-4 max-w-[46ch] text-[#C4CAD6]">FixNow connects you with background-verified electricians and mechanics in your neighbourhood. See who's nearby, check real ratings, and book in under a minute.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/find?trade=ELECTRICIAN" className="btn btn-volt">Find an Electrician</Link>
              <Link to="/find?trade=MECHANIC" className="btn btn-steel">Find a Mechanic</Link>
              <button onClick={openSos} className="btn btn-danger">🚨 Emergency SOS</button>
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-ink-soft p-4">
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">Nearest available pros</h4>
              <span className="flex items-center gap-1.5 text-xs text-[#9AE6B4]"><span className="h-2 w-2 animate-pulse rounded-full bg-[#37D67A]" />LIVE</span>
            </div>
            {live.length === 0 && <p className="py-6 text-center text-sm text-[#9AA2B2]">Loading nearby professionals…</p>}
            {live.map((p) => (
              <Link key={p.id} to={`/pro/${p.id}`} className="flex items-center gap-3 border-b border-white/10 py-2.5 last:border-0">
                <div className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${p.trade === "ELECTRICIAN" ? "bg-volt text-[#5C3D00]" : "bg-steel text-white"}`}>{p.name[0]}</div>
                <div className="min-w-0 flex-1"><b className="block text-sm text-white">{p.name}</b><span className="text-xs text-[#9AA2B2]">{p.trade === "ELECTRICIAN" ? "Electrician" : "Mechanic"} · {p.distanceKm} km</span></div>
                <span className="text-xs font-semibold text-[#9AE6B4]">~{Math.max(3, Math.round((p.distanceKm ?? 1) * 6))} min</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="py-14">
        <div className="container-x">
          <h2 className="mb-2 text-3xl font-bold">Two trades. One trusted platform.</h2>
          <p className="mb-8 max-w-[56ch] text-muted">Every professional is ID-verified by our team and rated by real customers.</p>
          <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3">
            {[
              ["01", "Electricians", "Wiring faults, short circuits, switchboards, inverters, fans and emergency call-outs.", "/find?trade=ELECTRICIAN", "Browse electricians"],
              ["02", "Mechanics", "Two and four-wheeler breakdowns, jump-starts, brakes, clutch and doorstep servicing.", "/find?trade=MECHANIC", "Browse mechanics"],
              ["03", "Emergency call-out", "Stuck right now? We alert the nearest available pro and escalate automatically.", "", "Send an SOS"],
            ].map(([n, t, d, to, cta]) => (
              <div key={n} className="bg-white p-6">
                <div className="mb-2 font-display text-2xl text-line">{n}</div>
                <h3 className="text-lg font-bold">{t}</h3>
                <p className="my-2 text-sm text-ink-soft">{d}</p>
                {to ? <Link to={to} className="btn btn-outline btn-sm">{cta}</Link> : <button onClick={openSos} className="btn btn-outline btn-sm">{cta}</button>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-panel py-14">
        <div className="container-x">
          <h2 className="mb-8 text-3xl font-bold">How FixNow works</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Search your area", "We use your location to surface pros nearby, ranked by distance and rating."],
              ["Compare & chat", "Check verified reviews, message the pro, or request a call back."],
              ["Book a slot", "Pick a time and describe the issue. The pro accepts from their dashboard."],
              ["Track, pay & rate", "Follow the job live on the map, pay with UPI, then leave a review."],
            ].map(([t, d], i) => (
              <div key={t} className="border-t-2 border-ink pt-3"><div className="text-xs text-muted">Step {i + 1}</div><h4 className="mt-1 font-bold">{t}</h4><p className="mt-1 text-sm text-ink-soft">{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-14">
        <div className="container-x flex flex-col items-start justify-between gap-4 rounded-xl bg-ink p-8 text-white sm:flex-row sm:items-center">
          <div><h2 className="text-2xl font-bold text-white">Are you an electrician or mechanic?</h2><p className="mt-1 text-[#C4CAD6]">Join FixNow, get verified, and receive job requests from customers around you.</p></div>
          <Link to="/register" className="btn btn-volt">Register as a pro</Link>
        </div>
      </section>
      {sos && <SosModal initialTrade={sos} onClose={() => setSos(null)} />}
    </>
  );
}
