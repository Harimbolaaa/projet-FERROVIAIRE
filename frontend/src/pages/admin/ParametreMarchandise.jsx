import { useEffect, useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
import StatusMessage from "../../components/StatusMessage";
import Pagination from "../../components/Pagination";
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
const inactif = { opacity: 0.55 };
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
    <div className="card">
      <h3><PackageIcon size={17} /> {titre} ({lignes.length})</h3>
      {aide && <p className="hint" style={{ marginTop: 0 }}>{aide}</p>}
      {liste.error && <div className="hint warning">{liste.error}</div>}
      <form onSubmit={submit} style={{ marginBottom: 12 }}>
        <div className="grid grid-3">
          <div className="form-row"><label>Nom</label><input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} placeholder={placeholder} required /></div>
          <div className="form-row"><label>TVA (%)</label><input type="number" min="0" max="100" step="any" value={form.tva_taux} onChange={(e) => setForm({ ...form, tva_taux: e.target.value })} required /></div>
          <div className="form-row">
            <label>Statut</label>
            <select value={form.actif ? "1" : "0"} onChange={(e) => setForm({ ...form, actif: e.target.value === "1" })}>
              <option value="1">Actif</option>
              <option value="0">Inactif</option>
            </select>
          </div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button className="btn sm" type="submit">{edit ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> {ajout}</>}</button>
          {edit && <button className="btn sm secondary" type="button" onClick={vider}><XIcon size={14} /> Annuler</button>}
        </div>
      </form>
      <table className="table">
        <thead><tr><th>Nom</th><th>TVA</th><th>Statut</th><th></th></tr></thead>
        <tbody>
          {lignes.length === 0 && <tr><td colSpan={4} style={{ color: "var(--muted)" }}>{liste.loading ? "Chargement..." : "Aucune valeur."}</td></tr>}
          {pageLignes.map((l) => (
            <tr key={l.id} style={edit === l.id ? { background: "var(--primary-soft)" } : undefined}>
              <td style={l.actif ? undefined : inactif}>{l.nom}</td>
              <td>{Number(l.tva_taux ?? 20)}%</td>
              <td>{l.actif ? "Actif" : <span className="tag">Inactif</span>}</td>
              <td className="actions">
                <button className="btn sm" onClick={() => { setEdit(l.id); setForm({ nom: l.nom, actif: l.actif, tva_taux: String(l.tva_taux ?? 20) }); }}><EditIcon size={13} /> Modifier</button>
                <button className="btn sm secondary" onClick={() => basculer(l)}><PowerIcon size={13} /> {l.actif ? "Désactiver" : "Réactiver"}</button>
                <button className="btn sm danger" onClick={() => supprimer(l)}><TrashIcon size={13} /> Suppr</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination page={safePage} limit={LIMIT} total={lignes.length} onChange={setPage} />
    </div>
  );
}

// Menu admin « Paramètres Marchandises » : zones (ajout, modification, désactivation, suppression), gares,
// types de marchandise, tarifs par kg (type × zone) et piqûre (montant fixe). Aucune TVA. Seul l'admin y accède.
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

  // Exécute une action, affiche le résultat (succès ou message d'erreur du serveur).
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

  // Zones : ajout, modification, désactivation / réactivation, suppression.
  // Une zone utilisée se désactive au lieu de se supprimer, pour garder l'historique.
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
    <div>
      <div className="topbar"><h1><SettingsIcon size={22} /> Paramètres Marchandises</h1></div>
      {garesApi.error && <div className="card hint warning">{garesApi.error}</div>}
      <div className="grid grid-2">
        <div className="card">
          <h3><LayersIcon size={17} /> Zones ({zones.length})</h3>
          {zonesApi.error && <div className="hint warning">{zonesApi.error}</div>}
          <form onSubmit={enregistrerZone} style={{ marginBottom: 12 }}>
            <div className="grid grid-2">
              <div className="form-row"><label>Numéro</label><input type="number" min="1" step="1" value={zForm.numero} onChange={(e) => setZForm({ ...zForm, numero: e.target.value })} required /></div>
              <div className="form-row"><label>Nom</label><input value={zForm.nom} onChange={(e) => setZForm({ ...zForm, nom: e.target.value })} placeholder="Ex. Zone 4" /></div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="btn sm" type="submit">{zEdit ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> Ajouter zone</>}</button>
              {zEdit && <button className="btn sm secondary" type="button" onClick={viderZone}><XIcon size={14} /> Annuler</button>}
            </div>
          </form>
          <table className="table">
            <thead><tr><th>Numéro</th><th>Nom</th><th>Statut</th><th></th></tr></thead>
            <tbody>
              {zones.length === 0 && <tr><td colSpan={4} style={{ color: "var(--muted)" }}>{zonesApi.loading ? "Chargement..." : "Aucune zone."}</td></tr>}
              {pageZones.map((z) => (
                <tr key={z.id} style={zEdit === z.id ? { background: "var(--primary-soft)" } : undefined}>
                  <td style={z.actif ? undefined : inactif}>{z.numero}</td>
                  <td style={z.actif ? undefined : inactif}>{z.nom}</td>
                  <td>{z.actif ? "Actif" : <span className="tag">Inactif</span>}</td>
                  <td className="actions">
                    <button className="btn sm" onClick={() => { setZEdit(z.id); setZForm({ numero: z.numero, nom: z.nom || "" }); }}><EditIcon size={13} /> Modifier</button>
                    <button className="btn sm secondary" onClick={() => basculerZone(z)}><PowerIcon size={13} /> {z.actif ? "Désactiver" : "Réactiver"}</button>
                    <button className="btn sm danger" onClick={() => supprimerZone(z)}><TrashIcon size={13} /> Suppr</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={safeZPage} limit={LIMIT} total={zones.length} onChange={setZPage} />
        </div>

        <div className="card">
          <h3><MapPinIcon size={17} /> Gares ({gares.length})</h3>
          <form onSubmit={enregistrerGare} style={{ marginBottom: 12 }}>
            <div className="form-row"><label>Nom</label><input value={gForm.nom} onChange={(e) => setGForm({ ...gForm, nom: e.target.value })} required /></div>
            <div className="grid grid-2">
              <div className="form-row"><label>Code</label><input value={gForm.code} onChange={(e) => setGForm({ ...gForm, code: e.target.value.toUpperCase() })} required /></div>
              <div className="form-row">
                <label>Zone</label>
                <select value={gForm.zone_id} onChange={(e) => setGForm({ ...gForm, zone_id: e.target.value })} required>
                  <option value="">--</option>
                  {zones.filter((z) => z.actif || z.id === gForm.zone_id).map((z) => <option key={z.id} value={z.id}>Zone {z.numero}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="btn sm" type="submit">{gEdit ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> Ajouter gare</>}</button>
              {gEdit && <button className="btn sm secondary" type="button" onClick={viderGare}><XIcon size={14} /> Annuler</button>}
            </div>
          </form>
          <table className="table">
            <thead><tr><th>Nom</th><th>Code</th><th>Zone</th><th>Statut</th><th></th></tr></thead>
            <tbody>
              {gares.length === 0 && <tr><td colSpan={5} style={{ color: "var(--muted)" }}>Aucune gare.</td></tr>}
              {pageGares.map((g) => (
                <tr key={g.id} style={gEdit === g.id ? { background: "var(--primary-soft)" } : undefined}>
                  <td style={g.actif ? undefined : inactif}>{g.nom}</td>
                  <td style={g.actif ? undefined : inactif}>{g.code}</td>
                  <td>{g.zone_numero ? "Zone " + g.zone_numero : <span className="tag danger">Zone manquante</span>}</td>
                  <td>{g.actif ? "Actif" : <span className="tag">Inactif</span>}</td>
                  <td className="actions">
                    <button className="btn sm" onClick={() => { setGEdit(g.id); setGForm({ nom: g.nom, code: g.code, zone_id: g.zone_id || "" }); }}><EditIcon size={13} /> Modifier</button>
                    <button className="btn sm secondary" onClick={() => basculerGare(g)}><PowerIcon size={13} /> {g.actif ? "Désactiver" : "Réactiver"}</button>
                    <button className="btn sm danger" onClick={() => supprimerGare(g)}><TrashIcon size={13} /> Suppr</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={safeGPage} limit={LIMIT} total={gares.length} onChange={setGPage} />
        </div>
      </div>

      <div className="grid grid-2">
        <Referentiel
          titre="Type de marchandise" chemin="/types-marchandise" ajout="Ajouter Type de marchandise"
          libelle="Type" placeholder="Ex. PPN" action={action} confirmer={confirmer}
          enregistre={() => { tarifs.reload(); typesApi.reload(); designationsApi.reload(); }}
          aide="Proposés dans le formulaire d'ajout. Un type utilisé dans des expéditions se désactive au lieu de se supprimer."
        />

        <div className="card">
          <h3><TagIcon size={17} /> Désignations par type ({designationsList.length})</h3>
          <p className="hint" style={{ marginTop: 0 }}>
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
            style={{ marginBottom: 12 }}
          >
            <div className="grid grid-2">
              <div className="form-row">
                <label>Type</label>
                <select value={selectedDesType} onChange={(e) => setDesType(e.target.value)}>
                  {typesList.map((t) => <option key={t.id} value={t.nom}>{t.nom}</option>)}
                </select>
              </div>
              <div className="form-row">
                <label>Désignation</label>
                <input value={desNom} onChange={(e) => setDesNom(e.target.value)} placeholder="Ex. Vary, Gasoil..." required />
              </div>
            </div>
            <button className="btn sm" type="submit"><PlusIcon size={14} /> Ajouter désignation</button>
          </form>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {designationsList.filter((d) => d.type === selectedDesType).length === 0 && (
              <span className="hint" style={{ margin: 0 }}>Aucune désignation enregistrée pour {selectedDesType}.</span>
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
        </div>
      </div>

      <div className="card">
        <h3><TagIcon size={17} /> Tarifs par kg (Ar) ({typesList.length})</h3>
        <p className="hint" style={{ marginTop: 0 }}>Prix du kilo selon le type et la zone du trajet. Modifiez une case puis quittez-la pour l'enregistrer.</p>
        {tarifs.error && <div className="hint warning">{tarifs.error}</div>}
        <table className="table">
          <thead><tr><th>Type</th>{zonesActives.map((z) => <th key={z.id}>Zone {z.numero}</th>)}</tr></thead>
          <tbody>
            {typesList.length === 0 && <tr><td colSpan={1 + zonesActives.length} style={{ color: "var(--muted)" }}>Aucun type de marchandise.</td></tr>}
            {pageTypes.map((t) => (
              <tr key={t.id}>
                <td style={t.actif ? undefined : inactif}>{t.nom}</td>
                {zonesActives.map((zone) => {
                  const z = zone.numero;
                  const cle = t.nom + "|" + z;
                  const actuel = (tarifs.data || []).find((x) => x.type === t.nom && x.zone === z)?.tarif_kg ?? "";
                  return (
                    <td key={zone.id}>
                      <input type="number" min="0" step="any" style={{ width: 90 }} value={saisies[cle] ?? actuel}
                        onChange={(e) => setSaisies({ ...saisies, [cle]: e.target.value })}
                        onBlur={async () => {
                          if (saisies[cle] === undefined || saisies[cle] === "" || Number(saisies[cle]) === actuel) { setSaisies(({ [cle]: _, ...reste }) => reste); return; }
                          const ok = await action(() => api.put("/parametre-marchandise/tarifs", { type: t.nom, zone: z, tarif_kg: saisies[cle] }), "Tarif enregistré");
                          setSaisies(({ [cle]: _, ...reste }) => reste);
                          if (ok) tarifs.reload();
                        }} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={safeTPage} limit={LIMIT} total={typesList.length} onChange={setTPage} />
      </div>

      <div className="card">
        <h3><WalletIcon size={17} /> Piqûre</h3>
        <p className="hint" style={{ marginTop: 0 }}>Valeur fixe (en Ar, 1 000 Ar par défaut) ajoutée à chaque facture : NET À PAYER = TOTAL HT + TVA + piqûre.</p>
        <form onSubmit={async (e) => { e.preventDefault(); if (await action(() => api.put("/parametre-marchandise/piqure", { montant: piqure }), "Piqûre enregistrée")) piqureApi.reload(); }}>
          <div className="form-row" style={{ maxWidth: 200 }}><label>Piqûre (Ar)</label><input type="number" min="0" step="any" value={piqure} onChange={(e) => setPiqure(e.target.value)} required /></div>
          <button className="btn sm" type="submit"><SaveIcon size={14} /> Enregistrer</button>
        </form>
      </div>

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
