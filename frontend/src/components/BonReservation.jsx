import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatDateFR, formatNombre } from "../utils/dates";
import { estMobileMoney, libelleModePaiement } from "../utils/paiement";
import { PrintIcon, XIcon } from "./Icons";

const LOGO = "/logo-fce.png";

const STATUT_LABELS = {
  en_attente: "En attente",
  confirmee: "Confirmée",
  convertie: "Billet émis",
  annulee: "Annulée",
  expiree: "Expirée",
};

function Logo() {
  const [absent, setAbsent] = useState(false);
  if (absent) return <div className="recu-logo-secours">FCE</div>;
  return <img className="recu-logo" src={LOGO} alt="Logo Gare FCE Fianarantsoa" onError={() => setAbsent(true)} />;
}

function Ligne({ label, children }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="recu-ligne">
      <span className="recu-label">{label}</span>
      <span className="recu-valeur">{children}</span>
    </div>
  );
}

export default function BonReservation({ reservation, onClose }) {
  const boutonRef = useRef(null);
  const fermer = useRef(onClose);
  useEffect(() => { fermer.current = onClose; });

  useEffect(() => {
    document.body.classList.add("recu-ouvert");
    boutonRef.current?.focus();
    const touche = (e) => { if (e.key === "Escape") fermer.current(); };
    window.addEventListener("keydown", touche);
    return () => {
      document.body.classList.remove("recu-ouvert");
      window.removeEventListener("keydown", touche);
    };
  }, []);

  if (!reservation) return null;
  const total = Number(reservation.montant_total) || 0;
  const acompte = Number(reservation.acompte) || 0;
  const reste = Math.max(0, total - acompte);
  const mobile = estMobileMoney(reservation.mode_paiement);

  return createPortal(
    <div className="recu-overlay" onClick={onClose}>
      <div className="recu-dialog" role="dialog" aria-modal="true" aria-label="Bon de réservation" onClick={(e) => e.stopPropagation()}>
        <div className="recu-print">
          <div className="recu-entete">
            <Logo />
            <div className="recu-gare">Gare FCE Fianarantsoa</div>
            <div className="recu-titre">Bon de réservation</div>
            <div className="recu-numero">{reservation.reference}</div>
          </div>

          <div className="recu-trajet">
            <div>
              <div className="recu-label">Départ</div>
              <div className="recu-gare-nom">{reservation.gare_depart_nom || "-"}</div>
            </div>
            <div className="recu-fleche" aria-hidden="true">→</div>
            <div>
              <div className="recu-label">Arrivée</div>
              <div className="recu-gare-nom">{reservation.gare_arrivee_nom || "-"}</div>
            </div>
          </div>

          <div className="recu-corps">
            <Ligne label="Statut">{STATUT_LABELS[reservation.statut] || reservation.statut}</Ligne>
            <Ligne label="Date de voyage">{formatDateFR(reservation.date_voyage)}</Ligne>
            <Ligne label="Heure départ">{reservation.heure_depart?.slice(0, 5)}</Ligne>
            <Ligne label="Catégorie">{reservation.tarif_categorie}</Ligne>
            <Ligne label="Type de billet">{reservation.billet}</Ligne>
            <Ligne label="Zone">{reservation.zone_numero ? "Zone " + reservation.zone_numero : ""}</Ligne>
            <Ligne label="Client">{reservation.nom_client}</Ligne>
            <Ligne label="Téléphone">{reservation.telephone}</Ligne>
            <Ligne label="N° CIN">{reservation.numero_cin}</Ligne>
            <Ligne label="Places réservées">{reservation.nombre_places}</Ligne>
            <Ligne label="Mode de paiement">{libelleModePaiement(reservation.mode_paiement)}</Ligne>
            <Ligne label="Réf. transaction">{reservation.reference_paiement}</Ligne>
            {mobile && (
              <Ligne label="Vérification paiement">
                {reservation.paiement_verifie ? "Validée au guichet" : "À vérifier au guichet"}
              </Ligne>
            )}
            <Ligne label="Total">{formatNombre(total)} Ar</Ligne>
            <Ligne label="Avance versée">{formatNombre(acompte)} Ar</Ligne>
          </div>

          <div className="recu-total">
            <span>Reste à payer</span>
            <strong>{formatNombre(reste)} Ar</strong>
          </div>

          <div className="recu-pied">
            {reservation.agent_nom && <div>Agent : {reservation.agent_nom}</div>}
            <div>Présentez ce code ({reservation.reference}) au guichet avant le départ.</div>
          </div>
        </div>

        <div className="recu-actions no-print">
          <button type="button" className="btn secondary" onClick={onClose}><XIcon size={15} /> Fermer</button>
          <button type="button" className="btn" ref={boutonRef} onClick={() => window.print()}><PrintIcon size={15} /> Imprimer le bon</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
