import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/database";

export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id, full_name, nip_nuptk, email, role, subject_ids, avatar_url, signature_url, is_active, created_at, updated_at"
    )
    .eq("id", user.id)
    .single();

  return (profile as Profile | null) ?? null;
});

export interface ActiveAcademicYearSummary {
  id: string;
  name: string;
  semester: "ganjil" | "genap";
}

export const getActiveAcademicYear = cache(
  async (): Promise<ActiveAcademicYearSummary | null> => {
    const supabase = await createClient();
    const { data } = await supabase
      .from("academic_years")
      .select("id, name, semester")
      .eq("is_active", true)
      .maybeSingle();

    return (data as ActiveAcademicYearSummary | null) ?? null;
  }
);

export async function requireProfile(allowedRoles?: UserRole[]): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }
  if (!profile.is_active) {
    redirect("/login?error=inactive");
  }
  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    redirect("/");
  }
  return profile;
}
