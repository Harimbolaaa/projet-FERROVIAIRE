import { useEffect, useState } from "react";
import api, { messageErreur } from "../../api";
import { useAuth } from "../../AuthContext";
import { useApi, useStatus } from "../../hooks";
import { aujourdhui, formatDateFR } from "../../utils/dates";
import StatusMessage from "../../components/StatusMessage";
import Pagination from "../../components/Pagination";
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

export default function Departs() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const departsApi = useApi("/departs", {});
  const configApi = useApi("/departs/config", {});
  const rows = departsApi.data || [];

  const [form, setForm] = useState(VIDE);
  const [editing, setEditing] = useState(null);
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
    <div>
      <div className="topbar">
        <h1><ClockIcon size={22} /> Configuration Mobile Money, Places & Départs</h1>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3><SettingsIcon size={17} /> Configuration Mobile Money & Capacités par défaut</h3>
          <form onSubmit={enregistrerConfig}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, marginBottom: 8, color: "var(--primary)" }}>
              <SmartphoneIcon size={15} />
              <span>Numéros Mobile Money FCE (affichés aux clients sur /reserver)</span>
            </div>
            <div className="grid grid-3">
              <div className="form-row">
                <label>Numéro MVola *</label>
                <input
                  value={cfg.numero_mvola || ""}
                  onChange={(e) => setCfg({ ...cfg, numero_mvola: e.target.value })}
                  placeholder="034 00 000 00"
                  required
                />
              </div>
              <div className="form-row">
                <label>Numéro Orange Money *</label>
                <input
                  value={cfg.numero_orange_money || ""}
                  onChange={(e) => setCfg({ ...cfg, numero_orange_money: e.target.value })}
                  placeholder="032 00 000 00"
                  required
                />
              </div>
              <div className="form-row">
                <label>Numéro Airtel Money *</label>
                <input
                  value={cfg.numero_airtel_money || ""}
                  onChange={(e) => setCfg({ ...cfg, numero_airtel_money: e.target.value })}
                  placeholder="033 00 000 00"
                  required
                />
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, margin: "4px 0 8px", color: "var(--text)" }}>
              <TrainIcon size={15} />
              <span>Nombre de places disponibles par défaut</span>
            </div>
            <div className="grid grid-3">
              <div className="form-row">
                <label>Places 1ère classe *</label>
                <input type="number" min="1" value={cfg.capacite_1ere_defaut} onChange={(e) => setCfg({ ...cfg, capacite_1ere_defaut: e.target.value })} required />
              </div>
              <div className="form-row">
                <label>Places 2ème classe *</label>
                <input type="number" min="1" value={cfg.capacite_2eme_defaut} onChange={(e) => setCfg({ ...cfg, capacite_2eme_defaut: e.target.value })} required />
              </div>
              <div className="form-row">
                <label>Expiration auto (heures)</label>
                <input type="number" min="1" value={cfg.delai_expiration_heures} onChange={(e) => setCfg({ ...cfg, delai_expiration_heures: e.target.value })} required />
              </div>
            </div>
            <button type="submit" className="btn sm"><SaveIcon size={14} /> Enregistrer la configuration</button>
          </form>
        </div>

        <div className="card" style={editing ? { border: "2px solid var(--primary)" } : undefined}>
          <h3>{editing ? <><EditIcon size={17} /> Modifier le départ</> : <><CalendarIcon size={17} /> Ajuster les places d'une date / départ</>}</h3>
          <form onSubmit={submit}>
            <div className="grid grid-3">
              <div className="form-row"><label>Date *</label><input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></div>
              <div className="form-row"><label>Heure</label><input type="time" value={form.heure} onChange={(e) => setForm({ ...form, heure: e.target.value })} required /></div>
              <div className="form-row">
                <label>Sens</label>
                <select value={form.sens} onChange={(e) => setForm({ ...form, sens: e.target.value })}>
                  <option value="Fianarantsoa → Manakara">Fianarantsoa → Manakara</option>
                  <option value="Manakara → Fianarantsoa">Manakara → Fianarantsoa</option>
                </select>
              </div>
            </div>
            <div className="grid grid-3">
              <div className="form-row">
                <label>Places 1ère / Résa</label>
                <input type="number" min="1" value={form.capacite_1ere} onChange={(e) => setForm({ ...form, capacite_1ere: e.target.value })} required />
              </div>
              <div className="form-row">
                <label>Places 2ème classe</label>
                <input type="number" min="1" value={form.capacite_2eme} onChange={(e) => setForm({ ...form, capacite_2eme: e.target.value })} required />
              </div>
              <div className="form-row">
                <label>Statut</label>
                <select value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value })}>
                  {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>
            {dispoForm && (
              <div className="hint" style={{ marginBottom: 10 }}>
                Le {formatDateFR(form.date)} — Occupées : 1ère (<strong>{occ1}</strong>), 2ème (<strong>{occ2}</strong>) · Places disponibles restantes résultantes : 1ère (<strong>{rest1Preview}</strong>), 2ème (<strong>{rest2Preview}</strong>).
              </div>
            )}
            <div style={{ display: "flex", gap: 6 }}>
              <button type="submit" className="btn sm">{editing ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> Ajouter / Appliquer</>}</button>
              {editing && <button type="button" className="btn sm secondary" onClick={reset}><XIcon size={14} /> Annuler</button>}
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <h3><TrainIcon size={17} /> Départs programmés et remplissage en temps réel ({rows.length})</h3>
        {departsApi.error && <div className="hint warning">{departsApi.error}</div>}
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Heure</th>
                <th>Sens</th>
                <th>1ère / Résa (Occ. / Cap.)</th>
                <th>Restantes 1ère</th>
                <th>2ème classe (Occ. / Cap.)</th>
                <th>Restantes 2ème</th>
                <th>Statut</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={9} style={{ color: "var(--muted)" }}>{departsApi.loading ? "Chargement..." : "Aucun départ spécifique programmé (les capacités par défaut s'appliquent)."}</td></tr>
              )}
              {pageRows.map((d) => (
                <tr key={d.id} style={editing === d.id ? { background: "var(--primary-soft)" } : undefined}>
                  <td><strong>{formatDateFR(d.date)}</strong></td>
                  <td>{d.heure?.slice(0, 5)}</td>
                  <td>{d.sens}</td>
                  <td>{d.occupees_1ere} / {d.capacite_1ere} <span className="hint">({d.reservees_1ere} rés. + {d.vendues_1ere} bil.)</span></td>
                  <td><strong>{d.restantes_1ere}</strong></td>
                  <td>{d.occupees_2eme} / {d.capacite_2eme} <span className="hint">({d.reservees_2eme} rés. + {d.vendues_2eme} bil.)</span></td>
                  <td><strong>{d.restantes_2eme}</strong></td>
                  <td>
                    <select className="statut" value={d.statut} onChange={(e) => changerStatut(d, e.target.value)}>
                      {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </td>
                  <td className="actions">
                    <button
                      type="button"
                      className="btn sm"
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
                      }}
                    >
                      <EditIcon size={13} /> Modifier
                    </button>
                    {isAdmin && (
                      <button type="button" className="btn sm danger" onClick={() => supprimer(d)}><TrashIcon size={13} /> Suppr</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={safePage} limit={LIMIT} total={rows.length} onChange={setPage} />
      </div>

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
