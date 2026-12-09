import { formatNombre, formatDateFR } from "../utils/dates";
import { FileTextIcon } from "./Icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// Tableau des lignes de marchandises (une ligne par article de facture ; les anciennes expéditions restent visibles).
export default function ExpeditionsTable({ rows, loading, onFacture }) {
  const actions = Boolean(onFacture);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date &amp; Facture</TableHead>
          <TableHead>Client</TableHead>
          <TableHead>Trajet</TableHead>
          <TableHead>Marchandise</TableHead>
          <TableHead className="text-right">Poids (kg)</TableHead>
          <TableHead className="text-right">Montant HT</TableHead>
          {actions && <TableHead className="text-right">Actions</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={actions ? 7 : 6} className="text-muted-foreground">
              {loading ? "Chargement..." : "Aucune expédition."}
            </TableCell>
          </TableRow>
        )}
        {rows.map((r) => (
          <TableRow key={r.id}>
            <TableCell>
              <div className="flex flex-col leading-tight">
                <span className="font-medium tabular-nums whitespace-nowrap">
                  {formatDateFR(r.date)} · {r.heure?.slice(0, 5) || "-"}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {r.facture_id ? "N° " + String(r.facture_id).padStart(6, "0") : "-"}
                </span>
              </div>
            </TableCell>
            <TableCell>
              <div className="flex flex-col leading-tight">
                <span className="font-medium">{r.client || r.expediteur_nom || "-"}</span>
                <span className="text-[11px] text-muted-foreground tabular-nums">{r.tel || r.expediteur_tel || "-"}</span>
              </div>
            </TableCell>
            <TableCell>
              <div className="flex flex-col leading-tight gap-0.5">
                <span>{r.gare_depart_nom || "-"} → {r.gare_arrivee_nom || "-"}</span>
                {r.zone ? (
                  <Badge variant="outline" className="w-fit text-[10px] px-1.5 py-0">Zone {r.zone}</Badge>
                ) : null}
              </div>
            </TableCell>
            <TableCell>
              <div className="flex flex-col leading-tight">
                <span className="font-medium">{r.nature || "-"}</span>
                <span className="text-[11px] text-muted-foreground">
                  {r.type_marchandise || "-"}{r.sigle ? ` · ${r.sigle}` : ""}
                </span>
              </div>
            </TableCell>
            <TableCell className="text-right tabular-nums whitespace-nowrap">
              {r.poids_kg === null || r.poids_kg === undefined ? "-" : formatNombre(r.poids_kg)}
            </TableCell>
            <TableCell className="text-right tabular-nums font-semibold whitespace-nowrap">
              {formatNombre(r.montant)} Ar
            </TableCell>
            {actions && (
              <TableCell className="text-right whitespace-nowrap">
                {r.facture_id && (
                  <Button size="xs" onClick={() => onFacture(r.facture_id)}>
                    <FileTextIcon size={12} /> Facture
                  </Button>
                )}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
