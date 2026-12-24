"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface SingleSelectOption {
  value: string;
  label: string;
  description?: string;
}

interface SingleSelectDropdownProps {
  options: SingleSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function SingleSelectDropdown({
  options,
  value,
  onChange,
  placeholder = "Pilih salah satu...",
  disabled = false,
  className,
}: SingleSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  const selectedOption = options.find((o) => o.value === value) ?? null;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={cn(
          "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-left text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#297bbf] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-900 md:min-h-[40px] md:text-sm",
          open
            ? "border-[#297bbf] ring-2 ring-[#297bbf]/20"
            : "border-slate-300 hover:border-slate-400 dark:border-zinc-700 dark:hover:border-zinc-600"
        )}
      >
        <span
          className={cn(
            "truncate",
            !selectedOption
              ? "text-slate-400 dark:text-zinc-500"
              : "font-medium text-slate-900 dark:text-zinc-100"
          )}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-slate-400 transition-transform",
            open && "rotate-180 text-[#297bbf]"
          )}
        />
      </button>

      {open && !disabled && (
        <div
          role="radiogroup"
          className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
        >
          <div className="divide-y divide-slate-100 p-1 dark:divide-zinc-800/70">
            {options.map((opt) => {
              const isSelected = value === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex min-h-[44px] w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-zinc-800/60",
                    isSelected && "bg-[#eff6fc]/70 dark:bg-[#297bbf]/15"
                  )}
                >
                  {/* Bulatan Radio */}
                  <span
                    className={cn(
                      "mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                      isSelected
                        ? "border-[#297bbf] bg-white dark:bg-zinc-900"
                        : "border-slate-300 bg-white dark:border-zinc-600 dark:bg-zinc-900"
                    )}
                  >
                    {isSelected && (
                      <span className="h-2.5 w-2.5 rounded-full bg-[#297bbf]" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "text-xs text-slate-900 dark:text-zinc-100",
                        isSelected && "font-semibold text-[#1a4f7d] dark:text-[#93c5fd]"
                      )}
                    >
                      {opt.label}
                    </p>
                    {opt.description && (
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-zinc-400">
                        {opt.description}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
