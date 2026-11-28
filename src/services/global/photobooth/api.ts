import axiosInstance from "@lib/axios-instance";

/** Backend: {BASE_API_URL}/global/photobooth/... (publik, tanpa token) */
const http = () => axiosInstance({ withToken: false });
const ROOT = "/global/photobooth";

/** Langkah 1: backend membuat kode link (VS-DDMMYY-XXXXXX) — dicetak di struk. */
export async function createSession(): Promise<string> {
  return (await http().post(`${ROOT}/sessions`)).data.data.id;
}

export type UploadExtra = { shots?: Blob[]; frame?: string; brand?: string; title?: string; handle?: string };

/** Langkah 2: unggah foto hasil + foto asli (agar pengunjung bisa mengganti frame) untuk kode tersebut. */
export async function uploadResult(code: string, blob: Blob, x: UploadExtra = {}): Promise<void> {
  const fd = new FormData();
  fd.append("image", blob, "photo.jpg");
  x.shots?.forEach((b, i) => fd.append("shots[]", b, `shot-${i + 1}.jpg`));
  (["frame", "brand", "title", "handle"] as const).forEach((k) => x[k] && fd.append(k, x[k]!));
  await http().post(`${ROOT}/sessions/${encodeURIComponent(code)}/image`, fd);
}

export type PhotoResult = { id: string; imageUrl: string; shots: string[]; frame?: string; meta: { brand?: string; title?: string; handle?: string }; createdAt?: string; expiresAt?: string };
export async function fetchResult(id: string): Promise<PhotoResult | null> {
  try {
    const d = (await http().get(`${ROOT}/sessions/${encodeURIComponent(id)}`)).data.data;
    return { id: d.id, imageUrl: d.image_url, shots: d.shots ?? [], frame: d.frame ?? undefined, meta: d.meta ?? {}, createdAt: d.created_at, expiresAt: d.expires_at };
  } catch { return null; }
}

/** Ambil foto asli sebagai blob (lewat API ber-CORS) agar aman digambar ke canvas. */
export async function fetchShotBlob(url: string): Promise<Blob> {
  return (await axiosInstance({ withToken: false }).get(url, { responseType: "blob" })).data;
}
/** Backend mengirim kode + link ke WhatsApp pengunjung. */
export async function sendLink(id: string, phone: string): Promise<boolean> {
  try { await http().post(`${ROOT}/sessions/${encodeURIComponent(id)}/whatsapp`, { phone }); return true; } catch { return false; }
}

export type Feedback = { id?: string; rating: number; tags: string[]; comment: string };
export async function sendFeedback(f: Feedback): Promise<boolean> {
  try { await http().post(`${ROOT}/feedback`, { session_id: f.id, rating: f.rating, tags: f.tags, comment: f.comment }); return true; } catch { return false; }
}

/** Harga per sesi (rupiah) — diatur admin di backend; 0 = disembunyikan. */
export async function fetchPrice(): Promise<number> {
  try { return Number((await http().get(`${ROOT}/settings`)).data.data.price) || 0; } catch { return 0; }
}
