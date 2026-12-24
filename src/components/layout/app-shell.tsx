"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarClock,
  Database,
  ExternalLink,
  FileSpreadsheet,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Target,
  UserCheck,
  UserCog,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useIframeMode } from "@/lib/utils/iframe";
import { ROLE_LABELS } from "@/lib/constants/curriculum";
import { createClient } from "@/lib/supabase/client";
import { clearMasterCache } from "@/lib/utils/master-cache";
import type { Profile, UserRole } from "@/types/database";
import { ThemeToggle } from "./theme-toggle";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Beranda",
    shortLabel: "Beranda",
    icon: Home,
    roles: ["guru", "guru_piket", "waka_kurikulum"],
  },
  {
    href: "/jurnal/isi",
    label: "Isi Jurnal",
    shortLabel: "Isi Jurnal",
    icon: PlusCircle,
    roles: ["guru", "guru_piket", "waka_kurikulum"],
  },
  {
    href: "/tp",
    label: "Bank TP/ATP",
    shortLabel: "Bank TP",
    icon: Target,
    roles: ["guru", "waka_kurikulum"],
  },
  {
    href: "/riwayat",
    label: "Riwayat Mengajar",
    shortLabel: "Riwayat",
    icon: History,
    roles: ["guru", "waka_kurikulum"],
  },
  {
    href: "/piket",
    label: "Guru Piket & Inval",
    shortLabel: "Piket",
    icon: UserCheck,
    roles: ["guru_piket", "waka_kurikulum", "admin"],
  },
  {
    href: "/monitoring",
    label: "Dashboard Pemantauan",
    shortLabel: "Pantau",
    icon: LayoutDashboard,
    roles: ["kepala_sekolah", "waka_kurikulum", "admin"],
  },
  {
    href: "/laporan",
    label: "Laporan & Ekspor",
    shortLabel: "Laporan",
    icon: FileSpreadsheet,
    roles: ["guru", "waka_kurikulum", "kepala_sekolah", "admin"],
  },
  {
    href: "/admin",
    label: "Pengaturan Sistem",
    shortLabel: "Admin",
    icon: Database,
    roles: ["admin"],
  },
  {
    href: "/profil",
    label: "Profil & TTD",
    shortLabel: "Profil",
    icon: UserCog,
    roles: ["guru", "guru_piket", "waka_kurikulum", "kepala_sekolah", "admin"],
  },
];

export function AppShell({
  profile,
  schoolName = "SMA Negeri 1 Sumberasih",
  children,
}: {
  profile: Profile;
  schoolName?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const inIframe = useIframeMode();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState<{
    href: string;
    fromPathname: string;
  } | null>(null);

  const pendingHref =
    pendingNav && pendingNav.fromPathname === pathname ? pendingNav.href : null;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const isNavActive = (href: string) => {
    const target = pendingHref ?? pathname;
    return href === "/" ? target === "/" : target.startsWith(href);
  };

  const handleNavClick = (href: string) => {
    setMobileMenuOpen(false);
    if (href !== pathname) {
      setPendingNav({ href, fromPathname: pathname });
    }
  };

  const visibleItems = NAV_ITEMS.filter((item) =>
    item.roles.includes(profile.role)
  );

  const handleSignOut = async () => {
    clearMasterCache();
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar (Desktop Fixed + Mobile Slide-Over Drawer) */}
      <aside
        suppressHydrationWarning
        aria-label="Navigasi utama"
        className={cn(
          "no-print fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-200 ease-out dark:border-zinc-800 dark:bg-zinc-900 md:z-30 md:w-64 md:translate-x-0 md:shadow-none",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full",
          inIframe && "md:w-56"
        )}
      >
        <div className="flex h-16 items-center justify-between gap-2 border-b border-slate-200 px-4 dark:border-zinc-800">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/icons/logo_jurnal.webp"
              alt="Logo JURNAL"
              decoding="async"
              className="h-9 w-9 shrink-0 rounded-lg object-contain"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-zinc-100">
                JURNAL
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                {schoolName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 md:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={() => handleNavClick(item.href)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all active:scale-[0.99]",
                  active
                    ? "bg-[#eff6fc] text-[#1a4f7d] dark:bg-[#297bbf]/20 dark:text-[#93c5fd]"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 dark:border-zinc-800">
          <div className="mb-2 rounded-lg bg-slate-50 p-2.5 dark:bg-zinc-800/60">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">
              {profile.full_name || profile.email}
            </p>
            <p className="truncate text-[11px] text-[#297bbf] dark:text-[#60a5fa]">
              {ROLE_LABELS[profile.role]}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className={cn("flex min-h-screen flex-col md:pl-64", inIframe && "md:pl-56")}>
        {/* Top Header */}
        <header
          suppressHydrationWarning
          className="no-print sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95"
        >
          {pendingHref && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-[#eff6fc] dark:bg-zinc-800">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-[#297bbf]" />
            </div>
          )}
          <div className="flex items-center gap-2.5 md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              aria-expanded={mobileMenuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 active:scale-95 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <img
              src="/icons/logo_jurnal.webp"
              alt="Logo JURNAL"
              decoding="async"
              className="h-8 w-8 rounded-lg object-contain"
            />
            <div>
              <p className="text-sm font-bold leading-none">JURNAL</p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                {ROLE_LABELS[profile.role]}
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 md:flex">
            <CalendarClock className="h-4 w-4 text-[#297bbf]" />
            <span>Sistem Jurnal Mengajar Elektronik — {schoolName}</span>
          </div>

          <div className="flex items-center gap-2">
            {inIframe && (
              <a
                href={pathname || "/"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#b9d9f3] bg-[#eff6fc] px-2.5 text-xs font-medium text-[#1a4f7d] hover:bg-[#e0EFFB] dark:border-[#297bbf]/40 dark:bg-[#297bbf]/20 dark:text-[#93c5fd]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Buka Layar Penuh</span>
              </a>
            )}
            <ThemeToggle />
          </div>
        </header>

        {/* Page Content */}
        <main
          className={cn(
            "mx-auto w-full max-w-6xl flex-1 pb-8",
            inIframe ? "p-3 sm:p-4" : "px-3 py-4 sm:p-6"
          )}
        >
          {children}
        </main>

        <footer className="no-print border-t border-slate-200 px-4 py-3 text-center text-xs text-slate-400 dark:border-zinc-800 dark:text-zinc-500">
          © 2026 Mufazpedia. Seluruh hak cipta dilindungi.
        </footer>
      </div>
    </div>
  );
}
