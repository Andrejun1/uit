import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const TOLERANCE_SECONDS = 5 * 60;

// Verifikasi signature Svix (dipakai Resend) dengan secret whsec_...
function verifySvix(rawBody: string, headers: Headers, secret: string): boolean {
  const id = headers.get("svix-id");
  const timestamp = headers.get("svix-timestamp");
  const signatureHeader = headers.get("svix-signature");
  if (!id || !timestamp || !signatureHeader) return false;

  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  if (Math.abs(Date.now() / 1000 - ts) > TOLERANCE_SECONDS) return false;

  const key = new Uint8Array(Buffer.from(secret.replace(/^whsec_/, ""), "base64"));
  const expected = createHmac("sha256", key)
    .update(`${id}.${timestamp}.${rawBody}`)
    .digest("base64");
  const expectedBuf = new Uint8Array(Buffer.from(expected));

  return signatureHeader.split(" ").some((part) => {
    const [version, sig] = part.split(",");
    if (version !== "v1" || !sig) return false;
    const sigBuf = new Uint8Array(Buffer.from(sig));
    return (
      sigBuf.length === expectedBuf.length &&
      timingSafeEqual(sigBuf, expectedBuf)
    );
  });
}

const STATUS_BY_EVENT: Record<string, string> = {
  "email.delivered": "terkirim",
  "email.delivery_delayed": "tertunda",
  "email.bounced": "gagal",
  "email.failed": "gagal",
};

export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "RESEND_WEBHOOK_SECRET belum diset" }, { status: 500 });
  }

  const rawBody = await request.text();
  if (!verifySvix(rawBody, request.headers, secret)) {
    return NextResponse.json({ error: "Signature tidak valid" }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as {
    type: string;
    data?: { email_id?: string };
  };
  const status = STATUS_BY_EVENT[event.type];
  const emailId = event.data?.email_id;

  // Event lain diabaikan dengan 200 supaya Resend tidak mengulang kirim
  if (!status || !emailId) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Admin client belum siap" }, { status: 500 });
  }

  const { error } = await admin
    .from("email_logs")
    .update({
      status,
      error_message: status === "gagal" ? event.type : null,
      updated_at: new Date().toISOString(),
    })
    .eq("resend_id", emailId);

  if (error) {
    console.error("[resend-webhook] Gagal update email_logs:", error.message);
    return NextResponse.json({ error: "Gagal update log" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
