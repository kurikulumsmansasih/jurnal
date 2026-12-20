import React from "react";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data: school } = await supabase
    .from("schools")
    .select("name")
    .limit(1)
    .maybeSingle();

  return (
    <AppShell profile={profile} schoolName={school?.name ?? "SMA Negeri 1 Sumberasih"}>
      {children}
    </AppShell>
  );
}
