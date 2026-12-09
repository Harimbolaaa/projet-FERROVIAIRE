import { MOIS } from "../utils/dates";
import { Filter, X } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

const ANNEE_COURANTE = new Date().getFullYear();
const ANNEES = [];
for (let y = ANNEE_COURANTE + 1; y >= 2020; y--) ANNEES.push(y);

// Filtres compacts des listes d'expéditions : date précise, mois et année.
export default function FiltresDate({ filters, onChange }) {
  const actifs = filters.date || filters.mois || filters.annee;
  return (
    <Card className="mb-3">
      <CardHeader className="pb-2 pt-3.5 px-4">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm">
            <Filter className="h-3.5 w-3.5 text-primary" />
            <span>Filtres</span>
          </CardTitle>
          {actifs && (
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => onChange({ date: "", mois: "", annee: "" })}
            >
              <X className="h-3.5 w-3.5" /> Effacer
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-3.5 pt-0">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <Label className="text-[11px]">Date</Label>
            <Input className="h-9" type="date" value={filters.date} onChange={(e) => onChange({ date: e.target.value })} />
          </div>
          <div>
            <Label className="text-[11px]">Mois</Label>
            <Select className="h-9" value={filters.mois} onChange={(e) => onChange({ mois: e.target.value })}>
              <option value="">Tous</option>
              {MOIS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </Select>
          </div>
          <div>
            <Label className="text-[11px]">Année</Label>
            <Select className="h-9" value={filters.annee} onChange={(e) => onChange({ annee: e.target.value })}>
              <option value="">Toutes</option>
              {ANNEES.map((y) => <option key={y} value={y}>{y}</option>)}
            </Select>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
