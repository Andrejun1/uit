import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { buildDetailUrl } from "@/lib/loan-links";

export const dynamic = "force-dynamic";

// Hanya kode peminjaman yang valid yang boleh dibuatkan QR
const KODE_RE = /^UIT-\d{4}-\d{4}$/;

export async function GET(
  _request: Request,
  { params }: { params: { kode: string } },
) {
  const kode = decodeURIComponent(params.kode).trim();

  if (!KODE_RE.test(kode)) {
    return NextResponse.json({ error: "Kode tidak valid" }, { status: 400 });
  }

  const png = await QRCode.toBuffer(buildDetailUrl(kode), {
    type: "png",
    width: 512,
    margin: 2,
    errorCorrectionLevel: "M",
  });

  return new NextResponse(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `inline; filename="QR-${kode}.png"`,
      "Cache-Control": "public, max-age=86400",
    },
  });
}
