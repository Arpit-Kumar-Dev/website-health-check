import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown, FolderOpen, Hash, Plus, Search, Trash2, X } from "lucide-react";
import "../styles/journal.css";

export default function LabelPicker({ label, kind, options = [], selected = [], onToggle, onRemoveSelected, onCreate, onDeleteSaved }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef(null);
  const trigger = useRef(null);
  const search = useRef(null);
  const id = useId();
  const reducedMotion = useReducedMotion();
  const Icon = kind === "category" ? FolderOpen : Hash;

  useEffect(() => {
    if (!open) return undefined;
    search.current?.focus();
    function outside(event) {
      if (!box.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return options.filter((name) => !text || name.toLowerCase().includes(text));
  }, [options, query]);
  const canAdd = Boolean(query.trim()) && !options.some((name) => name.toLowerCase() === query.trim().toLowerCase());

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function addNew() {
    const name = query.trim();
    if (!name || !canAdd) return;
    onCreate(name);
    setQuery("");
    search.current?.focus();
  }

  return (
    <div
      className={"label-picker label-picker-" + kind + (open ? " is-open" : "")}
      ref={box}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); close(); }
      }}
    >
      <div className="label-picker-heading"><span className="label-picker-title" id={id + "-label"}><Icon size={15} />{label}</span><span className="label-picker-count">{selected.length} selected</span></div>
      <button
        type="button"
        ref={trigger}
        className="label-picker-trigger"
        aria-labelledby={id + "-label " + id + "-value"}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id + "-menu" : undefined}
        onClick={() => { setOpen((value) => !value); setQuery(""); }}
      >
        <span id={id + "-value"}>{selected.length ? "Edit " + label.toLowerCase() : "Choose " + label.toLowerCase()}</span><ChevronDown size={16} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={id + "-menu"}
            className="label-picker-menu"
            role="dialog"
            aria-label={"Choose " + label.toLowerCase()}
            initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : 5 }}
            transition={{ duration: reducedMotion ? 0 : 0.17 }}
          >
            <label className="label-picker-search">
              <Search size={15} aria-hidden="true" />
              <input
                ref={search}
                value={query}
                aria-label={"Search or create " + label.toLowerCase()}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    if (canAdd) addNew();
                  }
                }}
                placeholder={"Search or create " + kind + "…"}
              />
            </label>
            <div className="label-picker-list">
              {filtered.map((name) => (
                <div key={name} className={"label-picker-option " + (selected.includes(name) ? "on" : "")}>
                  <label className="label-picker-choice">
                    <input type="checkbox" checked={selected.includes(name)} onChange={() => onToggle(name)} />
                    <span className="label-picker-check"><Check size={12} aria-hidden="true" /></span>
                    <span>{kind === "tag" && <span className="label-picker-hash">#</span>}{name}</span>
                  </label>
                  <button type="button" className="label-picker-delete" aria-label={"Delete saved " + kind + " " + name} title={"Delete saved " + kind} onClick={() => onDeleteSaved(name)}><Trash2 size={13} /></button>
                </div>
              ))}
              {!filtered.length && <p className="label-picker-empty">{query ? "No saved " + label.toLowerCase() + " match your search." : "No saved " + label.toLowerCase() + " yet. Type a name to create one."}</p>}
            </div>
            {canAdd && <button type="button" className="label-picker-add" onClick={addNew}><Plus size={15} />Create {kind} “{query.trim()}”</button>}
            <div className="label-picker-footer"><span>Select one or more</span><button type="button" onClick={close}>Done <Check size={13} /></button></div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div className="tag-chips" layout={!reducedMotion}>
        <AnimatePresence initial={false}>
          {selected.map((name) => (
            <motion.button
              type="button"
              key={name}
              className="tag-chip"
              layout={!reducedMotion}
              initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.9 }}
              transition={{ duration: reducedMotion ? 0 : 0.15 }}
              onClick={() => onRemoveSelected(name)}
              aria-label={"Remove " + kind + " " + name + " from this article"}
            >
              {kind === "tag" && <Hash size={11} />}{name}<X size={12} />
            </motion.button>
          ))}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
