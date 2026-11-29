import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Download, Film, Loader2, Share2, X } from "lucide-react";
import clsx from "clsx";
import dayjs from "dayjs";
import "dayjs/locale/id";
import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { fetchResult, fetchShotBlob, type PhotoResult } from "@services/global/photobooth/api";
import { FRAMES, renderFrame, slotCount, type Frame, type Meta } from "./frames";

const tick = () => new Promise((r) => setTimeout(r, 0));
const GOLD_BTN = "flex w-full items-center justify-center gap-2 rounded-full bg-[#c9a24a] py-3 font-extrabold text-neutral-950 shadow-[0_5px_0_#85671f] active:translate-y-1 disabled:opacity-50";

async function toCanvas(blob: Blob) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement("canvas");
  c.width = bmp.width; c.height = bmp.height;
  c.getContext("2d")!.drawImage(bmp, 0, 0);
  bmp.close();
  return c;
}
const OUTLINE_BTN = "flex w-full items-center justify-center gap-2 rounded-full border-2 border-neutral-950 bg-white py-2.5 font-extrabold shadow-[0_3px_0_#171717] active:translate-y-1 disabled:opacity-50";

/** Bagikan file lewat menu share HP (WhatsApp, IG, dll); jika tidak didukung, bagikan/salin link halaman. */
async function share(blob: Blob | null, name: string, code: string): Promise<"shared" | "copied" | "none"> {
  const url = `${location.origin}/photobooth/${code}`;
  const data: ShareData = { title: "Foto Receipt Photobooth", text: `Foto photobooth-ku! ${code}` };
  try {
    if (blob) {
      const file = new File([blob], name, { type: blob.type });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ ...data, files: [file] }); return "shared"; }
    }
    if (navigator.share) { await navigator.share({ ...data, url }); return "shared"; }
    await navigator.clipboard.writeText(url); return "copied";
  } catch (e) { return (e as Error).name === "AbortError" ? "none" : "none"; }
}

