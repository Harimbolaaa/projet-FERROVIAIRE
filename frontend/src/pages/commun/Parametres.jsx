import { useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
import { formatNombre } from "../../utils/dates";
import StatusMessage from "../../components/StatusMessage";
import Pagination from "../../components/Pagination";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  SettingsIcon,
  LayersIcon,
  MapPinIcon,
  TagIcon,
  PlusIcon,
  SaveIcon,
  XIcon,
  EditIcon,
  TrashIcon,
  PowerIcon,
} from "../../components/Icons";

const ZONE_VIDE = { numero: "", nom: "" };
const GARE_VIDE = { nom: "", code: "", zone_id: "" };
const TARIF_VIDE = { categorie: "", description: "", montant: 0, zone_id: "" };
const LIMIT = 15;
const TOUT = {};

const MESSAGES = {
  "/zones": { nom: "cette zone", ajout: "Zone ajoutée", modif: "Zone modifiée", suppr: "Zone supprimée" },
  "/gares": { nom: "cette gare", ajout: "Gare ajoutée", modif: "Gare modifiée", suppr: "Gare supprimée", off: "Gare désactivée", on: "Gare réactivée" },
  "/tarifs": { nom: "ce tarif", ajout: "Tarif ajouté", modif: "Tarif modifié", suppr: "Tarif supprimé", off: "Tarif désactivé", on: "Tarif réactivé" },
};

