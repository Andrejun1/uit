import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_CHARS = 500;

export async function POST(request: Request) {
  // Hanya admin yang sudah login yang boleh memakai route ini
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Harus login sebagai admin." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { message?: string } | null;
  const message = (body?.message ?? "").trim().slice(0, MAX_CHARS);

  if (!message) {
    return NextResponse.json({ error: "Pesan tidak boleh kosong." }, { status: 400 });
  }

  // Alamat developer hanya dibaca di server dan tidak pernah dikirim ke browser
  const devEmail = process.env.DEV_EMAIL?.trim() ?? "";
  const devWa = (process.env.DEV_WA ?? "").replace(/\D/g, "");

  const adminEmail = user.email ?? "-";
  const adminName = (user.user_metadata?.name as string | undefined) || adminEmail;
  const waktu = new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });

  const fullText = [
    `Laporan dari admin: ${adminName} (${adminEmail})`,
    `Waktu: ${waktu} WIB`,
    "",
    message,
  ].join("\n");

  const gmailUrl = devEmail
    ? `https://mail.google.com/mail/?view=cm&fs=1` +
      `&to=${encodeURIComponent(devEmail)}` +
      `&su=${encodeURIComponent(`Laporan Admin - ${adminName}`)}` +
      `&body=${encodeURIComponent(fullText)}`
    : null;

  const waUrl = devWa
    ? `https://wa.me/${devWa}?text=${encodeURIComponent(fullText)}`
    : null;

  if (!gmailUrl && !waUrl) {
    return NextResponse.json(
      { error: "Kontak developer belum diatur (DEV_EMAIL / DEV_WA)." },
      { status: 500 },
    );
  }

  return NextResponse.json({ gmailUrl, waUrl });
}
