import Link from "next/link";
import { FileQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-zinc-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
          <FileQuestion className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-bold text-slate-900 dark:text-zinc-100">
          Halaman Tidak Ditemukan
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
          Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.
        </p>
        <div className="mt-5">
          <Link
            href="/"
            className="inline-flex min-h-[42px] items-center rounded-lg bg-[#297bbf] px-4 text-sm font-medium text-white hover:bg-[#21649c]"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
