import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { homeFor, useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const cls = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-3 py-2 text-sm font-semibold ${isActive ? "bg-panel text-ink" : "text-muted hover:text-ink"}`;
  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-[1500] border-b border-line bg-white">
      <div className="container-x flex items-center justify-between gap-3 py-3">
        <Link to="/" className="font-display text-xl font-bold" onClick={close}><span className="text-volt">⚡</span> FixNow</Link>

        <nav className={`${open ? "flex" : "hidden"} absolute left-0 right-0 top-full flex-col gap-1 border-b border-line bg-white p-3 md:static md:flex md:flex-row md:border-0 md:bg-transparent md:p-0`}>
          <NavLink to="/" end className={cls} onClick={close}>Home</NavLink>
          <NavLink to="/find" className={cls} onClick={close}>Find Help</NavLink>
          {user && user.role !== "ADMIN" && <NavLink to="/chat" className={cls} onClick={close}>Messages</NavLink>}
          {user && <NavLink to={homeFor(user.role)} className={cls} onClick={close}>
            {user.role === "CUSTOMER" ? "My Bookings" : user.role === "PROVIDER" ? "Pro Dashboard" : "Admin"}
          </NavLink>}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <span className="hidden text-sm text-muted sm:inline">Hi, {user.name.split(" ")[0]}</span>
              <button className="btn btn-outline btn-sm" onClick={async () => { await logout(); nav("/"); }}>Log out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline btn-sm">Log in</Link>
              <Link to="/register" className="btn btn-volt btn-sm">Sign up</Link>
            </>
          )}
          <button className="rounded-md border border-line px-2.5 py-1.5 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu">☰</button>
        </div>
      </div>
    </header>
  );
}
