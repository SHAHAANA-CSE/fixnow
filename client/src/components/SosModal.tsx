import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { api, errMsg } from "../lib/api";
import { getPosition } from "../lib/geo";
import { Trade } from "../types";
import { Modal } from "./ui";

export default function SosModal({ initialTrade, onClose }: { initialTrade?: Trade; onClose: () => void }) {
  const nav = useNavigate();
  const [trade, setTrade] = useState<Trade>(initialTrade ?? "ELECTRICIAN");
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (issue.trim().length < 4) return toast.error("Tell us what happened");
    setBusy(true);
    try {
      const pos = await getPosition();
      await api.post("/bookings/sos", { trade, issue: issue.trim(), lat: pos.lat, lng: pos.lng, address: pos.gps ? "Shared live location" : "Default location (GPS unavailable)" });
      toast.success("SOS sent - finding the nearest pro…");
      onClose();
      nav("/dashboard");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="🚨 Emergency SOS" onClose={onClose}>
      <p className="-mt-2 mb-4 text-sm text-muted">We'll alert the nearest available pro. If they don't respond in 45 seconds, the next nearest is notified automatically.</p>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex gap-2">
          {(["ELECTRICIAN", "MECHANIC"] as Trade[]).map((t) => (
            <button type="button" key={t} onClick={() => setTrade(t)}
              className={`flex-1 rounded-md border-[1.5px] px-3 py-2.5 text-sm font-semibold ${trade === t ? "border-ink bg-panel" : "border-line text-muted"}`}>
              {t === "ELECTRICIAN" ? "⚡ Electrician" : "🔧 Mechanic"}
            </button>
          ))}
        </div>
        <textarea className="input" rows={3} value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="What happened? e.g. Power tripped, burning smell from board" />
        <button className="btn btn-danger w-full" disabled={busy}>{busy ? "Alerting pros…" : "Send SOS now"}</button>
      </form>
    </Modal>
  );
}
