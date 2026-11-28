import { useEffect, useRef } from "react";
import flatpickr from "flatpickr";
import type { Instance } from "flatpickr/dist/types/instance";
import { Indonesian } from "flatpickr/dist/l10n/id.js";
import "flatpickr/dist/flatpickr.min.css";

interface Props {
  /** Format "YYYY-MM-DD", "" jika kosong */
  value: string;
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
  ariaLabel?: string;
}

/** Pemilih tanggal flatpickr (tampil dd/mm/yyyy, nilai YYYY-MM-DD). Tombol × mengosongkan. */
export default function DateInput({ value, onChange, className = "", placeholder = "dd/mm/yyyy", ariaLabel }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const fp = useRef<Instance | null>(null);
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    if (!ref.current) return;
    fp.current = flatpickr(ref.current, {
      locale: Indonesian,
      dateFormat: "Y-m-d",
      altInput: true,
      altFormat: "d/m/Y",
      altInputClass: className,
      defaultDate: value || undefined,
      disableMobile: true,
      onChange: (_d, str) => cb.current(str),
    });
    fp.current.altInput?.setAttribute("aria-label", ariaLabel ?? placeholder);
    fp.current.altInput?.setAttribute("placeholder", placeholder);
    return () => { fp.current?.destroy(); fp.current = null; };
    // inisialisasi sekali; value disinkronkan di efek bawah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!fp.current) return;
    if ((value || "") !== fp.current.input.value) fp.current.setDate(value || "", false);
  }, [value]);

  return (
    <span className="relative inline-block">
      <input ref={ref} type="text" readOnly />
      {value && <button type="button" onClick={() => { fp.current?.clear(); onChange(""); }} aria-label="Hapus tanggal" className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-gray-400 hover:text-gray-700">×</button>}
    </span>
  );
}
