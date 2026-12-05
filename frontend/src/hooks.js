import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import api, { messageErreur } from "./api";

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

// Message de confirmation ou d'erreur affiché par <StatusMessage />.
export function useStatus() {
  const [status, setStatus] = useState(null);
  const succes = useCallback((text) => setStatus({ type: "success", text }), []);
  const erreur = useCallback((text) => setStatus({ type: "error", text }), []);
  const fermer = useCallback(() => setStatus(null), []);
  return { status, succes, erreur, fermer };
}
