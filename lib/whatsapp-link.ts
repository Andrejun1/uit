import { buildDetailUrl, buildQrDownloadUrl } from "@/lib/loan-links";

type WaLoan = {
  nama: string;
  kode_unik: string;
  deadline: string;
  status: string;
  tanggal_kembali: string | null;
  nomor_whatsapp: string | null;
};

type WaItem = { nama_barang: string; quantity: number };

export type WaStage = "konfirmasi" | "h2" | "hari_h" | "terlambat" | "pengembalian";

// Ubah nomor "08xx", "+628xx", atau "628xx" menjadi "628xx" untuk wa.me
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  else if (digits.startsWith("8")) digits = "62" + digits;
  return digits.length >= 10 ? digits : null;
}

// Tanggal kalender (YYYY-MM-DD) dalam zona Asia/Jakarta
function jakartaDateKey(value: Date): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

// Selisih hari kalender antara deadline dan hari ini (zona Jakarta)
function daysUntil(deadline: string, now: Date): number {
  const [ty, tm, td] = jakartaDateKey(now).split("-").map(Number);
  const [dy, dm, dd] = jakartaDateKey(new Date(deadline)).split("-").map(Number);
  const t = Date.UTC(ty, tm - 1, td);
  const d = Date.UTC(dy, dm - 1, dd);
  return Math.round((d - t) / 86400000);
}

export function getWaStage(loan: WaLoan, now: Date = new Date()): WaStage {
  if (loan.status !== "dipinjam" || loan.tanggal_kembali) return "pengembalian";
  const diff = daysUntil(loan.deadline, now);
  if (diff < 0) return "terlambat";
  if (diff === 0) return "hari_h";
  if (diff === 2) return "h2";
  return "konfirmasi";
}

export function getWaStageLabel(stage: WaStage): string {
  switch (stage) {
    case "h2":
      return "WA (H-2)";
    case "hari_h":
      return "WA (Hari H)";
    case "terlambat":
      return "WA (Terlambat)";
    case "pengembalian":
      return "WA (Kembali)";
    default:
      return "WA (Konfirmasi)";
  }
}

function formatDeadline(deadline: string): string {
  return new Date(deadline).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function intro(stage: WaStage, nama: string): string {
  switch (stage) {
    case "h2":
      return `Halo ${nama}, pengingat: tinggal 2 hari lagi untuk mengembalikan barang laboratorium Anda.`;
    case "hari_h":
      return `Halo ${nama}, hari ini adalah deadline pengembalian barang. Mohon segera dikembalikan sebelum pukul 23.59 WIB.`;
    case "terlambat":
      return `Halo ${nama}, peminjaman Anda sudah melewati deadline. Mohon segera mengembalikan barang ke admin laboratorium.`;
    case "pengembalian":
      return `Halo ${nama}, pengembalian barang Anda sudah tercatat. Terima kasih.`;
    default:
      return `Halo ${nama}, berikut bukti peminjaman barang laboratorium Anda.`;
  }
}

export function buildWaMessage(loan: WaLoan, items: WaItem[], now: Date = new Date()): string {
  const stage = getWaStage(loan, now);
  const itemLines = items.length
    ? items.map((it) => `- ${it.nama_barang} x${it.quantity}`).join("\n")
    : "- -";

  return [
    intro(stage, loan.nama),
    "",
    `Kode Peminjaman: ${loan.kode_unik}`,
    `Deadline: ${formatDeadline(loan.deadline)} WIB`,
    "",
    "Barang:",
    itemLines,
    "",
    `Lihat detail: ${buildDetailUrl(loan.kode_unik)}`,
    `Unduh QR: ${buildQrDownloadUrl(loan.kode_unik)}`,
    "",
    "Unimus Inventrack",
  ].join("\n");
}

// Mengembalikan null jika nomor WA peminjam tidak tersedia
export function buildWaLink(loan: WaLoan, items: WaItem[], now: Date = new Date()): string | null {
  const phone = normalizePhone(loan.nomor_whatsapp);
  if (!phone) return null;
  const text = buildWaMessage(loan, items, now);
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
