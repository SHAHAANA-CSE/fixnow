import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { distanceKm } from "../lib/geo";
import { getSocket } from "../lib/socket";
import { useAuth } from "../context/AuthContext";
import { useSocketEvent } from "../lib/useSocketEvent";
import { Booking } from "../types";
import MapView from "../components/MapView";
import { Spinner, StatusPill, StatusTimeline } from "../components/ui";

export default function Track() {
  const { id } = useParams();
  const { socketVer } = useAuth();
  const [b, setB] = useState<Booking | null>(null);
  const [missing, setMissing] = useState(false);
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => { api.get<Booking>(`/bookings/${id}`).then((r) => setB(r.data)).catch(() => setMissing(true)); }, [id]);

  // Join the booking's live room (re-join after reconnects / socket rebuilds)
  useEffect(() => {
    const s = getSocket();
    const join = () => s.emit("booking:join", id);
    if (s.connected) join();
    s.on("connect", join);
    return () => { s.off("connect", join); };
  }, [id, socketVer]);

  useSocketEvent<{ bookingId: string; lat: number; lng: number }>("location:update", (d) => { if (d.bookingId === id) setLoc({ lat: d.lat, lng: d.lng }); });
  useSocketEvent<Booking>("booking:update", (u) => { if (u.id === id) setB((cur) => (cur ? { ...cur, ...u } : u)); });

  if (missing) return <div className="container-x py-20 text-center"><h1 className="text-2xl font-bold">Booking not found</h1><Link to="/dashboard" className="btn mt-5">My bookings</Link></div>;
  if (!b) return <Spinner />;

  const pro = loc ?? (b.provider ? { lat: b.provider.lat, lng: b.provider.lng } : null);
  const km = pro ? distanceKm(pro.lat, pro.lng, b.lat, b.lng) : null;
  const eta = km !== null ? Math.max(1, Math.round((km / 25) * 60)) : null; // assumes ~25 km/h city speed

  return (
    <div className="container-x py-8">
      <Link to="/dashboard" className="text-sm text-muted">← My bookings</Link>
      <div className="mb-4 mt-3 flex flex-wrap items-center justify-between gap-2">
        <div><h1 className="text-2xl font-bold">Live tracking</h1><p className="text-sm text-muted">{b.issue} · {b.provider?.name}</p></div>
        <StatusPill status={b.status} />
      </div>
      <StatusTimeline status={b.status} />
      <div className="mt-5">
        <MapView
          center={pro ? [pro.lat, pro.lng] : [b.lat, b.lng]}
          height={420}
          markers={[
            { id: "you", lat: b.lat, lng: b.lng, color: "#12161F", label: "🏠", popup: "Your location" },
            ...(pro ? [{ id: "pro", lat: pro.lat, lng: pro.lng, color: b.trade === "ELECTRICIAN" ? "#FFB020" : "#3E7CB1", label: b.trade === "ELECTRICIAN" ? "⚡" : "🔧", popup: b.provider?.name }] : []),
          ]}
        />
      </div>
      <div className="mt-4 rounded-xl border border-line p-4 text-sm">
        {b.status === "ON_THE_WAY" ? (loc ? <>🚗 <b>{b.provider?.name}</b> is on the way - about <b>{eta} min</b> ({km?.toFixed(1)} km) away.</> : <>🚗 <b>{b.provider?.name}</b> is on the way. Waiting for their live location…</>)
          : b.status === "ACCEPTED" ? <>✅ Accepted. You'll see live movement here once {b.provider?.name} starts travelling. Currently ~{km?.toFixed(1)} km from you.</>
          : b.status === "COMPLETED" ? <>🎉 Job completed.</> : <>Status: {b.status}</>}
      </div>
      {b.provider && <Link to={`/chat/${b.provider.userId}`} className="btn btn-steel mt-4">Chat with {b.provider.name.split(" ")[0]}</Link>}
    </div>
  );
}
