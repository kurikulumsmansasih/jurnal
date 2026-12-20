import { requireProfile } from "@/lib/auth/session";
import { ProfileForm } from "@/components/profil/profile-form";

export const metadata = {
  title: "Profil & Tanda Tangan Digital",
};

export default async function ProfilPage() {
  const profile = await requireProfile();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          Profil & Tanda Tangan Digital
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Kelola identitas pendidik dan spesimen tanda tangan untuk cetak laporan PDF resmi.
        </p>
      </div>
      <ProfileForm initialProfile={profile} />
    </div>
  );
}