const save = (blob: Blob, name: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

/** Halaman tujuan QR/link: carousel semua frame dari foto aslinya (geser), lalu menyimpan, dan membuat GIF. */
export default function PhotoboothResult() {
  const { id = "" } = useParams();
  const code = id.toUpperCase();
  const [res, setRes] = useState<PhotoResult | null | undefined>(undefined);
  const [shots, setShots] = useState<HTMLCanvasElement[] | null>(null);
  const [idx, setIdx] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"" | "save" | "gif">("");
  const [progress, setProgress] = useState(0);
  const [gif, setGif] = useState<{ url: string; blob: Blob } | null>(null);
  const gifUrl = useRef<string>("");
  const [note, setNote] = useState("");
  const flash = (r: "shared" | "copied" | "none") => { if (r === "copied") { setNote("Link disalin ke clipboard"); setTimeout(() => setNote(""), 2000); } };

  useEffect(() => {
    document.title = "Foto kamu · Receipt Photobooth";
    fetchResult(code).then(async (r) => {
      setRes(r);
      if (!r || !r.shots.length) return;
      try {
        const cs = await Promise.all(r.shots.map(async (u) => toCanvas(await fetchShotBlob(u))));
        setShots(cs);
        const same = FRAMES.filter((f) => slotCount(f) === cs.length);
        setIdx(Math.max(0, same.findIndex((f) => f.id === r.frame))); // mulai dari frame yang dipakai di tablet
      } catch { /* jatuh ke gambar jadi */ }
    });
    return () => { if (gifUrl.current) URL.revokeObjectURL(gifUrl.current); };
  }, [code]);

  const meta = useMemo<Meta | null>(() => !res ? null : ({
    brand: res.meta.brand ?? "Visuelstory", title: res.meta.title ?? "", subtitle: "", handle: res.meta.handle ?? "",
    when: dayjs(res.createdAt).format("DD.MM.YYYY HH:mm"), date: dayjs(res.createdAt).format("DD.MM.YY"), code: res.id,
  }), [res]);

  const options = useMemo(() => (shots ? FRAMES.filter((f) => slotCount(f) === shots.length) : []), [shots]);
  const frame: Frame | null = options[idx] ?? null;
  const editable = !!(shots && frame && meta);
  // satu slide per frame (jumlah foto sama) — pengunjung tinggal geser
  const slides = useMemo(() => (shots && meta ? options.map((f) => renderFrame(f, shots, meta, 576).toDataURL("image/jpeg", 0.88)) : []), [options, shots, meta]);

  const go = (i: number) => { const el = rail.current; if (el) el.scrollTo({ left: Math.max(0, Math.min(options.length - 1, i)) * el.clientWidth, behavior: "smooth" }); };
  // seret dengan mouse (sentuhan sudah ditangani scroll-snap bawaan browser)
  const drag = useRef<{ x: number; left: number } | null>(null);
  const [grab, setGrab] = useState(false);
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = rail.current; if (!el || e.pointerType === "touch") return;
    el.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, left: el.scrollLeft };
    el.style.scrollSnapType = "none"; el.style.scrollBehavior = "auto"; setGrab(true);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => { const el = rail.current; if (el && drag.current) el.scrollLeft = drag.current.left - (e.clientX - drag.current.x); };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = rail.current, d = drag.current; if (!el || !d) return;
    drag.current = null; setGrab(false);
    const moved = d.x - e.clientX, start = Math.round(d.left / el.clientWidth);
    el.style.scrollSnapType = ""; el.style.scrollBehavior = "";
    go(start + (Math.abs(moved) > el.clientWidth * 0.12 ? Math.sign(moved) : 0)); // geser sedikit saja sudah pindah slide
  };
  const onScroll = () => { const el = rail.current; if (!el) return; const i = Math.round(el.scrollLeft / el.clientWidth); if (i !== idx) setIdx(i); };
  useEffect(() => { const el = rail.current; if (el && slides.length) el.scrollTo({ left: idx * el.clientWidth }); /* posisi awal saja */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides.length]);

  const saveJpg = async () => {
    if (!editable) return;
    setBusy("save"); await tick();
    const blob = await new Promise<Blob>((r) => renderFrame(frame!, shots!, meta!, 1152).toBlob((b) => r(b!), "image/jpeg", 0.92));
    save(blob, `${code}.jpg`); setBusy("");
  };

  const shareJpg = async () => {
    if (!editable) return;
    setBusy("save"); await tick();
    const blob = await new Promise<Blob>((r) => renderFrame(frame!, shots!, meta!, 1152).toBlob((b) => r(b!), "image/jpeg", 0.92));
    setBusy(""); flash(await share(blob, `${code}.jpg`, code));
  };

  // GIF: hanya foto-fotonya (tanpa frame) — tiap foto tampil bergantian, ukuran seragam
  const makeGif = async () => {
    if (!shots || shots.length < 2) return;
    setBusy("gif"); setProgress(0); setGif(null); await tick();
    const enc = GIFEncoder();
    const W = 480, H = Math.round((W * shots[0].height) / shots[0].width); // rasio mengikuti foto pertama
    const stage = document.createElement("canvas"); stage.width = W; stage.height = H;
    const ctx = stage.getContext("2d", { willReadFrequently: true })!;
    for (let k = 0; k < shots.length; k++) {
      const src = shots[k], z = Math.max(W / src.width, H / src.height), dw = src.width * z, dh = src.height * z;
      ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh); // cover: memenuhi kanvas tanpa gepeng
      const { data } = ctx.getImageData(0, 0, W, H);
      const palette = quantize(data, 256);
      enc.writeFrame(applyPalette(data, palette), W, H, { palette, delay: 900 });
      setProgress((k + 1) / shots.length); await tick();
    }
    enc.finish();
    const blob = new Blob([enc.bytes() as BlobPart], { type: "image/gif" });
    if (gifUrl.current) URL.revokeObjectURL(gifUrl.current);
    gifUrl.current = URL.createObjectURL(blob);
    setGif({ url: gifUrl.current, blob }); setBusy("");
  };

  useEffect(() => {
    if (!gif) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setGif(null);
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [gif]);

  const legacyShare = async () => { if (res) flash(await share(await (await fetch(res.imageUrl)).blob().catch(() => null), `${code}.jpg`, code)); };
  const legacyDownload = async () => { if (res) save(await (await fetch(res.imageUrl)).blob(), `${code}.jpg`); };

  const canGif = !!shots && shots.length > 1; // GIF hanya untuk frame dengan lebih dari 1 foto
  const until = res?.expiresAt ? ` · sampai ${dayjs(res.expiresAt).locale("id").format("D MMM YYYY")}` : "";

  return (
    // Tepat satu layar (tanpa scroll): header + area gambar yang menyesuaikan sisa tinggi + aksi
    <div className="h-dvh overflow-hidden bg-[#faf8f4] text-neutral-900">
    <div className="relative mx-auto flex h-full w-full max-w-5xl flex-col gap-2 overflow-hidden px-4 py-3 text-center sm:gap-3 sm:py-5">
      <header className="shrink-0">
        <h1 className="font-serif text-2xl font-bold italic leading-none sm:text-3xl">Visuelstory</h1>
        <p className="mt-1 hidden text-[11px] font-semibold tracking-[0.35em] text-neutral-500 sm:block">RECEIPT PHOTOBOOTH</p>
        {res !== undefined && <p className="mt-1 font-mono text-[11px] font-bold tracking-widest text-neutral-400">{code}{until}</p>}
      </header>

      {res === undefined && <p className="m-auto text-neutral-500">Memuat…</p>}
      {res === null && <p className="m-auto text-neutral-600">Foto tidak ditemukan atau sudah kedaluwarsa.</p>}

      {res && !editable && (
        <div className="mx-auto flex min-h-0 w-full max-w-sm flex-1 flex-col gap-2">
          {res.shots.length > 0 && !shots && <p className="shrink-0 text-xs text-neutral-500">Menyiapkan editor…</p>}
          <div className="relative min-h-0 flex-1"><div className="absolute inset-0 flex items-center justify-center p-1"><img src={res.imageUrl} alt="Foto photobooth" className="max-h-full max-w-full rounded-md object-contain shadow-xl" /></div></div>
          {res.shots.length === 0 && <p className="shrink-0 text-[11px] text-neutral-500">Foto ini tersimpan dalam bentuk jadi, jadi frame-nya tidak bisa diganti.</p>}
          <div className="grid shrink-0 grid-cols-2 gap-2">
            <button onClick={legacyDownload} className={GOLD_BTN}><Download className="size-4" />Unduh</button>
            <button onClick={legacyShare} className={OUTLINE_BTN}><Share2 className="size-4" />Bagikan</button>
          </div>
        </div>
      )}

      {editable && (
        // desktop: carousel kiri + aksi kanan; mobile: carousel lalu baris aksi di bawah
        <div className="flex min-h-0 flex-1 flex-col gap-2 lg:flex-row lg:items-stretch lg:justify-center lg:gap-14">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 lg:max-w-[520px]">
            <div className="relative min-h-0 flex-1">
            <div ref={rail} onScroll={onScroll} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className={clsx("absolute inset-0 flex touch-pan-x select-none snap-x snap-mandatory overflow-x-auto overflow-y-hidden scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", grab ? "cursor-grabbing" : "cursor-grab")}>
              {slides.map((src, i) => (
                <div key={options[i].id} className="flex h-full w-full shrink-0 snap-center items-center justify-center p-1.5">
                  <img src={src} alt={`Frame ${options[i].name}`} draggable={false} className="max-h-full max-w-full rounded-md object-contain shadow-xl" />
                </div>
              ))}
            </div>
            </div>
            {options.length > 1 && (
              <div className="flex shrink-0 items-center justify-center gap-1.5" role="tablist" aria-label="Pilih frame">
                {options.map((f, i) => <button key={f.id} role="tab" aria-selected={i === idx} aria-label={f.name} onClick={() => go(i)} className={clsx("h-2 rounded-full transition-all", i === idx ? "w-5 bg-[#c9a24a]" : "w-2 bg-neutral-300")} />)}
              </div>
            )}
          </div>

          <div className={clsx("grid shrink-0 gap-2 lg:w-[320px] lg:grid-cols-1 lg:gap-3 lg:self-center", canGif ? "grid-cols-3" : "grid-cols-2")}>
            <button onClick={saveJpg} disabled={!!busy} className={GOLD_BTN}>{busy === "save" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}Simpan</button>
            <button onClick={shareJpg} disabled={!!busy} className={OUTLINE_BTN}><Share2 className="size-4" />Bagikan</button>
            {canGif && (
              <button onClick={makeGif} disabled={!!busy} className={OUTLINE_BTN}>
                {busy === "gif" ? <><Loader2 className="size-4 animate-spin" />{Math.round(progress * 100)}%</> : <><Film className="size-4" />GIF</>}
              </button>
            )}
          </div>
        </div>
      )}

      {note && !gif && <p role="status" className="absolute bottom-20 left-1/2 -translate-x-1/2 rounded-full bg-neutral-950 px-4 py-1.5 text-xs font-semibold text-white lg:bottom-6">{note}</p>}

      {gif && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setGif(null)}>
          <div role="dialog" aria-modal="true" aria-label="Hasil GIF" onClick={(e) => e.stopPropagation()} className="relative flex max-h-[92dvh] w-full max-w-sm flex-col items-center gap-3 overflow-hidden rounded-2xl bg-[#faf8f4] p-4 shadow-2xl">
            <button onClick={() => setGif(null)} aria-label="Tutup" className="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-full bg-white shadow"><X className="size-4" /></button>
            <p className="shrink-0 text-sm font-extrabold">GIF kamu sudah jadi</p>
            <div className="grid min-h-0 flex-1 place-items-center"><img src={gif.url} alt="GIF photobooth" className="max-h-[56dvh] max-w-full rounded-md object-contain shadow-lg" /></div>
            <div className="grid w-full shrink-0 grid-cols-2 gap-2">
              <button onClick={() => save(gif.blob, `${code}.gif`)} className={GOLD_BTN}><Download className="size-4" />Simpan</button>
              <button onClick={async () => flash(await share(gif.blob, `${code}.gif`, code))} className={OUTLINE_BTN}><Share2 className="size-4" />Bagikan</button>
            </div>
            {note && <p role="status" className="shrink-0 rounded-full bg-neutral-950 px-4 py-1.5 text-xs font-semibold text-white">{note}</p>}
          </div>
        </div>
      )}
    </div>
    </div>
  );
}
