// Helper URL terpusat untuk QR email, tombol unduh QR, dan pesan WhatsApp.
// Set NEXT_PUBLIC_SITE_URL di .env dan Vercel jika domain berubah.

export function getSiteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL;
  const base = fromEnv && fromEnv.trim() !== "" ? fromEnv : "https://uit-sigma.vercel.app";
  return base.replace(/\/$/, "");
}

// Link yang dibuka saat QR di-scan: menampilkan data lengkap peminjaman
export function buildDetailUrl(kodeUnik: string): string {
  return `${getSiteUrl()}/detail/${encodeURIComponent(kodeUnik.trim())}`;
}

// Link untuk mengunduh gambar QR (PNG) dari kode peminjaman
export function buildQrDownloadUrl(kodeUnik: string): string {
  return `${getSiteUrl()}/api/qr/${encodeURIComponent(kodeUnik.trim())}`;
}
