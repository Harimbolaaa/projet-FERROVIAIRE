import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import api from "../api";
import { useToast } from "../ToastContext";
import { connectWs } from "./realtime";

export function useStaffRealtime() {
  const toast = useToast();
  const location = useLocation();
  const pathRef = useRef(location.pathname);
  const [badges, setBadges] = useState({ nouvelles_reservations: 0, messages_non_lus: 0 });
  const [lastEvent, setLastEvent] = useState(null);

  useEffect(() => {
    pathRef.current = location.pathname;
  }, [location.pathname]);

  const reloadBadges = useCallback(async () => {
    try {
      const r = await api.get("/messages/badges");
      if (r.data) setBadges(r.data);
    } catch {
      // Silencieux si déconnecté
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      reloadBadges();
    }, 0);
    return () => clearTimeout(t);
  }, [reloadBadges]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return undefined;
    return connectWs({
      token,
      onEvent: (event, payload) => {
        if (event === "badges:update" && payload) {
          setBadges({
            nouvelles_reservations: Number(payload.nouvelles_reservations) || 0,
            messages_non_lus: Number(payload.messages_non_lus) || 0,
          });
          return;
        }
        setLastEvent({ event, payload, ts: Date.now() });
        if (
          event === "message:new" &&
          payload?.message?.sender_type === "client" &&
          !pathRef.current.endsWith("/messages")
        ) {
          toast?.info(
            `Message reçu de ${payload.message.sender_name}${payload.message.sujet ? ` (${payload.message.sujet})` : ""}`,
            { titre: "Nouveau message client" }
          );
        }
      },
    });
  }, [toast]);

  return { badges, lastEvent, reloadBadges };
}
