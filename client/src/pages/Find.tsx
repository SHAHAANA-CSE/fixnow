import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { api, errMsg } from "../lib/api";
import { Coords, getPosition } from "../lib/geo";
import { useSocketEvent } from "../lib/useSocketEvent";
import { Availability, Provider, Trade } from "../types";
import ProviderCard from "../components/ProviderCard";
import MapView from "../components/MapView";
import { Empty, Spinner, tradeLabel } from "../components/ui";

export default function Find() {
  const [params, setParams] = useSearchParams();
  const trade = (params.get("trade") ?? "") as Trade | "";
  const [q, setQ] = useState("");
  const [available, setAvailable] = useState(false);
  const [sort, setSort] = useState("distance");
  const [radius, setRadius] = useState(25);
  const [view, setView] = useState<"list" | "map">("list");
  const [pos, setPos] = useState<Coords | null>(null);
  const [list, setList] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { getPosition().then(setPos); }, []);

  useEffect(() => {
    if (!pos) return;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await api.get<Provider[]>("/providers", {
          params: { lat: pos.lat, lng: pos.lng, radius, trade: trade || undefined, q: q.trim() || undefined, available: available ? "true" : undefined, sort },
        });
        setList(data);
      } catch (e) {
        toast.error(errMsg(e));
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [pos, radius, trade, q, available, sort]);

  // Live availability changes pushed from providers
  useSocketEvent<{ id: string; availability: Availability }>("provider:availability", ({ id, availability }) =>
    setList((l) => l.map((p) => (p.id === id ? { ...p, availability } : p)))
  );

  const setTrade = (t: string) => { const n = new URLSearchParams(params); t ? n.set("trade", t) : n.delete("trade"); setParams(n, { replace: true }); };
  const chip = (active: boolean) => `rounded-full border-[1.5px] px-4 py-2 text-sm font-semibold ${active ? "border-ink bg-panel text-ink" : "border-line text-muted"}`;

  return (
    <div className="container-x py-6">
      <h1 className="mb-4 text-2xl font-bold">Find a professional near you</h1>
      <div className="flex flex-wrap gap-2">
        <input className="input min-w-[220px] flex-1" placeholder="Search by name, skill or area - e.g. 'wiring', 'HSR Layout'" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="distance">Nearest</option><option value="rating">Top rated</option><option value="price">Lowest price</option>
        </select>
        <select className="input w-auto" value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
          {[5, 10, 25, 50].map((r) => <option key={r} value={r}>Within {r} km</option>)}
        </select>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button className={chip(!trade)} onClick={() => setTrade("")}>All</button>
        <button className={chip(trade === "ELECTRICIAN")} onClick={() => setTrade("ELECTRICIAN")}>Electricians</button>
        <button className={chip(trade === "MECHANIC")} onClick={() => setTrade("MECHANIC")}>Mechanics</button>
        <button className={chip(available)} onClick={() => setAvailable((a) => !a)}>Available now</button>
        <div className="ml-auto flex overflow-hidden rounded-md border-[1.5px] border-ink text-sm font-semibold">
          <button className={`px-3 py-1.5 ${view === "list" ? "bg-ink text-white" : ""}`} onClick={() => setView("list")}>List</button>
          <button className={`px-3 py-1.5 ${view === "map" ? "bg-ink text-white" : ""}`} onClick={() => setView("map")}>Map</button>
        </div>
      </div>

      {pos && !pos.gps && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md bg-[#FFF3D6] px-3 py-2 text-sm">
          Showing results near Koramangala, Bengaluru (location unavailable).
          <button className="font-semibold underline" onClick={() => getPosition().then(setPos)}>Use my location</button>
        </div>
      )}

      <div className="mt-4 text-sm text-muted">{loading ? "Searching…" : `${list.length} professional${list.length === 1 ? "" : "s"} found`}</div>

      {loading ? <Spinner /> : list.length === 0 ? (
        <div className="mt-3"><Empty>No professionals match. Try a larger radius or clear the filters.</Empty></div>
      ) : view === "list" ? (
        <div className="mt-3 grid gap-4 md:grid-cols-2">{list.map((p) => <ProviderCard key={p.id} p={p} />)}</div>
      ) : (
        <div className="mt-3">
          <MapView
            center={[pos!.lat, pos!.lng]}
            markers={[
              { id: "me", lat: pos!.lat, lng: pos!.lng, color: "#12161F", label: "📍", popup: "You are here" },
              ...list.map((p) => ({
                id: p.id, lat: p.lat, lng: p.lng, color: p.trade === "ELECTRICIAN" ? "#FFB020" : "#3E7CB1", label: p.trade === "ELECTRICIAN" ? "⚡" : "🔧",
                popup: (<div><b>{p.name}</b><br />{tradeLabel(p.trade)} · ★ {p.ratingAvg || "New"}<br />₹{p.pricePerVisit}/visit<br /><Link to={`/pro/${p.id}`} className="font-semibold text-steel">View profile →</Link></div>),
              })),
            ]}
          />
        </div>
      )}
    </div>
  );
}
