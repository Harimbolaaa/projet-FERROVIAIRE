import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api, { messageErreur } from "../api";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import EmojiPicker from "./EmojiPicker";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  SendIcon,
  SmileIcon,
  TrashIcon,
  CheckCheckIcon,
  UserIcon,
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

const SUJETS_INTERNES = [
  "Consigne",
  "Urgent",
  "Information",
  "Demande",
  "Billetterie",
  "Suivi colis",
];

const MODELES_ADMIN = [
  {
    label: "Consigne du jour",
    sujet: "Consigne",
    texte: "Bonjour à vous, consigne importante pour le service d'aujourd'hui : ",
  },
  {
    label: "Point caisse / bilan",
    sujet: "Information",
    texte: "Merci de préparer le point récapitulatif et de vérifier les écritures avant clôture. ",
  },
  {
    label: "Alerte urgente",
    sujet: "Urgent",
    texte: "⚠️ Attention urgente concernant le prochain départ : ",
  },
  {
    label: "Coordination colis",
    sujet: "Suivi colis",
    texte: "Merci de vous coordonner entre guichet et service marchandises pour le chargement. ",
  },
];

const MODELES_EQUIPE = [
  {
    label: "Bien reçu",
    sujet: "Information",
    texte: "Bien reçu, c'est noté et pris en charge. ✅",
  },
  {
    label: "Besoin validation",
    sujet: "Demande",
    texte: "Bonjour Administration, nous avons besoin d'une validation concernant : ",
  },
  {
    label: "Signalement urgent",
    sujet: "Urgent",
    texte: "⚠️ Signalement urgent à traiter : ",
  },
];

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
        tabLabel: "Au Caissier",
        titre: "Administration ↔ Caissier",
        sousTitre: "Canal direct entre l'administration et l'équipe caissier",
        destLabel: "Destinataire : Service Caissier",
        icon: TicketIcon,
        placeholder: "Écrire un message direct au Caissier...",
      },
      {
        id: "marchandise",
        tabLabel: "À la Marchandise",
        titre: "Administration ↔ Marchandise",
        sousTitre: "Canal direct entre l'administration et l'équipe marchandises",
        destLabel: "Destinataire : Service Marchandise",
        icon: PackageIcon,
        placeholder: "Écrire un message direct à la Marchandise...",
      },
      {
        id: "groupe",
        tabLabel: "Groupe : Caissier & Marchandise",
        titre: "Groupe Admin · Caissier & Marchandise",
        sousTitre: "Message groupé visible et partagé avec Caissier et Marchandise",
        destLabel: "Destinataires : Caissier + Marchandise",
        icon: UsersIcon,
        placeholder: "Envoyer un message groupé au Caissier et à la Marchandise...",
      },
    ];
  }
  if (role === "caissier") {
    return [
      {
        id: "caissier",
        tabLabel: "Administration (Direct)",
        titre: "Caissier ↔ Administration",
        sousTitre: "Échange direct avec l'administration",
        destLabel: "Canal direct : Caissier ↔ Admin",
        icon: ShieldIcon,
        placeholder: "Écrire un message à l'administration...",
      },
      {
        id: "groupe",
        tabLabel: "Groupe : Caissier & Marchandise",
        titre: "Groupe Admin · Caissier & Marchandise",
        sousTitre: "Messages groupés de l'administration avec le service marchandises",
        destLabel: "Participants : Admin · Caissier · Marchandise",
        icon: UsersIcon,
        placeholder: "Répondre dans le groupe Admin / Caissier / Marchandise...",
      },
    ];
  }
  return [
    {
      id: "marchandise",
      tabLabel: "Administration (Direct)",
      titre: "Marchandise ↔ Administration",
      sousTitre: "Échange direct avec l'administration",
      destLabel: "Canal direct : Marchandise ↔ Admin",
      icon: ShieldIcon,
      placeholder: "Écrire un message à l'administration...",
    },
    {
      id: "groupe",
      tabLabel: "Groupe : Caissier & Marchandise",
      titre: "Groupe Admin · Caissier & Marchandise",
      sousTitre: "Messages groupés de l'administration avec le service caissier",
      destLabel: "Participants : Admin · Caissier · Marchandise",
      icon: UsersIcon,
      placeholder: "Répondre dans le groupe Admin / Caissier / Marchandise...",
    },
  ];
}

