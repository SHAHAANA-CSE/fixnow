import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { homeFor, useAuth } from "../context/AuthContext";
import { errMsg } from "../lib/api";
import { DEFAULT_COORDS, getPosition } from "../lib/geo";
import { Me, Trade } from "../types";
import OtpForm from "../components/OtpForm";

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [role, setRole] = useState<"CUSTOMER" | "PROVIDER">("CUSTOMER");
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "" });
  const [pro, setPro] = useState({ trade: "ELECTRICIAN" as Trade, skills: "", price: "300", area: "", years: "1", bio: "", ...DEFAULT_COORDS });
  const [gps, setGps] = useState(false);
  const [busy, setBusy] = useState(false);
  const [otp, setOtp] = useState<{ userId: string; devOtp?: string } | null>(null);

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const setP = (k: keyof typeof pro) => (e: { target: { value: string } }) => setPro({ ...pro, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (f.name.trim().length < 2) return toast.error("Enter your name");
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return toast.error("Enter a valid email");
    if (!/^[6-9]\d{9}$/.test(f.phone)) return toast.error("Enter a valid 10-digit mobile number");
    if (f.password.length < 6) return toast.error("Password must be at least 6 characters");
    const skills = pro.skills.split(",").map((s) => s.trim()).filter(Boolean);
    if (role === "PROVIDER") {
      if (!skills.length) return toast.error("Add at least one skill");
      if (pro.area.trim().length < 2) return toast.error("Enter your service area");
      if (!(Number(pro.price) >= 50)) return toast.error("Enter a valid price (min ₹50)");
    }
    setBusy(true);
    try {
      const r = await register({
        name: f.name.trim(), email: f.email.trim(), phone: f.phone, password: f.password, role,
        provider: role === "PROVIDER" ? {
          trade: pro.trade, skills, pricePerVisit: Math.round(Number(pro.price)), area: pro.area.trim(),
          lat: pro.lat, lng: pro.lng, yearsExp: Math.round(Number(pro.years) || 0), bio: pro.bio.trim(),
        } : undefined,
      });
      setOtp(r);
      toast.success("Account created - verify your phone");
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  const done = (u: Me) => {
    toast.success(u.role === "PROVIDER" ? "Welcome! Upload your ID so we can verify you." : `Welcome to FixNow, ${u.name.split(" ")[0]}!`);
    nav(homeFor(u.role), { replace: true });
  };

  const tab = (r: typeof role) => `flex-1 rounded-md border-[1.5px] px-3 py-2.5 text-sm font-semibold ${role === r ? "border-ink bg-panel" : "border-line text-muted"}`;

  return (
    <div className="container-x flex justify-center py-12">
      <div className="w-full max-w-md rounded-2xl border border-line p-7">
        <h1 className="text-2xl font-bold">{otp ? "Verify your phone" : "Create your account"}</h1>
        <p className="mb-5 mt-1 text-sm text-muted">{otp ? "Enter the code we sent you." : "Join FixNow as a customer or a service professional."}</p>
        {otp ? <OtpForm userId={otp.userId} devOtp={otp.devOtp} onDone={done} /> : (
          <form onSubmit={submit} className="space-y-4">
            <div className="flex gap-2">
              <button type="button" className={tab("CUSTOMER")} onClick={() => setRole("CUSTOMER")}>I need a service</button>
              <button type="button" className={tab("PROVIDER")} onClick={() => setRole("PROVIDER")}>I'm a professional</button>
            </div>
            <div><label className="label">Full name</label><input className="input" value={f.name} onChange={set("name")} /></div>
            <div><label className="label">Email</label><input type="email" className="input" value={f.email} onChange={set("email")} autoComplete="email" /></div>
            <div><label className="label">Mobile number</label><input className="input" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, "") })} placeholder="10-digit number" /></div>
            <div><label className="label">Password</label><input type="password" className="input" value={f.password} onChange={set("password")} placeholder="Minimum 6 characters" autoComplete="new-password" /></div>

            {role === "PROVIDER" && (
              <div className="space-y-4 rounded-xl bg-panel p-4">
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="label">Trade</label><select className="input" value={pro.trade} onChange={setP("trade")}><option value="ELECTRICIAN">Electrician</option><option value="MECHANIC">Mechanic</option></select></div>
                  <div><label className="label">Price / visit (₹)</label><input className="input" inputMode="numeric" value={pro.price} onChange={setP("price")} /></div>
                </div>
                <div><label className="label">Skills (comma separated)</label><input className="input" value={pro.skills} onChange={setP("skills")} placeholder="Wiring, Switchboard repair" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="label">Service area</label><input className="input" value={pro.area} onChange={setP("area")} placeholder="e.g. HSR Layout" /></div>
                  <div><label className="label">Years of experience</label><input className="input" inputMode="numeric" value={pro.years} onChange={setP("years")} /></div>
                </div>
                <div><label className="label">Short bio (optional)</label><textarea className="input" rows={2} value={pro.bio} onChange={setP("bio")} /></div>
                <button type="button" className="btn btn-outline btn-sm" onClick={async () => { const p = await getPosition(); setPro((s) => ({ ...s, lat: p.lat, lng: p.lng })); setGps(p.gps); toast(p.gps ? "Location captured" : "Couldn't read GPS - using Bengaluru centre"); }}>
                  📍 {gps ? "Location set" : "Use my current location"}
                </button>
              </div>
            )}
            <button className="btn btn-volt w-full" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
            <p className="text-center text-sm text-muted">Already registered? <Link to="/login" className="font-semibold text-steel underline">Log in</Link></p>
          </form>
        )}
      </div>
    </div>
  );
}
