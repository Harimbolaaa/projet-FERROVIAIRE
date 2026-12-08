import { ChevronLeftIcon, ChevronRightIcon } from "./Icons";

// Navigation entre les pages d'une liste. Ne s'affiche pas s'il n'y a qu'une page.
export default function Pagination({ page, limit, total, onChange, className = "" }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  const current = Math.min(Math.max(1, page), pages);
  const debut = (current - 1) * limit + 1;
  const fin = Math.min(current * limit, total);
  return (
    <div className={className ? `pagination ${className}` : "pagination"}>
      <span>{debut}–{fin} sur {total.toLocaleString("fr-FR")}</span>
      <button className="btn sm secondary" type="button" disabled={current <= 1} onClick={() => onChange(current - 1)}>
        <ChevronLeftIcon size={14} /> Précédent
      </button>
      <span>Page {current} / {pages}</span>
      <button className="btn sm secondary" type="button" disabled={current >= pages} onClick={() => onChange(current + 1)}>
        Suivant <ChevronRightIcon size={14} />
      </button>
    </div>
  );
}
