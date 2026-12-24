"use client";

import React, { useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ExternalLink, AlertTriangle, LogIn } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useIframeMode } from "@/lib/utils/iframe";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const emptySubscribe = () => () => {};

function LoginFormInner({
  schoolLogoUrl,
  schoolName,
}: {
  schoolLogoUrl: string | null;
  schoolName: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/";
  const errorParam = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    errorParam === "inactive"
      ? "Akun Anda sedang dinonaktifkan. Hubungi Admin Kurikulum."
      : errorParam === "auth_callback"
        ? "Gagal memverifikasi sesi login. Silakan coba lagi."
        : null
  );
  const inIframe = useIframeMode();
  const isCrossOriginHost = useSyncExternalStore(
    emptySubscribe,
    () => {
      const host = window.location.hostname;
      return !host.endsWith("smansasihsmart.online") && host !== "localhost";
    },
    () => false
  );
  const [sessionBlocked, setSessionBlocked] = useState(false);
  const cookieBlockedHint = sessionBlocked || (inIframe && isCrossOriginHost);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const rawIdentifier = email.trim().toLowerCase();
      const resolvedEmail = rawIdentifier.includes("@")
        ? rawIdentifier
        : `${rawIdentifier}@smansasihsmart.online`;
      const { error } = await supabase.auth.signInWithPassword({
        email: resolvedEmail,
        password,
      });
      if (error) {
        setErrorMsg("Username atau password tidak sesuai.");
        return;
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session && inIframe) {
        setSessionBlocked(true);
        setErrorMsg(
          "Sesi tidak dapat disimpan di dalam iframe browser ini. Silakan buka di tab baru."
        );
        return;
      }
      router.push(redirectTo);
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kesalahan koneksi. Periksa jaringan Anda.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-zinc-950">
      <main className="flex flex-1 flex-col items-center justify-center p-4 py-8">
        <div className="w-full max-w-md space-y-5">
          <div className="flex flex-col items-center text-center">
            <img
              src={schoolLogoUrl || "/icons/logo_jurnal.webp"}
              alt={`Logo ${schoolName}`}
              className="mb-3 h-20 w-20 rounded-2xl object-contain"
            />
            <h1 className="text-xl font-bold leading-tight tracking-tight text-slate-900 dark:text-zinc-100">
              JURNAL GURU
            </h1>
            <p className="mt-0.5 text-sm font-bold leading-tight text-slate-700 dark:text-zinc-200">
              {schoolName.toUpperCase()}
            </p>
          </div>

          {cookieBlockedHint && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="space-y-2">
                  <p>
                    Anda membuka halaman ini melalui iframe lintas-origin. Jika
                    sesi login terblokir oleh kebijakan cookie browser, silakan
                    buka di tab baru.
                  </p>
                  <a
                    href={
                      typeof window !== "undefined"
                        ? window.location.href
                        : "/login"
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 font-medium text-white hover:bg-amber-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Buka di Tab Baru</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Masuk ke Akun</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin} className="space-y-4">
                {errorMsg && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
                    {errorMsg}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    Username
                  </label>
                  <Input
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="Masukkan username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    Password
                  </label>
                  <Input
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  <LogIn className="h-4 w-4" />
                  <span>{loading ? "Memproses..." : "Masuk"}</span>
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>

      <footer className="mt-auto border-t border-slate-200/70 px-4 py-4 text-center text-xs text-slate-400 dark:border-zinc-800/70 dark:text-zinc-500">
        © 2026 Mufazpedia. Seluruh hak cipta dilindungi.
      </footer>
    </div>
  );
}

export function LoginForm({
  schoolLogoUrl,
  schoolName,
}: {
  schoolLogoUrl: string | null;
  schoolName: string;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          Memuat halaman masuk...
        </div>
      }
    >
      <LoginFormInner schoolLogoUrl={schoolLogoUrl} schoolName={schoolName} />
    </React.Suspense>
  );
}
