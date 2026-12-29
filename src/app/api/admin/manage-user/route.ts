import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const UpdateUserSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().min(1).max(150),
  nip_nuptk: z.string().max(60).optional().nullable(),
  role: z.enum(["guru", "guru_piket", "waka_kurikulum", "kepala_sekolah", "admin"]),
  is_active: z.boolean(),
  password: z.string().min(6).max(128).optional().or(z.literal("")),
});

const DeleteUserSchema = z.object({
  id: z.string().uuid(),
});

async function verifyAdminCaller() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 }) };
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
    return {
      error: NextResponse.json(
        { error: "Hanya admin aktif yang dapat mengelola akun" },
        { status: 403 }
      ),
    };
  }

  return { callerId: user.id };
}

export async function PATCH(request: Request) {
  try {
    const auth = await verifyAdminCaller();
    if ("error" in auth) return auth.error;

    const body = await request.json();
    const parsed = UpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data tidak valid (nama wajib diisi, password minimal 6 karakter)." },
        { status: 400 }
      );
    }

    const { id, full_name, nip_nuptk, role, is_active, password } = parsed.data;
    const adminClient = createAdminClient();

    const { data: targetProfile } = await adminClient
      .from("profiles")
      .select("email, role")
      .eq("id", id)
      .single();

    if (!targetProfile) {
      return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 404 });
    }

    const isLockedAdmin =
      targetProfile.email === "admin@smansasihsmart.online" ||
      id === auth.callerId;

    const safeRole = isLockedAdmin ? "admin" : role;
    const safeActive = isLockedAdmin ? true : is_active;

    const { error: profileError } = await adminClient
      .from("profiles")
      .update({
        full_name: full_name.trim(),
        nip_nuptk: nip_nuptk?.trim() || null,
        role: safeRole,
        is_active: safeActive,
      })
      .eq("id", id);

    if (profileError) throw profileError;

    const authUpdate: {
      user_metadata: { full_name: string };
      password?: string;
    } = {
      user_metadata: { full_name: full_name.trim() },
    };

    if (password && password.length >= 6) {
      authUpdate.password = password;
    }

    const { error: authError } = await adminClient.auth.admin.updateUserById(
      id,
      authUpdate
    );
    if (authError) throw authError;

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memperbarui akun pengguna.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await verifyAdminCaller();
    if ("error" in auth) return auth.error;

    const body = await request.json();
    const parsed = DeleteUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "ID akun tidak valid." }, { status: 400 });
    }

    const { id } = parsed.data;
    if (id === auth.callerId) {
      return NextResponse.json(
        { error: "Tidak dapat menghapus akun yang sedang digunakan login." },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    const { data: targetProfile } = await adminClient
      .from("profiles")
      .select("email, role")
      .eq("id", id)
      .maybeSingle();

    if (targetProfile?.email === "admin@smansasihsmart.online") {
      return NextResponse.json(
        { error: "Akun admin utama dilindungi dan tidak dapat dihapus." },
        { status: 403 }
      );
    }

    // Hapus dari auth.users terlebih dahulu (jika ada)
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(id);
    if (
      deleteError &&
      !deleteError.message.toLowerCase().includes("not found")
    ) {
      return NextResponse.json(
        {
          error: `Gagal menghapus akun autentikasi: ${deleteError.message}`,
        },
        { status: 500 }
      );
    }

    // Pastikan baris di public.profiles ikut terhapus (menangani baris yatim / duplikat)
    const { error: profileDelError } = await adminClient
      .from("profiles")
      .delete()
      .eq("id", id);

    if (profileDelError) {
      throw profileDelError;
    }

    // Verifikasi benar-benar terhapus
    const { data: stillExists } = await adminClient
      .from("profiles")
      .select("id")
      .eq("id", id)
      .maybeSingle();

    if (stillExists) {
      return NextResponse.json(
        {
          error:
            "Akun masih ada di database (kemungkinan terkunci trigger DB). Hapus melalui SQL Editor Supabase.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({ ok: true, deletedId: id });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal menghapus akun pengguna.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
