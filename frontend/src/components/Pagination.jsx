// Navigation entre les pages d'une liste. Ne s'affiche pas s'il n'y a qu'une page.
export default function Pagination({ page, limit, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  const debut = (page - 1) * limit + 1;
  const fin = Math.min(page * limit, total);
  return (
    <div className="pagination">
      <span>{debut}–{fin} sur {total.toLocaleString("fr-FR")}</span>
      <button className="btn sm secondary" type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>Précédent</button>
      <span>Page {page} / {pages}</span>
      <button className="btn sm secondary" type="button" disabled={page >= pages} onClick={() => onChange(page + 1)}>Suivant</button>
    </div>
  );
}
