import { useEffect, useState } from "react";
import useSWR from "swr";
import dayjs from "dayjs";
import clsx from "clsx";
import { HiOutlineCheckCircle, HiOutlineChatAlt2, HiOutlineTrash, HiStar } from "react-icons/hi";
import ConfirmDelete from "../shared/ConfirmDelete";
import { panel } from "../shared/invoice-ui";
import { Pagination, StatCard, http, useStats } from "./shared";

type Fb = { id: number; session_id: string | null; image_url: string | null; rating: number; tags: string[]; comment: string | null; created_at: string; can_reply: boolean; phone_masked: string | null; replied: boolean; replied_at: string | null; reply_message: string | null };
type Res = { data: Fb[]; meta: { current_page: number; last_page: number; total: number } };
const QUICK = [
  "Terima kasih banyak atas masukannya! Kami senang kamu menikmati photobooth-nya 😊",
  "Terima kasih sudah memberi tahu kami. Masukanmu kami catat untuk perbaikan berikutnya 🙏",
  "Mohon maaf atas ketidaknyamanannya. Kami akan perbaiki ya, semoga kamu mau mampir lagi!",
];

/** Admin: kritik & saran photobooth, bisa dibalas ke WhatsApp pengunjung. */
export default function Feedback() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [open, setOpen] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [del, setDel] = useState<Fb | null>(null);
  const [deleting, setDeleting] = useState(false);

  const stats = useStats();
  const { data, isLoading, mutate } = useSWR<Res>(["/admin/photobooth-feedback", status, page, perPage], () =>
    http().get("/admin/photobooth-feedback", { params: { status: status || undefined, page, page_limit: perPage } }).then((r) => r.data), { keepPreviousData: true });

  // halaman terakhir habis (mis. setelah hapus): mundur otomatis
  useEffect(() => { if (data && page > data.meta.last_page && data.meta.last_page >= 1) setPage(data.meta.last_page); }, [data, page]);
  const remove = async () => {
    if (!del) return;
    setDeleting(true);
    try { await http().delete(`/admin/photobooth-feedback/${del.id}`); await Promise.all([mutate(), stats.mutate()]); setDel(null); } finally { setDeleting(false); }
  };

  const send = async (id: number) => {
    setBusy(true); setErr("");
    try { await http().post(`/admin/photobooth-feedback/${id}/reply`, { message: msg.trim() }); setOpen(null); setMsg(""); await Promise.all([mutate(), stats.mutate()]); }
    catch (e: any) { setErr(e.response?.data?.message ?? "Gagal mengirim balasan."); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900 dark:text-white">Kritik & Saran Photobooth</h1>
      <p className="-mt-2 text-sm text-gray-500">Masukan pengunjung setelah sesi. Balas lewat WhatsApp bila pengunjung mengisi nomor.</p>
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Rata-rata rating" value={stats.data?.feedback_total ? `${stats.data.feedback_avg} / 5` : "–"} hint={`${stats.data?.feedback_total ?? 0} masukan`} />
        <StatCard label="Belum dibalas" value={stats.data?.feedback_pending ?? "–"} hint={stats.data?.feedback_pending ? "perlu ditanggapi" : "semua sudah ditanggapi"} tone={stats.data?.feedback_pending ? "warn" : "good"} />
        <StatCard label="Sudah dibalas" value={stats.data ? stats.data.feedback_total - stats.data.feedback_pending : "–"} />
      </div>
      <div className="flex overflow-hidden rounded-lg border border-gray-300 dark:border-gray-600 sm:w-fit">
        {([["", "Semua", stats.data?.feedback_total], ["pending", "Belum dibalas", stats.data?.feedback_pending], ["replied", "Sudah dibalas", stats.data ? stats.data.feedback_total - stats.data.feedback_pending : undefined]] as const).map(([v, l, n]) => (
          <button key={v} onClick={() => { setStatus(v); setPage(1); }}
            className={clsx("cursor-pointer px-3 py-2 text-sm font-medium", status === v ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900" : "bg-white text-gray-600 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300")}>{l}{n !== undefined && <span className="ml-1.5 opacity-60">{n}</span>}</button>
        ))}
      </div>

      {isLoading ? <p className="py-16 text-center text-gray-500">Memuat…</p> : !data?.data.length ? (
        <div className={clsx(panel, "grid place-items-center py-16 text-gray-500")}><HiOutlineChatAlt2 size={40} /><p className="mt-2">Belum ada kritik & saran.</p></div>
      ) : data.data.map((f) => (
        <div key={f.id} className={clsx(panel, "space-y-3")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              {f.image_url && <img src={f.image_url} alt="" className="size-10 rounded object-cover object-top" />}
              <span className="flex text-amber-400">{Array.from({ length: 5 }, (_, i) => <HiStar key={i} className={i < f.rating ? "" : "text-gray-300 dark:text-gray-600"} />)}</span>
              <span className="font-mono text-xs font-bold text-gray-900 dark:text-white">{f.session_id ?? "Tanpa kode"}</span>
              <span className="text-xs text-gray-500">{dayjs(f.created_at).format("DD MMM YYYY HH:mm")}</span>
            </div>
            <div className="flex items-center gap-2">
            {f.replied
              ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-900"><HiOutlineCheckCircle />Sudah dibalas</span>
              : <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:ring-amber-900">Belum dibalas</span>}
            <button onClick={() => setDel(f)} aria-label="Hapus masukan" title="Hapus" className="grid size-8 cursor-pointer place-items-center rounded-md border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950"><HiOutlineTrash /></button>
            </div>
          </div>
          {f.tags.length > 0 && <div className="flex flex-wrap gap-1.5">{f.tags.map((t) => <span key={t} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-gray-700 dark:text-gray-200">{t}</span>)}</div>}
          {f.comment && <p className="text-sm text-gray-800 dark:text-gray-200">“{f.comment}”</p>}

          {f.replied && (
            <div className="rounded-lg bg-emerald-50 p-3 text-sm dark:bg-emerald-950/40">
              <p className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-300">Balasan · {dayjs(f.replied_at).format("DD MMM YYYY HH:mm")}</p>
              <p className="mt-1 text-gray-800 dark:text-gray-200">{f.reply_message}</p>
            </div>
          )}

          {!f.replied && (open === f.id ? (
            <div className="space-y-2">
              <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={3} maxLength={1000} placeholder="Tulis balasan untuk pengunjung…"
                className="w-full rounded-lg border border-gray-300 bg-white p-3 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
              <div className="flex flex-wrap gap-1.5">
                <span className="text-xs text-gray-500">Balasan cepat:</span>
                {QUICK.map((q, i) => <button key={i} type="button" onClick={() => setMsg(q)} className="cursor-pointer rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200">{q.slice(0, 28)}…</button>)}
              </div>
              {err && <p className="text-sm text-red-600">{err}</p>}
              <div className="flex gap-2">
                <button disabled={busy || !msg.trim()} onClick={() => send(f.id)} className="cursor-pointer rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-40">{busy ? "Mengirim…" : `Kirim ke WhatsApp ${f.phone_masked}`}</button>
                <button disabled={busy} onClick={() => { setOpen(null); setErr(""); }} className="cursor-pointer rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-600 dark:text-white">Batal</button>
              </div>
            </div>
          ) : f.can_reply ? (
            <button onClick={() => { setOpen(f.id); setMsg(""); setErr(""); }} className="cursor-pointer rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium hover:bg-gray-50 dark:border-gray-600 dark:text-white dark:hover:bg-gray-700">Balas via WhatsApp ({f.phone_masked})</button>
          ) : <p className="text-xs text-gray-500">Tidak bisa dibalas: pengunjung tidak mengisi nomor WhatsApp.</p>)}
        </div>
      ))}

      {data && <Pagination page={page} last={data.meta.last_page} total={data.meta.total} perPage={perPage} sizes={[10, 20, 50]} onPage={setPage} onSize={(n) => { setPerPage(n); setPage(1); }} />}
      <ConfirmDelete open={!!del} busy={deleting} title="Hapus kritik & saran ini?" description={del?.replied ? "Masukan dan catatan balasannya dihapus permanen. Pesan WhatsApp yang sudah terkirim tidak ikut terhapus." : "Masukan ini dihapus permanen."} onConfirm={remove} onClose={() => setDel(null)} />
    </div>
  );
}
