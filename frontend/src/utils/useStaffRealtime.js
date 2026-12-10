import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import api from "../api";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import { connectWs } from "./realtime";

const CANAL_LABELS = {
  caissier: "Admin ↔ Caissier",
  marchandise: "Admin ↔ Marchandise",
  groupe: "Groupe (Caissier & Marchandise)",
};

export function useStaffRealtime() {
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const pathRef = useRef(location.pathname);
  const userIdRef = useRef(user?.id);

  const [badges, setBadges] = useState({
    nouvelles_reservations: 0,
    messages_non_lus: 0,
    internes_non_lus: 0,
    canaux: { caissier: 0, marchandise: 0, groupe: 0 },
  });
  const [lastEvent, setLastEvent] = useState(null);

  useEffect(() => {
    pathRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    userIdRef.current = user?.id;
  }, [user?.id]);

  const reloadBadges = useCallback(async () => {
    try {
      const r = await api.get("/messages/badges");
      if (r.data) {
        setBadges({
          nouvelles_reservations: Number(r.data.nouvelles_reservations) || 0,
          messages_non_lus: Number(r.data.messages_non_lus) || 0,
          internes_non_lus: Number(r.data.internes_non_lus) || 0,
          canaux: r.data.canaux || { caissier: 0, marchandise: 0, groupe: 0 },
        });
      }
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
            internes_non_lus: Number(payload.internes_non_lus) || 0,
            canaux: payload.canaux || { caissier: 0, marchandise: 0, groupe: 0 },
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
        } else if (
          event === "internal:message:new" &&
          payload?.message &&
          Number(payload.message.sender_id) !== Number(userIdRef.current) &&
          !pathRef.current.endsWith("/messages")
        ) {
          const canalLabel = CANAL_LABELS[payload.canal] || "Messagerie interne";
          toast?.info(
            `${payload.message.sender_name} (${canalLabel})${payload.message.sujet ? ` · ${payload.message.sujet}` : ""}`,
            { titre: "Nouveau message équipe" }
          );
        }
      },
    });
  }, [toast]);

  return { badges, lastEvent, reloadBadges };
}
