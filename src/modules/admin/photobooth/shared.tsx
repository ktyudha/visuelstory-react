import useSWR from "swr";
import clsx from "clsx";
import { useState } from "react";
import { HiOutlineClipboardCheck, HiOutlineClipboardCopy } from "react-icons/hi";
import axiosInstance from "@lib/axios-instance";
import { panel } from "../shared/invoice-ui";

export const http = () => axiosInstance({ withToken: true, tokenType: "admin" });

export type Stats = { total: number; today: number; wa_sent: number; expired: number; feedback_total: number; feedback_pending: number; feedback_avg: number };
export const useStats = () => useSWR<Stats>("/admin/photobooth-stats", () => http().get("/admin/photobooth-stats").then((r) => r.data.data), { revalidateOnFocus: true });

/** Kartu angka ringkas di atas halaman. */
export function StatCard({ label, value, hint, tone = "default" }: { label: string; value: string | number; hint?: string; tone?: "default" | "warn" | "good" }) {
  return (
    <div className={clsx(panel, "!p-4", tone === "warn" && "!border-amber-300 !bg-amber-50 dark:!bg-amber-950/30", tone === "good" && "!border-emerald-300")}>
      <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-white">{value}</p>
      {hint && <p className="text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

/** Tombol salin dengan umpan balik "Tersalin". */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [ok, setOk] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); } catch { /* abaikan */ } };
  return (
    <button type="button" onClick={copy} className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-gray-300 px-2 py-1 text-xs font-medium hover:bg-gray-50 dark:border-gray-600 dark:text-white dark:hover:bg-gray-700">
      {ok ? <HiOutlineClipboardCheck className="text-emerald-600" /> : <HiOutlineClipboardCopy />}{ok ? "Tersalin" : label}
    </button>
  );
}

export const pageLink = (code: string) => `${location.origin}/photobooth/${code}`;

/** Nomor halaman ringkas: 1 … 4 5 6 … 20 */
function pageList(page: number, last: number): (number | "…")[] {
  const set = new Set([1, last, page - 1, page, page + 1].filter((n) => n >= 1 && n <= last));
  const out: (number | "…")[] = [];
  [...set].sort((a, b) => a - b).forEach((n, i, arr) => { if (i && n - arr[i - 1] > 1) out.push("…"); out.push(n); });
  return out;
}

/** Pagination admin: keterangan jumlah, pilihan per halaman, nomor halaman. */
export function Pagination({ page, last, total, perPage, sizes, onPage, onSize }: { page: number; last: number; total: number; perPage: number; sizes: number[]; onPage: (p: number) => void; onSize: (n: number) => void }) {
  if (!total) return null;
  const from = (page - 1) * perPage + 1, to = Math.min(total, page * perPage);
  const btn = "grid h-9 min-w-9 cursor-pointer place-items-center rounded-lg border px-2.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-gray-500">Menampilkan <b className="text-gray-900 dark:text-white">{from}–{to}</b> dari <b className="text-gray-900 dark:text-white">{total}</b></p>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-gray-500">Per halaman
          <select value={perPage} onChange={(e) => onSize(Number(e.target.value))} className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white">
            {sizes.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        {last > 1 && (
          <nav className="flex items-center gap-1" aria-label="Halaman">
            <button disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Halaman sebelumnya" className={clsx(btn, "border-gray-300 dark:border-gray-600 dark:text-white")}>‹</button>
            {pageList(page, last).map((n, i) => n === "…"
              ? <span key={`e${i}`} className="px-1 text-gray-400">…</span>
              : <button key={n} onClick={() => onPage(n)} aria-current={n === page ? "page" : undefined} className={clsx(btn, n === page ? "border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900" : "border-gray-300 dark:border-gray-600 dark:text-white")}>{n}</button>)}
            <button disabled={page >= last} onClick={() => onPage(page + 1)} aria-label="Halaman berikutnya" className={clsx(btn, "border-gray-300 dark:border-gray-600 dark:text-white")}>›</button>
          </nav>
        )}
      </div>
    </div>
  );
}
