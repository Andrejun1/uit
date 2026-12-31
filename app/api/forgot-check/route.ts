import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// Batas sederhana per IP (disimpan di memori instance server)
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, { count: number; start: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) {
    hits.set(ip, { count: 1, start: now });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_PER_WINDOW;
}

// Cek apakah email terdaftar di Supabase Auth (akun admin)
async function isRegisteredAdmin(email: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;

  for (let page = 1; page <= 10; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 100,
    });
    if (error || !data) return false;

    if (data.users.some((u) => u.email?.toLowerCase() === email)) {
      return true;
    }
    if (data.users.length < 100) break;
  }
  return false;
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan. Coba lagi dalam satu jam." },
      { status: 429 },
    );
  }

  const payload = (await request.json().catch(() => null)) as {
    email?: string;
  } | null;
  const email = payload?.email?.trim().toLowerCase() ?? "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { error: "Format email tidak valid." },
      { status: 400 },
    );
  }

  if (!(await isRegisteredAdmin(email))) {
    return NextResponse.json(
      { error: "Email ini tidak terdaftar sebagai admin." },
      { status: 404 },
    );
  }

  // Dibaca di server saja. Route ini tidak pernah mengirim nilainya ke browser,
  // hanya link Gmail yang sudah jadi.
  const devEmail = process.env.NEXT_PUBLIC_DEV_EMAIL;
  if (!devEmail) {
    return NextResponse.json(
      { error: "Kontak developer belum diatur." },
      { status: 500 },
    );
  }

  const subject = "Permintaan reset kata sandi admin";
  const text =
    `Halo, saya ${email} ingin meminta bantuan reset kata sandi ` +
    `akun admin Unimus Inventrack.\n\nMohon dibantu. Terima kasih.`;

  const gmailUrl =
    `https://mail.google.com/mail/?view=cm&fs=1` +
    `&to=${encodeURIComponent(devEmail)}` +
    `&su=${encodeURIComponent(subject)}` +
    `&body=${encodeURIComponent(text)}`;

  return NextResponse.json({ ok: true, gmailUrl });
}
