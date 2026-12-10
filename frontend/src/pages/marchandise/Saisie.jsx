import { useCallback, useEffect, useMemo, useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
import { aujourdhui, formatNombre } from "../../utils/dates";
import Facture from "../../components/Facture";
import Pagination from "../../components/Pagination";
import StatusMessage from "../../components/StatusMessage";
import TypeDesignationPicker from "../../components/TypeDesignationPicker";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  PackageIcon,
  EditIcon,
  PlusIcon,
  SaveIcon,
  XIcon,
  TrashIcon,
  FileTextIcon,
  CheckIcon,
} from "../../components/Icons";

const LIMIT = 15;
const MAX_LIGNES = 11;
const ZONE_PAR_CODE = {
  FIA: 1, VHM: 1, SBV: 1, APT: 1, RNM: 1, ADV: 1,
  MDR: 2, TLG: 2, ABJ: 2, MPT: 2, ION: 2,
  MHB: 3, MBK: 3, FNB: 3,
};
const zoneDeGare = (g) => Number(g?.zone_numero) || ZONE_PAR_CODE[String(g?.code || "").toUpperCase()] || null;
const heureActuelle = () => new Date().toTimeString().slice(0, 5);
const LIGNE = () => ({ designation: "", type: "", sigle: "", nombre_colis: 1, poids_kg: "" });
const VIDE = () => ({ date: aujourdhui(), heure: heureActuelle(), gare_depart_id: "", gare_arrivee_id: "", client: "", tel: "", lignes: [LIGNE()] });
const arrondi = (n) => Math.round(n * 100) / 100;
const normTexte = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

