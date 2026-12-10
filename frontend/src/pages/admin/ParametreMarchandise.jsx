import { useEffect, useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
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
  SettingsIcon,
  LayersIcon,
  MapPinIcon,
  PackageIcon,
  TagIcon,
  WalletIcon,
  PlusIcon,
  SaveIcon,
  XIcon,
  EditIcon,
  PowerIcon,
  TrashIcon,
} from "../../components/Icons";

const LIMIT = 15;
const GARE_VIDE = { nom: "", code: "", zone_id: "" };
const ZONE_VIDE = { numero: "", nom: "" };
const TOUT = {};
const PRODUIT_DEFAUT = { nom: "", actif: true, tva_taux: "20" };

// Référentiel (types de marchandise) : formulaire d'ajout / modification avec taux TVA (%) et statut Actif / Inactif.
function Referentiel({ titre, chemin, ajout, libelle, placeholder, aide, action, confirmer, enregistre }) {
  const liste = useApi(chemin, TOUT);
  const lignes = liste.data || [];
  const [form, setForm] = useState(PRODUIT_DEFAUT);
  const [edit, setEdit] = useState(null);
  const [page, setPage] = useState(1);
  const vider = () => { setForm(PRODUIT_DEFAUT); setEdit(null); };
  const recharger = () => { liste.reload(); enregistre?.(); };

  const safePage = Math.min(page, Math.max(1, Math.ceil(lignes.length / LIMIT)));
  const pageLignes = lignes.slice((safePage - 1) * LIMIT, safePage * LIMIT);

  const submit = async (e) => {
    e.preventDefault();
    const ok = await action(() => (edit ? api.put(`${chemin}/${edit}`, form) : api.post(chemin, form)), edit ? `${libelle} modifié(e)` : `${libelle} ajouté(e)`);
    if (ok) { vider(); recharger(); }
  };

  const basculer = async (l) => {
    const ok = await confirmer({
      titre: l.actif ? "Désactiver" : "Réactiver",
      message: `${l.actif ? "Désactiver" : "Réactiver"} « ${l.nom} » ?`,
      ouiLabel: l.actif ? "Oui, désactiver" : "Oui, réactiver",
      nonLabel: "Non",
      type: l.actif ? "warning" : "success",
    });
    if (!ok) return;
    if (await action(() => api.put(`${chemin}/${l.id}`, { actif: !l.actif }), l.actif ? "Désactivé(e)" : "Réactivé(e)")) recharger();
  };

  const supprimer = async (l) => {
    const ok = await confirmer({
      titre: "Confirmer la suppression",
      message: `Supprimer « ${l.nom} » ?`,
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!ok) return;
    if (await action(() => api.delete(`${chemin}/${l.id}`), "Suppression réussie")) { if (edit === l.id) vider(); recharger(); }
  };

  return (
    <Card className={edit ? "border-primary/60 ring-2 ring-primary/20" : undefined}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <PackageIcon size={16} className="text-primary" /> {titre}
        </CardTitle>
        <Badge variant="outline" className="tabular-nums">{lignes.length}</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {aide && <p className="hint m-0">{aide}</p>}
        {liste.error && <div className="hint warning">{liste.error}</div>}
        <form onSubmit={submit} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <Label className="text-xs">Nom</Label>
              <Input className="h-9" value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} placeholder={placeholder} required />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">TVA (%)</Label>
              <Input className="h-9" type="number" min="0" max="100" step="any" value={form.tva_taux} onChange={(e) => setForm({ ...form, tva_taux: e.target.value })} required />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Statut</Label>
              <Select className="h-9" value={form.actif ? "1" : "0"} onChange={(e) => setForm({ ...form, actif: e.target.value === "1" })}>
                <option value="1">Actif</option>
                <option value="0">Inactif</option>
              </Select>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" type="submit">
              {edit ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> {ajout}</>}
            </Button>
            {edit && (
              <Button size="sm" variant="outline" type="button" onClick={vider}>
                <XIcon size={14} /> Annuler
              </Button>
            )}
          </div>
        </form>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type &amp; TVA</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lignes.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="text-muted-foreground">
                  {liste.loading ? "Chargement..." : "Aucune valeur."}
                </TableCell>
              </TableRow>
            )}
            {pageLignes.map((l) => (
              <TableRow key={l.id} className={edit === l.id ? "bg-primary/10" : undefined}>
                <TableCell className={l.actif ? "" : "opacity-55"}>
                  <div className="flex flex-col leading-tight">
                    <span className="font-medium">{l.nom}</span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">TVA {Number(l.tva_taux ?? 20)}%</span>
                  </div>
                </TableCell>
                <TableCell>{l.actif ? <Badge variant="success">Actif</Badge> : <Badge variant="outline">Inactif</Badge>}</TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    <Button size="xs" onClick={() => { setEdit(l.id); setForm({ nom: l.nom, actif: l.actif, tva_taux: String(l.tva_taux ?? 20) }); }}>
                      <EditIcon size={12} /> Modif.
                    </Button>
                    <Button size="xs" variant="outline" onClick={() => basculer(l)}>
                      <PowerIcon size={12} /> {l.actif ? "Désact." : "Réact."}
                    </Button>
                    <Button size="xs" variant="destructive" onClick={() => supprimer(l)}>
                      <TrashIcon size={12} /> Suppr
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Pagination page={safePage} limit={LIMIT} total={lignes.length} onChange={setPage} />
      </CardContent>
    </Card>
  );
}

// Menu admin « Paramètres Marchandises » : zones, gares, types de marchandise, tarifs par kg et piqûre.
export default function ParametreMarchandise() {
  const garesApi = useApi("/gares", TOUT);
  const gares = garesApi.data || [];
  const zonesApi = useApi("/zones", TOUT);
  const zones = zonesApi.data || [];
  const zonesActives = zones.filter((z) => z.actif);
  const [zForm, setZForm] = useState(ZONE_VIDE);
  const [zEdit, setZEdit] = useState(null);
  const [gForm, setGForm] = useState(GARE_VIDE);
  const [gEdit, setGEdit] = useState(null);
  const [zPage, setZPage] = useState(1);
  const [gPage, setGPage] = useState(1);
  const [tPage, setTPage] = useState(1);
  const tarifs = useApi("/parametre-marchandise/tarifs", TOUT);
  const typesApi = useApi("/types-marchandise", TOUT);
  const typesList = typesApi.data || [];
  const designationsApi = useApi("/types-marchandise/designations", TOUT);
  const designationsList = designationsApi.data || [];
  const [desType, setDesType] = useState("PPN");
  const [desNom, setDesNom] = useState("");
  const piqureApi = useApi("/parametre-marchandise/piqure", TOUT);
  const { status, succes, erreur, confirmer, fermer } = useStatus();
  const [saisies, setSaisies] = useState({});
  const [piqure, setPiqure] = useState("");
  useEffect(() => { if (piqureApi.data) setPiqure(String(piqureApi.data.montant)); }, [piqureApi.data]);
  const selectedDesType = typesList.some((t) => t.nom === desType) ? desType : typesList[0]?.nom || "";

  const safeZPage = Math.min(zPage, Math.max(1, Math.ceil(zones.length / LIMIT)));
  const safeGPage = Math.min(gPage, Math.max(1, Math.ceil(gares.length / LIMIT)));
  const safeTPage = Math.min(tPage, Math.max(1, Math.ceil(typesList.length / LIMIT)));
  const pageZones = zones.slice((safeZPage - 1) * LIMIT, safeZPage * LIMIT);
  const pageGares = gares.slice((safeGPage - 1) * LIMIT, safeGPage * LIMIT);
  const pageTypes = typesList.slice((safeTPage - 1) * LIMIT, safeTPage * LIMIT);

  const action = async (fn, message) => {
    try {
      await fn();
      succes(message);
      return true;
    } catch (err) {
      erreur(messageErreur(err, "L'opération a échoué."));
      return false;
    }
  };

  const viderZone = () => { setZForm(ZONE_VIDE); setZEdit(null); };
  const enregistrerZone = async (e) => {
    e.preventDefault();
    const ok = await action(() => (zEdit ? api.put(`/zones/${zEdit}`, zForm) : api.post("/zones", zForm)), zEdit ? "Zone modifiée" : "Zone ajoutée");
    if (ok) { viderZone(); zonesApi.reload(); tarifs.reload(); }
  };
  const basculerZone = async (z) => {
    const ok = await confirmer({
      titre: z.actif ? "Désactiver la zone" : "Réactiver la zone",
      message: `${z.actif ? "Désactiver" : "Réactiver"} la zone ${z.numero}${z.nom ? ` (${z.nom})` : ""} ?`,
      ouiLabel: z.actif ? "Oui, désactiver" : "Oui, réactiver",
      nonLabel: "Non",
      type: z.actif ? "warning" : "success",
    });
    if (!ok) return;
    if (await action(() => api.put(`/zones/${z.id}`, { actif: !z.actif }), z.actif ? "Zone désactivée" : "Zone réactivée")) { zonesApi.reload(); garesApi.reload(); }
  };
  const supprimerZone = async (z) => {
    const ok = await confirmer({
      titre: "Supprimer la zone",
      message: `Supprimer la zone ${z.numero}${z.nom ? ` (${z.nom})` : ""} ?`,
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!ok) return;
    if (await action(() => api.delete(`/zones/${z.id}`), "Zone supprimée")) { if (zEdit === z.id) viderZone(); zonesApi.reload(); tarifs.reload(); }
  };

  const viderGare = () => { setGForm(GARE_VIDE); setGEdit(null); };
  const enregistrerGare = async (e) => {
    e.preventDefault();
    const ok = await action(() => (gEdit ? api.put(`/gares/${gEdit}`, gForm) : api.post("/gares", gForm)), gEdit ? "Gare modifiée" : "Gare ajoutée");
    if (ok) { viderGare(); garesApi.reload(); }
  };
  const basculerGare = async (g) => {
    const ok = await confirmer({
      titre: g.actif ? "Désactiver la gare" : "Réactiver la gare",
      message: `${g.actif ? "Désactiver" : "Réactiver"} la gare « ${g.nom} » ?`,
      ouiLabel: g.actif ? "Oui, désactiver" : "Oui, réactiver",
      nonLabel: "Non",
      type: g.actif ? "warning" : "success",
    });
    if (!ok) return;
    if (await action(() => api.put(`/gares/${g.id}`, { actif: !g.actif }), g.actif ? "Gare désactivée" : "Gare réactivée")) garesApi.reload();
  };
  const supprimerGare = async (g) => {
    const ok = await confirmer({
      titre: "Supprimer la gare",
      message: `Supprimer la gare « ${g.nom} » ?`,
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!ok) return;
    if (await action(() => api.delete(`/gares/${g.id}`), "Gare supprimée")) { if (gEdit === g.id) viderGare(); garesApi.reload(); }
  };

  return (
    <div className="space-y-3.5">
      <div className="topbar">
        <h1 className="flex items-center gap-2">
          <SettingsIcon size={19} className="text-primary" /> Paramètres Marchandises
        </h1>
      </div>

      {garesApi.error && (
        <Card className="border-amber-500/40">
          <CardContent className="py-3 text-sm text-amber-600 dark:text-amber-400">{garesApi.error}</CardContent>
        </Card>
      )}

      <Tabs defaultValue="gares-zones">
        <TabsList>
          <TabsTrigger value="gares-zones">
            <MapPinIcon size={14} /> Gares &amp; Zones ({gares.length + zones.length})
          </TabsTrigger>
          <TabsTrigger value="types-designations">
            <PackageIcon size={14} /> Types &amp; Désignations ({typesList.length})
          </TabsTrigger>
          <TabsTrigger value="tarifs-piqure">
            <TagIcon size={14} /> Tarifs par kg &amp; Piqûre
          </TabsTrigger>
        </TabsList>

        <TabsContent value="gares-zones">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Card className={zEdit ? "border-primary/60 ring-2 ring-primary/20" : undefined}>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <LayersIcon size={16} className="text-primary" /> Zones
            </CardTitle>
            <Badge variant="outline" className="tabular-nums">{zones.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            {zonesApi.error && <div className="hint warning">{zonesApi.error}</div>}
            <form onSubmit={enregistrerZone} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-xs">Numéro</Label>
                  <Input className="h-9" type="number" min="1" step="1" value={zForm.numero} onChange={(e) => setZForm({ ...zForm, numero: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Nom</Label>
                  <Input className="h-9" value={zForm.nom} onChange={(e) => setZForm({ ...zForm, nom: e.target.value })} placeholder="Ex. Zone 4" />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" type="submit">
                  {zEdit ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> Ajouter zone</>}
                </Button>
                {zEdit && (
                  <Button size="sm" variant="outline" type="button" onClick={viderZone}>
                    <XIcon size={14} /> Annuler
                  </Button>
                )}
              </div>
            </form>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Zone</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {zones.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-muted-foreground">
                      {zonesApi.loading ? "Chargement..." : "Aucune zone."}
                    </TableCell>
                  </TableRow>
                )}
                {pageZones.map((z) => (
                  <TableRow key={z.id} className={zEdit === z.id ? "bg-primary/10" : undefined}>
                    <TableCell className={z.actif ? "" : "opacity-55"}>
                      <div className="flex flex-col leading-tight">
                        <span className="font-medium tabular-nums">N° {z.numero}</span>
                        {z.nom ? <span className="text-[11px] text-muted-foreground">{z.nom}</span> : null}
                      </div>
                    </TableCell>
                    <TableCell>{z.actif ? <Badge variant="success">Actif</Badge> : <Badge variant="outline">Inactif</Badge>}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button size="xs" onClick={() => { setZEdit(z.id); setZForm({ numero: z.numero, nom: z.nom || "" }); }}>
                          <EditIcon size={12} /> Modif.
                        </Button>
                        <Button size="xs" variant="outline" onClick={() => basculerZone(z)}>
                          <PowerIcon size={12} /> {z.actif ? "Désact." : "Réact."}
                        </Button>
                        <Button size="xs" variant="destructive" onClick={() => supprimerZone(z)}>
                          <TrashIcon size={12} /> Suppr
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={safeZPage} limit={LIMIT} total={zones.length} onChange={setZPage} />
          </CardContent>
        </Card>

        <Card className={gEdit ? "border-primary/60 ring-2 ring-primary/20" : undefined}>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <MapPinIcon size={16} className="text-primary" /> Gares
            </CardTitle>
            <Badge variant="outline" className="tabular-nums">{gares.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={enregistrerGare} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-xs">Nom</Label>
                  <Input className="h-9" value={gForm.nom} onChange={(e) => setGForm({ ...gForm, nom: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Code</Label>
                  <Input className="h-9" value={gForm.code} onChange={(e) => setGForm({ ...gForm, code: e.target.value.toUpperCase() })} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Zone</Label>
                  <Select className="h-9" value={gForm.zone_id} onChange={(e) => setGForm({ ...gForm, zone_id: e.target.value })} required>
                    <option value="">--</option>
                    {zones.filter((z) => z.actif || z.id === gForm.zone_id).map((z) => <option key={z.id} value={z.id}>Zone {z.numero}</option>)}
                  </Select>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" type="submit">
                  {gEdit ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> Ajouter gare</>}
                </Button>
                {gEdit && (
                  <Button size="sm" variant="outline" type="button" onClick={viderGare}>
                    <XIcon size={14} /> Annuler
                  </Button>
                )}
              </div>
            </form>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Gare</TableHead>
                  <TableHead>Zone &amp; Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {gares.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-muted-foreground">Aucune gare.</TableCell>
                  </TableRow>
                )}
                {pageGares.map((g) => (
                  <TableRow key={g.id} className={gEdit === g.id ? "bg-primary/10" : undefined}>
                    <TableCell className={g.actif ? "" : "opacity-55"}>
                      <div className="flex flex-col leading-tight">
                        <span className="font-medium">{g.nom}</span>
                        <span className="font-mono text-[11px] text-muted-foreground">{g.code}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-0.5 leading-tight">
                        <span>{g.zone_numero ? "Zone " + g.zone_numero : <Badge variant="destructive">Zone manquante</Badge>}</span>
                        {g.actif ? <Badge variant="success">Actif</Badge> : <Badge variant="outline">Inactif</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button size="xs" onClick={() => { setGEdit(g.id); setGForm({ nom: g.nom, code: g.code, zone_id: g.zone_id || "" }); }}>
                          <EditIcon size={12} /> Modif.
                        </Button>
                        <Button size="xs" variant="outline" onClick={() => basculerGare(g)}>
                          <PowerIcon size={12} /> {g.actif ? "Désact." : "Réact."}
                        </Button>
                        <Button size="xs" variant="destructive" onClick={() => supprimerGare(g)}>
                          <TrashIcon size={12} /> Suppr
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={safeGPage} limit={LIMIT} total={gares.length} onChange={setGPage} />
          </CardContent>
        </Card>
          </div>
        </TabsContent>

        <TabsContent value="types-designations">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Referentiel
          titre="Type de marchandise"
          chemin="/types-marchandise"
          ajout="Ajouter Type de marchandise"
          libelle="Type"
          placeholder="Ex. PPN"
          action={action}
          confirmer={confirmer}
          enregistre={() => { tarifs.reload(); typesApi.reload(); designationsApi.reload(); }}
          aide="Proposés dans le formulaire d'ajout. Un type utilisé dans des expéditions se désactive au lieu de se supprimer."
        />

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <TagIcon size={16} className="text-primary" /> Désignations par type
            </CardTitle>
            <Badge variant="outline" className="tabular-nums">{designationsList.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="hint m-0">
              Modèles proposés au survol de chaque type lors de la saisie des factures.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!selectedDesType || !desNom.trim()) return;
                const ok = await action(
                  () => api.post("/types-marchandise/designations", { type: selectedDesType, nom: desNom.trim() }),
                  "Désignation ajoutée"
                );
                if (ok) {
                  setDesNom("");
                  designationsApi.reload();
                }
              }}
              className="space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-xs">Type</Label>
                  <Select className="h-9" value={selectedDesType} onChange={(e) => setDesType(e.target.value)}>
                    {typesList.map((t) => <option key={t.id} value={t.nom}>{t.nom}</option>)}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Désignation</Label>
                  <Input className="h-9" value={desNom} onChange={(e) => setDesNom(e.target.value)} placeholder="Ex. Vary, Gasoil..." required />
                </div>
              </div>
              <Button size="sm" type="submit"><PlusIcon size={14} /> Ajouter désignation</Button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {designationsList.filter((d) => d.type === selectedDesType).length === 0 && (
                <span className="hint m-0">Aucune désignation enregistrée pour {selectedDesType}.</span>
              )}
              {designationsList
                .filter((d) => d.type === selectedDesType)
                .map((d) => (
                  <span key={d.id} className="tdp-admin-chip">
                    <span>{d.nom}</span>
                    <button
                      type="button"
                      className="tdp-admin-chip-del"
                      title={`Supprimer « ${d.nom} »`}
                      onClick={async () => {
                        const ok = await confirmer({
                          titre: "Supprimer la désignation",
                          message: `Supprimer « ${d.nom} » de ${d.type} ?`,
                          ouiLabel: "Oui, supprimer",
                          nonLabel: "Non",
                          type: "danger",
                        });
                        if (!ok) return;
                        if (await action(() => api.delete(`/types-marchandise/designations/${d.id}`), "Désignation supprimée")) {
                          designationsApi.reload();
                        }
                      }}
                    >
                      <XIcon size={12} />
                    </button>
                  </span>
                ))}
            </div>
          </CardContent>
        </Card>
          </div>
        </TabsContent>

        <TabsContent value="tarifs-piqure" className="space-y-3.5">
          <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <TagIcon size={16} className="text-primary" /> Tarifs par kg (Ar)
          </CardTitle>
          <Badge variant="outline" className="tabular-nums">{typesList.length}</Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="hint m-0">Prix du kilo selon le type et la zone du trajet. Modifiez une case puis quittez-la pour l&apos;enregistrer.</p>
          {tarifs.error && <div className="hint warning">{tarifs.error}</div>}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                {zonesActives.map((z) => <TableHead key={z.id}>Zone {z.numero}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {typesList.length === 0 && (
                <TableRow>
                  <TableCell colSpan={1 + zonesActives.length} className="text-muted-foreground">Aucun type de marchandise.</TableCell>
                </TableRow>
              )}
              {pageTypes.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className={t.actif ? "font-medium" : "opacity-55"}>{t.nom}</TableCell>
                  {zonesActives.map((zone) => {
                    const z = zone.numero;
                    const cle = t.nom + "|" + z;
                    const actuel = (tarifs.data || []).find((x) => x.type === t.nom && x.zone === z)?.tarif_kg ?? "";
                    return (
                      <TableCell key={zone.id}>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          className="w-20 h-8 text-xs tabular-nums"
                          value={saisies[cle] ?? actuel}
                          onChange={(e) => setSaisies({ ...saisies, [cle]: e.target.value })}
                          onBlur={async () => {
                            if (saisies[cle] === undefined || saisies[cle] === "" || Number(saisies[cle]) === actuel) { setSaisies(({ [cle]: _, ...reste }) => reste); return; }
                            const ok = await action(() => api.put("/parametre-marchandise/tarifs", { type: t.nom, zone: z, tarif_kg: saisies[cle] }), "Tarif enregistré");
                            setSaisies(({ [cle]: _, ...reste }) => reste);
                            if (ok) tarifs.reload();
                          }}
                        />
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={safeTPage} limit={LIMIT} total={typesList.length} onChange={setTPage} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <WalletIcon size={16} className="text-primary" /> Piqûre
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="hint m-0">Valeur fixe (en Ar, 1 000 Ar par défaut) ajoutée à chaque facture : NET À PAYER = TOTAL HT + TVA + piqûre.</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await action(() => api.put("/parametre-marchandise/piqure", { montant: piqure }), "Piqûre enregistrée")) piqureApi.reload();
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="space-y-1 w-full sm:w-48">
              <Label className="text-xs">Piqûre (Ar)</Label>
              <Input className="h-9" type="number" min="0" step="any" value={piqure} onChange={(e) => setPiqure(e.target.value)} required />
            </div>
            <Button size="sm" type="submit"><SaveIcon size={14} /> Enregistrer</Button>
          </form>
        </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
