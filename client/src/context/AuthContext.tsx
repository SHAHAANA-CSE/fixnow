import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { AxiosError } from "axios";
import { api, tokens } from "../lib/api";
import { resetSocket } from "../lib/socket";
import { Me } from "../types";

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: "CUSTOMER" | "PROVIDER";
  provider?: {
    trade: "ELECTRICIAN" | "MECHANIC";
    skills: string[];
    pricePerVisit: number;
    area: string;
    lat: number;
    lng: number;
    yearsExp: number;
    bio: string;
  };
}

interface Ctx {
  user: Me | null;
  loading: boolean;
  socketVer: number;
  login: (email: string, password: string) => Promise<{ needsOtp?: { userId: string; devOtp?: string } }>;
  register: (p: RegisterPayload) => Promise<{ userId: string; devOtp?: string }>;
  verifyOtp: (userId: string, code: string) => Promise<Me>;
  resendOtp: (userId: string) => Promise<string | undefined>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<Ctx>(null as unknown as Ctx);
export const useAuth = () => useContext(AuthContext);

export const homeFor = (role?: string) => (role === "ADMIN" ? "/admin" : role === "PROVIDER" ? "/pro-dashboard" : "/dashboard");

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [socketVer, setSocketVer] = useState(0);

  const rebuildSocket = useCallback(() => {
    resetSocket();
    setSocketVer((v) => v + 1);
  }, []);

  const refreshMe = useCallback(async () => {
    const { data } = await api.get<Me>("/auth/me");
    setUser(data);
  }, []);

  useEffect(() => {
    (async () => {
      if (tokens.access || tokens.refresh) {
        try {
          await refreshMe();
          rebuildSocket();
        } catch {
          tokens.clear();
        }
      }
      setLoading(false);
    })();
    const onLogout = () => {
      tokens.clear();
      setUser(null);
      rebuildSocket();
    };
    window.addEventListener("fn:logout", onLogout);
    return () => window.removeEventListener("fn:logout", onLogout);
  }, [refreshMe, rebuildSocket]);

  const finishAuth = (d: { accessToken: string; refreshToken: string; user: Me }) => {
    tokens.set(d.accessToken, d.refreshToken);
    setUser(d.user);
    rebuildSocket();
    return d.user;
  };

  const login: Ctx["login"] = async (email, password) => {
    try {
      const { data } = await api.post("/auth/login", { email, password });
      finishAuth(data);
      return {};
    } catch (e) {
      const err = e as AxiosError<{ code?: string; userId?: string; devOtp?: string }>;
      if (err.response?.data?.code === "OTP_REQUIRED") {
        return { needsOtp: { userId: err.response.data.userId!, devOtp: err.response.data.devOtp } };
      }
      throw e;
    }
  };

  const register: Ctx["register"] = async (p) => (await api.post("/auth/register", p)).data;
  const verifyOtp: Ctx["verifyOtp"] = async (userId, code) => finishAuth((await api.post("/auth/verify-otp", { userId, code })).data);
  const resendOtp: Ctx["resendOtp"] = async (userId) => (await api.post("/auth/resend-otp", { userId })).data.devOtp;

  const logout = async () => {
    try {
      await api.post("/auth/logout", { refreshToken: tokens.refresh });
    } catch {
      /* ignore */
    }
    tokens.clear();
    setUser(null);
    rebuildSocket();
  };

  return (
    <AuthContext.Provider value={{ user, loading, socketVer, login, register, verifyOtp, resendOtp, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}
