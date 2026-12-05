import { useEffect } from "react";

// Message de confirmation ou d'erreur en bas de l'écran (voir useStatus dans hooks.js).
// Un succès disparaît seul ; une erreur reste jusqu'au clic, pour laisser le temps de la lire.
export default function StatusMessage({ status, onClose }) {
  useEffect(() => {
    if (status?.type !== "success") return undefined;
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [status, onClose]);

  if (!status) return null;
  return (
    <div className={"status-message " + status.type} onClick={onClose} role="status">
      {status.text}
    </div>
  );
}
