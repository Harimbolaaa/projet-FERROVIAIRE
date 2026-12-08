import { useEffect } from "react";
import { CheckCircleIcon, AlertIcon, XIcon } from "./Icons";

// Fallback pour les messages statiques passés manuellement hors ToastProvider.
export default function StatusMessage({ status, onClose }) {
  useEffect(() => {
    if (!status) return undefined;
    const delay = status.type === "success" ? 4000 : 6000;
    const t = setTimeout(onClose, delay);
    return () => clearTimeout(t);
  }, [status, onClose]);

  if (!status) return null;
  const delay = status.type === "success" ? 4000 : 6000;
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      <div className={`toast-card ${status.type || "info"}`}>
        <div className="toast-row">
          <div className="toast-icon">
            {status.type === "success" ? <CheckCircleIcon size={17} /> : <AlertIcon size={17} />}
          </div>
          <div className="toast-body">
            <div className="toast-text">{status.text}</div>
          </div>
          <button type="button" className="toast-close" aria-label="Fermer" onClick={onClose}>
            <XIcon size={14} />
          </button>
        </div>
        <div className="toast-progress" aria-hidden="true">
          <div className="toast-progress-bar" style={{ animationDuration: `${delay}ms` }} />
        </div>
      </div>
    </div>
  );
}
