"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MessageSquare } from "lucide-react";

const MAX_CHARS = 500;
const DEV_EMAIL = process.env.NEXT_PUBLIC_DEV_EMAIL ?? "";
const DEV_WA = (process.env.NEXT_PUBLIC_DEV_WA ?? "").replace(/\D/g, "");

export default function DeveloperFeedbackButton() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");

  const adminEmail = user?.email ?? "-";
  const adminName =
    (user?.user_metadata?.name as string | undefined) || adminEmail;

  const trimmed = message.trim();
  const fullText = [
    `Laporan dari admin: ${adminName} (${adminEmail})`,
    `Waktu: ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`,
    "",
    trimmed,
  ].join("\n");

  const gmailUrl =
    `https://mail.google.com/mail/?view=cm&fs=1` +
    `&to=${encodeURIComponent(DEV_EMAIL)}` +
    `&su=${encodeURIComponent(`Laporan Admin - ${adminName}`)}` +
    `&body=${encodeURIComponent(fullText)}`;

  const waUrl = `https://wa.me/${DEV_WA}?text=${encodeURIComponent(fullText)}`;

  const hasText = trimmed.length > 0;
  const gmailReady = hasText && DEV_EMAIL !== "";
  const waReady = hasText && DEV_WA !== "";

  const handleClose = () => {
    setOpen(false);
    setMessage("");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="brut-btn !py-2 !px-3 !text-xs"
      >
        <MessageSquare className="w-3.5 h-3.5" /> Hubungi Developer
      </button>

      <Dialog open={open} onOpenChange={(v) => (v ? setOpen(true) : handleClose())}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-lg text-ink">
              Hubungi Developer
            </DialogTitle>
            <DialogDescription>
              Tulis laporan atau pertanyaan. Nama dan email Anda ikut terlampir.
            </DialogDescription>
          </DialogHeader>

          <div className="text-xs text-ink/60 font-medium">
            Pengirim: <span className="font-bold text-ink">{adminName}</span>{" "}
            ({adminEmail})
          </div>

          <div>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, MAX_CHARS))}
              maxLength={MAX_CHARS}
              rows={6}
              placeholder="Tulis laporan di sini..."
              className="brut-input w-full resize-none"
            />
            <p className="text-right text-xs text-ink/40 mt-1">
              {message.length}/{MAX_CHARS}
            </p>
          </div>

          {(!DEV_EMAIL || !DEV_WA) && (
            <p className="text-xs text-[#B91C1C] font-bold">
              Kontak developer belum diatur di env (NEXT_PUBLIC_DEV_EMAIL / NEXT_PUBLIC_DEV_WA).
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <a
              href={gmailReady ? gmailUrl : undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!gmailReady}
              className={`brut-btn brut-btn-blue flex-1 justify-center !py-2 !text-sm ${gmailReady ? "" : "opacity-40 pointer-events-none"}`}
            >
              Kirim via Gmail
            </a>
            <a
              href={waReady ? waUrl : undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!waReady}
              className={`brut-btn brut-btn-green flex-1 justify-center !py-2 !text-sm ${waReady ? "" : "opacity-40 pointer-events-none"}`}
            >
              Kirim via WA
            </a>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
