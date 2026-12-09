import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  PlusIcon,
  SearchIcon,
  TagIcon,
  XIcon,
} from "./Icons";

const norm = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export default function TypeDesignationPicker({
  value = "",
  designation = "",
  types = [],
  designations = [],
  onChangeType,
  onSelect,
  onAddDesignation,
}) {
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const searchRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [activeType, setActiveType] = useState("");
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 460 });

  const designationsByType = useMemo(() => {
    const map = new Map();
    for (const t of types) map.set(t.nom, []);
    for (const d of designations) {
      const key = types.find((t) => norm(t.nom) === norm(d.type))?.nom || d.type;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(d);
    }
    return map;
  }, [types, designations]);

  const currentDesignations = useMemo(
    () => designationsByType.get(activeType) || [],
    [designationsByType, activeType]
  );

  const cleanSearch = search.trim();
  const filteredDesignations = useMemo(() => {
    if (!cleanSearch) return currentDesignations;
    const q = norm(cleanSearch);
    return currentDesignations.filter((d) => norm(d.nom).includes(q));
  }, [currentDesignations, cleanSearch]);

  const exactExists = useMemo(() => {
    if (!cleanSearch) return true;
    const q = cleanSearch.toLowerCase();
    return currentDesignations.some((d) => String(d.nom).trim().toLowerCase() === q);
  }, [currentDesignations, cleanSearch]);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popWidth = Math.min(480, vw - 24);
    const estHeight = 320;
    let left = rect.left;
    if (left + popWidth > vw - 12) left = Math.max(12, vw - popWidth - 12);
    let top = rect.bottom + 6;
    if (top + estHeight > vh - 12 && rect.top - estHeight - 6 > 12) {
      top = rect.top - estHeight - 6;
    }
    setPos({ top, left, width: popWidth });
  };

  const ouvrir = () => {
    const initialType = value && types.some((t) => t.nom === value) ? value : types[0]?.nom || "";
    setActiveType(initialType);
    setSearch("");
    updatePosition();
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        popoverRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    const handleReposition = () => updatePosition();

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open]);

  const handleHoverType = (nom) => {
    if (nom === activeType) return;
    setActiveType(nom);
    setSearch("");
  };

  const handleClickType = (nom) => {
    if (nom === activeType && value === nom) {
      setOpen(false);
      return;
    }
    setActiveType(nom);
    setSearch("");
    onChangeType?.(nom);
    setTimeout(() => searchRef.current?.focus(), 0);
  };

  const handlePickDesignation = (nomDesignation) => {
    onSelect?.({ type: activeType, designation: nomDesignation });
    setOpen(false);
  };

  const handleAdd = async () => {
    if (!activeType || !cleanSearch || exactExists || adding) return;
    setAdding(true);
    try {
      const created = await onAddDesignation?.(activeType, cleanSearch);
      if (created) {
        onSelect?.({ type: created.type || activeType, designation: created.nom });
        setSearch("");
        setOpen(false);
      }
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="tdp-root">
      <button
        ref={triggerRef}
        type="button"
        className={`tdp-trigger${open ? " open" : ""}${!value ? " placeholder" : ""}`}
        onClick={() => (open ? setOpen(false) : ouvrir())}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-required="true"
      >
        <span className="tdp-trigger-text">{value || "-- Choisir --"}</span>
        <ChevronDownIcon size={14} className="tdp-trigger-chevron" />
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            className="tdp-popover"
            style={{ top: pos.top, left: pos.left, width: pos.width }}
            role="dialog"
            aria-label="Sélection du type et de la désignation"
          >
            <div className="tdp-types" role="listbox" aria-label="Types de marchandise">
              <div className="tdp-col-title">Types</div>
              <div className="tdp-types-list">
                {types.length === 0 && (
                  <div className="tdp-empty">Aucun type actif.</div>
                )}
                {types.map((t) => {
                  const count = (designationsByType.get(t.nom) || []).length;
                  const isActive = activeType === t.nom;
                  const isSelected = value === t.nom;
                  return (
                    <button
                      key={t.nom}
                      type="button"
                      className={`tdp-type-item${isActive ? " active" : ""}${isSelected ? " selected" : ""}`}
                      onMouseEnter={() => handleHoverType(t.nom)}
                      onFocus={() => handleHoverType(t.nom)}
                      onClick={() => handleClickType(t.nom)}
                    >
                      <span className="tdp-type-name">{t.nom}</span>
                      <span className="tdp-type-meta">
                        <span className="tdp-count">{count}</span>
                        <ChevronRightIcon size={13} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="tdp-designations">
              <div className="tdp-col-title tdp-des-head">
                <span className="icon-inline">
                  <TagIcon size={13} />
                  <span>{activeType ? `Désignations — ${activeType}` : "Désignations"}</span>
                </span>
                {activeType && (
                  <span className="tdp-count">{currentDesignations.length}</span>
                )}
              </div>

              {activeType ? (
                <>
                  <div className="tdp-search-wrap">
                    <SearchIcon size={14} className="tdp-search-icon" />
                    <input
                      ref={searchRef}
                      type="text"
                      className="tdp-search-input"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (filteredDesignations.length === 1 && exactExists) {
                            handlePickDesignation(filteredDesignations[0].nom);
                          } else if (!exactExists && cleanSearch) {
                            handleAdd();
                          }
                        }
                      }}
                      placeholder={`Rechercher dans ${activeType}...`}
                    />
                    {search && (
                      <button
                        type="button"
                        className="tdp-search-clear"
                        onClick={() => {
                          setSearch("");
                          searchRef.current?.focus();
                        }}
                        title="Effacer la recherche"
                      >
                        <XIcon size={12} />
                      </button>
                    )}
                  </div>

                  <div className="tdp-des-list">
                    {filteredDesignations.map((d) => {
                      const picked = value === activeType && designation === d.nom;
                      return (
                        <button
                          key={d.id || d.nom}
                          type="button"
                          className={`tdp-des-item${picked ? " selected" : ""}`}
                          onClick={() => handlePickDesignation(d.nom)}
                        >
                          <span>{d.nom}</span>
                          {picked && <CheckIcon size={14} />}
                        </button>
                      );
                    })}

                    {filteredDesignations.length === 0 && (
                      <div className="tdp-empty">
                        {cleanSearch
                          ? `Aucune désignation trouvée pour « ${cleanSearch} ».`
                          : `Aucune désignation dans ${activeType}.`}
                      </div>
                    )}
                  </div>

                  {!exactExists && cleanSearch && (
                    <div className="tdp-add-zone">
                      <Button
                        type="button"
                        size="xs"
                        className="w-full"
                        disabled={adding}
                        onClick={handleAdd}
                      >
                        <PlusIcon size={14} />
                        {adding ? "Ajout..." : `Ajouter « ${cleanSearch} »`}
                      </Button>
                    </div>
                  )}

                  <div className="tdp-footer">
                    <button
                      type="button"
                      className="tdp-type-only-btn"
                      onClick={() => {
                        onChangeType?.(activeType);
                        setOpen(false);
                      }}
                    >
                      Utiliser « {activeType} » sans changer la désignation
                    </button>
                  </div>
                </>
              ) : (
                <div className="tdp-empty p-4">
                  Survolez un type à gauche pour voir ses désignations.
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
