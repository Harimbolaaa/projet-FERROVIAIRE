import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import api, { messageErreur } from "./api";
import { useToast } from "./ToastContext";

// Renvoie la valeur avec un léger retard : évite un appel API à chaque touche frappée.
export function useDebounce(valeur, delai = 300) {
  const [v, setV] = useState(valeur);
  useEffect(() => {
    const t = setTimeout(() => setV(valeur), delai);
    return () => clearTimeout(t);
  }, [valeur, delai]);
  return v;
}

// Charge une URL de l'API à chaque changement de paramètres.
// "params" à null = ne rien charger (période incomplète, par exemple).
// Renvoie { data, loading, error, reload } ; "data" garde la dernière réponse reçue
// pendant le chargement suivant, pour éviter un écran qui clignote.
export function useApi(url, params) {
  const cle = params ? JSON.stringify(params) : null;
  const [version, setVersion] = useState(0);
  const requete = cle === null ? null : `${url}|${cle}|${version}`;
  const [etat, setEtat] = useState({ requete: null, data: null, error: "" });

  useEffect(() => {
    if (requete === null) return undefined;
    // Si les paramètres changent avant la réponse, l'ancienne requête est annulée.
    const controle = new AbortController();
    api.get(url, { params: JSON.parse(cle), signal: controle.signal })
      .then((r) => setEtat({ requete, data: r.data, error: "" }))
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setEtat((e) => ({ requete, data: e.data, error: messageErreur(err, "Chargement impossible.") }));
      });
    return () => controle.abort();
  }, [url, cle, requete]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const aJour = etat.requete === requete;
  return { data: etat.data, error: aJour ? etat.error : "", loading: requete !== null && !aJour, reload };
}

// Délègue les notifications et confirmations Oui/Non au ToastProvider global.
export function useStatus() {
  const toast = useToast();
  const [localStatus, setLocalStatus] = useState(null);

  const succes = useCallback(
    (text, opts) => {
      if (toast) toast.succes(text, opts);
      else setLocalStatus({ type: "success", text });
    },
    [toast]
  );

  const erreur = useCallback(
    (text, opts) => {
      if (toast) toast.erreur(text, opts);
      else setLocalStatus({ type: "error", text });
    },
    [toast]
  );

  const info = useCallback(
    (text, opts) => {
      if (toast) toast.info(text, opts);
      else setLocalStatus({ type: "info", text });
    },
    [toast]
  );

  const avertissement = useCallback(
    (text, opts) => {
      if (toast) toast.avertissement(text, opts);
      else setLocalStatus({ type: "warning", text });
    },
    [toast]
  );

  const confirmer = useCallback(
    (opts) => {
      if (toast) return toast.confirmer(opts);
      return Promise.resolve(false);
    },
    [toast]
  );

  const fermer = useCallback(() => setLocalStatus(null), []);
  return { status: toast ? null : localStatus, succes, erreur, info, avertissement, confirmer, fermer };
}
