import { createAdminClient } from "@/lib/supabase/admin";

export type EmailJenis = "konfirmasi" | "h2" | "hari_h" | "pengembalian";

type LogInput = {
  kode_unik: string;
  jenis: EmailJenis;
  resend_id?: string | null;
  error_message?: string | null;
};

// Dipanggil setelah Resend menerima atau menolak pengiriman.
// Tidak pernah melempar error, supaya kegagalan log tidak membatalkan email.
export async function logEmailResult(input: LogInput): Promise<void> {
  try {
    const admin = createAdminClient();
    if (!admin) {
      console.warn("[email-log] SUPABASE_SERVICE_ROLE_KEY belum diset, log dilewati.");
      return;
    }

    const status = input.error_message ? "gagal" : "menunggu";

    const { error } = await admin.from("email_logs").insert({
      kode_unik: input.kode_unik,
      jenis: input.jenis,
      resend_id: input.resend_id ?? null,
      status,
      error_message: input.error_message ?? null,
    });

    if (error) {
      console.warn("[email-log] Gagal menulis log:", error.message);
    }
  } catch (err) {
    console.warn("[email-log] Error tak terduga:", err);
  }
}
