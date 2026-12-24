"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface MultiSelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
}

interface MultiSelectDropdownProps {
  options: MultiSelectOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  accentColor?: "blue" | "emerald" | "teal" | "slate";
  emptyText?: string;
  showChips?: boolean;
  className?: string;
}

const ACCENT_STYLES = {
  blue: {
    checkbox: "border-[#297bbf] bg-[#297bbf] text-white",
    chip: "border-[#b9d9f3] bg-[#eff6fc] text-[#1a4f7d] dark:border-[#297bbf]/50 dark:bg-[#297bbf]/20 dark:text-[#93c5fd]",
    rowSelected: "bg-[#eff6fc]/70 dark:bg-[#297bbf]/15",
  },
  emerald: {
    checkbox: "border-emerald-600 bg-emerald-600 text-white",
    chip: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    rowSelected: "bg-emerald-50/70 dark:bg-emerald-950/30",
  },
  teal: {
    checkbox: "border-teal-600 bg-teal-600 text-white",
    chip: "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300",
    rowSelected: "bg-teal-50/70 dark:bg-teal-950/30",
  },
  slate: {
    checkbox: "border-slate-900 bg-slate-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900",
    chip: "border-slate-300 bg-slate-100 text-slate-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200",
    rowSelected: "bg-slate-100/80 dark:bg-zinc-800/70",
  },
};

export function MultiSelectDropdown({
  options,
  selected,
  onChange,
  placeholder = "Pilih satu atau lebih...",
  searchPlaceholder = "Cari pilihan...",
  disabled = false,
  searchable = false,
  accentColor = "blue",
  emptyText = "Tidak ada pilihan tersedia.",
  showChips = true,
  className,
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const styles = ACCENT_STYLES[accentColor];

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description ?? "").toLowerCase().includes(q) ||
        (opt.badge ?? "").toLowerCase().includes(q)
    );
  }, [options, query]);

  const toggleValue = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((item) => item !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const selectedOptions = useMemo(
    () => options.filter((opt) => selected.includes(opt.value)),
    [options, selected]
  );

  const triggerText = useMemo(() => {
    if (selectedOptions.length === 0) return placeholder;
    if (selectedOptions.length === 1) {
      return selectedOptions[0].badge
        ? `${selectedOptions[0].badge} — ${selectedOptions[0].label}`
        : selectedOptions[0].label;
    }
    return `${selectedOptions.length} pilihan dipilih`;
  }, [selectedOptions, placeholder]);

  return (
    <div ref={containerRef} className={cn("relative space-y-2", className)}>
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={cn(
          "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#297bbf] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-900 md:min-h-[40px]",
          open
            ? "border-[#297bbf] ring-2 ring-[#297bbf]/20"
            : "border-slate-300 hover:border-slate-400 dark:border-zinc-700 dark:hover:border-zinc-600"
        )}
      >
        <span
          className={cn(
            "truncate",
            selectedOptions.length === 0
              ? "text-slate-400 dark:text-zinc-500"
              : "font-medium text-slate-900 dark:text-zinc-100"
          )}
        >
          {triggerText}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          {selectedOptions.length > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#297bbf] px-1.5 text-[11px] font-semibold text-white">
              {selectedOptions.length}
            </span>
          )}
          <ChevronDown
            className={cn(
              "h-4 w-4 text-slate-400 transition-transform",
              open && "rotate-180 text-[#297bbf]"
            )}
          />
        </div>
      </button>

      {/* Dropdown Panel */}
      {open && !disabled && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
        >
          {searchable && options.length > 3 && (
            <div className="border-b border-slate-100 p-2 dark:border-zinc-800">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#297bbf] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                />
              </div>
            </div>
          )}

          <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto p-1 dark:divide-zinc-800/70">
            {filteredOptions.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-slate-500">
                {emptyText}
              </p>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = selected.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => toggleValue(opt.value)}
                    className={cn(
                      "flex min-h-[44px] w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-slate-50 dark:hover:bg-zinc-800/60",
                      isSelected && styles.rowSelected
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-colors",
                        isSelected
                          ? styles.checkbox
                          : "border-slate-300 bg-white dark:border-zinc-600 dark:bg-zinc-900"
                      )}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="leading-snug text-slate-900 dark:text-zinc-100">
                        {opt.badge && (
                          <strong className="mr-1 text-[#297bbf] dark:text-[#60a5fa]">
                            {opt.badge}
                          </strong>
                        )}
                        <span className={cn(isSelected && "font-semibold")}>
                          {opt.label}
                        </span>
                      </p>
                      {opt.description && (
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-zinc-400">
                          {opt.description}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-800/50">
            <div className="flex items-center gap-2">
              {selected.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="text-[11px] font-medium text-rose-600 hover:underline dark:text-rose-400"
                >
                  Hapus semua
                </button>
              )}
              {selected.length < options.length && options.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChange(options.map((o) => o.value))}
                  className="text-[11px] font-medium text-[#297bbf] hover:underline dark:text-[#60a5fa]"
                >
                  Pilih semua
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg bg-[#297bbf] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#21649c]"
            >
              Selesai
            </button>
          </div>
        </div>
      )}

      {/* Selected Chips Preview */}
      {showChips && selectedOptions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedOptions.map((opt) => (
            <span
              key={opt.value}
              className={cn(
                "inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium",
                styles.chip
              )}
            >
              <span className="truncate">
                {opt.badge ? `${opt.badge}: ` : ""}
                {opt.label}
              </span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => toggleValue(opt.value)}
                  aria-label={`Hapus ${opt.label}`}
                  className="ml-0.5 shrink-0 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
