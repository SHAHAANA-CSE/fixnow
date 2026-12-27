import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

export const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
export const api = axios.create({ baseURL: `${API_URL}/api` });

const A = "fn_access";
const R = "fn_refresh";
export const tokens = {
  get access() { return localStorage.getItem(A); },
  get refresh() { return localStorage.getItem(R); },
  set(access: string, refresh: string) { localStorage.setItem(A, access); localStorage.setItem(R, refresh); },
  clear() { localStorage.removeItem(A); localStorage.removeItem(R); },
};

api.interceptors.request.use((cfg) => {
  const t = tokens.access;
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

let refreshing: Promise<string | null> | null = null;
/** Single-flight refresh so parallel 401s don't burn the same refresh token twice. */
export function refreshAccessToken(): Promise<string | null> {
  if (!refreshing) {
    const rt = tokens.refresh;
    refreshing = rt
      ? axios
          .post(`${API_URL}/api/auth/refresh`, { refreshToken: rt })
          .then((r) => {
            tokens.set(r.data.accessToken, r.data.refreshToken);
            return r.data.accessToken as string;
          })
          .catch(() => {
            tokens.clear();
            return null;
          })
          .finally(() => {
            refreshing = null;
          })
      : Promise.resolve(null);
  }
  return refreshing;
}

api.interceptors.response.use(
  (r) => r,
  async (err: AxiosError) => {
    const cfg = err.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (err.response?.status === 401 && cfg && !cfg._retry && tokens.refresh) {
      cfg._retry = true;
      const t = await refreshAccessToken();
      if (t) {
        cfg.headers.Authorization = `Bearer ${t}`;
        return api(cfg);
      }
      window.dispatchEvent(new Event("fn:logout"));
    }
    return Promise.reject(err);
  }
);

export const errMsg = (e: unknown): string =>
  (e as AxiosError<{ error?: string }>)?.response?.data?.error ?? (e as Error)?.message ?? "Something went wrong";
