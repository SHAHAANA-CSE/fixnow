import { FormEvent, useState } from "react";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { errMsg } from "../lib/api";
import { Me } from "../types";

export default function OtpForm({ userId, devOtp, onDone }: { userId: string; devOtp?: string; onDone: (u: Me) => void }) {
  const { verifyOtp, resendOtp } = useAuth();
  const [code, setCode] = useState("");
  const [shown, setShown] = useState(devOtp);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return toast.error("Enter the 6-digit code");
    setBusy(true);
    try {
      onDone(await verifyOtp(userId, code));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-muted">We sent a 6-digit code to your mobile number. It's valid for 10 minutes.</p>
      {shown && (
        <div className="rounded-md bg-[#FFF3D6] px-3 py-2 text-sm">
          Dev mode OTP: <b className="font-mono tracking-widest">{shown}</b>
        </div>
      )}
      <div>
        <label className="label">Verification code</label>
        <input className="input text-center text-lg tracking-[0.5em]" inputMode="numeric" maxLength={6} value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="••••••" autoFocus />
      </div>
      <button className="btn btn-volt w-full" disabled={busy}>{busy ? "Verifying…" : "Verify & continue"}</button>
      <button type="button" className="w-full text-sm font-semibold text-steel underline"
        onClick={async () => { try { setShown(await resendOtp(userId)); toast.success("New code sent"); } catch (e) { toast.error(errMsg(e)); } }}>
        Resend code
      </button>
    </form>
  );
}
