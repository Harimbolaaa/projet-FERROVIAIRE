import { useCallback, useEffect, useMemo, useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
import { aujourdhui, formatNombre } from "../../utils/dates";
import Facture from "../../components/Facture";
import Pagination from "../../components/Pagination";
import StatusMessage from "../../components/StatusMessage";
import TypeDesignationPicker from "../../components/TypeDesignationPicker";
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

  // Zone automatique selon la gare de départ et la gare d'arrivée (zone max entre les deux gares).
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
    // NET À PAYER = TOTAL HT + TVA + piqûre (valeur fixe saisie par l'admin).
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
      succes(r.data.message || "Ajout réussi");
      vider();
      liste.reload();
      setFacture(r.data);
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
    <div>
      <div className="topbar"><h1>{editing ? <><EditIcon size={22} /> Modifier la facture</> : <><PackageIcon size={22} /> Ajout d'une expédition</>}</h1></div>
      <form className="card" onSubmit={valider}>
        <div className="grid grid-4">
          <div className="form-row"><label>Date</label><input type="date" value={form.date} onChange={(e) => maj({ date: e.target.value })} required /></div>
          <div className="form-row"><label>Heure</label><input type="time" value={form.heure} onChange={(e) => maj({ heure: e.target.value })} /></div>
          <div className="form-row">
            <label>Gare de départ</label>
            <select value={form.gare_depart_id} onChange={(e) => maj({ gare_depart_id: e.target.value })} required>
              <option value="">--</option>
              {gares.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nom} ({g.code}){zoneDeGare(g) ? ` — Zone ${zoneDeGare(g)}` : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label>Gare d&apos;arrivée</label>
            <select value={form.gare_arrivee_id} onChange={(e) => maj({ gare_arrivee_id: e.target.value })} required>
              <option value="">--</option>
              {gares.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nom} ({g.code}){zoneDeGare(g) ? ` — Zone ${zoneDeGare(g)}` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-3">
          <div className="form-row"><label>Client</label><input value={form.client} onChange={(e) => maj({ client: e.target.value })} required /></div>
          <div className="form-row"><label>Tél</label><input type="tel" value={form.tel} onChange={(e) => maj({ tel: e.target.value })} /></div>
          <div className="form-row">
            <label>Zone (automatique)</label>
            <input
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

        <h3><PackageIcon size={17} /> Articles ({form.lignes.length} / {MAX_LIGNES})</h3>
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead><tr><th>Désignation</th><th>Type</th><th>Sigle</th><th>Nombre de colis</th><th>Poids (kg)</th><th>Tarif/kg</th><th>Montant HT</th><th>TVA</th><th></th></tr></thead>
            <tbody>
              {form.lignes.map((l, i) => (
                <tr key={i}>
                  <td><input value={l.designation} onChange={(e) => majDesignation(i, e.target.value)} placeholder="Ex. Vary, Gasoil..." required /></td>
                  <td>
                    <TypeDesignationPicker
                      value={l.type}
                      designation={l.designation}
                      types={config.types}
                      designations={config.designations || []}
                      onChangeType={(type) => majLigne(i, { type })}
                      onSelect={({ type, designation }) => majLigne(i, { type, designation })}
                      onAddDesignation={ajouterDesignation}
                    />
                  </td>
                  <td><input value={l.sigle} onChange={(e) => majLigne(i, { sigle: e.target.value })} style={{ width: 90 }} /></td>
                  <td><input type="number" min="1" step="1" value={l.nombre_colis} onChange={(e) => majLigne(i, { nombre_colis: e.target.value })} style={{ width: 90 }} required /></td>
                  <td><input type="number" min="0" step="any" value={l.poids_kg} onChange={(e) => majLigne(i, { poids_kg: e.target.value })} style={{ width: 90 }} required /></td>
                  <td>{calcul.lignes[i].tarif ? formatNombre(calcul.lignes[i].tarif) : "-"}</td>
                  <td>{formatNombre(calcul.lignes[i].ht)}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {l.type ? (
                      <span>{calcul.lignes[i].tvaTaux}%{calcul.lignes[i].tva > 0 ? ` (${formatNombre(calcul.lignes[i].tva)})` : ""}</span>
                    ) : "-"}
                  </td>
                  <td>{form.lignes.length > 1 && <button type="button" className="btn sm danger" onClick={() => maj({ lignes: form.lignes.filter((_, k) => k !== i) })} title="Retirer cet article"><XIcon size={13} /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <button type="button" className="btn sm secondary" onClick={ajouterLigne}>
            <PlusIcon size={14} /> Ajouter un article
          </button>
          {form.lignes.length >= MAX_LIGNES && (
            <span className="hint warning">
              Limite de {MAX_LIGNES} lignes atteinte : validez puis passez à une nouvelle facture pour d&apos;autres articles.
            </span>
          )}
        </div>

        <div style={{ textAlign: "right", margin: "12px 0" }}>
          <div>TOTAL HT : <b>{formatNombre(calcul.ht)} Ar</b></div>
          <div>TVA : <b>{formatNombre(calcul.tva)} Ar</b></div>
          <div>Piqûre : <b>{formatNombre(calcul.piqure)} Ar</b></div>
          <div style={{ fontSize: 18 }}>NET À PAYER : <b>{formatNombre(calcul.net)} Ar</b></div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn" type="submit" disabled={envoi}>
            {editing ? <><SaveIcon size={15} /> Enregistrer la modification</> : <><CheckIcon size={15} /> Valider et générer la facture</>}
          </button>
          {editing && <button className="btn secondary" type="button" onClick={vider}><XIcon size={15} /> Annuler</button>}
        </div>
      </form>

      <div className="card">
        <h3><FileTextIcon size={17} /> Factures du jour ({factures.length}) — {formatNombre(factures.reduce((s, f) => s + f.net, 0))} Ar</h3>
        {liste.error && <div className="hint warning">{liste.error}</div>}
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead><tr><th>Sigle</th><th>Heure</th><th>Client</th><th>Trajet</th><th>Désignation</th><th>Type</th><th>Poids (kg)</th><th>Articles</th><th>Colis</th><th>Net à payer</th><th></th></tr></thead>
            <tbody>
              {factures.length === 0 && <tr><td colSpan={11} style={{ color: "var(--muted)" }}>{liste.loading ? "Chargement..." : "Aucune facture aujourd'hui."}</td></tr>}
              {pageFactures.map((f) => (
                <tr key={f.id} style={editing === f.id ? { background: "var(--primary-soft)" } : undefined}>
                  <td title={`Facture N° ${String(f.id).padStart(6, "0")}`}>{f.sigles || "-"}</td>
                  <td>{f.heure?.slice(0, 5) || "-"}</td>
                  <td>{f.client}</td>
                  <td>{f.gare_depart_nom} → {f.gare_arrivee_nom}</td>
                  <td style={{ maxWidth: 220 }}>{f.designations || "-"}</td>
                  <td>{f.types || "-"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{formatNombre(f.total_poids ?? 0)}</td>
                  <td>{f.nb_lignes}</td>
                  <td>{formatNombre(f.total_colis)}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{formatNombre(f.net)} Ar</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button className="btn sm" onClick={() => ouvrir(f.id)}><FileTextIcon size={13} /> Facture</button>{" "}
                    <button className="btn sm secondary" onClick={() => modifier(f.id)}><EditIcon size={13} /> Modifier</button>{" "}
                    <button className="btn sm danger" onClick={() => supprimer(f)}><TrashIcon size={13} /> Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={safePage} limit={LIMIT} total={factures.length} onChange={setPage} />
      </div>
      {facture && <Facture facture={facture} onClose={() => setFacture(null)} />}
      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
