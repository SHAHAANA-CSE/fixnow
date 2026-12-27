import { Link, Outlet, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Find from "./pages/Find";
import ProviderPage from "./pages/ProviderPage";
import Login from "./pages/Login";
import Register from "./pages/Register";
import CustomerDashboard from "./pages/CustomerDashboard";
import ProDashboard from "./pages/ProDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import Chat from "./pages/Chat";
import Track from "./pages/Track";

function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1"><Outlet /></main>
      <footer className="bg-ink py-8 text-sm text-[#9AA2B2]">
        <div className="container-x flex flex-wrap items-center justify-between gap-3">
          <span className="font-display font-bold text-white">⚡ FixNow</span>
          <span>© 2026 FixNow · Verified electricians & mechanics, near you.</span>
        </div>
      </footer>
    </div>
  );
}

const NotFound = () => (
  <div className="container-x py-20 text-center">
    <h1 className="text-3xl font-bold">Page not found</h1>
    <Link to="/" className="btn mt-6">Back home</Link>
  </div>
);

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/find" element={<Find />} />
        <Route path="/pro/:id" element={<ProviderPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<ProtectedRoute roles={["CUSTOMER"]}><CustomerDashboard /></ProtectedRoute>} />
        <Route path="/pro-dashboard" element={<ProtectedRoute roles={["PROVIDER"]}><ProDashboard /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute roles={["ADMIN"]}><AdminDashboard /></ProtectedRoute>} />
        <Route path="/chat" element={<ProtectedRoute roles={["CUSTOMER", "PROVIDER"]}><Chat /></ProtectedRoute>} />
        <Route path="/chat/:userId" element={<ProtectedRoute roles={["CUSTOMER", "PROVIDER"]}><Chat /></ProtectedRoute>} />
        <Route path="/track/:id" element={<ProtectedRoute roles={["CUSTOMER"]}><Track /></ProtectedRoute>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
