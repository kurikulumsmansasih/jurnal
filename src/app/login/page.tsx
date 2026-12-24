import { createAdminClient } from "@/lib/supabase/admin";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = {
  title: "Masuk — JURNAL GURU",
};

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  let schoolLogoUrl: string | null = null;
  let schoolName = "SMA Negeri 1 Sumberasih";

  try {
    const admin = createAdminClient();
    const { data: school } = await admin
      .from("schools")
      .select("name, logo_url")
      .limit(1)
      .maybeSingle();

    if (school?.name) schoolName = school.name;
    if (school?.logo_url) schoolLogoUrl = school.logo_url;
  } catch {
    // Fallback aman ke logo aplikasi bawaan jika env server belum tersedia
  }

  return (
    <LoginForm schoolLogoUrl={schoolLogoUrl} schoolName={schoolName} />
  );
}
