import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const UserRowSchema = z.object({
  full_name: z.string().min(1),
  nip_nuptk: z.string().optional().nullable(),
  identifier: z.string().min(1), // email atau username
  role: z.enum(["guru", "guru_piket", "waka_kurikulum", "kepala_sekolah", "admin"]),
  password: z.string().min(6),
});

const ImportUsersPayloadSchema = z.object({
  users: z.array(UserRowSchema).min(1).max(200),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
    }

    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .single();

    if (
      !callerProfile ||
      !callerProfile.is_active ||
      callerProfile.role !== "admin"
    ) {
      return NextResponse.json(
        { error: "Hanya admin aktif yang dapat mengimpor pengguna" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = ImportUsersPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Format data pengguna tidak valid (minimal password 6 karakter)." },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();
    let created = 0;
    const errors: string[] = [];

    const BATCH_SIZE = 5;
    const users = parsed.data.users;

    for (let i = 0; i < users.length; i += BATCH_SIZE) {
      const batch = users.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map(async (row) => {
          const cleanId = row.identifier.trim().toLowerCase();
          const email = cleanId.includes("@")
            ? cleanId
            : `${cleanId}@smansasihsmart.online`;

          const { data: authUser, error: createError } =
            await adminClient.auth.admin.createUser({
              email,
              password: row.password,
              email_confirm: true,
              user_metadata: {
                full_name: row.full_name.trim(),
              },
            });

          if (createError || !authUser.user) {
            return {
              ok: false as const,
              error: `${email}: ${createError?.message ?? "Gagal membuat akun"}`,
            };
          }

          const { error: profileError } = await adminClient
            .from("profiles")
            .update({
              full_name: row.full_name.trim(),
              nip_nuptk: row.nip_nuptk?.trim() || null,
              role: row.role,
              is_active: true,
            })
            .eq("id", authUser.user.id);

          if (profileError) {
            return {
              ok: false as const,
              error: `${email}: Akun dibuat, gagal update profil`,
            };
          }

          return { ok: true as const };
        })
      );

      for (const result of results) {
        if (result.status === "fulfilled") {
          if (result.value.ok) {
            created++;
          } else {
            errors.push(result.value.error);
          }
        } else {
          errors.push(
            result.reason instanceof Error
              ? result.reason.message
              : "Gagal memproses satu akun"
          );
        }
      }
    }

    return NextResponse.json({ created, errors });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Pastikan SUPABASE_SERVICE_ROLE_KEY sudah dikonfigurasi di .env.local";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
