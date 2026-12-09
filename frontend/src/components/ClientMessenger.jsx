import { useCallback, useEffect, useRef, useState } from "react";
import api, { messageErreur } from "../api";
import { useToast } from "../ToastContext";
import { connectWs } from "../utils/realtime";
import EmojiPicker, { SUJETS_CLIENT } from "./EmojiPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MessageCircleIcon,
  XIcon,
  SendIcon,
  SmileIcon,
  TrashIcon,
  PhoneIcon,
  TrainIcon,
  UserIcon,
  RefreshIcon,
} from "./Icons";

function formatHeureCourte(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function ClientMessenger() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [telephone, setTelephone] = useState("");
  const [clientNom, setClientNom] = useState("");
  const [session, setSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unreadClient, setUnreadClient] = useState(0);
  const [sujet, setSujet] = useState("");
  const [texte, setTexte] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const feedRef = useRef(null);
  const inputRef = useRef(null);
  const openRef = useRef(open);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      if (feedRef.current) {
        feedRef.current.scrollTop = feedRef.current.scrollHeight;
      }
    }, 30);
  }, []);

  const marquerLu = useCallback(async (token) => {
    if (!token) return;
    try {
      await api.post(
        "/public/messages/read",
        {},
        { headers: { Authorization: "Bearer " + token } }
      );
      setUnreadClient(0);
    } catch {
      // Silencieux
    }
  }, []);

  const demarrerSession = useCallback(
    async (telValue, nomValue = "") => {
      const tel = String(telValue || "").trim();
      if (!tel) {
        setErr("Indiquez votre numéro de téléphone.");
        return;
      }
      setBusy(true);
      setErr("");
      try {
        const r = await api.post("/public/messages/session", {
          telephone: tel,
          client_nom: nomValue || undefined,
        });
        setSession({ chatToken: r.data.chatToken, conversation: r.data.conversation });
        setMessages(r.data.messages || []);
        setUnreadClient(r.data.unread_client || 0);
        if (openRef.current && r.data.unread_client > 0) {
          marquerLu(r.data.chatToken);
        }
        scrollToBottom();
      } catch (e) {
        setErr(messageErreur(e, "Impossible d'ouvrir la messagerie."));
      } finally {
        setBusy(false);
      }
    },
    [marquerLu, scrollToBottom]
  );

  useEffect(() => {
    const handler = (e) => {
      const detail = e.detail || {};
      setOpen(true);
      if (detail.sujet) setSujet(detail.sujet);
      if (detail.telephone) {
        setTelephone(detail.telephone);
        if (!session) {
          demarrerSession(detail.telephone, detail.client_nom || "");
        }
      }
    };
    window.addEventListener("fce:open-chat", handler);
    return () => window.removeEventListener("fce:open-chat", handler);
  }, [demarrerSession, session]);

  useEffect(() => {
    if (!session?.chatToken) return undefined;
    return connectWs({
      chatToken: session.chatToken,
      onEvent: (event, payload) => {
        if (event === "message:new" && payload?.message) {
          const msg = payload.message;
          setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
          if (msg.sender_type === "caissier") {
            if (openRef.current) {
              marquerLu(session.chatToken);
            } else {
              setUnreadClient((c) => c + 1);
            }
          }
          scrollToBottom();
        } else if (event === "message:deleted" && payload?.messageId) {
          setMessages((prev) => prev.filter((x) => x.id !== Number(payload.messageId)));
        } else if (event === "conversation:read" && payload?.reader === "caissier") {
          setMessages((prev) => prev.map((m) => (m.sender_type === "client" ? { ...m, lu_par_caissier: true } : m)));
        }
      },
    });
  }, [session?.chatToken, marquerLu, scrollToBottom]);

  const ouvrirFermer = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next && session?.chatToken && unreadClient > 0) {
        marquerLu(session.chatToken);
      }
      if (next) scrollToBottom();
      return next;
    });
  };

  const envoyerMessage = async (e) => {
    e?.preventDefault();
    if (!session?.chatToken || sending) return;
    const clean = texte.trim();
    if (!clean) return;
    setSending(true);
    setErr("");
    try {
      const r = await api.post(
        "/public/messages",
        { contenu: clean, sujet: sujet || null },
        { headers: { Authorization: "Bearer " + session.chatToken } }
      );
      const msg = r.data.message;
      if (msg) {
        setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
      }
      setTexte("");
      setEmojiOpen(false);
      scrollToBottom();
      inputRef.current?.focus();
    } catch (e2) {
      setErr(messageErreur(e2, "Envoi impossible."));
    } finally {
      setSending(false);
    }
  };

  const supprimerMessage = async (msg) => {
    if (!session?.chatToken) return;
    const ok = toast
      ? await toast.confirmer({
          titre: "Supprimer le message",
          message: "Supprimer ce message de la discussion ?",
          ouiLabel: "Oui, supprimer",
          nonLabel: "Non",
          type: "danger",
        })
      : true;
    if (!ok) return;
    try {
      await api.delete(`/public/messages/${msg.id}`, {
        headers: { Authorization: "Bearer " + session.chatToken },
      });
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
    } catch (e2) {
      toast?.erreur(messageErreur(e2, "Suppression impossible."));
    }
  };

  const insererEmoji = (emoji) => {
    setTexte((prev) => prev + emoji);
    inputRef.current?.focus();
  };

  return (
    <div className="cm-root">
      {open && (
        <section className="cm-window" aria-label="Messagerie Gare FCE">
          <header className="cm-header">
            <div className="cm-header-info">
              <div className="cm-avatar-fce"><TrainIcon size={18} /></div>
              <div>
                <div className="cm-title">Messagerie Gare FCE</div>
                <div className="cm-subtitle">
                  {session
                    ? `Connecté : ${session.conversation?.telephone}`
                    : "Réclamations & réponses du caissier"}
                </div>
              </div>
            </div>
            <div className="cm-header-actions">
              {session && (
                <button
                  type="button"
                  className="cm-icon-btn"
                  title="Changer de numéro de téléphone"
                  onClick={() => {
                    setSession(null);
                    setMessages([]);
                    setUnreadClient(0);
                    setErr("");
                  }}
                >
                  <RefreshIcon size={15} />
                </button>
              )}
              <button type="button" className="cm-icon-btn" aria-label="Fermer la messagerie" onClick={() => setOpen(false)}>
                <XIcon size={17} />
              </button>
            </div>
          </header>

          {!session ? (
            <form
              className="cm-login-box space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                demarrerSession(telephone, clientNom);
              }}
            >
              <div className="cm-welcome-card">
                <strong>Besoin d&apos;aide ou d&apos;une réclamation ?</strong>
                <p>
                  Signalez une annulation inattendue, consultez le règlement intérieur ou posez vos questions directement au caissier FCE.
                </p>
              </div>
              {err && <div className="hint warning">{err}</div>}
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5"><PhoneIcon size={13} /> Votre numéro de téléphone *</Label>
                <Input
                  type="tel"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  placeholder="Ex: 034 12 345 67"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5"><UserIcon size={13} /> Nom (optionnel)</Label>
                <Input
                  value={clientNom}
                  onChange={(e) => setClientNom(e.target.value)}
                  placeholder="Votre nom"
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                <MessageCircleIcon size={15} /> {busy ? "Connexion..." : "Ouvrir la discussion"}
              </Button>
            </form>
          ) : (
            <>
              <div className="cm-sujets-bar">
                {SUJETS_CLIENT.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={"cm-sujet-chip" + (sujet === s ? " active" : "")}
                    onClick={() => setSujet((cur) => (cur === s ? "" : s))}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <div className="cm-feed" ref={feedRef}>
                {messages.length === 0 ? (
                  <div className="cm-empty">
                    <MessageCircleIcon size={26} />
                    <p>Démarrez votre échange avec le caissier FCE. Choisissez un sujet ci-dessus ou écrivez votre message.</p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const estMoi = m.sender_type === "client";
                    return (
                      <div key={m.id} className={"cm-msg-row " + (estMoi ? "mine" : "theirs")}>
                        <div className="cm-msg-sender">
                          {estMoi ? m.sender_name : `Caissier · ${m.sender_name}`}
                        </div>
                        <div className="cm-bubble-wrap">
                          <div className={"cm-bubble " + (estMoi ? "mine" : "theirs")}>
                            {m.sujet && <div className="cm-bubble-tag">{m.sujet}</div>}
                            <div className="cm-bubble-text">{m.contenu}</div>
                            <div className="cm-bubble-meta">
                              <span>{formatHeureCourte(m.created_at)}</span>
                              {estMoi && <span>{m.lu_par_caissier ? " · Lu" : ""}</span>}
                            </div>
                          </div>
                          {estMoi && (
                            <button
                              type="button"
                              className="cm-del-btn"
                              title="Supprimer ce message"
                              aria-label="Supprimer ce message"
                              onClick={() => supprimerMessage(m)}
                            >
                              <TrashIcon size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {err && <div className="hint warning mx-3 mb-1.5">{err}</div>}

              <form className="cm-composer" onSubmit={envoyerMessage}>
                <div className="cm-composer-emoji-wrap">
                  <button
                    type="button"
                    className="cm-tool-btn"
                    title="Ajouter un emoji"
                    aria-label="Ajouter un emoji"
                    onClick={() => setEmojiOpen((o) => !o)}
                  >
                    <SmileIcon size={18} />
                  </button>
                  <EmojiPicker open={emojiOpen} onSelect={insererEmoji} onClose={() => setEmojiOpen(false)} />
                </div>
                <Input
                  ref={inputRef}
                  value={texte}
                  onChange={(e) => setTexte(e.target.value)}
                  placeholder={sujet ? `[${sujet}] Votre message...` : "Écrire au caissier..."}
                  maxLength={2000}
                  className="flex-1"
                />
                <button type="submit" className="cm-send-btn" disabled={sending || !texte.trim()} aria-label="Envoyer">
                  <SendIcon size={16} />
                </button>
              </form>
            </>
          )}
        </section>
      )}

      <button
        type="button"
        className="cm-launcher"
        onClick={ouvrirFermer}
        aria-label="Ouvrir la messagerie client"
      >
        <MessageCircleIcon size={22} />
        <span className="cm-launcher-label">Messages</span>
        {unreadClient > 0 && (
          <span className="cm-launcher-badge">{unreadClient > 99 ? "99+" : unreadClient}</span>
        )}
      </button>
    </div>
  );
}
