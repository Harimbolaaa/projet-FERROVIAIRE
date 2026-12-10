import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AlertIcon, CheckCircleIcon, CheckIcon, InfoIcon, XIcon } from "./components/Icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ToastContext = createContext(null);

const DEFAULT_DURATIONS = {
  success: 4000,
  info: 4500,
  primary: 4500,
  warning: 5500,
  error: 6500,
  danger: 6500,
};

function ToastIcon({ type }) {
  if (type === "success") return <CheckCircleIcon size={17} />;
  if (type === "info" || type === "primary") return <InfoIcon size={17} />;
  return <AlertIcon size={17} />;
}

function ToastItem({ toast, onDismiss, onResolve }) {
  const [keyword, setKeyword] = useState("");
  const timerRef = useRef(null);
  const remainingRef = useRef(toast.duration || 0);
  const startedAtRef = useRef(0);

  const finish = useCallback(() => {
    if (toast.kind === "confirm") {
      onResolve(toast.id, false);
    } else {
      onDismiss(toast.id);
    }
  }, [toast.id, toast.kind, onDismiss, onResolve]);

  const startTimer = useCallback(() => {
    if (!toast.duration || toast.duration <= 0) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (remainingRef.current <= 0) {
      finish();
      return;
    }
    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(finish, remainingRef.current);
  }, [toast.duration, finish]);

  const pauseTimer = useCallback(() => {
    if (!toast.duration || toast.duration <= 0) return;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
    }
  }, [toast.duration]);

  useEffect(() => {
    remainingRef.current = toast.duration || 0;
    startTimer();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [toast.duration, startTimer]);

  const isConfirm = toast.kind === "confirm";
  const keywordRequired = Boolean(toast.motCle);
  const keywordOk = !keywordRequired || keyword.trim() === toast.motCle;

  const ouiVariant =
    toast.type === "danger" || toast.type === "error"
      ? "destructive"
      : toast.type === "success"
        ? "success"
        : "default";

  return (
    <div
      className={`toast-card ${toast.type || "info"}${isConfirm ? " confirm" : ""}`}
      role={isConfirm ? "alertdialog" : "status"}
      aria-live={isConfirm ? "assertive" : "polite"}
      onMouseEnter={pauseTimer}
      onMouseLeave={startTimer}
    >
      <div className="toast-row">
        <div className="toast-icon">
          <ToastIcon type={toast.type} />
        </div>
        <div className="toast-body">
          {toast.titre && <div className="toast-title">{toast.titre}</div>}
          <div className="toast-text">{toast.message}</div>

          {isConfirm && keywordRequired && (
            <div className="toast-confirm-keyword">
              <Label htmlFor={`toast-kw-${toast.id}`}>
                Tapez « {toast.motCle} » pour confirmer
              </Label>
              <Input
                id={`toast-kw-${toast.id}`}
                type="text"
                autoFocus
                placeholder={toast.placeholderMotCle || toast.motCle}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && keywordOk) {
                    e.preventDefault();
                    onResolve(toast.id, true);
                  }
                }}
              />
            </div>
          )}

          {!isConfirm && toast.actionLabel && typeof toast.onAction === "function" && (
            <div className="mt-2">
              <Button
                type="button"
                size="xs"
                variant="default"
                onClick={() => {
                  toast.onAction();
                  onDismiss(toast.id);
                }}
              >
                {toast.actionLabel}
              </Button>
            </div>
          )}

          {isConfirm && (
            <div className="toast-confirm-actions">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onResolve(toast.id, false)}
              >
                <XIcon size={13} /> {toast.nonLabel || "Non"}
              </Button>
              <Button
                type="button"
                variant={ouiVariant}
                size="sm"
                disabled={!keywordOk}
                onClick={() => onResolve(toast.id, true)}
              >
                <CheckIcon size={13} /> {toast.ouiLabel || "Oui"}
              </Button>
            </div>
          )}
        </div>
        <button
          type="button"
          className="toast-close"
          aria-label="Fermer la notification"
          onClick={finish}
        >
          <XIcon size={14} />
        </button>
      </div>

      {toast.duration > 0 && (
        <div className="toast-progress" aria-hidden="true">
          <div
            className="toast-progress-bar"
            style={{ animationDuration: `${toast.duration}ms` }}
          />
        </div>
      )}
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const seqRef = useRef(0);
  const resolversRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const resolveConfirm = useCallback((id, accepted) => {
    const resolve = resolversRef.current.get(id);
    if (resolve) {
      resolversRef.current.delete(id);
      resolve(Boolean(accepted));
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const resolvers = resolversRef.current;
    return () => {
      for (const resolve of resolvers.values()) {
        resolve(false);
      }
      resolvers.clear();
    };
  }, []);

  useEffect(() => {
    const hasConfirm = toasts.some((t) => t.kind === "confirm");
    if (!hasConfirm) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      const lastConfirm = [...toasts].reverse().find((t) => t.kind === "confirm");
      if (lastConfirm) resolveConfirm(lastConfirm.id, false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toasts, resolveConfirm]);

  const notifier = useCallback(({ type = "info", titre, message, duration, actionLabel, onAction }) => {
    if (!message) return null;
    const id = ++seqRef.current;
    const finalDuration =
      typeof duration === "number" ? duration : (DEFAULT_DURATIONS[type] ?? 4500);
    setToasts((prev) => [
      ...prev.slice(-4),
      { id, kind: "toast", type, titre, message, duration: finalDuration, actionLabel, onAction },
    ]);
    return id;
  }, []);

  const succes = useCallback(
    (message, opts = {}) => notifier({ type: "success", ...opts, message }),
    [notifier]
  );

  const erreur = useCallback(
    (message, opts = {}) => notifier({ type: "error", ...opts, message }),
    [notifier]
  );

  const info = useCallback(
    (message, opts = {}) => notifier({ type: "info", ...opts, message }),
    [notifier]
  );

  const avertissement = useCallback(
    (message, opts = {}) => notifier({ type: "warning", ...opts, message }),
    [notifier]
  );

  const confirmer = useCallback((options) => {
    const cfg = typeof options === "string" ? { message: options } : (options || {});
    const id = ++seqRef.current;
    const duration = typeof cfg.delai === "number" ? cfg.delai : 15000;
    return new Promise((resolve) => {
      resolversRef.current.set(id, resolve);
      setToasts((prev) => [
        ...prev.slice(-4),
        {
          id,
          kind: "confirm",
          type: cfg.type || "danger",
          titre: cfg.titre || "Confirmation requise",
          message: cfg.message || "Voulez-vous continuer cette action ?",
          ouiLabel: cfg.ouiLabel || "Oui",
          nonLabel: cfg.nonLabel || "Non",
          motCle: cfg.motCle || "",
          placeholderMotCle: cfg.placeholderMotCle || cfg.motCle || "",
          duration,
        },
      ]);
    });
  }, []);

  const value = useMemo(
    () => ({ notifier, succes, erreur, info, avertissement, confirmer, dismiss }),
    [notifier, succes, erreur, info, avertissement, confirmer, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <ToastItem
              key={t.id}
              toast={t}
              onDismiss={dismiss}
              onResolve={resolveConfirm}
            />
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
