import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../api";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import { connectWs } from "./realtime";

const CANAL_LABELS = {
  caissier: "Caissier",
  marchandise: "Marchandise",
  groupe: "Groupe : Caissier & Marchandise",
};

function getMessagesRouteForRole(role, canal) {
  const base =
    role === "admin"
      ? "/admin/messages"
      : role === "marchandise"
        ? "/marchandise/messages"
        : "/caissier/messages";
  return canal ? `${base}?tab=${encodeURIComponent(canal)}` : base;
}

function formatExcerpt(text, maxLen = 130) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1) + "…";
}

function playNotificationTone() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.29);
    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Ignore si l'audio est bloqué par le navigateur
  }
}

export function useStaffRealtime() {
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const pathRef = useRef(location.pathname);
  const searchRef = useRef(location.search);
  const userIdRef = useRef(user?.id);
  const roleRef = useRef(user?.role);
  const activeCanalRef = useRef(null);
  const notifiedIdsRef = useRef(new Set());

  const [badges, setBadges] = useState({
    nouvelles_reservations: 0,
    messages_non_lus: 0,
    internes_non_lus: 0,
    canaux: { caissier: 0, marchandise: 0, groupe: 0 },
    latest_groupe: null,
  });
  const [lastEvent, setLastEvent] = useState(null);

  useEffect(() => {
    pathRef.current = location.pathname;
    searchRef.current = location.search;
  }, [location.pathname, location.search]);

  useEffect(() => {
    userIdRef.current = user?.id;
    roleRef.current = user?.role;
    notifiedIdsRef.current.clear();
  }, [user?.id, user?.role]);

  const setActiveMessageCanal = useCallback((canal) => {
    activeCanalRef.current = canal || null;
  }, []);

  const isCurrentlyViewingCanal = useCallback((canal) => {
    if (!pathRef.current.endsWith("/messages")) return false;
    if (activeCanalRef.current) {
      return activeCanalRef.current === canal;
    }
    const tab = new URLSearchParams(searchRef.current).get("tab");
    return tab === canal;
  }, []);

  const notifyInternalMessage = useCallback(
    (canal, msg, unreadInCanal = 0) => {
      if (!msg || !msg.id) return;
      if (Number(msg.sender_id) === Number(userIdRef.current)) return;
      if (isCurrentlyViewingCanal(canal)) return;
      if (notifiedIdsRef.current.has(msg.id)) return;

      notifiedIdsRef.current.add(msg.id);
      if (notifiedIdsRef.current.size > 100) {
        const first = notifiedIdsRef.current.values().next().value;
        notifiedIdsRef.current.delete(first);
      }

      const excerpt = formatExcerpt(msg.contenu);
      const isGroupe = canal === "groupe";
      const isFromAdmin = msg.sender_role === "admin";
      const canalLabel = CANAL_LABELS[canal] || "Messagerie interne";
      const titre = isGroupe
        ? isFromAdmin
          ? "Message de l'Admin · Groupe : Caissier & Marchandise"
          : "Nouveau message · Groupe : Caissier & Marchandise"
        : `Nouveau message · ${canalLabel}`;

      const suffix = unreadInCanal > 1 ? ` (${unreadInCanal} non lus)` : "";
      const sujetPart = msg.sujet ? ` [${msg.sujet}]` : "";
      const body = excerpt
        ? `${msg.sender_name}${sujetPart} : ${excerpt}${suffix}`
        : `${msg.sender_name}${sujetPart} a envoyé un message${suffix}`;

      const targetCanal =
        !isGroupe && roleRef.current !== "admin"
          ? roleRef.current === "marchandise"
            ? "marchandise"
            : "caissier"
          : canal;

      toast?.info(body, {
        titre,
        duration: isGroupe ? 8500 : 6000,
        actionLabel: isGroupe ? "Ouvrir le groupe" : "Voir le message",
        onAction: () => {
          navigate(getMessagesRouteForRole(roleRef.current, targetCanal));
        },
      });
      playNotificationTone();
    },
    [isCurrentlyViewingCanal, navigate, toast]
  );

  const applyBadgesPayload = useCallback(
    (payload) => {
      if (!payload) return;
      const canaux = payload.canaux || { caissier: 0, marchandise: 0, groupe: 0 };
      const next = {
        nouvelles_reservations: Number(payload.nouvelles_reservations) || 0,
        messages_non_lus: Number(payload.messages_non_lus) || 0,
        internes_non_lus: Number(payload.internes_non_lus) || 0,
        canaux: {
          caissier: Number(canaux.caissier) || 0,
          marchandise: Number(canaux.marchandise) || 0,
          groupe: Number(canaux.groupe) || 0,
        },
        latest_groupe: payload.latest_groupe || null,
      };
      setBadges(next);

      if (next.canaux.groupe > 0 && next.latest_groupe) {
        notifyInternalMessage("groupe", next.latest_groupe, next.canaux.groupe);
      }
    },
    [notifyInternalMessage]
  );

  const reloadBadges = useCallback(async () => {
    try {
      const r = await api.get("/messages/badges");
      if (r.data) {
        applyBadgesPayload(r.data);
      }
    } catch {
      // Silencieux si déconnecté
    }
  }, [applyBadgesPayload]);

  useEffect(() => {
    const t = setTimeout(() => {
      reloadBadges();
    }, 0);

    const pollTimer = setInterval(() => {
      reloadBadges();
    }, 15000);

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        reloadBadges();
      }
    };
    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);

    return () => {
      clearTimeout(t);
      clearInterval(pollTimer);
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
    };
  }, [reloadBadges]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return undefined;
    return connectWs({
      token,
      onEvent: (event, payload) => {
        if (event === "badges:update" && payload) {
          applyBadgesPayload(payload);
          return;
        }
        setLastEvent({ event, payload, ts: Date.now() });

        if (
          event === "message:new" &&
          payload?.message?.sender_type === "client" &&
          !isCurrentlyViewingCanal("clients")
        ) {
          toast?.info(
            `Message reçu de ${payload.message.sender_name}${payload.message.sujet ? ` (${payload.message.sujet})` : ""}`,
            {
              titre: "Nouveau message client",
              actionLabel: "Ouvrir",
              onAction: () => {
                navigate(getMessagesRouteForRole(roleRef.current, "clients"));
              },
            }
          );
        } else if (event === "internal:message:new" && payload?.message) {
          notifyInternalMessage(payload.canal, payload.message);
        }
      },
    });
  }, [applyBadgesPayload, isCurrentlyViewingCanal, navigate, notifyInternalMessage, toast]);

  return { badges, lastEvent, reloadBadges, setActiveMessageCanal };
}
