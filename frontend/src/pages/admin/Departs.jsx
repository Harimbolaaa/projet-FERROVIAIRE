import { useEffect, useState } from "react";
import api, { messageErreur } from "../../api";
import { useAuth } from "../../AuthContext";
import { useApi, useStatus } from "../../hooks";
import { aujourdhui, formatDateFR } from "../../utils/dates";
import StatusMessage from "../../components/StatusMessage";
import Pagination from "../../components/Pagination";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  ClockIcon,
  SettingsIcon,
  TrainIcon,
  SaveIcon,
  PlusIcon,
  EditIcon,
  TrashIcon,
  XIcon,
  CalendarIcon,
  SmartphoneIcon,
} from "../../components/Icons";

const LIMIT = 15;
const VIDE = {
  date: aujourdhui(),
  heure: "07:00",
  sens: "Fianarantsoa → Manakara",
  capacite_1ere: 32,
  capacite_2eme: 80,
  statut: "ouvert",
  notes: "",
};

const STATUT_LABELS = {
  ouvert: "Ouvert",
  complet: "Complet",
  annule: "Annulé",
  parti: "Parti",
};

export default function Departs({ embedded = false }) {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const departsApi = useApi("/departs", {});
  const configApi = useApi("/departs/config", {});
  const rows = departsApi.data || [];

  const [form, setForm] = useState(VIDE);
  const [editing, setEditing] = useState(null);
  const [tab, setTab] = useState("departs");
  const [page, setPage] = useState(1);
  const [dispoForm, setDispoForm] = useState(null);
  const [cfg, setCfg] = useState({
    capacite_1ere_defaut: 32,
    capacite_2eme_defaut: 80,
    delai_expiration_heures: 24,
    numero_mvola: "034 00 000 00",
    numero_orange_money: "032 00 000 00",
    numero_airtel_money: "033 00 000 00",
  });
  const { status, succes, erreur, confirmer, fermer } = useStatus();

  const safePage = Math.min(page, Math.max(1, Math.ceil(rows.length / LIMIT)));
  const pageRows = rows.slice((safePage - 1) * LIMIT, safePage * LIMIT);

  useEffect(() => {
    if (configApi.data) setCfg((prev) => ({ ...prev, ...configApi.data }));
  }, [configApi.data]);

  useEffect(() => {
    if (!form.date) { setDispoForm(null); return; }
    api.get("/departs/disponibilite", { params: { date: form.date } })
      .then((r) => setDispoForm(r.data))
      .catch(() => setDispoForm(null));
  }, [form.date, departsApi.data]);

  const reset = () => {
    setForm({
      ...VIDE,
      capacite_1ere: cfg.capacite_1ere_defaut || 32,
      capacite_2eme: cfg.capacite_2eme_defaut || 80,
    });
    setEditing(null);
  };

  const enregistrerConfig = async (e) => {
    e.preventDefault();
    try {
      const r = await api.put("/departs/config", cfg);
      succes(r.data.message || "Configuration Mobile Money et places enregistrée");
      configApi.reload();
      departsApi.reload();
    } catch (err) {
      erreur(messageErreur(err, "Enregistrement impossible."));
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      const r = editing ? await api.put("/departs/" + editing, form) : await api.post("/departs", form);
      succes(r.data.message || (editing ? "Départ modifié" : "Départ ajouté"));
      reset();
      departsApi.reload();
      setTab("departs");
    } catch (err) {
      erreur(messageErreur(err, "Opération impossible."));
    }
  };

  const changerStatut = async (d, statut) => {
    if (statut === "annule") {
      const ok = await confirmer({
        titre: "Annuler le départ",
        message: `Passer le départ du ${formatDateFR(d.date)} (${d.sens}) au statut Annulé ?`,
        ouiLabel: "Oui, annuler",
        nonLabel: "Non",
        type: "warning",
      });
      if (!ok) return;
    }
    try {
      await api.put("/departs/" + d.id, { statut });
      succes(`Statut du départ mis à jour : ${STATUT_LABELS[statut] || statut}`);
      departsApi.reload();
    } catch (err) {
      erreur(messageErreur(err, "Mise à jour impossible."));
    }
  };

  const supprimer = async (d) => {
    const ok = await confirmer({
      titre: "Supprimer le départ",
      message: `Supprimer le départ du ${formatDateFR(d.date)} (${d.sens}) ?`,
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!ok) return;
    try {
      const r = await api.delete("/departs/" + d.id);
      succes(r.data.message || "Départ supprimé");
      if (editing === d.id) reset();
      departsApi.reload();
    } catch (err) {
      erreur(messageErreur(err, "Suppression impossible."));
    }
  };

  const occ1 = dispoForm?.occupees_1ere || 0;
  const occ2 = dispoForm?.occupees_2eme || 0;
  const rest1Preview = Math.max(0, (Number(form.capacite_1ere) || 0) - occ1);
  const rest2Preview = Math.max(0, (Number(form.capacite_2eme) || 0) - occ2);

  return (
    <div className="space-y-3.5">
      {!embedded && (
        <div className="topbar">
          <h1 className="flex items-center gap-2">
            <ClockIcon size={19} className="text-primary" /> Configuration Mobile Money, Places &amp; Départs
          </h1>
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="departs">
            <TrainIcon size={14} /> Départs programmés ({rows.length})
          </TabsTrigger>
          <TabsTrigger value="depart">
            {editing ? <EditIcon size={14} /> : <CalendarIcon size={14} />}
            {editing ? "Modifier le départ" : "Ajuster un départ"}
          </TabsTrigger>
          <TabsTrigger value="config">
            <SettingsIcon size={14} /> Mobile Money &amp; Défauts
          </TabsTrigger>
        </TabsList>

        <TabsContent value="config">
          <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SettingsIcon size={16} className="text-primary" /> Configuration Mobile Money &amp; Capacités par défaut
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={enregistrerConfig} className="space-y-3">
              <div className="flex items-center gap-2 text-[11px] font-bold text-primary uppercase tracking-wider">
                <SmartphoneIcon size={14} />
                <span>Numéros Mobile Money FCE (/reserver)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-xs">Numéro MVola *</Label>
                  <Input
                    className="h-9"
                    value={cfg.numero_mvola || ""}
                    onChange={(e) => setCfg({ ...cfg, numero_mvola: e.target.value })}
                    placeholder="034 00 000 00"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Numéro Orange Money *</Label>
                  <Input
                    className="h-9"
                    value={cfg.numero_orange_money || ""}
                    onChange={(e) => setCfg({ ...cfg, numero_orange_money: e.target.value })}
                    placeholder="032 00 000 00"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Numéro Airtel Money *</Label>
                  <Input
                    className="h-9"
                    value={cfg.numero_airtel_money || ""}
                    onChange={(e) => setCfg({ ...cfg, numero_airtel_money: e.target.value })}
                    placeholder="033 00 000 00"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] font-bold text-foreground uppercase tracking-wider pt-0.5">
                <TrainIcon size={14} className="text-primary" />
                <span>Places disponibles par défaut</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-xs">Places 1ère classe *</Label>
                  <Input className="h-9" type="number" min="1" value={cfg.capacite_1ere_defaut} onChange={(e) => setCfg({ ...cfg, capacite_1ere_defaut: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Places 2ème classe *</Label>
                  <Input className="h-9" type="number" min="1" value={cfg.capacite_2eme_defaut} onChange={(e) => setCfg({ ...cfg, capacite_2eme_defaut: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Expiration auto (h)</Label>
                  <Input className="h-9" type="number" min="1" value={cfg.delai_expiration_heures} onChange={(e) => setCfg({ ...cfg, delai_expiration_heures: e.target.value })} required />
                </div>
              </div>
              <Button type="submit" size="sm">
                <SaveIcon size={14} /> Enregistrer la configuration
              </Button>
            </form>
          </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="depart">
          <Card className={editing ? "border-primary/60 ring-2 ring-primary/20" : undefined}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {editing ? <><EditIcon size={16} className="text-primary" /> Modifier le départ</> : <><CalendarIcon size={16} className="text-primary" /> Ajuster les places d&apos;une date / départ</>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-xs">Date *</Label>
                  <Input className="h-9" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Heure</Label>
                  <Input className="h-9" type="time" value={form.heure} onChange={(e) => setForm({ ...form, heure: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Sens</Label>
                  <Select className="h-9" value={form.sens} onChange={(e) => setForm({ ...form, sens: e.target.value })}>
                    <option value="Fianarantsoa → Manakara">Fianarantsoa → Manakara</option>
                    <option value="Manakara → Fianarantsoa">Manakara → Fianarantsoa</option>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-xs">Places 1ère / Résa</Label>
                  <Input className="h-9" type="number" min="1" value={form.capacite_1ere} onChange={(e) => setForm({ ...form, capacite_1ere: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Places 2ème classe</Label>
                  <Input className="h-9" type="number" min="1" value={form.capacite_2eme} onChange={(e) => setForm({ ...form, capacite_2eme: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Statut</Label>
                  <Select className="h-9" value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value })}>
                    {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </Select>
                </div>
              </div>
              {dispoForm && (
                <div className="hint rounded-xl border border-slate-900/10 dark:border-white/10 bg-slate-900/[0.03] dark:bg-white/[0.04] px-3 py-2 text-xs">
                  Le {formatDateFR(form.date)} — Occupées : 1ère (<strong className="tabular-nums">{occ1}</strong>), 2ème (<strong className="tabular-nums">{occ2}</strong>) · Restantes : 1ère (<strong className="tabular-nums">{rest1Preview}</strong>), 2ème (<strong className="tabular-nums">{rest2Preview}</strong>).
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="sm">
                  {editing ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> Ajouter / Appliquer</>}
                </Button>
                {editing && (
                  <Button type="button" variant="outline" size="sm" onClick={() => { reset(); setTab("departs"); }}>
                    <XIcon size={14} /> Annuler
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="departs">
          <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <TrainIcon size={16} className="text-primary" /> Départs programmés et remplissage en temps réel
          </CardTitle>
          <Badge variant="outline" className="tabular-nums">{rows.length}</Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          {departsApi.error && <div className="hint warning">{departsApi.error}</div>}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date &amp; Heure</TableHead>
                <TableHead>Sens</TableHead>
                <TableHead className="text-right">1ère / Résa</TableHead>
                <TableHead className="text-right">2ème classe</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    {departsApi.loading ? "Chargement..." : "Aucun départ spécifique programmé (les capacités par défaut s'appliquent)."}
                  </TableCell>
                </TableRow>
              )}
              {pageRows.map((d) => (
                <TableRow key={d.id} className={editing === d.id ? "bg-primary/10" : undefined}>
                  <TableCell>
                    <div className="flex flex-col leading-tight">
                      <span className="font-semibold tabular-nums whitespace-nowrap">{formatDateFR(d.date)}</span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">{d.heure?.slice(0, 5)}</span>
                    </div>
                  </TableCell>
                  <TableCell>{d.sens}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-col items-end leading-tight tabular-nums whitespace-nowrap">
                      <span>
                        <span className="font-semibold">{d.occupees_1ere} / {d.capacite_1ere}</span>
                        {" · "}
                        <span className="font-bold text-primary">Reste {d.restantes_1ere}</span>
                      </span>
                      <span className="text-[11px] text-muted-foreground">{d.reservees_1ere} rés. + {d.vendues_1ere} bil.</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-col items-end leading-tight tabular-nums whitespace-nowrap">
                      <span>
                        <span className="font-semibold">{d.occupees_2eme} / {d.capacite_2eme}</span>
                        {" · "}
                        <span className="font-bold text-primary">Reste {d.restantes_2eme}</span>
                      </span>
                      <span className="text-[11px] text-muted-foreground">{d.reservees_2eme} rés. + {d.vendues_2eme} bil.</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Select
                      className="h-8 text-xs w-auto min-w-[96px]"
                      value={d.statut}
                      onChange={(e) => changerStatut(d, e.target.value)}
                    >
                      {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </Select>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => {
                          setEditing(d.id);
                          setForm({
                            date: d.date,
                            heure: d.heure?.slice(0, 5) || "07:00",
                            sens: d.sens,
                            capacite_1ere: d.capacite_1ere,
                            capacite_2eme: d.capacite_2eme,
                            statut: d.statut,
                            notes: d.notes || "",
                          });
                          setTab("depart");
                        }}
                      >
                        <EditIcon size={12} /> Modif.
                      </Button>
                      {isAdmin && (
                        <Button type="button" size="xs" variant="destructive" onClick={() => supprimer(d)}>
                          <TrashIcon size={12} /> Suppr
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={safePage} limit={LIMIT} total={rows.length} onChange={setPage} />
        </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
