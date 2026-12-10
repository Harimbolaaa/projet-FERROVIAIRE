import { useCallback, useEffect, useRef, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import api, { messageErreur } from "../../api";
import { useAuth } from "../../AuthContext";
import { useToast } from "../../ToastContext";
import EmojiPicker, { MODELES_CAISSIER, SUJETS_CLIENT } from "../../components/EmojiPicker";
import InternalMessaging from "../../components/InternalMessaging";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  MessageCircleIcon,
  SearchIcon,
  PhoneIcon,
  UserIcon,
  UsersIcon,
  SendIcon,
  SmileIcon,
  TrashIcon,
  PlusIcon,
  CheckCheckIcon,
  XIcon,
  ArrowLeftIcon,
} from "../../components/Icons";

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

export default function Messages() {
  const { user } = useAuth();
  const toast = useToast();
  const outlet = useOutletContext() || {};
  const { lastEvent, reloadBadges, badges } = outlet;
  const [searchParams, setSearchParams] = useSearchParams();

  const isAdmin = user?.role === "admin";
  const defaultTab = isAdmin ? "interne" : "clients";
  const paramTab = searchParams.get("tab");
  const initialTab = paramTab === "interne" || paramTab === "clients" ? paramTab : defaultTab;
  const [mainTab, setMainTab] = useState(initialTab);

  useEffect(() => {
    if (paramTab === "interne" || paramTab === "clients") {
      setMainTab(paramTab);
    }
  }, [paramTab]);

  const handleMainTabChange = (val) => {
    setMainTab(val);
    setSearchParams({ tab: val }, { replace: true });
  };

  const [conversations, setConversations] = useState([]);
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState(null);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);

  const [newOpen, setNewOpen] = useState(false);
  const [newTel, setNewTel] = useState("");
  const [newNom, setNewNom] = useState("");

  const [sujet, setSujet] = useState("");
  const [texte, setTexte] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const feedRef = useRef(null);
  const inputRef = useRef(null);
  const activeIdRef = useRef(activeId);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  const scrollBottom = useCallback(() => {
    setTimeout(() => {
      if (feedRef.current) {
        feedRef.current.scrollTop = feedRef.current.scrollHeight;
      }
    }, 30);
  }, []);

  const chargerConversations = useCallback(async (qValue = "") => {
    try {
      const r = await api.get("/messages/conversations", {
        params: qValue ? { q: qValue } : {},
      });
      setConversations(r.data || []);
    } catch (err) {
      toast?.erreur(messageErreur(err, "Impossible de charger les conversations."));
    } finally {
      setLoadingList(false);
    }
  }, [toast]);

  const marquerLu = useCallback(async (convId) => {
    try {
      await api.post(`/messages/conversations/${convId}/read`);
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unread_caissier: 0 } : c))
      );
      reloadBadges?.();
    } catch {
      // Silencieux
    }
  }, [reloadBadges]);

  const ouvrirConversation = useCallback(async (convId) => {
    if (!convId) return;
    setActiveId(convId);
    setLoadingThread(true);
    try {
      const r = await api.get(`/messages/conversations/${convId}`);
      setActiveConv(r.data.conversation);
      setMessages(r.data.messages || []);
      await marquerLu(convId);
      scrollBottom();
    } catch (err) {
      toast?.erreur(messageErreur(err, "Impossible de charger la discussion."));
    } finally {
      setLoadingThread(false);
    }
  }, [marquerLu, scrollBottom, toast]);

  useEffect(() => {
    const t = setTimeout(() => {
      chargerConversations(search);
    }, 150);
    return () => clearTimeout(t);
  }, [search, chargerConversations]);

  // Réagir aux événements WebSocket reçus par le Layout
  useEffect(() => {
    if (!lastEvent) return;
    const { event, payload } = lastEvent;
    if (event === "message:new" && payload?.message) {
      const msg = payload.message;
      chargerConversations(search);
      if (Number(msg.conversation_id) === Number(activeIdRef.current)) {
        setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
        if (msg.sender_type === "client") {
          marquerLu(msg.conversation_id);
        }
        scrollBottom();
      }
    } else if (event === "message:deleted" && payload?.messageId) {
      chargerConversations(search);
      if (Number(payload.conversationId) === Number(activeIdRef.current)) {
        setMessages((prev) => prev.filter((m) => m.id !== Number(payload.messageId)));
      }
    } else if (event === "conversation:read" && payload?.reader === "client") {
      if (Number(payload.conversationId) === Number(activeIdRef.current)) {
        setMessages((prev) => prev.map((m) => (m.sender_type === "caissier" ? { ...m, lu_par_client: true } : m)));
      }
    } else if (event === "conversation:updated") {
      chargerConversations(search);
    }
  }, [lastEvent, chargerConversations, marquerLu, scrollBottom, search]);

  const creerConversation = async (e) => {
    e.preventDefault();
    try {
      const r = await api.post("/messages/conversations", {
        telephone: newTel,
        client_nom: newNom || undefined,
      });
      const conv = r.data.conversation;
      setNewTel("");
      setNewNom("");
      setNewOpen(false);
      await chargerConversations(search);
      if (conv?.id) ouvrirConversation(conv.id);
    } catch (err) {
      toast?.erreur(messageErreur(err, "Impossible de créer la conversation."));
    }
  };

  const envoyer = async (e) => {
    e.preventDefault();
    if (!activeId || sending) return;
    const clean = texte.trim();
    if (!clean) return;
    setSending(true);
    try {
      const r = await api.post(`/messages/conversations/${activeId}/messages`, {
        contenu: clean,
        sujet: sujet || null,
      });
      const msg = r.data.message;
      if (msg) {
        setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
      }
      setTexte("");
      setEmojiOpen(false);
      chargerConversations(search);
      scrollBottom();
      inputRef.current?.focus();
    } catch (err) {
      toast?.erreur(messageErreur(err, "Envoi impossible."));
    } finally {
      setSending(false);
    }
  };

  const supprimerMsg = async (m) => {
    const ok = await toast.confirmer({
      titre: "Supprimer le message",
      message: "Supprimer définitivement ce message pour les deux participants ?",
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!ok) return;
    try {
      await api.delete(`/messages/${m.id}`);
      setMessages((prev) => prev.filter((x) => x.id !== m.id));
      chargerConversations(search);
      reloadBadges?.();
      toast.succes("Message supprimé.");
    } catch (err) {
      toast?.erreur(messageErreur(err, "Suppression impossible."));
    }
  };

  const appliquerModele = (tpl) => {
    setSujet(tpl.sujet);
    setTexte(tpl.texte);
    inputRef.current?.focus();
  };

  const totalNonLus = conversations.reduce((s, c) => s + (Number(c.unread_caissier) || 0), 0);
  const totalInternesNonLus = Number(badges?.internes_non_lus) || 0;

  return (
    <div className="space-y-3.5">
      <div className="topbar">
        <h1 className="flex items-center gap-2">
          <MessageCircleIcon size={19} className="text-primary" />
          {isAdmin ? "Messagerie Administration & Équipe" : "Messagerie"}
        </h1>
        <div className="msg-cashier-profile">
          <UserIcon size={15} />
          <span>Profil actif : <strong>{user?.nom || user?.username}</strong></span>
        </div>
      </div>

      <Tabs value={mainTab} onValueChange={handleMainTabChange} className="w-full">
        <TabsList className="w-full sm:w-auto">
          {isAdmin ? (
            <>
              <TabsTrigger value="interne" className="flex-1 sm:flex-initial">
                <UsersIcon size={15} className="shrink-0" />
                <span>Équipe (Caissier & Marchandise)</span>
                {totalInternesNonLus > 0 && (
                  <Badge
                    variant={mainTab === "interne" ? "outline" : "default"}
                    className={cn(
                      "tabular-nums text-[11px] px-1.5 py-0",
                      mainTab === "interne" && "bg-white/20 text-white border-white/30"
                    )}
                  >
                    {totalInternesNonLus}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="clients" className="flex-1 sm:flex-initial">
                <PhoneIcon size={15} className="shrink-0" />
                <span>Clients externes</span>
                {totalNonLus > 0 && (
                  <Badge
                    variant={mainTab === "clients" ? "outline" : "default"}
                    className={cn(
                      "tabular-nums text-[11px] px-1.5 py-0",
                      mainTab === "clients" && "bg-white/20 text-white border-white/30"
                    )}
                  >
                    {totalNonLus}
                  </Badge>
                )}
              </TabsTrigger>
            </>
          ) : (
            <>
              <TabsTrigger value="clients" className="flex-1 sm:flex-initial">
                <PhoneIcon size={15} className="shrink-0" />
                <span>Clients externes</span>
                {totalNonLus > 0 && (
                  <Badge
                    variant={mainTab === "clients" ? "outline" : "default"}
                    className={cn(
                      "tabular-nums text-[11px] px-1.5 py-0",
                      mainTab === "clients" && "bg-white/20 text-white border-white/30"
                    )}
                  >
                    {totalNonLus}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="interne" className="flex-1 sm:flex-initial">
                <UsersIcon size={15} className="shrink-0" />
                <span>Admin & Équipe</span>
                {totalInternesNonLus > 0 && (
                  <Badge
                    variant={mainTab === "interne" ? "outline" : "default"}
                    className={cn(
                      "tabular-nums text-[11px] px-1.5 py-0",
                      mainTab === "interne" && "bg-white/20 text-white border-white/30"
                    )}
                  >
                    {totalInternesNonLus}
                  </Badge>
                )}
              </TabsTrigger>
            </>
          )}
        </TabsList>

        <TabsContent value="interne">
          <InternalMessaging lastEvent={lastEvent} reloadBadges={reloadBadges} badges={badges} />
        </TabsContent>

        <TabsContent value="clients">
          <Card className="p-0 overflow-hidden">
            <div className="messenger-shell border-0 shadow-none bg-transparent">
              <aside className={cn("messenger-sidebar", activeConv && "hidden md:flex")}>
                <div className="messenger-side-head">
                  <div className="flex items-center gap-2">
                    <strong>Discussions</strong>
                    {totalNonLus > 0 && <Badge variant="default" className="tabular-nums">{totalNonLus}</Badge>}
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    onClick={() => setNewOpen((o) => !o)}
                    title="Contacter un client par son numéro"
                  >
                    {newOpen ? <XIcon size={13} /> : <PlusIcon size={13} />} Nouveau
                  </Button>
                </div>

            {newOpen && (
              <form className="messenger-new-form space-y-2" onSubmit={creerConversation}>
                <Input
                  type="tel"
                  value={newTel}
                  onChange={(e) => setNewTel(e.target.value)}
                  placeholder="N° téléphone (ex: 034...)"
                  required
                />
                <Input
                  value={newNom}
                  onChange={(e) => setNewNom(e.target.value)}
                  placeholder="Nom client (optionnel)"
                />
                <Button type="submit" size="sm" className="w-full">
                  Ouvrir le fil
                </Button>
              </form>
            )}

            <div className="messenger-search">
              <div className="relative">
                <SearchIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher par téléphone..."
                  className="h-9 pl-9"
                />
              </div>
            </div>

            <div className="messenger-conv-list">
              {loadingList ? (
                <div className="messenger-empty-list">Chargement des conversations...</div>
              ) : conversations.length === 0 ? (
                <div className="messenger-empty-list">
                  Aucune conversation pour le moment. Les messages des clients externes apparaîtront ici.
                </div>
              ) : (
                conversations.map((c) => {
                  const actif = Number(c.id) === Number(activeId);
                  const nonLu = Number(c.unread_caissier) || 0;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={"messenger-conv-item" + (actif ? " active" : "") + (nonLu > 0 ? " unread" : "")}
                      onClick={() => ouvrirConversation(c.id)}
                    >
                      <div className="messenger-conv-avatar">
                        <PhoneIcon size={16} />
                      </div>
                      <div className="messenger-conv-meta">
                        <div className="messenger-conv-top">
                          <span className="messenger-conv-phone">{c.telephone}</span>
                          <span className="messenger-conv-time">
                            {formatDateHeure(c.last_message_at || c.updated_at)}
                          </span>
                        </div>
                        <div className="messenger-conv-bottom">
                          <span className="messenger-conv-preview">
                            {c.client_nom ? `${c.client_nom} · ` : ""}
                            {c.last_message
                              ? `${c.last_sender_type === "caissier" ? `${c.last_sender_name}: ` : ""}${c.last_message}`
                              : "Aucun message"}
                          </span>
                          {nonLu > 0 && <Badge variant="default" className="tabular-nums">{nonLu}</Badge>}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <section className={cn("messenger-main", !activeConv && "hidden md:flex")}>
            {!activeConv ? (
              <div className="messenger-placeholder">
                <div className="messenger-placeholder-icon">
                  <MessageCircleIcon size={34} />
                </div>
                <h3>Messagerie FCE</h3>
                <p>
                  Sélectionnez une conversation client (identifiée par son numéro de téléphone) pour répondre à une réclamation, expliquer une annulation inattendue ou rappeler le règlement intérieur.
                </p>
              </div>
            ) : (
              <>
                <header className="messenger-thread-head">
                  <div className="messenger-thread-peer min-w-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="md:hidden shrink-0"
                      onClick={() => { setActiveConv(null); setActiveId(null); }}
                      aria-label="Retour aux discussions"
                    >
                      <ArrowLeftIcon size={14} /> Retour
                    </Button>
                    <div className="messenger-conv-avatar">
                      <PhoneIcon size={17} />
                    </div>
                    <div className="min-w-0">
                      <div className="messenger-thread-phone truncate">{activeConv.telephone}</div>
                      <div className="messenger-thread-sub truncate">
                        {activeConv.client_nom ? `Client : ${activeConv.client_nom}` : "Client externe"} · {messages.length} message(s)
                      </div>
                    </div>
                  </div>
                  <div className="msg-cashier-chip">
                    <UserIcon size={13} />
                    <span>Réponse en tant que <strong>{user?.nom || user?.username}</strong></span>
                  </div>
                </header>

                <div className="messenger-feed" ref={feedRef}>
                  {loadingThread ? (
                    <div className="messenger-empty-list">Chargement des messages...</div>
                  ) : messages.length === 0 ? (
                    <div className="messenger-empty-list">
                      Aucun message dans cette discussion. Envoyez le premier message ci-dessous.
                    </div>
                  ) : (
                    messages.map((m) => {
                      const estCaissier = m.sender_type === "caissier";
                      return (
                        <div key={m.id} className={"messenger-msg " + (estCaissier ? "mine" : "theirs")}>
                          <div className="messenger-msg-sender">
                            {estCaissier ? m.sender_name : `Client · ${m.sender_name}`}
                          </div>
                          <div className="messenger-msg-row">
                            <div className={"messenger-bubble " + (estCaissier ? "mine" : "theirs")}>
                              {m.sujet && <div className="messenger-bubble-tag">{m.sujet}</div>}
                              <div className="messenger-bubble-text">{m.contenu}</div>
                              <div className="messenger-bubble-meta">
                                <span>{formatDateHeure(m.created_at)}</span>
                                {estCaissier && (
                                  <span className="messenger-read-flag" title={m.lu_par_client ? "Lu par le client" : "Envoyé"}>
                                    <CheckCheckIcon size={12} /> {m.lu_par_client ? "Lu" : "Envoyé"}
                                  </span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="messenger-del-btn"
                              title="Supprimer ce message"
                              aria-label="Supprimer ce message"
                              onClick={() => supprimerMsg(m)}
                            >
                              <TrashIcon size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="messenger-templates">
                  <span className="messenger-templates-label">Réponses rapides :</span>
                  {MODELES_CAISSIER.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      className="cm-sujet-chip"
                      onClick={() => appliquerModele(tpl)}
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
                    className="h-9 w-full sm:w-auto sm:min-w-[150px] shrink-0"
                    value={sujet}
                    onChange={(e) => setSujet(e.target.value)}
                    aria-label="Sujet du message"
                  >
                    <option value="">Sujet (optionnel)</option>
                    {SUJETS_CLIENT.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                    <option value="Confirmation">Confirmation</option>
                  </Select>

                  <Input
                    ref={inputRef}
                    value={texte}
                    onChange={(e) => setTexte(e.target.value)}
                    placeholder={`Répondre à ${activeConv.telephone} en tant que ${user?.nom || user?.username}...`}
                    maxLength={2000}
                    className="h-9 flex-1"
                  />
                  <Button size="sm" type="submit" disabled={sending || !texte.trim()}>
                    <SendIcon size={14} /> Envoyer
                  </Button>
                </form>
              </>
            )}
          </section>
        </div>
      </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
