import { useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import { getSocket } from "./socket";

/** Subscribe to a Socket.IO event for the lifetime of a component. */
export function useSocketEvent<T = any>(event: string, handler: (data: T) => void) {
  const { socketVer } = useAuth();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const s = getSocket();
    const fn = (d: T) => ref.current(d);
    s.on(event, fn);
    return () => {
      s.off(event, fn);
    };
  }, [event, socketVer]);
}
