import { FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { api, errMsg } from "../lib/api";
import { getPosition } from "../lib/geo";
import { Provider } from "../types";
import { Modal, tradeLabel } from "./ui";

const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export default function BookingModal({ provider, onClose }: { provider: Provider; onClose: () => void }) {
  const nav = useNavigate();
  const [issue, setIssue] = useState("");
  const [address, setAddress] = useState("");
  const [when, setWhen] = useState(toLocalInput(new Date(Date.now() + 60 * 60 * 1000)));
  const [urgent, setUrgent] = useState(false);
  const [pos, setPos] = useState({ lat: provider.lat, lng: provider.lng });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPosition().then((p) => p.gps && setPos({ lat: p.lat, lng: p.lng }));
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (issue.trim().length < 4) return toast.error("Describe the issue");
    if (address.trim().length < 4) return toast.error("Enter your address");
    if (!when || new Date(when).getTime() < Date.now() - 300000) return toast.error("Pick a time in the future");
    setBusy(true);
    try {
      await api.post("/bookings", {
        providerId: provider.id, issue: issue.trim(), address: address.trim(),
        lat: pos.lat, lng: pos.lng, scheduledAt: new Date(when).toISOString(), urgent,
      });
      toast.success(`Request sent to ${provider.name}`);
      onClose();
      nav("/dashboard");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Book service" onClose={onClose}>
      <p className="-mt-2 mb-4 text-sm text-muted">{provider.name} · {tradeLabel(provider.trade)} · ₹{provider.pricePerVisit}/visit</p>
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">What's the issue?</label>
          <textarea className="input" rows={3} value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="e.g. Switchboard sparking in the kitchen" /></div>
        <div><label className="label">Date & time</label>
          <input type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} /></div>
        <div><label className="label">Service address</label>
          <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Flat, street, area" /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} /> Urgent - needed as soon as possible</label>
        <button className="btn btn-volt w-full" disabled={busy}>{busy ? "Sending…" : "Send booking request"}</button>
      </form>
    </Modal>
  );
}
