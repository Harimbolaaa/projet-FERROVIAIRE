import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api, { messageErreur } from "../api";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import EmojiPicker from "./EmojiPicker";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  SendIcon,
  SmileIcon,
  TrashIcon,
  CheckCheckIcon,
  UsersIcon,
  PackageIcon,
  ShieldIcon,
  TicketIcon,
} from "./Icons";

const ROLE_LABELS = {
  admin: "Admin",
  caissier: "Caissier",
  marchandise: "Marchandise",
};

function getAvatarTone(role) {
  if (role === "admin") return "bg-[#0084ff] text-white";
  if (role === "marchandise") return "bg-amber-500 text-white";
  return "bg-emerald-600 text-white";
}

function getInitials(name) {
  const clean = String(name || "?").trim();
  if (!clean) return "?";
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function formatDateHeure(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const today = new Date().toDateString() === d.toDateString();
    return today
      ? d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
      : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) +
          " " +
          d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function getChannelConfig(role) {
  if (role === "admin") {
    return [
      {
        id: "caissier",
        tabLabel: "Caissier",
        titre: "Caissier",
        sousTitre: "En ligne · Service Caissier",
        welcomeText: "Discutez en direct avec le service Caissier.",
        icon: TicketIcon,
        avatarBg: "bg-emerald-600 text-white",
        placeholder: "Écrire un message à Caissier...",
      },
      {
        id: "marchandise",
        tabLabel: "Marchandise",
        titre: "Marchandise",
        sousTitre: "En ligne · Service Marchandise",
        welcomeText: "Discutez en direct avec le service Marchandise.",
        icon: PackageIcon,
        avatarBg: "bg-amber-500 text-white",
        placeholder: "Écrire un message à Marchandise...",
      },
      {
        id: "groupe",
        tabLabel: "Groupe : Caissier & Marchandise",
        titre: "Groupe : Caissier & Marchandise",
        sousTitre: "Admin · Caissier · Marchandise",
        welcomeText: "Conversation groupée avec le Caissier et la Marchandise.",
        icon: UsersIcon,
        avatarBg: "bg-[#0084ff] text-white",
        placeholder: "Écrire un message dans Groupe : Caissier & Marchandise...",
      },
    ];
  }
  if (role === "caissier") {
    return [
      {
        id: "caissier",
        tabLabel: "Administration",
        titre: "Administration",
        sousTitre: "En ligne · Discussion directe avec l'Admin",
        welcomeText: "Discutez en direct avec l'Administration.",
        icon: ShieldIcon,
        avatarBg: "bg-[#0084ff] text-white",
        placeholder: "Écrire un message à l'Administration...",
      },
      {
        id: "groupe",
        tabLabel: "Groupe : Caissier & Marchandise",
        titre: "Groupe : Caissier & Marchandise",
        sousTitre: "Admin · Caissier · Marchandise",
        welcomeText: "Conversation groupée avec l'Administration et la Marchandise.",
        icon: UsersIcon,
        avatarBg: "bg-indigo-600 text-white",
        placeholder: "Répondre dans Groupe : Caissier & Marchandise...",
      },
    ];
  }
  return [
    {
      id: "marchandise",
      tabLabel: "Administration",
      titre: "Administration",
      sousTitre: "En ligne · Discussion directe avec l'Admin",
      welcomeText: "Discutez en direct avec l'Administration.",
      icon: ShieldIcon,
      avatarBg: "bg-[#0084ff] text-white",
      placeholder: "Écrire un message à l'Administration...",
    },
    {
      id: "groupe",
      tabLabel: "Groupe : Caissier & Marchandise",
      titre: "Groupe : Caissier & Marchandise",
      sousTitre: "Admin · Caissier · Marchandise",
      welcomeText: "Conversation groupée avec l'Administration et le Caissier.",
      icon: UsersIcon,
      avatarBg: "bg-indigo-600 text-white",
      placeholder: "Répondre dans Groupe : Caissier & Marchandise...",
    },
  ];
}

export default function InternalMessaging({
  lastEvent,
  reloadBadges,
  badges,
  canal: controlledCanal = null,
  onCanalChange = null,
  setActiveMessageCanal = null,
  hideTabs = false,
}) {
  const { user } = useAuth();
  const toast = useToast();
  const channels = useMemo(() => getChannelConfig(user?.role), [user?.role]);

  const [internalCanal, setInternalCanal] = useState(() => channels[0]?.id || "groupe");
  const activeCanal = controlledCanal || internalCanal;

  const handleCanalSelect = useCallback(
    (nextCanal) => {
      if (onCanalChange) {
        onCanalChange(nextCanal);
      } else {
        setInternalCanal(nextCanal);
      }
    },
    [onCanalChange]
  );

  const [summaries, setSummaries] = useState({});
  const [messages, setMessages] = useState([]);
  const [lectures, setLectures] = useState([]);
  const [loading, setLoading] = useState(true);

  const [texte, setTexte] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const feedRef = useRef(null);
  const inputRef = useRef(null);
  const activeCanalRef = useRef(activeCanal);

  useEffect(() => {
    if (!controlledCanal && !channels.some((c) => c.id === internalCanal)) {
      setInternalCanal(channels[0]?.id || "groupe");
    }
  }, [channels, internalCanal, controlledCanal]);

  useEffect(() => {
    activeCanalRef.current = activeCanal;
    setActiveMessageCanal?.(activeCanal);
    return () => {
      setActiveMessageCanal?.(null);
    };
  }, [activeCanal, setActiveMessageCanal]);

  const scrollBottom = useCallback(() => {
    setTimeout(() => {
      if (feedRef.current) {
        feedRef.current.scrollTop = feedRef.current.scrollHeight;
      }
    }, 30);
  }, []);

  const chargerCanaux = useCallback(async () => {
    try {
      const r = await api.get("/messages/internes/canaux");
      const map = {};
      (r.data?.canaux || []).forEach((item) => {
        map[item.canal] = item;
      });
      setSummaries(map);
    } catch {
      // Silencieux si non autorisé
    }
  }, []);

  const marquerLu = useCallback(
    async (canal) => {
      if (!canal) return;
      try {
        await api.post(`/messages/internes/${canal}/read`);
        setSummaries((prev) => ({
          ...prev,
          [canal]: prev[canal] ? { ...prev[canal], unread: 0 } : prev[canal],
        }));
        reloadBadges?.();
      } catch {
        // Silencieux
      }
    },
    [reloadBadges]
  );

  const chargerCanal = useCallback(
    async (canal) => {
      if (!canal) return;
      setLoading(true);
      try {
        const r = await api.get(`/messages/internes/${canal}/messages`);
        setMessages(r.data?.messages || []);
        setLectures(r.data?.lectures || []);
        await marquerLu(canal);
        scrollBottom();
      } catch (err) {
        toast?.erreur(messageErreur(err, "Impossible de charger la conversation."));
      } finally {
        setLoading(false);
      }
    },
    [marquerLu, scrollBottom, toast]
  );

  useEffect(() => {
    chargerCanaux();
  }, [chargerCanaux]);

  useEffect(() => {
    chargerCanal(activeCanal);
  }, [activeCanal, chargerCanal]);

  useEffect(() => {
    if (!lastEvent) return;
    const { event, payload } = lastEvent;
    if (event === "internal:message:new" && payload?.message) {
      const msg = payload.message;
      chargerCanaux();
      if (payload.canal === activeCanalRef.current) {
        setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
        if (Number(msg.sender_id) !== Number(user?.id)) {
          marquerLu(payload.canal);
        }
        scrollBottom();
      }
    } else if (event === "internal:message:deleted" && payload?.messageId) {
      chargerCanaux();
      if (payload.canal === activeCanalRef.current) {
        setMessages((prev) => prev.filter((m) => m.id !== Number(payload.messageId)));
      }
    } else if (event === "internal:canal:read" && payload?.canal === activeCanalRef.current) {
      setLectures((prev) => {
        const next = prev.filter((l) => Number(l.user_id) !== Number(payload.userId));
        next.push({
          user_id: payload.userId,
          canal: payload.canal,
          last_read_id: Number(payload.last_read_id) || 0,
          role: payload.role,
          nom: payload.nom,
        });
        return next;
      });
    }
  }, [lastEvent, chargerCanaux, marquerLu, scrollBottom, user?.id]);

  const envoyer = async (e) => {
    e.preventDefault();
    if (!activeCanal || sending) return;
    const clean = texte.trim();
    if (!clean) return;
    setSending(true);
    try {
      const r = await api.post(`/messages/internes/${activeCanal}/messages`, {
        contenu: clean,
      });
      const msg = r.data?.message;
      if (msg) {
        setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
      }
      setTexte("");
      setEmojiOpen(false);
      chargerCanaux();
      reloadBadges?.();
      scrollBottom();
      inputRef.current?.focus();
    } catch (err) {
      toast?.erreur(messageErreur(err, "Impossible d'envoyer le message."));
    } finally {
      setSending(false);
    }
  };

  const supprimerMsg = async (m) => {
    const ok = await toast.confirmer({
      titre: "Supprimer le message",
      message: "Supprimer définitivement ce message ?",
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!ok) return;
    try {
      await api.delete(`/messages/internes/messages/${m.id}`);
      setMessages((prev) => prev.filter((x) => x.id !== m.id));
      chargerCanaux();
      reloadBadges?.();
      toast.succes("Message supprimé.");
    } catch (err) {
      toast?.erreur(messageErreur(err, "Suppression impossible."));
    }
  };

  const activeInfo = channels.find((c) => c.id === activeCanal) || channels[0];
  const ActiveIcon = activeInfo.icon;

  const getUnreadCount = (canalId) => {
    const fromBadges = badges?.canaux?.[canalId];
    const fromSummary = summaries[canalId]?.unread;
    return Number(fromBadges !== undefined ? fromBadges : fromSummary) || 0;
  };

  const getReadLabelsForMessage = (msg) => {
    if (!msg) return [];
    const seenRoles = [];
    lectures.forEach((l) => {
      if (
        Number(l.user_id) !== Number(msg.sender_id) &&
        Number(l.last_read_id) >= Number(msg.id)
      ) {
        const label = ROLE_LABELS[l.role] || l.nom;
        if (label && !seenRoles.includes(label)) {
          seenRoles.push(label);
        }
      }
    });
    return seenRoles;
  };

  return (
    <div className="space-y-3">
      {!hideTabs && (
        <Tabs value={activeCanal} onValueChange={handleCanalSelect} className="w-full">
          <TabsList className="w-full sm:w-auto">
            {channels.map((ch) => {
              const IconComp = ch.icon;
              const unread = getUnreadCount(ch.id);
              const isActive = activeCanal === ch.id;
              return (
                <TabsTrigger key={ch.id} value={ch.id} className="flex-1 sm:flex-initial">
                  <IconComp size={15} className="shrink-0" />
                  <span>{ch.tabLabel}</span>
                  {unread > 0 && (
                    <Badge
                      variant={isActive ? "secondary" : "destructive"}
                      title={`${unread} message(s) non lu(s)`}
                      className={cn(
                        "tabular-nums text-[11px] px-1.5 py-0.5 min-w-[20px] justify-center leading-none font-bold shadow-xs",
                        isActive
                          ? "bg-white text-violet-700 border-white"
                          : "bg-red-600 text-white border-red-600 dark:bg-red-600 dark:text-white dark:border-red-500"
                      )}
                    >
                      {unread > 99 ? "99+" : unread}
                    </Badge>
                  )}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
      )}

      {/* Fenêtre de conversation style Facebook Messenger (pleine largeur, sans barre latérale) */}
      <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-white/10 shadow-lg">
        <div
          className="flex flex-col bg-white dark:bg-[#11131f]"
          style={{ height: "calc(100vh - 210px)", minHeight: "430px", maxHeight: "720px" }}
        >
          {/* En-tête style Facebook Messenger */}
          <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-[#151828]/95">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <div
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center shadow-sm",
                    activeInfo.avatarBg
                  )}
                >
                  <ActiveIcon size={19} />
                </div>
                <span
                  className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-[#151828]"
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                  {activeInfo.titre}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {activeInfo.sousTitre}
                </div>
              </div>
            </div>
          </header>

          {/* Fil de messages style Facebook Messenger */}
          <div
            ref={feedRef}
            className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-3 bg-slate-50/70 dark:bg-[#0c0e18]"
          >
            {loading ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                Chargement de la conversation...
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <div
                  className={cn(
                    "w-16 h-16 rounded-full flex items-center justify-center mb-3 shadow-md",
                    activeInfo.avatarBg
                  )}
                >
                  <ActiveIcon size={30} />
                </div>
                <div className="text-base font-bold text-slate-900 dark:text-white">
                  {activeInfo.titre}
                </div>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                  {activeInfo.welcomeText}
                </p>
              </div>
            ) : (
              messages.map((m) => {
                const estMoi = Number(m.sender_id) === Number(user?.id);
                const peutSupprimer = user?.role === "admin" || estMoi;
                const roleTag = ROLE_LABELS[m.sender_role] || m.sender_role;
                const readBy = estMoi ? getReadLabelsForMessage(m) : [];

                return (
                  <div
                    key={m.id}
                    className={cn(
                      "flex flex-col max-w-[85%] sm:max-w-[72%]",
                      estMoi ? "ml-auto items-end" : "mr-auto items-start"
                    )}
                  >
                    {!estMoi && (
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-10 mb-1">
                        {m.sender_name} · {roleTag}
                      </div>
                    )}

                    <div
                      className={cn(
                        "flex items-end gap-2 group",
                        estMoi ? "flex-row-reverse" : "flex-row"
                      )}
                    >
                      {!estMoi && (
                        <div
                          className={cn(
                            "w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 mb-0.5",
                            getAvatarTone(m.sender_role)
                          )}
                          title={`${m.sender_name} (${roleTag})`}
                        >
                          {getInitials(m.sender_name)}
                        </div>
                      )}

                      <div
                        className={cn(
                          "px-3.5 py-2.5 text-[14px] leading-snug break-words whitespace-pre-wrap shadow-xs",
                          estMoi
                            ? "bg-[#0084ff] text-white rounded-[20px] rounded-br-[6px]"
                            : "bg-slate-200/85 dark:bg-[#23263a] text-slate-900 dark:text-slate-100 rounded-[20px] rounded-bl-[6px]"
                        )}
                      >
                        {m.sujet && (
                          <div
                            className={cn(
                              "inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mb-1",
                              estMoi
                                ? "bg-white/20 text-white"
                                : "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                            )}
                          >
                            {m.sujet}
                          </div>
                        )}
                        <div>{m.contenu}</div>
                      </div>

                      {peutSupprimer && (
                        <button
                          type="button"
                          className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-opacity opacity-70 sm:opacity-0 sm:group-hover:opacity-100 shrink-0"
                          title="Supprimer ce message"
                          aria-label="Supprimer ce message"
                          onClick={() => supprimerMsg(m)}
                        >
                          <TrashIcon size={14} />
                        </button>
                      )}
                    </div>

                    <div
                      className={cn(
                        "mt-1 flex items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500",
                        estMoi ? "mr-1" : "ml-10"
                      )}
                    >
                      <span>{formatDateHeure(m.created_at)}</span>
                      {estMoi && (
                        <span
                          className="inline-flex items-center gap-1"
                          title={readBy.length ? `Vu par : ${readBy.join(", ")}` : "Envoyé"}
                        >
                          <CheckCheckIcon size={12} className={readBy.length ? "text-[#0084ff]" : ""} />
                          {readBy.length ? `Vu (${readBy.join(", ")})` : "Envoyé"}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Barre de saisie style Facebook Messenger */}
          <form
            onSubmit={envoyer}
            className="flex items-center gap-2 px-3 sm:px-4 py-2.5 border-t border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#151828]"
          >
            <div className="cm-composer-emoji-wrap shrink-0">
              <button
                type="button"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#0084ff] hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Ajouter un emoji"
                aria-label="Ajouter un emoji"
                onClick={() => setEmojiOpen((o) => !o)}
              >
                <SmileIcon size={20} />
              </button>
              <EmojiPicker
                open={emojiOpen}
                onSelect={(em) => {
                  setTexte((t) => t + em);
                  inputRef.current?.focus();
                }}
                onClose={() => setEmojiOpen(false)}
              />
            </div>

            <Input
              ref={inputRef}
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              placeholder={activeInfo.placeholder}
              maxLength={2000}
              className="h-10 flex-1 rounded-full bg-slate-100 dark:bg-[#23263a] border-transparent focus-visible:border-[#0084ff] px-4 text-sm"
            />

            <button
              type="submit"
              disabled={sending || !texte.trim()}
              aria-label="Envoyer le message"
              className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer",
                texte.trim() && !sending
                  ? "bg-[#0084ff] text-white shadow-sm hover:bg-[#0073e6]"
                  : "bg-slate-100 dark:bg-white/5 text-slate-400 cursor-not-allowed"
              )}
            >
              <SendIcon size={17} />
            </button>
          </form>
        </div>
      </Card>
    </div>
  );
}
