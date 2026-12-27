import { FormEvent, useState } from "react";
import toast from "react-hot-toast";
import { api, errMsg } from "../lib/api";
import { Modal } from "./ui";

export default function ReviewModal({ bookingId, proName, onClose, onDone }: { bookingId: string; proName: string; onClose: () => void; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rating) return toast.error("Choose a star rating");
    if (comment.trim().length < 4) return toast.error("Write a short review");
    setBusy(true);
    try {
      await api.post("/reviews", { bookingId, rating, comment: comment.trim() });
      toast.success("Thanks for your review!");
      onDone();
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Rate your service" onClose={onClose}>
      <p className="-mt-2 mb-4 text-sm text-muted">How was {proName}?</p>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex gap-1 text-3xl">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} onClick={() => setRating(n)} aria-label={`${n} stars`} className={n <= rating ? "text-volt" : "text-line"}>★</button>
          ))}
        </div>
        <textarea className="input" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How did the job go?" />
        <button className="btn btn-volt w-full" disabled={busy}>{busy ? "Submitting…" : "Submit review"}</button>
      </form>
    </Modal>
  );
}
