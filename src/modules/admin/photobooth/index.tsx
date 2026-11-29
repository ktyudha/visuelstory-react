import { useEffect, useState } from "react";
import useSWR from "swr";
import dayjs from "dayjs";
import clsx from "clsx";
import { HiOutlineDownload, HiOutlineExternalLink, HiOutlineSearch, HiOutlineTrash, HiOutlinePaperAirplane, HiOutlinePhotograph, HiStar, HiX } from "react-icons/hi";
import DateInput from "@components/DateInput";
import ConfirmDelete from "../shared/ConfirmDelete";
import { panel } from "../shared/invoice-ui";
import { CopyButton, Pagination, StatCard, http, pageLink, useStats } from "./shared";

type Item = { id: string; can_resend: boolean; phone_masked: string | null; rating: number | null; image_url: string; created_at: string; expires_at: string; expired: boolean; whatsapp_sent_at: string | null };
type Res = { data: Item[]; meta: { current_page: number; last_page: number; total: number } };

const FILTERS = [["", "Semua"], ["active", "Aktif"], ["expired", "Kedaluwarsa"]] as const;
const fmt = (d: string) => dayjs(d).format("DD MMM YYYY, HH:mm");

/** Admin: galeri foto Receipt Photobooth. */
export default function AdminPhotobooth() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(24);
  const [view, setView] = useState<Item | null>(null);
  const [del, setDel] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [resend, setResend] = useState<Item | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const stats = useStats();
  const { data, isLoading, mutate } = useSWR<Res>(["/admin/photobooth", q, status, date, page, perPage], () =>
    http().get("/admin/photobooth", { params: { q: q || undefined, status: status || undefined, date: date || undefined, page, page_limit: perPage } }).then((r) => r.data), { keepPreviousData: true });
  // halaman terakhir habis (mis. setelah hapus): mundur otomatis
  useEffect(() => { if (data && page > data.meta.last_page && data.meta.last_page >= 1) setPage(data.meta.last_page); }, [data, page]);
  const filtering = !!(q || status || date);
  const reset = () => setPage(1);

  useEffect(() => {
    if (!view) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setView(null);
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [view]);

  const remove = async () => {
    if (!del) return;
    setBusy(true);
    try { await http().delete(`/admin/photobooth/${del.id}`); await Promise.all([mutate(), stats.mutate()]); setDel(null); setView(null); } finally { setBusy(false); }
  };
  const say = (ok: boolean, text: string) => { setToast({ ok, text }); setTimeout(() => setToast(null), 3500); };
  const doResend = async () => {
    if (!resend) return;
    setBusy(true);
    try {
      await http().post(`/admin/photobooth/${resend.id}/resend-whatsapp`);
      await Promise.all([mutate(), stats.mutate()]);
      say(true, `Link terkirim ulang ke ${resend.phone_masked}`);
    } catch (e: any) { say(false, e.response?.data?.message ?? "Gagal mengirim ulang."); } finally { setBusy(false); setResend(null); }
  };
  const download = async (it: Item) => {
    const blob = await (await fetch(it.image_url)).blob();
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${it.id}.jpg`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const s = stats.data;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Galeri Photobooth</h1>
          <p className="text-sm text-gray-500">Semua foto hasil tablet. Klik foto untuk melihat detail, menyalin link, atau menghapus.</p>
        </div>
        <a href="/photobooth" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3.5 py-2 text-sm font-semibold text-white dark:bg-white dark:text-gray-900"><HiOutlineExternalLink />Buka tablet photobooth</a>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total foto" value={s?.total ?? "–"} />
        <StatCard label="Hari ini" value={s?.today ?? "–"} hint="sesi baru" />
        <StatCard label="Terkirim WhatsApp" value={s?.wa_sent ?? "–"} hint={s && s.total ? `${Math.round((s.wa_sent / s.total) * 100)}% dari total` : undefined} tone="good" />
        <StatCard label="Kedaluwarsa" value={s?.expired ?? "–"} hint="link tidak bisa dibuka" tone={s?.expired ? "warn" : "default"} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => { setQ(e.target.value.toUpperCase()); reset(); }} placeholder="Cari kode, mis. VS-291126"
            className="w-60 rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 font-mono text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
        </label>
        <DateInput value={date} onChange={(v) => { setDate(v); reset(); }} ariaLabel="Filter tanggal"
          className="w-36 cursor-pointer rounded-lg border border-gray-300 bg-white py-2 pl-3 pr-7 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
        <div className="flex overflow-hidden rounded-lg border border-gray-300 dark:border-gray-600">
          {FILTERS.map(([v, l]) => (
            <button key={v} onClick={() => { setStatus(v); reset(); }}
              className={clsx("cursor-pointer px-3 py-2 text-sm font-medium", status === v ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900" : "bg-white text-gray-600 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300")}>{l}</button>
          ))}
        </div>
        {filtering && <button onClick={() => { setQ(""); setStatus(""); setDate(""); reset(); }} className="cursor-pointer text-sm font-medium text-gray-500 underline">Reset filter</button>}
        <span className="ml-auto text-sm text-gray-500">{data?.meta.total ?? 0} foto{filtering ? " ditemukan" : ""}</span>
      </div>

      {isLoading ? <p className="py-16 text-center text-gray-500">Memuat…</p> : !data?.data.length ? (
        <div className={clsx(panel, "grid place-items-center gap-1 py-16 text-center text-gray-500")}>
          <HiOutlinePhotograph size={40} />
          <p className="mt-1 font-semibold text-gray-700 dark:text-gray-200">{filtering ? "Tidak ada foto yang cocok" : "Belum ada foto"}</p>
          <p className="text-sm">{filtering ? "Coba ubah atau reset filter." : "Foto muncul di sini setelah pengunjung menyelesaikan sesi di tablet."}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {data.data.map((it) => (
            <div key={it.id} className={clsx(panel, "group flex flex-col gap-2 !p-2 transition hover:shadow-md")}>
              <button onClick={() => setView(it)} aria-label={`Detail ${it.id}`} className="relative cursor-pointer overflow-hidden rounded-md bg-gray-100 dark:bg-gray-900">
                <img src={it.image_url} alt={it.id} loading="lazy" className="aspect-[3/4] w-full object-cover object-top transition group-hover:scale-[1.02]" />
                {it.expired && <span className="absolute left-2 top-2 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">Kedaluwarsa</span>}
              </button>
              <button onClick={() => setView(it)} className="cursor-pointer truncate px-1 text-left font-mono text-xs font-bold text-gray-900 dark:text-white">{it.id}</button>
              <p className="px-1 text-[11px] text-gray-500">{fmt(it.created_at)}</p>
              <div className="flex items-center gap-1.5 px-1 pb-1">
                <span className={clsx("rounded-full px-2 py-0.5 text-[10px] font-bold", it.whatsapp_sent_at ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-300")}>{it.whatsapp_sent_at ? "Terkirim WA" : "Belum WA"}</span>
                <button onClick={() => it.can_resend && !it.expired && setResend(it)} disabled={!it.can_resend || it.expired} aria-label="Kirim ulang WhatsApp" title={it.expired ? "Link sudah kedaluwarsa" : it.can_resend ? `Kirim ulang ke ${it.phone_masked}` : "Pengunjung tidak mengisi nomor WhatsApp"} className="grid size-7 cursor-pointer place-items-center rounded-md border border-emerald-200 text-emerald-700 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-30 dark:border-emerald-900 dark:text-emerald-300 dark:hover:bg-emerald-950"><HiOutlinePaperAirplane className="rotate-45" /></button>
                <button onClick={() => download(it)} aria-label="Unduh" title="Unduh" className="grid size-7 cursor-pointer place-items-center rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"><HiOutlineDownload /></button>
                <button onClick={() => setDel(it)} aria-label="Hapus" title="Hapus" className="grid size-7 cursor-pointer place-items-center rounded-md border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950"><HiOutlineTrash /></button>
                <span className="ml-auto flex items-center gap-0.5 text-xs font-bold text-gray-700 dark:text-gray-200" title={it.rating ? `Rating ${it.rating} dari 5` : "Belum ada rating"}>
                  <HiStar className={it.rating ? "text-amber-400" : "text-gray-300 dark:text-gray-600"} />{it.rating ?? "–"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {data && <Pagination page={page} last={data.meta.last_page} total={data.meta.total} perPage={perPage} sizes={[12, 24, 48]} onPage={setPage} onSize={(n) => { setPerPage(n); setPage(1); }} />}

      {view && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setView(null)}>
          <div role="dialog" aria-modal="true" aria-label={`Detail ${view.id}`} onClick={(e) => e.stopPropagation()} className="grid max-h-[92vh] w-full max-w-3xl overflow-hidden rounded-xl bg-white shadow-xl dark:bg-gray-800 md:grid-cols-2">
            <div className="grid place-items-center overflow-auto bg-gray-100 p-3 dark:bg-gray-900"><img src={view.image_url} alt={view.id} className="max-h-[80vh] rounded shadow" /></div>
            <div className="flex flex-col gap-4 overflow-auto p-5">
              <div className="flex items-start justify-between gap-2">
                <div><p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Kode foto</p><p className="font-mono text-lg font-extrabold text-gray-900 dark:text-white">{view.id}</p></div>
                <button onClick={() => setView(null)} aria-label="Tutup" className="cursor-pointer rounded-md p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"><HiX size={20} /></button>
              </div>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-gray-500">Dibuat</dt><dd className="text-gray-900 dark:text-white">{fmt(view.created_at)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-gray-500">Berlaku sampai</dt><dd className={clsx(view.expired ? "font-semibold text-red-600" : "text-gray-900 dark:text-white")}>{fmt(view.expires_at)}{view.expired && " (kedaluwarsa)"}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-gray-500">Rating</dt><dd className="flex items-center gap-1 text-gray-900 dark:text-white">{view.rating ? <><HiStar className="text-amber-400" />{view.rating} / 5</> : "Belum ada"}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-gray-500">WhatsApp</dt><dd className="text-right text-gray-900 dark:text-white">{view.whatsapp_sent_at ? `Terkirim ${fmt(view.whatsapp_sent_at)}` : "Tidak dikirim"}{view.phone_masked && <span className="block font-mono text-xs text-gray-500">{view.phone_masked}</span>}</dd></div>
              </dl>
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Link untuk pengunjung</p>
                <p className="break-all rounded-lg bg-gray-100 p-2 font-mono text-xs dark:bg-gray-900 dark:text-gray-200">{pageLink(view.id)}</p>
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={pageLink(view.id)} label="Salin link" />
                  <CopyButton text={view.id} label="Salin kode" />
                  <a href={pageLink(view.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-2 py-1 text-xs font-medium hover:bg-gray-50 dark:border-gray-600 dark:text-white dark:hover:bg-gray-700"><HiOutlineExternalLink />Buka halaman</a>
                </div>
              </div>
              <div className="mt-auto flex flex-wrap gap-2 pt-2">
                <button onClick={() => setResend(view)} disabled={!view.can_resend || view.expired} title={view.can_resend ? undefined : "Pengunjung tidak mengisi nomor WhatsApp"} className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-300 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950"><HiOutlinePaperAirplane className="rotate-45" />{view.can_resend ? "Kirim ulang WhatsApp" : "Tidak ada nomor WhatsApp"}</button>
                <button onClick={() => download(view)} className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gray-900 py-2.5 text-sm font-semibold text-white dark:bg-white dark:text-gray-900"><HiOutlineDownload />Unduh foto</button>
                <button onClick={() => setDel(view)} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950"><HiOutlineTrash />Hapus</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {resend && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/50 p-4" onClick={() => !busy && setResend(null)}>
          <div role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-xl bg-white p-6 text-center shadow-xl dark:bg-gray-800">
            <HiOutlinePaperAirplane className="mx-auto mb-3 rotate-45 text-emerald-600" size={44} />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Kirim ulang link foto?</h3>
            <p className="mt-2 text-sm text-gray-500">Pesan berisi kode <b className="font-mono">{resend.id}</b> dan link foto dikirim ke WhatsApp <b className="font-mono">{resend.phone_masked}</b>.</p>
            <div className="mt-6 flex justify-center gap-3">
              <button onClick={() => setResend(null)} disabled={busy} className="cursor-pointer rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-40 dark:border-gray-600 dark:text-white dark:hover:bg-gray-700">Batal</button>
              <button onClick={doResend} disabled={busy} autoFocus className="cursor-pointer rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40">{busy ? "Mengirim…" : "Ya, kirim"}</button>
            </div>
          </div>
        </div>
      )}
      {toast && <p role="status" className={clsx("fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-full px-4 py-2 text-sm font-semibold text-white shadow-lg", toast.ok ? "bg-emerald-600" : "bg-red-600")}>{toast.text}</p>}

      <ConfirmDelete open={!!del} busy={busy} title={`Hapus foto ${del?.id ?? ""}?`} description="File foto dihapus permanen dan link/QR pengunjung tidak bisa dibuka lagi." onConfirm={remove} onClose={() => setDel(null)} />
    </div>
  );
}
