import { FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { homeFor, useAuth } from "../context/AuthContext";
import { errMsg } from "../lib/api";
import { Me } from "../types";
import OtpForm from "../components/OtpForm";

const DEMO = [
  ["Customer", "customer@fixnow.dev", "Password@123"],
  ["Provider", "ramesh@fixnow.dev", "Password@123"],
  ["Admin", "admin@fixnow.dev", "Admin@123"],
];

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [otp, setOtp] = useState<{ userId: string; devOtp?: string } | null>(null);

  const done = (u: Me) => { toast.success(`Welcome back, ${u.name.split(" ")[0]}!`); nav(from && u.role !== "ADMIN" ? from : homeFor(u.role), { replace: true }); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast.error("Enter a valid email");
    if (!password) return toast.error("Enter your password");
    setBusy(true);
    try {
      const r = await login(email.trim(), password);
      if (r.needsOtp) { setOtp(r.needsOtp); toast("Verify your phone to continue"); }
      else nav(from ?? "/", { replace: true });
    } catch (err) {
      toast.error(errMsg(err));
    } finally { setBusy(false); }
  };

  return (
    <div className="container-x flex justify-center py-12">
      <div className="w-full max-w-md rounded-2xl border border-line p-7">
        <h1 className="text-2xl font-bold">{otp ? "Verify your phone" : "Welcome back"}</h1>
        <p className="mb-5 mt-1 text-sm text-muted">{otp ? "One more step to secure your account." : "Log in to book services or manage your requests."}</p>
        {otp ? <OtpForm userId={otp.userId} devOtp={otp.devOtp} onDone={done} /> : (
          <form onSubmit={submit} className="space-y-4">
            <div><label className="label">Email</label><input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" /></div>
            <div><label className="label">Password</label><input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" /></div>
            <button className="btn btn-volt w-full" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
            <p className="text-center text-sm text-muted">New here? <Link to="/register" className="font-semibold text-steel underline">Create an account</Link></p>
            {import.meta.env.DEV && (
              <div className="rounded-md bg-panel p-3 text-xs">
                <div className="mb-1 font-semibold">Demo accounts (after seeding)</div>
                {DEMO.map(([r, e, p]) => <button type="button" key={r} className="mr-2 mt-1 rounded border border-line bg-white px-2 py-1" onClick={() => { setEmail(e); setPassword(p); }}>{r}</button>)}
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
