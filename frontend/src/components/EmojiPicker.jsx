import { useEffect, useRef } from "react";

export const EMOJI_GROUPES = [
  {
    titre: "Expressions",
    emojis: ["😊", "😀", "🙏", "👍", "👏", "🤝", "😔", "😟", "😡", "😢", "❤️", "👌"],
  },
  {
    titre: "Train & Guichet",
    emojis: ["🚆", "🎫", "🧳", "⏰", "📅", "📍", "💳", "📱", "🧾", "💬", "📢", "ℹ️"],
  },
  {
    titre: "Statuts",
    emojis: ["✅", "❌", "⚠️", "⏳", "🔔", "🛑", "✔️", "📞"],
  },
];

export const SUJETS_CLIENT = [
  "Réclamation",
  "Annulation inattendue",
  "Règlement intérieur",
  "Paiement Mobile Money",
  "Information trajet",
];

export const MODELES_CAISSIER = [
  {
    label: "Annulation inattendue",
    sujet: "Annulation inattendue",
    texte: "Bonjour, nous vous informons d'une annulation ou modification inattendue du départ. Motif : ",
  },
  {
    label: "Règlement intérieur",
    sujet: "Règlement intérieur",
    texte: "Bonjour, rappel du règlement intérieur FCE : présentation 30 min avant le départ avec votre pièce d'identité et bagages étiquetés. ",
  },
  {
    label: "Réclamation prise en charge",
    sujet: "Réclamation",
    texte: "Bonjour, nous avons bien reçu votre réclamation et nous l'examinons immédiatement. ",
  },
  {
    label: "Paiement vérifié",
    sujet: "Confirmation",
    texte: "Bonjour, votre paiement Mobile Money a été vérifié et votre réservation est confirmée. ✅",
  },
];

export default function EmojiPicker({ open, onSelect, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose?.();
    };
    const handleKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="emoji-popover" ref={ref} role="dialog" aria-label="Sélecteur d'emojis">
      {EMOJI_GROUPES.map((g) => (
        <div key={g.titre} className="emoji-group">
          <div className="emoji-group-title">{g.titre}</div>
          <div className="emoji-grid">
            {g.emojis.map((em) => (
              <button
                key={em}
                type="button"
                className="emoji-btn"
                onClick={() => onSelect(em)}
              >
                {em}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
