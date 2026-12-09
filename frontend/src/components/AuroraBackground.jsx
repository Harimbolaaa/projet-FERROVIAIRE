export function AuroraBackground() {
  return (
    <div className="aurora-bg pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      {/* Couche de base sombre / claire */}
      <div className="absolute inset-0 bg-slate-100/80 dark:bg-[#050914] transition-colors duration-300" />

      {/* Tache aurorale 1 : Bleu FCE profond (haut gauche) */}
      <div
        className="aurora-blob aurora-blob-1 absolute -top-36 -left-32 h-[34rem] w-[34rem] rounded-full bg-blue-500/25 dark:bg-blue-600/28 blur-3xl"
      />

      {/* Tache aurorale 2 : Cyan / Lagon Côte Est (haut droite) */}
      <div
        className="aurora-blob aurora-blob-2 absolute top-[12%] -right-28 h-[30rem] w-[30rem] rounded-full bg-cyan-400/22 dark:bg-cyan-500/18 blur-3xl"
      />

      {/* Tache aurorale 3 : Ambre / Terracotta ferroviaire (centre bas) */}
      <div
        className="aurora-blob aurora-blob-3 absolute -bottom-36 left-[28%] h-[32rem] w-[32rem] rounded-full bg-orange-400/18 dark:bg-amber-500/14 blur-3xl"
      />

      {/* Tache aurorale 4 : Indigo subtil (bas droite) */}
      <div
        className="aurora-blob aurora-blob-4 absolute bottom-[10%] right-[12%] h-[24rem] w-[24rem] rounded-full bg-indigo-500/18 dark:bg-indigo-600/20 blur-3xl"
      />

      {/* Grille subtile pour profondeur Linear / Apple */}
      <div className="aurora-grid absolute inset-0 opacity-45 dark:opacity-30" />
    </div>
  );
}

export default AuroraBackground;
