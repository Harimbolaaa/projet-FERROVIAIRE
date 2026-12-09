import { formatNombre, formatDateFR } from "../utils/dates";
import { FileTextIcon } from "./Icons";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// Tableau des lignes de marchandises (une ligne par article de facture ; les anciennes expéditions restent visibles).
export default function ExpeditionsTable({ rows, loading, onFacture }) {
  const actions = Boolean(onFacture);
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Heure</TableHead>
            <TableHead>Facture</TableHead>
            <TableHead>Client</TableHead>
            <TableHead>Tél</TableHead>
            <TableHead>Gare de départ</TableHead>
            <TableHead>Gare d&apos;arrivée</TableHead>
            <TableHead>Désignation</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Zone</TableHead>
            <TableHead>Sigle</TableHead>
            <TableHead>Poids (kg)</TableHead>
            <TableHead>Montant HT (Ar)</TableHead>
            {actions && <TableHead className="text-right">Actions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={actions ? 14 : 13} className="text-muted-foreground">
                {loading ? "Chargement..." : "Aucune expédition."}
              </TableCell>
            </TableRow>
          )}
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="tabular-nums">{formatDateFR(r.date)}</TableCell>
              <TableCell className="tabular-nums">{r.heure?.slice(0, 5) || "-"}</TableCell>
              <TableCell className="font-mono text-xs">{r.facture_id ? "N° " + String(r.facture_id).padStart(6, "0") : "-"}</TableCell>
              <TableCell className="font-medium">{r.client || r.expediteur_nom || "-"}</TableCell>
              <TableCell className="tabular-nums">{r.tel || r.expediteur_tel || "-"}</TableCell>
              <TableCell>{r.gare_depart_nom || "-"}</TableCell>
              <TableCell>{r.gare_arrivee_nom || "-"}</TableCell>
              <TableCell>{r.nature || "-"}</TableCell>
              <TableCell>{r.type_marchandise || "-"}</TableCell>
              <TableCell>{r.zone ? "Zone " + r.zone : "-"}</TableCell>
              <TableCell className="font-mono text-xs">{r.sigle || "-"}</TableCell>
              <TableCell className="tabular-nums">{r.poids_kg === null || r.poids_kg === undefined ? "-" : formatNombre(r.poids_kg)}</TableCell>
              <TableCell className="tabular-nums font-medium">{formatNombre(r.montant)}</TableCell>
              {actions && (
                <TableCell className="text-right whitespace-nowrap">
                  {r.facture_id && (
                    <Button size="xs" onClick={() => onFacture(r.facture_id)}>
                      <FileTextIcon size={13} /> Facture
                    </Button>
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
