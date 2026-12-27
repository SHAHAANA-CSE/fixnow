import { ReactNode } from "react";
import { Availability, BookingStatus, Trade } from "../types";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-ink/55 sm:items-center sm:p-5" onClick={onClose}>
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-6 sm:max-w-md sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-xl font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="h-8 w-8 shrink-0 rounded-full bg-panel text-muted">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Stars = ({ value }: { value: number }) => (
  <span className="text-[#C27F00] tracking-widest" aria-label={`${value} out of 5`}>
    {"★".repeat(Math.round(value))}
    <span className="text-line">{"★".repeat(5 - Math.round(value))}</span>
  </span>
);

export const initials = (name: string) => name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

export const Avatar = ({ name, trade, size = 48 }: { name: string; trade: Trade; size?: number }) => (
  <div
    style={{ width: size, height: size, fontSize: size * 0.36 }}
    className={`flex shrink-0 items-center justify-center rounded-full font-display font-bold ${trade === "ELECTRICIAN" ? "bg-volt text-[#5C3D00]" : "bg-steel text-white"}`}
  >
    {initials(name)}
  </div>
);

const availStyle: Record<Availability, [string, string]> = {
  ONLINE: ["bg-good", "Available now"],
  BUSY: ["bg-warn", "On a job"],
  OFFLINE: ["bg-muted", "Offline"],
};
export const AvailDot = ({ value }: { value: Availability }) => (
  <span className="inline-flex items-center gap-1.5 text-xs text-muted">
    <span className={`h-2 w-2 rounded-full ${availStyle[value][0]}`} />
    {availStyle[value][1]}
  </span>
);

const statusStyle: Record<BookingStatus, string> = {
  REQUESTED: "bg-[#FFF3D6] text-warn",
  ACCEPTED: "bg-[#DFF5E8] text-good",
  ON_THE_WAY: "bg-[#E3EEFA] text-[#0F324A]",
  COMPLETED: "bg-panel text-ink-soft",
  REJECTED: "bg-[#FBE1E4] text-bad",
  CANCELLED: "bg-[#FBE1E4] text-bad",
};
export const statusLabel: Record<BookingStatus, string> = {
  REQUESTED: "Requested",
  ACCEPTED: "Accepted",
  ON_THE_WAY: "On the way",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};
export const StatusPill = ({ status }: { status: BookingStatus }) => (
  <span className={`pill ${statusStyle[status]}`}>{statusLabel[status]}</span>
);

const steps: BookingStatus[] = ["REQUESTED", "ACCEPTED", "ON_THE_WAY", "COMPLETED"];
export function StatusTimeline({ status }: { status: BookingStatus }) {
  const idx = steps.indexOf(status);
  if (idx < 0) return null;
  return (
    <div className="mt-3 w-full">
      <div className="flex gap-1">
        {steps.map((s, i) => (
          <div key={s} className={`h-1 flex-1 rounded ${i <= idx ? "bg-good" : "bg-line"}`} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        {steps.map((s) => <span key={s}>{statusLabel[s]}</span>)}
      </div>
    </div>
  );
}

export const Spinner = () => (
  <div className="flex justify-center py-16"><div className="h-8 w-8 animate-spin rounded-full border-4 border-line border-t-ink" /></div>
);

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="rounded-xl border-[1.5px] border-dashed border-line p-10 text-center text-sm text-muted">{children}</div>
);

export const tradeLabel = (t: Trade) => (t === "ELECTRICIAN" ? "Electrician" : "Mechanic");
export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
