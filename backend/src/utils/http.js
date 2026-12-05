// Aides communes aux routes : erreurs lisibles et conversion des valeurs reçues.

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Enveloppe une route async : toute erreur part vers errorHandler au lieu de bloquer la requête.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// "" / null / undefined / valeur non entière -> null, sinon l'entier.
function toInt(v) {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : null;
}

function texte(v) {
  const s = String(v ?? "").trim();
  return s === "" ? null : s;
}

// Messages en français pour les erreurs PostgreSQL les plus courantes.
const PG_ERRORS = {
  "23505": [409, "Cette valeur existe déjà."],
  "23503": [409, "Impossible : cet élément est lié à d'autres données."],
  "23502": [400, "Un champ obligatoire est manquant."],
  "22P02": [400, "Une valeur saisie est invalide."],
  "22007": [400, "La date ou l'heure saisie est invalide."],
  "22008": [400, "La date ou l'heure saisie est invalide."],
  "22003": [400, "Un nombre saisi est trop grand."],
};

// Les quatre paramètres sont nécessaires pour qu'Express le reconnaisse comme gestionnaire d'erreurs.
function errorHandler(err, req, res, next) {
  let status = 500;
  let message = "Erreur serveur : " + err.message;
  if (err instanceof HttpError) {
    status = err.status;
    message = err.message;
  } else if (PG_ERRORS[err.code]) {
    [status, message] = PG_ERRORS[err.code];
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Requête invalide.";
  } else {
    console.error(err);
  }
  // "message" est conservé pour compatibilité avec l'ancien format des réponses.
  res.status(status).json({ error: message, message });
}

module.exports = { HttpError, wrap, toInt, texte, errorHandler };
