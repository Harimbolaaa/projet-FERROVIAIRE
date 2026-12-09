import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Navigation entre les pages d'une liste. Ne s'affiche pas s'il n'y a qu'une page.
export default function Pagination({ page, limit, total, onChange, className = "" }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  const current = Math.min(Math.max(1, page), pages);
  const debut = (current - 1) * limit + 1;
  const fin = Math.min(current * limit, total);
  return (
    <div className={cn("mt-4 flex flex-wrap items-center justify-end gap-2.5 text-xs text-muted-foreground tabular-nums", className)}>
      <span>
        {debut}–{fin} sur {total.toLocaleString("fr-FR")}
      </span>
      <Button
        variant="outline"
        size="sm"
        type="button"
        disabled={current <= 1}
        onClick={() => onChange(current - 1)}
      >
        <ChevronLeft className="h-3.5 w-3.5" /> Précédent
      </Button>
      <span className="font-medium text-foreground">
        Page {current} / {pages}
      </span>
      <Button
        variant="outline"
        size="sm"
        type="button"
        disabled={current >= pages}
        onClick={() => onChange(current + 1)}
      >
        Suivant <ChevronRight className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