export default function InternalMessaging({ lastEvent, reloadBadges, badges }) {
  const { user } = useAuth();
  const toast = useToast();
  const channels = useMemo(() => getChannelConfig(user?.role), [user?.role]);

  const [activeCanal, setActiveCanal] = useState(() => channels[0]?.id || "groupe");
  const [summaries, setSummaries] = useState({});
  const [effectifs, setEffectifs] = useState({});
  const [messages, setMessages] = useState([]);
  const [lectures, setLectures] = useState([]);
  const [loading, setLoading] = useState(true);

  const [sujet, setSujet] = useState("");
  const [texte, setTexte] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const feedRef = useRef(null);
  const inputRef = useRef(null);
  const activeCanalRef = useRef(activeCanal);

  useEffect(() => {
    if (!channels.some((c) => c.id === activeCanal)) {
      setActiveCanal(channels[0]?.id || "groupe");
    }
  }, [channels, activeCanal]);

  useEffect(() => {
    activeCanalRef.current = activeCanal;
  }, [activeCanal]);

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
      setEffectifs(r.data?.effectifs || {});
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
        toast?.erreur(messageErreur(err, "Impossible de charger les messages internes."));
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
        sujet: sujet || null,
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
      message: "Supprimer définitivement ce message interne ?",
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
  const modeles = user?.role === "admin" ? MODELES_ADMIN : MODELES_EQUIPE;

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
      {/* Menu onglet de sélection des destinataires */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={activeCanal} onValueChange={setActiveCanal} className="w-full">
          <TabsList className="w-full sm:w-auto">
            {channels.map((ch) => {
              const IconComp = ch.icon;
              const unread = getUnreadCount(ch.id);
              return (
                <TabsTrigger key={ch.id} value={ch.id} className="flex-1 sm:flex-initial">
                  <IconComp size={15} className="shrink-0" />
                  <span>{ch.tabLabel}</span>
                  {unread > 0 && (
                    <Badge
                      variant={activeCanal === ch.id ? "outline" : "default"}
                      className={cn(
                        "tabular-nums text-[11px] px-1.5 py-0",
                        activeCanal === ch.id && "bg-white/20 text-white border-white/30"
                      )}
                    >
                      {unread}
                    </Badge>
                  )}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        {user?.role === "admin" && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground shrink-0">
            <Badge variant="outline" className="gap-1">
              <TicketIcon size={12} /> {effectifs.caissier || 0} caissier(s)
            </Badge>
            <Badge variant="outline" className="gap-1">
              <PackageIcon size={12} /> {effectifs.marchandise || 0} marchandise(s)
            </Badge>
          </div>
        )}
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="messenger-shell border-0 shadow-none bg-transparent">
          {/* Barre latérale des canaux internes (visible sur écran moyen/grand) */}
          <aside className="messenger-sidebar hidden md:flex">
            <div className="messenger-side-head">
              <strong>Canaux internes</strong>
              <Badge variant="outline" className="text-[11px]">
                Temps réel
              </Badge>
            </div>
            <div className="messenger-conv-list">
              {channels.map((ch) => {
                const IconComp = ch.icon;
                const actif = ch.id === activeCanal;
                const unread = getUnreadCount(ch.id);
                const sum = summaries[ch.id];
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={"messenger-conv-item" + (actif ? " active" : "") + (unread > 0 ? " unread" : "")}
                    onClick={() => setActiveCanal(ch.id)}
                  >
                    <div className="messenger-conv-avatar">
                      <IconComp size={16} />
                    </div>
                    <div className="messenger-conv-meta">
                      <div className="messenger-conv-top">
                        <span className="messenger-conv-phone">{ch.tabLabel}</span>
                        {sum?.last_message_at && (
                          <span className="messenger-conv-time">{formatDateHeure(sum.last_message_at)}</span>
                        )}
                      </div>
                      <div className="messenger-conv-bottom">
                        <span className="messenger-conv-preview">
                          {sum?.last_message
                            ? `${sum.last_sender_name}: ${sum.last_message}`
                            : ch.sousTitre}
                        </span>
                        {unread > 0 && <Badge variant="default" className="tabular-nums">{unread}</Badge>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Fil de discussion interne */}
          <section className="messenger-main flex">
            <header className="messenger-thread-head">
              <div className="messenger-thread-peer min-w-0">
                <div className="messenger-conv-avatar">
                  <ActiveIcon size={17} />
                </div>
                <div className="min-w-0">
                  <div className="messenger-thread-phone truncate">{activeInfo.titre}</div>
                  <div className="messenger-thread-sub truncate">
                    {activeInfo.destLabel} · {messages.length} message(s)
                  </div>
                </div>
              </div>
              <div className="msg-cashier-chip">
                <UserIcon size={13} />
                <span>
                  Connecté : <strong>{user?.nom || user?.username}</strong> ({ROLE_LABELS[user?.role] || user?.role})
                </span>
              </div>
            </header>

            <div className="messenger-feed" ref={feedRef}>
              {loading ? (
                <div className="messenger-empty-list">Chargement des messages...</div>
              ) : messages.length === 0 ? (
                <div className="messenger-empty-list">
                  Aucun message dans ce canal ({activeInfo.tabLabel}). Rédigez le premier message ci-dessous.
                </div>
              ) : (
                messages.map((m) => {
                  const estMoi = Number(m.sender_id) === Number(user?.id);
                  const peutSupprimer = user?.role === "admin" || estMoi;
                  const roleTag = ROLE_LABELS[m.sender_role] || m.sender_role;
                  const readBy = estMoi ? getReadLabelsForMessage(m) : [];

                  return (
                    <div key={m.id} className={"messenger-msg " + (estMoi ? "mine" : "theirs")}>
                      <div className="messenger-msg-sender">
                        {m.sender_name} · {roleTag}
                      </div>
                      <div className="messenger-msg-row">
                        <div className={"messenger-bubble " + (estMoi ? "mine" : "theirs")}>
                          {m.sujet && <div className="messenger-bubble-tag">{m.sujet}</div>}
                          <div className="messenger-bubble-text">{m.contenu}</div>
                          <div className="messenger-bubble-meta">
                            <span>{formatDateHeure(m.created_at)}</span>
                            {estMoi && (
                              <span
                                className="messenger-read-flag"
                                title={readBy.length ? `Vu par : ${readBy.join(", ")}` : "Envoyé"}
                              >
                                <CheckCheckIcon size={12} />
                                {readBy.length ? `Vu (${readBy.join(", ")})` : "Envoyé"}
                              </span>
                            )}
                          </div>
                        </div>
                        {peutSupprimer && (
                          <button
                            type="button"
                            className="messenger-del-btn"
                            title="Supprimer ce message"
                            aria-label="Supprimer ce message"
                            onClick={() => supprimerMsg(m)}
                          >
                            <TrashIcon size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="messenger-templates">
              <span className="messenger-templates-label">Modèles rapides :</span>
              {modeles.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  className="cm-sujet-chip"
                  onClick={() => {
                    setSujet(tpl.sujet);
                    setTexte(tpl.texte);
                    inputRef.current?.focus();
                  }}
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            <form className="messenger-composer" onSubmit={envoyer}>
              <div className="cm-composer-emoji-wrap">
                <button
                  type="button"
                  className="cm-tool-btn"
                  title="Ajouter un emoji"
                  aria-label="Ajouter un emoji"
                  onClick={() => setEmojiOpen((o) => !o)}
                >
                  <SmileIcon size={19} />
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

              <Select
                className="h-9 w-full sm:w-auto sm:min-w-[140px] shrink-0"
                value={sujet}
                onChange={(e) => setSujet(e.target.value)}
                aria-label="Sujet du message interne"
              >
                <option value="">Sujet (optionnel)</option>
                {SUJETS_INTERNES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>

              <Input
                ref={inputRef}
                value={texte}
                onChange={(e) => setTexte(e.target.value)}
                placeholder={activeInfo.placeholder}
                maxLength={2000}
                className="h-9 flex-1"
              />
              <Button size="sm" type="submit" disabled={sending || !texte.trim()}>
                <SendIcon size={14} /> Envoyer
              </Button>
            </form>
          </section>
        </div>
      </Card>
    </div>
  );
}
