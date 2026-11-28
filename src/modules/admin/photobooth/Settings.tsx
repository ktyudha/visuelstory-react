import { useEffect, useState } from "react";
import useSWR from "swr";
import clsx from "clsx";
import dayjs from "dayjs";
import { panel } from "../shared/invoice-ui";
import { CopyButton, http } from "./shared";

type Cfg = { price: number; whatsapp_message: string; default_whatsapp_message: string };
const VARS = [["{kode}", "kode foto"], ["{link}", "link unduh"], ["{berlaku}", "tanggal kedaluwarsa"]] as const;
const input = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white";

/** Admin: pengaturan photobooth — harga per sesi & kata-kata pesan WhatsApp. */
export default function PhotoboothSettings() {
  const { data, mutate } = useSWR<Cfg>("/admin/photobooth-settings", () => http().get("/admin/photobooth-settings").then((r) => r.data.data));
  const [price, setPrice] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"" | "saved" | string>("");
  useEffect(() => { if (data) { setPrice(String(data.price)); setMsg(data.whatsapp_message); } }, [data]);

  const save = async () => {
    setBusy(true); setState("");
    try { await http().put("/admin/photobooth-settings", { price: Number(price) || 0, whatsapp_message: msg }); await mutate(); setState("saved"); }
    catch (e: any) { setState(e.response?.data?.message ?? "Gagal menyimpan."); } finally { setBusy(false); }
  };
  const addVar = (v: string) => { setMsg((m) => m + v); setState(""); };
  const preview = msg.replace("{kode}", "VS-291126-K7M2QX").replace("{link}", `${location.origin}/photobooth/VS-291126-K7M2QX`).replace("{berlaku}", dayjs().add(30, "day").format("DD/MM/YYYY"));

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Pengaturan Photobooth</h1>
        <p className="text-sm text-gray-500">Perubahan berlaku langsung di tablet dan di pesan WhatsApp berikutnya.</p>
      </div>

      <div className={clsx(panel, "flex flex-wrap items-center justify-between gap-3")}>
        <div>
          <p className="text-sm font-semibold text-gray-900 dark:text-white">Link tablet photobooth</p>
          <p className="break-all font-mono text-xs text-gray-500">{location.origin}/photobooth</p>
        </div>
        <div className="flex gap-2">
          <CopyButton text={`${location.origin}/photobooth`} label="Salin link" />
          <a href="/photobooth" target="_blank" rel="noreferrer" className="inline-flex items-center rounded-md border border-gray-300 px-2 py-1 text-xs font-medium hover:bg-gray-50 dark:border-gray-600 dark:text-white dark:hover:bg-gray-700">Buka</a>
        </div>
      </div>

      <div className={clsx(panel, "space-y-2")}>
        <label className="text-sm font-semibold text-gray-900 dark:text-white">Harga per sesi (Rp)</label>
        <p className="text-xs text-gray-500">Tampil sebagai stiker di layar awal tablet. Isi 0 untuk menyembunyikan.</p>
        <input type="number" min={0} value={price} onChange={(e) => { setPrice(e.target.value); setState(""); }} className={clsx(input, "max-w-48")} />
      </div>

      <div className={clsx(panel, "space-y-3")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-semibold text-gray-900 dark:text-white">Kata-kata pesan WhatsApp</label>
          <button type="button" onClick={() => data && (setMsg(data.default_whatsapp_message), setState(""))} className="cursor-pointer text-xs font-medium text-gray-500 underline">Kembalikan ke bawaan</button>
        </div>
        <textarea value={msg} onChange={(e) => { setMsg(e.target.value); setState(""); }} rows={7} maxLength={1000} className={input} />
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-gray-500">Sisipkan:</span>
          {VARS.map(([v, l]) => <button key={v} type="button" onClick={() => addVar(v)} title={l} className="cursor-pointer rounded-full bg-gray-100 px-2.5 py-1 font-mono font-semibold text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200">{v}</button>)}
          <span className="ml-auto text-gray-400">{msg.length}/1000</span>
        </div>
        {!msg.includes("{link}") && <p className="text-sm text-amber-600">Pesan wajib memuat {"{link}"} agar pengunjung bisa membuka fotonya.</p>}
      </div>

      <div className={clsx(panel, "space-y-2")}>
        <p className="text-sm font-semibold text-gray-900 dark:text-white">Pratinjau pesan WhatsApp</p>
        <div className="max-w-sm whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-[#d9fdd3] p-3 text-sm text-gray-900 shadow-sm">{preview}</div>
      </div>

      <div className="flex items-center gap-3">
        <button onClick={save} disabled={busy || !msg.includes("{link}")} className="cursor-pointer rounded-lg bg-gray-900 px-5 py-2 text-sm font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-gray-900">{busy ? "Menyimpan…" : "Simpan"}</button>
        {state === "saved" && <span className="text-sm font-medium text-emerald-600">Tersimpan ✓</span>}
        {state && state !== "saved" && <span className="text-sm text-red-600">{state}</span>}
      </div>
    </div>
  );
}
