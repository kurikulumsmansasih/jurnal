import React from "react";
import { getActiveAcademicYear, requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const [profile, { data: school }, activeYear] = await Promise.all([
    requireProfile(),
    supabase.from("schools").select("name").limit(1).maybeSingle(),
    getActiveAcademicYear(),
  ]);

  const activeYearLabel = activeYear
    ? `TA ${activeYear.name} • ${activeYear.semester === "ganjil" ? "Ganjil" : "Genap"}`
    : null;

  return (
    <AppShell
      profile={profile}
      schoolName={school?.name ?? "SMA Negeri 1 Sumberasih"}
      activeYearLabel={activeYearLabel}
    >
      {children}
    </AppShell>
  );
}
