export function AuroraBackground() {
  return (
    <div className="aurora-bg pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      {/* Couche de base sombre obsidienne / perle claire */}
      <div className="absolute inset-0 bg-[#f4f3fb] dark:bg-[#05040d] transition-colors duration-300" />

      {/* Halo supérieur gauche : Violet électrique profond */}
      <div
        className="aurora-blob aurora-blob-1 absolute -top-44 -left-36 h-[38rem] w-[38rem] rounded-full bg-violet-400/25 dark:bg-[#7c3aed]/32 blur-[120px]"
      />

      {/* Halo supérieur droit : Bleu cobalt électrique */}
      <div
        className="aurora-blob aurora-blob-2 absolute -top-32 -right-32 h-[42rem] w-[42rem] rounded-full bg-blue-400/24 dark:bg-[#2563eb]/35 blur-[130px]"
      />

      {/* Halo inférieur gauche : Cuivre / Terracotta chaleureux */}
      <div
        className="aurora-blob aurora-blob-3 absolute -bottom-44 -left-24 h-[38rem] w-[40rem] rounded-full bg-orange-300/28 dark:bg-[#c2410c]/30 blur-[130px]"
      />

      {/* Halo inférieur droit : Améthyste / Indigo profond */}
      <div
        className="aurora-blob aurora-blob-4 absolute -bottom-36 -right-24 h-[32rem] w-[32rem] rounded-full bg-indigo-400/20 dark:bg-[#5b21b6]/28 blur-[120px]"
      />

      {/* Trame halftone coin supérieur droit (Cobalt électrique) */}
      <div className="halftone-dots-cobalt absolute inset-0 opacity-35 dark:opacity-80" />

      {/* Trame halftone coin inférieur gauche (Cuivre chaleureux) */}
      <div className="halftone-dots-copper absolute inset-0 opacity-35 dark:opacity-75" />

      {/* Trame halftone subtile centre droit */}
      <div className="halftone-dots-center absolute inset-0 opacity-20 dark:opacity-45" />
    </div>
  );
}

export default AuroraBackground;
