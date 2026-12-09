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

// Filtres des listes d'expéditions : date précise, mois et année (utilisables séparément).
export default function FiltresDate({ filters, onChange }) {
  const actifs = filters.date || filters.mois || filters.annee;
  return (
    <Card className="mb-4">
      <CardHeader className="pb-3">
        <CardTitle>
          <Filter className="h-4 w-4 text-primary" />
          <span>Filtres</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <Label>Date</Label>
            <Input type="date" value={filters.date} onChange={(e) => onChange({ date: e.target.value })} />
          </div>
          <div>
            <Label>Mois</Label>
            <Select value={filters.mois} onChange={(e) => onChange({ mois: e.target.value })}>
              <option value="">Tous</option>
              {MOIS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </Select>
          </div>
          <div>
            <Label>Année</Label>
            <Select value={filters.annee} onChange={(e) => onChange({ annee: e.target.value })}>
              <option value="">Toutes</option>
              {ANNEES.map((y) => <option key={y} value={y}>{y}</option>)}
            </Select>
          </div>
        </div>
        {actifs && (
          <div className="mt-4">
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => onChange({ date: "", mois: "", annee: "" })}
            >
              <X className="h-3.5 w-3.5" /> Effacer les filtres
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