// Ajout d'une expédition : un client, un trajet, plusieurs articles → une facture (11 lignes par page).
export default function Saisie() {
  const [gares, setGares] = useState([]);
  const [config, setConfig] = useState({ types: [], tarifs: [], piqure: 0, designations: [] });
  const [form, setForm] = useState(VIDE);
  const [editing, setEditing] = useState(null);
  const [facture, setFacture] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState("saisie");
  const { status, succes, erreur, confirmer, fermer } = useStatus();

  useEffect(() => {
    Promise.all([api.get("/gares?actif=1"), api.get("/factures/config")])
      .then(([g, c]) => { setGares(g.data); setConfig(c.data); })
      .catch((err) => erreur(messageErreur(err, "Impossible de charger les données.")));
  }, [erreur]);

  const [jour] = useState(aujourdhui);
  const params = useMemo(() => ({ date: jour }), [jour]);
  const liste = useApi("/factures", params);
  const factures = Array.isArray(liste.data) ? liste.data : [];
  const safePage = Math.min(page, Math.max(1, Math.ceil(factures.length / LIMIT)));
  const pageFactures = factures.slice((safePage - 1) * LIMIT, safePage * LIMIT);

  const gareDepart = useMemo(() => gares.find((g) => String(g.id) === String(form.gare_depart_id)) || null, [gares, form.gare_depart_id]);
  const gareArrivee = useMemo(() => gares.find((g) => String(g.id) === String(form.gare_arrivee_id)) || null, [gares, form.gare_arrivee_id]);
  const zone = useMemo(() => {
    const zd = zoneDeGare(gareDepart);
    const za = zoneDeGare(gareArrivee);
    if (!zd || !za) return null;
    return Math.max(zd, za);
  }, [gareDepart, gareArrivee]);

  const piqureFixe = Number(config.piqure) || 0;
  const calcul = useMemo(() => {
    const lignes = form.lignes.map((l) => {
      const type = config.types.find((t) => t.nom === l.type);
      const tarif = zone && type ? config.tarifs.find((t) => t.type === type.nom && t.zone === zone)?.tarif_kg || 0 : 0;
      const poids = Number(l.poids_kg) || 0;
      const ht = arrondi(poids * tarif);
      const tvaTaux = type ? Number(type.tva_taux ?? (type.nom.toLowerCase() === "carburant" ? 0 : 20)) : 0;
      const tva = arrondi((ht * tvaTaux) / 100);
      return { tarif, tvaTaux, tva, ht };
    });
    const ht = arrondi(lignes.reduce((s, l) => s + l.ht, 0));
    const tva = arrondi(lignes.reduce((s, l) => s + l.tva, 0));
    const piqure = arrondi(piqureFixe);
    return { lignes, ht, tva, piqure, net: arrondi(ht + tva + piqure) };
  }, [form.lignes, config, zone, piqureFixe]);

  const maj = (patch) => setForm((f) => ({ ...f, ...patch }));
  const majLigne = (i, patch) => setForm((f) => ({ ...f, lignes: f.lignes.map((l, k) => (k === i ? { ...l, ...patch } : l)) }));
  const majDesignation = (i, val) => {
    const key = normTexte(val);
    setForm((f) => ({
      ...f,
      lignes: f.lignes.map((l, k) => {
        if (k !== i) return l;
        if (!key) return { ...l, designation: val };
        const matches = (config.designations || []).filter((d) => normTexte(d.nom) === key);
        const activeMatch =
          matches.find((d) => normTexte(d.type) === normTexte(l.type) && config.types.some((t) => normTexte(t.nom) === normTexte(d.type))) ||
          matches.find((d) => config.types.some((t) => normTexte(t.nom) === normTexte(d.type)));
        const resolvedType = activeMatch
          ? config.types.find((t) => normTexte(t.nom) === normTexte(activeMatch.type))?.nom || activeMatch.type
          : l.type;
        return { ...l, designation: val, type: resolvedType };
      }),
    }));
  };
  const vider = () => { setForm(VIDE()); setEditing(null); };
  const ajouterLigne = () => {
    if (form.lignes.length >= MAX_LIGNES) {
      erreur(`Limite de ${MAX_LIGNES} lignes atteinte : validez cette facture puis changez de nouvelle facture.`);
      return;
    }
    maj({ lignes: [...form.lignes, LIGNE()] });
  };

  const ajouterDesignation = async (typeNom, nomDesignation) => {
    try {
      const r = await api.post("/types-marchandise/designations", { type: typeNom, nom: nomDesignation });
      const created = r.data;
      setConfig((prev) => ({
        ...prev,
        designations: [
          ...(prev.designations || []).filter((d) => d.id !== created.id),
          { id: created.id, type: created.type, nom: created.nom, actif: true },
        ],
      }));
      succes(created.message || `Désignation « ${created.nom} » ajoutée à ${created.type}`);
      return created;
    } catch (err) {
      erreur(messageErreur(err, "Impossible d'ajouter cette désignation."));
      return null;
    }
  };

  const valider = async (e) => {
    e.preventDefault();
    if (!zone) return erreur("Choisissez deux gares ayant une zone.");
    if (String(form.gare_depart_id) === String(form.gare_arrivee_id)) {
      return erreur("La gare de départ et la gare d'arrivée doivent être différentes.");
    }
    if (form.lignes.length > MAX_LIGNES) {
      return erreur(`Maximum ${MAX_LIGNES} lignes par facture : changez de nouvelle facture pour les articles suivants.`);
    }
    const idxTypeManquant = form.lignes.findIndex((l) => !l.type);
    if (idxTypeManquant !== -1) return erreur(`Ligne ${idxTypeManquant + 1} : choisissez le type de marchandise.`);
    setEnvoi(true);
    try {
      const corps = { ...form, lignes: form.lignes.map((l) => ({ ...l, nombre_colis: Number(l.nombre_colis), poids_kg: Number(l.poids_kg) })) };
      const r = editing ? await api.put("/factures/" + editing, corps) : await api.post("/factures", corps);
      const wasEditing = Boolean(editing);
      succes(r.data.message || "Ajout réussi");
      vider();
      liste.reload();
      setFacture(r.data);
      if (wasEditing) setTab("liste");
    } catch (err) {
      erreur(messageErreur(err, "Enregistrement échoué"));
    } finally {
      setEnvoi(false);
    }
  };

  const ouvrir = useCallback(async (id) => {
    try { setFacture((await api.get("/factures/" + id)).data); } catch (err) { erreur(messageErreur(err, "Facture introuvable")); }
  }, [erreur]);

  const modifier = async (id) => {
    try {
      const f = (await api.get("/factures/" + id)).data;
      setEditing(id);
      setForm({
        date: f.date, heure: (f.heure || "").slice(0, 5), gare_depart_id: f.gare_depart_id, gare_arrivee_id: f.gare_arrivee_id,
        client: f.client, tel: f.tel || "",
        lignes: f.lignes.map((l) => ({ designation: l.designation, type: l.type, sigle: l.sigle || "", nombre_colis: l.nombre_colis || 1, poids_kg: l.poids_kg })),
      });
      setTab("saisie");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) { erreur(messageErreur(err, "Chargement impossible")); }
  };

  const supprimer = async (f) => {
    const ok = await confirmer({
      titre: "Supprimer la facture",
      message: `Supprimer la facture N° ${String(f.id).padStart(6, "0")} (${f.client}) et ses articles ?`,
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!ok) return;
    try {
      const r = await api.delete("/factures/" + f.id);
      if (editing === f.id) vider();
      succes(r.data.message || "Suppression réussie");
      liste.reload();
    } catch (err) { erreur(messageErreur(err, "Suppression échouée")); }
  };

  return (
    <div className="space-y-3.5">
      <div className="topbar">
        <h1 className="flex items-center gap-2">
          {editing ? <><EditIcon size={19} className="text-primary" /> Modifier la facture</> : <><PackageIcon size={19} className="text-primary" /> Ajout d&apos;une expédition</>}
        </h1>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="saisie">
            {editing ? <EditIcon size={14} /> : <PlusIcon size={14} />}
            {editing ? "Modifier la facture" : "Nouvelle expédition"}
          </TabsTrigger>
          <TabsTrigger value="liste">
            <FileTextIcon size={14} />
            Factures du jour ({factures.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="saisie">
          <Card className={editing ? "border-primary/60 ring-2 ring-primary/20" : undefined}>
        <CardContent className="p-4">
          <form onSubmit={valider} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs">Date</Label>
                <Input className="h-9" type="date" value={form.date} onChange={(e) => maj({ date: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Heure</Label>
                <Input className="h-9" type="time" value={form.heure} onChange={(e) => maj({ heure: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Gare de départ</Label>
                <Select className="h-9" value={form.gare_depart_id} onChange={(e) => maj({ gare_depart_id: e.target.value })} required>
                  <option value="">--</option>
                  {gares.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nom} ({g.code}){zoneDeGare(g) ? ` — Zone ${zoneDeGare(g)}` : ""}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Gare d&apos;arrivée</Label>
                <Select className="h-9" value={form.gare_arrivee_id} onChange={(e) => maj({ gare_arrivee_id: e.target.value })} required>
                  <option value="">--</option>
                  {gares.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nom} ({g.code}){zoneDeGare(g) ? ` — Zone ${zoneDeGare(g)}` : ""}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs">Client</Label>
                <Input className="h-9" value={form.client} onChange={(e) => maj({ client: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tél</Label>
                <Input className="h-9" type="tel" value={form.tel} onChange={(e) => maj({ tel: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Zone (automatique)</Label>
                <Input
                  className="h-9"
                  readOnly
                  value={zone ? "Zone " + zone : ""}
                  placeholder={
                    zoneDeGare(gareDepart) && !gareArrivee
                      ? `Départ Zone ${zoneDeGare(gareDepart)} — choisir l'arrivée`
                      : !gareDepart && zoneDeGare(gareArrivee)
                        ? `Arrivée Zone ${zoneDeGare(gareArrivee)} — choisir le départ`
                        : "Choisir les gares"
                  }
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold m-0">
                  <PackageIcon size={16} className="text-primary" /> Articles
                </h3>
                <Badge variant="outline" className="tabular-nums">{form.lignes.length} / {MAX_LIGNES}</Badge>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Désignation</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Sigle</TableHead>
                    <TableHead>Colis</TableHead>
                    <TableHead>Poids (kg)</TableHead>
                    <TableHead className="text-right">Tarif/kg</TableHead>
                    <TableHead className="text-right">Montant HT</TableHead>
                    <TableHead className="text-right">TVA</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {form.lignes.map((l, i) => (
                    <TableRow key={i}>
                      <TableCell className="min-w-[125px]">
                        <Input className="h-8 text-xs" value={l.designation} onChange={(e) => majDesignation(i, e.target.value)} placeholder="Ex. Vary, Gasoil..." required />
                      </TableCell>
                      <TableCell>
                        <TypeDesignationPicker
                          value={l.type}
                          designation={l.designation}
                          types={config.types}
                          designations={config.designations || []}
                          onChangeType={(type) => majLigne(i, { type })}
                          onSelect={({ type, designation }) => majLigne(i, { type, designation })}
                          onAddDesignation={ajouterDesignation}
                        />
                      </TableCell>
                      <TableCell>
                        <Input value={l.sigle} onChange={(e) => majLigne(i, { sigle: e.target.value })} className="h-8 w-16 text-xs" />
                      </TableCell>
                      <TableCell>
                        <Input type="number" min="1" step="1" value={l.nombre_colis} onChange={(e) => majLigne(i, { nombre_colis: e.target.value })} className="h-8 w-16 text-xs tabular-nums" required />
                      </TableCell>
                      <TableCell>
                        <Input type="number" min="0" step="any" value={l.poids_kg} onChange={(e) => majLigne(i, { poids_kg: e.target.value })} className="h-8 w-20 text-xs tabular-nums" required />
                      </TableCell>
                      <TableCell className="text-right tabular-nums whitespace-nowrap">{calcul.lignes[i].tarif ? formatNombre(calcul.lignes[i].tarif) : "-"}</TableCell>
                      <TableCell className="text-right tabular-nums font-medium whitespace-nowrap">{formatNombre(calcul.lignes[i].ht)}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">
                        {l.type ? (
                          <span>{calcul.lignes[i].tvaTaux}%{calcul.lignes[i].tva > 0 ? ` (${formatNombre(calcul.lignes[i].tva)})` : ""}</span>
                        ) : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        {form.lignes.length > 1 && (
                          <Button
                            type="button"
                            size="xs"
                            variant="destructive"
                            onClick={() => maj({ lignes: form.lignes.filter((_, k) => k !== i) })}
                            title="Retirer cet article"
                          >
                            <XIcon size={13} />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button type="button" size="sm" variant="outline" onClick={ajouterLigne}>
                  <PlusIcon size={14} /> Ajouter un article
                </Button>
                {form.lignes.length >= MAX_LIGNES && (
                  <span className="hint warning m-0">
                    Limite de {MAX_LIGNES} lignes atteinte : validez puis passez à une nouvelle facture pour d&apos;autres articles.
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 pt-2 border-t border-slate-900/10 dark:border-white/10">
              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="sm" disabled={envoi}>
                  {editing ? <><SaveIcon size={14} /> Enregistrer la modification</> : <><CheckIcon size={14} /> Valider et générer la facture</>}
                </Button>
                {editing && (
                  <Button variant="outline" size="sm" type="button" onClick={() => { vider(); setTab("liste"); }}>
                    <XIcon size={14} /> Annuler
                  </Button>
                )}
              </div>
              <div className="text-left sm:text-right space-y-0.5 text-xs sm:text-sm tabular-nums">
                <div>TOTAL HT : <b>{formatNombre(calcul.ht)} Ar</b> · TVA : <b>{formatNombre(calcul.tva)} Ar</b> · Piqûre : <b>{formatNombre(calcul.piqure)} Ar</b></div>
                <div className="text-base sm:text-lg font-extrabold text-primary">NET À PAYER : {formatNombre(calcul.net)} Ar</div>
              </div>
            </div>
          </form>
        </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="liste">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <FileTextIcon size={16} className="text-primary" /> Factures du jour ({factures.length})
          </CardTitle>
          <Badge variant="default" className="tabular-nums">
            {formatNombre(factures.reduce((s, f) => s + f.net, 0))} Ar
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          {liste.error && <div className="hint warning">{liste.error}</div>}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sigle / Heure</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Trajet</TableHead>
                <TableHead>Marchandise</TableHead>
                <TableHead className="text-right">Poids / Colis</TableHead>
                <TableHead className="text-right">Net à payer</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {factures.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground">
                    {liste.loading ? "Chargement..." : "Aucune facture aujourd'hui."}
                  </TableCell>
                </TableRow>
              )}
              {pageFactures.map((f) => (
                <TableRow key={f.id} className={editing === f.id ? "bg-primary/10" : undefined}>
                  <TableCell title={`Facture N° ${String(f.id).padStart(6, "0")}`}>
                    <div className="flex flex-col leading-tight">
                      <span className="font-mono text-xs font-medium">{f.sigles || "-"}</span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">{f.heure?.slice(0, 5) || "-"}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{f.client}</TableCell>
                  <TableCell>{f.gare_depart_nom} → {f.gare_arrivee_nom}</TableCell>
                  <TableCell>
                    <div className="flex flex-col leading-tight max-w-[200px]">
                      <span className="truncate font-medium" title={f.designations || "-"}>{f.designations || "-"}</span>
                      <span className="text-[11px] text-muted-foreground truncate">{f.types || "-"}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-col items-end leading-tight tabular-nums whitespace-nowrap">
                      <span className="font-medium">{formatNombre(f.total_poids ?? 0)} kg</span>
                      <span className="text-[11px] text-muted-foreground">{f.nb_lignes} art. · {formatNombre(f.total_colis)} col.</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums font-semibold">{formatNombre(f.net)} Ar</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <Button size="xs" onClick={() => ouvrir(f.id)}><FileTextIcon size={12} /> Facture</Button>
                      <Button size="xs" variant="outline" onClick={() => modifier(f.id)}><EditIcon size={12} /> Modif.</Button>
                      <Button size="xs" variant="destructive" onClick={() => supprimer(f)}><TrashIcon size={12} /> Suppr</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={safePage} limit={LIMIT} total={factures.length} onChange={setPage} />
        </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {facture && <Facture facture={facture} onClose={() => setFacture(null)} />}
      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
