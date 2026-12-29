import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { CornerDownLeft, Loader2, Search } from "lucide-react";

import { insightApi } from "../../features/planning/planningSlice.js";
import { useDebounced } from "../../hooks/useApp.js";
import { Money } from "../common/ui.jsx";

export const CommandPalette = ({ open, onClose, pages, actions }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef(null);
  const term = useDebounced(query.trim(), 250);

  useEffect(() => {
    if (open) { setQuery(""); setResults([]); setActive(0); }
  }, [open]);

  useEffect(() => {
    if (!open || term.length < 2) { setResults([]); setLoading(false); return undefined; }
    let cancelled = false;
    setLoading(true);
    insightApi.search(term)
      .then((data) => !cancelled && setResults(data))
      .catch(() => !cancelled && setResults([]))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [term, open]);

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (text) => !q || text.toLowerCase().includes(q);
    return [
      ...actions.filter((a) => match(a.label)).map((a) => ({ key: a.label, group: "Actions", title: a.label, icon: a.icon, run: a.run })),
      ...pages.filter((p) => match(p.label)).slice(0, q ? 6 : 8).map((p) => ({ key: p.to, group: "Pages", title: p.label, icon: p.icon, run: () => navigate(p.to) })),
      ...(q.length >= 2 ? results : []).map((r) => ({ key: `${r.group}-${r.id}`, group: r.group, title: r.title, subtitle: r.subtitle, amount: r.amount, run: () => navigate(r.link) })),
    ];
  }, [query, results, pages, actions, navigate]);

  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => { listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [active]);

  if (!open) return null;
  const choose = (entry) => { if (!entry) return; onClose(); entry.run(); };
  const onKeyDown = (e) => {
    if (e.key === "Escape") onClose();
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(entries.length - 1, i + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    if (e.key === "Enter") { e.preventDefault(); choose(entries[active]); }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center animate-fade bg-stone-950/40 p-4 pt-[12vh] backdrop-blur-[3px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Search" className="w-full max-w-xl animate-sheet overflow-hidden rounded-2xl border border-stone-200 bg-surface shadow-pop">
        <div className="flex items-center gap-3 border-b border-stone-100 px-4">
          {loading ? <Loader2 className="size-5 animate-spin text-brand-500" /> : <Search className="size-5 text-stone-400" />}
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown} aria-label="Search HisabFlow"
            placeholder="Search transactions, accounts, bills, pages…" className="h-14 flex-1 bg-transparent text-sm text-stone-900 outline-none placeholder:text-stone-400" />
          <kbd className="rounded-md border border-stone-200 px-1.5 py-0.5 text-[10px] text-stone-500">ESC</kbd>
        </div>
        <div ref={listRef} className="max-h-[55vh] overflow-y-auto p-2">
          {entries.length === 0 && <p className="py-10 text-center text-sm text-stone-500">{loading || (query.trim().length >= 2 && term !== query.trim()) ? "Searching…" : "No matches found"}</p>}
          {entries.map((entry, index) => (
            <div key={entry.key}>
              {entry.group !== entries[index - 1]?.group && <p className="px-3 pb-1 pt-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-stone-400">{entry.group}</p>}
              <button type="button" data-index={index} onMouseEnter={() => setActive(index)} onClick={() => choose(entry)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-all duration-200 ${index === active ? "bg-stone-900 pl-4 text-canvas" : "text-stone-700"}`}>
                {entry.icon && <entry.icon className="size-4 shrink-0" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{entry.title}</span>
                  {entry.subtitle && <span className="block truncate text-xs text-stone-500">{entry.subtitle}</span>}
                </span>
                {entry.amount !== undefined && <Money value={entry.amount} className="text-xs font-semibold" />}
                {index === active && <CornerDownLeft className="size-3.5 opacity-60" />}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
};