// Paramètres (zones, gares, tarifs), communs au caissier et à l'admin.
export default function Parametres() {
  const garesApi = useApi("/gares", TOUT);
  const zonesApi = useApi("/zones", TOUT);
  const tarifsApi = useApi("/tarifs", TOUT);
  const gares = garesApi.data || [];
  const zones = zonesApi.data || [];
  const tarifs = tarifsApi.data || [];
  const erreurChargement = garesApi.error || zonesApi.error || tarifsApi.error;
  const [zForm, setZForm] = useState(ZONE_VIDE);
  const [gForm, setGForm] = useState(GARE_VIDE);
  const [tForm, setTForm] = useState(TARIF_VIDE);
  const [zEdit, setZEdit] = useState(null);
  const [gEdit, setGEdit] = useState(null);
  const [tEdit, setTEdit] = useState(null);
  const [zPage, setZPage] = useState(1);
  const [gPage, setGPage] = useState(1);
  const [tPage, setTPage] = useState(1);
  const { status, succes, erreur, confirmer, fermer } = useStatus();

  const load = () => { garesApi.reload(); zonesApi.reload(); tarifsApi.reload(); };

  const action = async (fn, message) => {
    try {
      await fn();
      succes(message);
      load();
      return true;
    } catch (err) {
      erreur(messageErreur(err, "L'opération a échoué."));
      return false;
    }
  };

  const enregistrer = (chemin, id, form, vider) => async (e) => {
    e.preventDefault();
    const ok = await action(
      () => (id ? api.put(`${chemin}/${id}`, form) : api.post(chemin, form)),
      id ? MESSAGES[chemin].modif : MESSAGES[chemin].ajout
    );
    if (ok) vider();
  };

  const supprimer = async (chemin, id, label) => {
    const okConfirm = await confirmer({
      titre: "Confirmer la suppression",
      message: `Supprimer ${label || MESSAGES[chemin].nom} ?`,
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!okConfirm) return;
    const ok = await action(() => api.delete(`${chemin}/${id}`), MESSAGES[chemin].suppr);
    if (!ok) return;
    if (chemin === "/zones" && zEdit === id) viderZone();
    if (chemin === "/gares" && gEdit === id) viderGare();
    if (chemin === "/tarifs" && tEdit === id) viderTarif();
  };

  const basculer = async (chemin, ligne, label) => {
    const okConfirm = await confirmer({
      titre: ligne.actif ? "Désactiver" : "Réactiver",
      message: `${ligne.actif ? "Désactiver" : "Réactiver"} ${label || MESSAGES[chemin].nom} ?`,
      ouiLabel: ligne.actif ? "Oui, désactiver" : "Oui, réactiver",
      nonLabel: "Non",
      type: ligne.actif ? "warning" : "success",
    });
    if (!okConfirm) return;
    action(() => api.put(`${chemin}/${ligne.id}`, { actif: !ligne.actif }), ligne.actif ? MESSAGES[chemin].off : MESSAGES[chemin].on);
  };

  const viderZone = () => { setZForm(ZONE_VIDE); setZEdit(null); };
  const viderGare = () => { setGForm(GARE_VIDE); setGEdit(null); };
  const viderTarif = () => { setTForm(TARIF_VIDE); setTEdit(null); };

  const categories = [...new Set(tarifs.map((t) => t.categorie))];
  const tarifsTries = [...tarifs].sort(
    (a, b) => categories.indexOf(a.categorie) - categories.indexOf(b.categorie) || (a.zone_numero || 0) - (b.zone_numero || 0)
  );

  const safeZPage = Math.min(zPage, Math.max(1, Math.ceil(zones.length / LIMIT)));
  const safeGPage = Math.min(gPage, Math.max(1, Math.ceil(gares.length / LIMIT)));
  const safeTPage = Math.min(tPage, Math.max(1, Math.ceil(tarifsTries.length / LIMIT)));
  const pageZones = zones.slice((safeZPage - 1) * LIMIT, safeZPage * LIMIT);
  const pageGares = gares.slice((safeGPage - 1) * LIMIT, safeGPage * LIMIT);
  const pageTarifs = tarifsTries.slice((safeTPage - 1) * LIMIT, safeTPage * LIMIT);

  return (
    <div className="space-y-5">
      <div className="topbar">
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight">
          <SettingsIcon size={22} className="text-primary" /> Paramètres Voyageurs
        </h1>
      </div>

      {erreurChargement && (
        <Card className="border-amber-500/40">
          <CardContent className="py-3 text-sm text-amber-600 dark:text-amber-400">{erreurChargement}</CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className={zEdit ? "border-primary/60 ring-2 ring-primary/20" : undefined}>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <LayersIcon size={17} className="text-primary" /> Zones
            </CardTitle>
            <Badge variant="outline" className="tabular-nums">{zones.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={enregistrer("/zones", zEdit, zForm, viderZone)} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Numéro</Label>
                  <Input type="number" min="1" step="1" value={zForm.numero} onChange={(e) => setZForm({ ...zForm, numero: e.target.value })} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Nom</Label>
                  <Input value={zForm.nom} onChange={(e) => setZForm({ ...zForm, nom: e.target.value })} />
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
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Numéro</TableHead>
                    <TableHead>Nom</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageZones.map((z) => (
                    <TableRow key={z.id} className={zEdit === z.id ? "bg-primary/10" : undefined}>
                      <TableCell className={z.actif ? "font-medium tabular-nums" : "opacity-55 tabular-nums"}>
                        <span className="inline-flex items-center gap-2">
                          {z.numero}
                          {!z.actif && <Badge variant="outline">Inactive</Badge>}
                        </span>
                      </TableCell>
                      <TableCell className={z.actif ? "" : "opacity-55"}>{z.nom}</TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button size="xs" onClick={() => { setZEdit(z.id); setZForm({ numero: z.numero, nom: z.nom || "" }); }}>
                            <EditIcon size={13} /> Modifier
                          </Button>
                          <Button size="xs" variant="destructive" onClick={() => supprimer("/zones", z.id, `la zone ${z.numero}`)}>
                            <TrashIcon size={13} /> Suppr
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {zones.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-muted-foreground">Aucune zone.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            <Pagination page={safeZPage} limit={LIMIT} total={zones.length} onChange={setZPage} />
          </CardContent>
        </Card>

        <Card className={gEdit ? "border-primary/60 ring-2 ring-primary/20" : undefined}>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPinIcon size={17} className="text-primary" /> Gares
            </CardTitle>
            <Badge variant="outline" className="tabular-nums">{gares.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={enregistrer("/gares", gEdit, gForm, viderGare)} className="space-y-3">
              <div className="space-y-1.5">
                <Label>Nom</Label>
                <Input value={gForm.nom} onChange={(e) => setGForm({ ...gForm, nom: e.target.value })} required />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Code</Label>
                  <Input value={gForm.code} onChange={(e) => setGForm({ ...gForm, code: e.target.value.toUpperCase() })} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Zone</Label>
                  <Select value={gForm.zone_id} onChange={(e) => setGForm({ ...gForm, zone_id: e.target.value })} required>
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
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nom</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Zone</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageGares.map((g) => (
                    <TableRow key={g.id} className={gEdit === g.id ? "bg-primary/10" : undefined}>
                      <TableCell className={g.actif ? "font-medium" : "opacity-55"}>
                        <span className="inline-flex items-center gap-2">
                          {g.nom}
                          {!g.actif && <Badge variant="outline">Inactive</Badge>}
                        </span>
                      </TableCell>
                      <TableCell className={g.actif ? "font-mono text-xs" : "opacity-55 font-mono text-xs"}>{g.code}</TableCell>
                      <TableCell>{g.zone_numero ? "Zone " + g.zone_numero : <Badge variant="destructive">Zone manquante</Badge>}</TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button size="xs" onClick={() => { setGEdit(g.id); setGForm({ nom: g.nom, code: g.code, zone_id: g.zone_id || "" }); }}>
                            <EditIcon size={13} /> Modifier
                          </Button>
                          <Button size="xs" variant="outline" onClick={() => basculer("/gares", g, `la gare « ${g.nom} »`)}>
                            <PowerIcon size={13} /> {g.actif ? "Désactiver" : "Réactiver"}
                          </Button>
                          <Button size="xs" variant="destructive" onClick={() => supprimer("/gares", g.id, `la gare « ${g.nom} »`)}>
                            <TrashIcon size={13} /> Suppr
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {gares.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-muted-foreground">Aucune gare.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            <Pagination page={safeGPage} limit={LIMIT} total={gares.length} onChange={setGPage} />
          </CardContent>
        </Card>
      </div>

      <Card className={tEdit ? "border-primary/60 ring-2 ring-primary/20" : undefined}>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <TagIcon size={17} className="text-primary" /> Tarifs par catégorie
          </CardTitle>
          <Badge variant="outline" className="tabular-nums">{tarifsTries.length}</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="hint m-0">
            Prix unitaire d&apos;une catégorie pour une zone de trajet. Un tarif « Global » s&apos;applique aux zones qui n&apos;ont pas de prix propre.
            À la saisie, le montant est calculé automatiquement : prix × nombre de passagers.
          </p>
          <form onSubmit={enregistrer("/tarifs", tEdit, tForm, viderTarif)} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label>Catégorie</Label>
                <Input list="categories-existantes" value={tForm.categorie} onChange={(e) => setTForm({ ...tForm, categorie: e.target.value })} required />
                <datalist id="categories-existantes">{categories.map((c) => <option key={c} value={c} />)}</datalist>
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Input value={tForm.description} onChange={(e) => setTForm({ ...tForm, description: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Montant (prix unitaire)</Label>
                <Input type="number" min="0" step="0.01" value={tForm.montant} onChange={(e) => setTForm({ ...tForm, montant: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Zone (optionnel)</Label>
                <Select value={tForm.zone_id} onChange={(e) => setTForm({ ...tForm, zone_id: e.target.value })}>
                  <option value="">Global</option>
                  {zones.map((z) => <option key={z.id} value={z.id}>Zone {z.numero}</option>)}
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" type="submit">
                {tEdit ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> Ajouter tarif</>}
              </Button>
              {tEdit && (
                <Button size="sm" variant="outline" type="button" onClick={viderTarif}>
                  <XIcon size={14} /> Annuler
                </Button>
              )}
            </div>
          </form>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Montant</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageTarifs.map((t) => (
                  <TableRow key={t.id} className={tEdit === t.id ? "bg-primary/10" : undefined}>
                    <TableCell className={t.actif ? "font-medium" : "opacity-55"}>
                      <span className="inline-flex items-center gap-2">
                        {t.categorie}
                        {!t.actif && <Badge variant="outline">Inactif</Badge>}
                      </span>
                    </TableCell>
                    <TableCell className={t.actif ? "" : "opacity-55"}>{t.description}</TableCell>
                    <TableCell className={t.actif ? "tabular-nums font-medium" : "opacity-55 tabular-nums"}>
                      {Number(t.montant) > 0 ? formatNombre(t.montant) : <Badge variant="destructive">Prix non défini</Badge>}
                    </TableCell>
                    <TableCell className={t.actif ? "" : "opacity-55"}>{t.zone_numero ? "Zone " + t.zone_numero : "Global"}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button size="xs" onClick={() => { setTEdit(t.id); setTForm({ categorie: t.categorie, description: t.description || "", montant: Number(t.montant), zone_id: t.zone_id || "" }); }}>
                          <EditIcon size={13} /> Modifier
                        </Button>
                        <Button size="xs" variant="outline" onClick={() => basculer("/tarifs", t, `le tarif « ${t.categorie} »`)}>
                          <PowerIcon size={13} /> {t.actif ? "Désactiver" : "Réactiver"}
                        </Button>
                        <Button size="xs" variant="destructive" onClick={() => supprimer("/tarifs", t.id, `le tarif « ${t.categorie} »`)}>
                          <TrashIcon size={13} /> Suppr
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {tarifsTries.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-muted-foreground">Aucun tarif.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <Pagination page={safeTPage} limit={LIMIT} total={tarifsTries.length} onChange={setTPage} />
        </CardContent>
      </Card>

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
