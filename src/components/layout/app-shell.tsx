"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  CalendarCheck,
  CalendarDays,
  CloudOff,
  ExternalLink,
  FileSpreadsheet,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  School,
  ShieldCheck,
  Target,
  UserCheck,
  UserCog,
  Wifi,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useIframeMode } from "@/lib/utils/iframe";
import { ROLE_LABELS } from "@/lib/constants/curriculum";
import { createClient } from "@/lib/supabase/client";
import { clearMasterCache } from "@/lib/utils/master-cache";
import { listPendingSyncDrafts } from "@/lib/utils/offline-drafts";
import type { Profile, UserRole } from "@/types/database";
import { ThemeToggle } from "./theme-toggle";

type NavCategory = "Utama" | "Monitoring" | "Data Master" | "Pengaturan";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  category: NavCategory;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_CATEGORIES: NavCategory[] = [
  "Utama",
  "Monitoring",
  "Data Master",
  "Pengaturan",
];

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Beranda",
    shortLabel: "Beranda",
    category: "Utama",
    icon: Home,
    roles: ["guru", "guru_piket", "waka_kurikulum"],
  },
  {
    href: "/jurnal/isi",
    label: "Isi Jurnal",
    shortLabel: "Isi Jurnal",
    category: "Utama",
    icon: PlusCircle,
    roles: ["guru", "guru_piket", "waka_kurikulum"],
  },
  {
    href: "/tp",
    label: "Bank TP/ATP",
    shortLabel: "Bank TP",
    category: "Utama",
    icon: Target,
    roles: ["guru", "waka_kurikulum"],
  },
  {
    href: "/riwayat",
    label: "Riwayat Mengajar",
    shortLabel: "Riwayat",
    category: "Utama",
    icon: History,
    roles: ["guru", "waka_kurikulum"],
  },
  {
    href: "/laporan",
    label: "Laporan & Ekspor",
    shortLabel: "Laporan",
    category: "Utama",
    icon: FileSpreadsheet,
    roles: ["guru", "waka_kurikulum", "kepala_sekolah", "admin"],
  },
  {
    href: "/monitoring",
    label: "Dashboard Pemantauan",
    shortLabel: "Pantau",
    category: "Monitoring",
    icon: LayoutDashboard,
    roles: ["kepala_sekolah", "waka_kurikulum", "admin"],
  },
  {
    href: "/piket",
    label: "Guru Piket & Inval",
    shortLabel: "Piket",
    category: "Monitoring",
    icon: UserCheck,
    roles: ["guru", "guru_piket", "waka_kurikulum", "kepala_sekolah", "admin"],
  },
  {
    href: "/admin?tab=sekolah",
    label: "Profil Sekolah",
    shortLabel: "Sekolah",
    category: "Data Master",
    icon: Building2,
    roles: ["admin"],
  },
  {
    href: "/admin?tab=akademik",
    label: "Kelas & Mapel",
    shortLabel: "Kls/Mapel",
    category: "Data Master",
    icon: School,
    roles: ["admin"],
  },
  {
    href: "/admin?tab=jadwal",
    label: "Jadwal Mapel",
    shortLabel: "Jadwal",
    category: "Data Master",
    icon: CalendarDays,
    roles: ["admin"],
  },
  {
    href: "/admin?tab=piket",
    label: "Jadwal Piket",
    shortLabel: "J. Piket",
    category: "Data Master",
    icon: CalendarCheck,
    roles: ["admin"],
  },
  {
    href: "/admin?tab=akun",
    label: "Akun, Role & Siswa",
    shortLabel: "Akun/Siswa",
    category: "Data Master",
    icon: ShieldCheck,
    roles: ["admin"],
  },
  {
    href: "/profil",
    label: "Profil & TTD",
    shortLabel: "Profil",
    category: "Pengaturan",
    icon: UserCog,
    roles: ["guru", "guru_piket", "waka_kurikulum", "kepala_sekolah", "admin"],
  },
];

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function AppShell({
  profile,
  schoolName = "SMA Negeri 1 Sumberasih",
  activeYearLabel = null,
  children,
}: {
  profile: Profile;
  schoolName?: string;
  activeYearLabel?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const inIframe = useIframeMode();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [pendingDraftCount, setPendingDraftCount] = useState(0);
  const [pendingNav, setPendingNav] = useState<{
    href: string;
    fromPathname: string;
  } | null>(null);

  const online = useSyncExternalStore(
    subscribeOnlineStatus,
    () => navigator.onLine,
    () => true
  );

  const pendingHref =
    pendingNav && pendingNav.fromPathname === pathname ? pendingNav.href : null;

  useEffect(() => {
    let active = true;
    listPendingSyncDrafts()
      .then((list) => {
        if (active) setPendingDraftCount(list.length);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [pathname, online]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const [selectedQuery, setSelectedQuery] = useState<{
    pathname: string;
    query: string;
  } | null>(null);
  const currentQuery = useSyncExternalStore(
    (cb) => {
      window.addEventListener("popstate", cb);
      return () => window.removeEventListener("popstate", cb);
    },
    () => window.location.search,
    () => ""
  );
  const effectiveQuery =
    selectedQuery && selectedQuery.pathname === pathname
      ? selectedQuery.query
      : currentQuery;

  const isNavActive = (href: string) => {
    if (href.includes("?")) {
      const [hrefPath, hrefQuery] = href.split("?");
      if (pendingHref) return pendingHref === href;
      if (pathname !== hrefPath) return false;
      const params = new URLSearchParams(effectiveQuery);
      const targetParams = new URLSearchParams(hrefQuery);
      const tab = params.get("tab") || "sekolah";
      return tab === targetParams.get("tab");
    }
    const target = pendingHref ?? pathname;
    return href === "/" ? target === "/" : target.startsWith(href);
  };

  const handleNavClick = (href: string) => {
    setMobileMenuOpen(false);
    if (href.includes("?")) {
      const [hrefPath, hrefQuery] = href.split("?");
      setSelectedQuery({ pathname: hrefPath, query: `?${hrefQuery}` });
    } else {
      setSelectedQuery(null);
    }
    if (href !== pathname) {
      setPendingNav({ href, fromPathname: pathname });
    }
  };

  const visibleItems = NAV_ITEMS.filter((item) =>
    item.roles.includes(profile.role)
  );

  const activeItem =
    visibleItems.find((item) => isNavActive(item.href)) ??
    visibleItems.find((item) => {
      const base = item.href.split("?")[0];
      return base === "/" ? pathname === "/" : pathname.startsWith(base);
    }) ??
    null;

  const groupedItems = NAV_CATEGORIES.map((category) => ({
    category,
    items: visibleItems.filter((item) => item.category === category),
  })).filter((g) => g.items.length > 0);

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

      {/* Sidebar (Desktop Collapsible + Mobile Slide-Over Drawer) */}
      <aside
        suppressHydrationWarning
        aria-label="Navigasi utama"
        className={cn(
          "no-print fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white shadow-xl transition-all duration-200 ease-out dark:border-zinc-800 dark:bg-zinc-900 md:z-30 md:translate-x-0 md:shadow-none",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full",
          desktopCollapsed
            ? "md:w-[68px]"
            : inIframe
              ? "md:w-56"
              : "md:w-64"
        )}
      >
        <div
          className={cn(
            "flex h-14 items-center justify-between gap-2 border-b border-slate-200 px-3 dark:border-zinc-800",
            desktopCollapsed && "md:justify-center md:px-2"
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/icons/logo_jurnal.webp"
              alt="Logo JURNAL"
              decoding="async"
              className="h-8 w-8 shrink-0 rounded-lg object-contain"
            />
            <div className={cn("min-w-0", desktopCollapsed && "md:hidden")}>
              <p className="truncate text-sm font-bold leading-tight tracking-tight text-slate-900 dark:text-zinc-100">
                JURNAL
              </p>
              <p className="truncate text-[10px] text-slate-500 dark:text-zinc-400">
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

        <nav className="flex-1 space-y-4 overflow-y-auto p-2.5">
          {groupedItems.map(({ category, items }) => (
            <div key={category} className="space-y-1">
              <p
                className={cn(
                  "px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500",
                  desktopCollapsed && "md:hidden"
                )}
              >
                {category}
              </p>
              {items.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    title={desktopCollapsed ? item.label : undefined}
                    onClick={() => handleNavClick(item.href)}
                    className={cn(
                      "flex min-h-[42px] items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-all active:scale-[0.99]",
                      desktopCollapsed && "md:justify-center md:px-0",
                      active
                        ? "bg-[#eff6fc] text-[#1a4f7d] dark:bg-[#297bbf]/20 dark:text-[#93c5fd]"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span
                      className={cn(
                        "truncate",
                        desktopCollapsed && "md:hidden"
                      )}
                    >
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-2.5 dark:border-zinc-800">
          <div
            className={cn(
              "mb-2 rounded-lg bg-slate-50 p-2.5 dark:bg-zinc-800/60",
              desktopCollapsed && "md:hidden"
            )}
          >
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
            title={desktopCollapsed ? "Keluar" : undefined}
            className={cn(
              "flex min-h-[40px] w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40",
              desktopCollapsed && "md:justify-center md:px-0"
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className={cn(desktopCollapsed && "md:hidden")}>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div
        className={cn(
          "flex min-h-screen flex-col transition-all duration-200 ease-out",
          desktopCollapsed
            ? "md:pl-[68px]"
            : inIframe
              ? "md:pl-56"
              : "md:pl-64"
        )}
      >
        {/* Thin Top Header */}
        <header
          suppressHydrationWarning
          className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95 sm:px-4"
        >
          {pendingHref && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-[#eff6fc] dark:bg-zinc-800">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-[#297bbf]" />
            </div>
          )}

          <div className="flex min-w-0 items-center gap-2">
            {/* Mobile Drawer Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={
                mobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"
              }
              aria-expanded={mobileMenuOpen}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 active:scale-95 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Desktop Collapse Toggle */}
            <button
              type="button"
              onClick={() => setDesktopCollapsed((prev) => !prev)}
              aria-label={
                desktopCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"
              }
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 md:flex"
            >
              {desktopCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight text-slate-900 dark:text-zinc-100">
                {activeItem?.label ?? "JURNAL"}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400 md:hidden">
                {ROLE_LABELS[profile.role]}
              </p>
            </div>

            {activeYearLabel && (
              <span className="ml-2 hidden shrink-0 rounded-full border border-[#b9d9f3] bg-[#eff6fc] px-2.5 py-0.5 text-[11px] font-medium text-[#1a4f7d] dark:border-[#297bbf]/40 dark:bg-[#297bbf]/20 dark:text-[#93c5fd] lg:inline-flex">
                {activeYearLabel}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Online / Offline & Unsynced Draft Indicator */}
            <span
              title={
                online
                  ? pendingDraftCount > 0
                    ? `${pendingDraftCount} draf lokal belum tersinkron`
                    : "Terhubung online"
                  : "Mode offline"
              }
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                !online
                  ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                  : pendingDraftCount > 0
                    ? "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
              )}
            >
              {online ? (
                <Wifi className="h-3 w-3" />
              ) : (
                <CloudOff className="h-3 w-3" />
              )}
              <span className="hidden sm:inline">
                {online
                  ? pendingDraftCount > 0
                    ? `${pendingDraftCount} draf`
                    : "Online"
                  : "Offline"}
              </span>
              {pendingDraftCount > 0 && (
                <span className="sm:hidden">{pendingDraftCount}</span>
              )}
            </span>

            {inIframe && (
              <a
                href={pathname || "/"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#b9d9f3] bg-[#eff6fc] px-2 text-xs font-medium text-[#1a4f7d] hover:bg-[#e0effb] dark:border-[#297bbf]/40 dark:bg-[#297bbf]/20 dark:text-[#93c5fd]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Layar Penuh</span>
              </a>
            )}
            <ThemeToggle />
          </div>
        </header>

        {/* Strip tipis saat dibuka di dalam iframe portal */}
        {inIframe && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#b9d9f3] bg-[#eff6fc] px-3 py-1.5 text-[11px] text-[#1a4f7d] dark:border-[#297bbf]/40 dark:bg-[#297bbf]/15 dark:text-[#93c5fd]">
            <span className="truncate">
              Dibuka di dalam portal. Untuk kamera QR &amp; sesi login lebih stabil:
            </span>
            <a
              href={pathname || "/"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#297bbf] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#21649c]"
            >
              <ExternalLink className="h-3 w-3" />
              <span>Buka Layar Penuh / Install PWA</span>
            </a>
          </div>
        )}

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
