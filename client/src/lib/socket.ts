import { io, Socket } from "socket.io-client";
import { API_URL, refreshAccessToken, tokens } from "./api";

let socket: Socket | null = null;
let retries = 0;

function create(): Socket {
  const s = io(API_URL, { auth: (cb) => cb({ token: tokens.access }) });
  s.on("connect", () => { retries = 0; });
  s.on("connect_error", async (e) => {
    if (e.message === "unauthorized" && retries++ < 2) {
      const t = await refreshAccessToken();
      if (t) s.connect();
    }
  });
  return s;
}

export function getSocket(): Socket {
  if (!socket) socket = create();
  return socket;
}

/** Drop the current connection and open a fresh one (after login/logout so the token matches). */
export function resetSocket(): Socket {
  socket?.disconnect();
  socket = create();
  return socket;
}
