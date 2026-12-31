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

export default function DeveloperFeedbackButton() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const adminEmail = user?.email ?? "-";
  const adminName =
    (user?.user_metadata?.name as string | undefined) || adminEmail;

  const trimmed = message.trim();
  const hasText = trimmed.length > 0;

  const handleClose = () => {
    setOpen(false);
    setMessage("");
    setError("");
  };

  // Link Gmail/WA dibuat di server, alamat developer tidak pernah sampai ke browser
  const handleSend = async (channel: "gmail" | "wa") => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/developer-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal menyiapkan pesan");
        return;
      }
      const url = channel === "gmail" ? data.gmailUrl : data.waUrl;
      if (!url) {
        setError(
          channel === "gmail"
            ? "Alamat Gmail developer belum diatur."
            : "Nomor WA developer belum diatur.",
        );
        return;
      }
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      setError("Gagal terhubung ke server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="brut-btn !py-2 !px-3 !text-xs w-full justify-center"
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

          {error && <p className="text-xs text-[#B91C1C] font-bold">{error}</p>}

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              type="button"
              onClick={() => handleSend("gmail")}
              disabled={!hasText || loading}
              className="brut-btn brut-btn-blue flex-1 justify-center !py-2 !text-sm disabled:opacity-40"
            >
              {loading ? "Menyiapkan..." : "Kirim via Gmail"}
            </button>
            <button
              type="button"
              onClick={() => handleSend("wa")}
              disabled={!hasText || loading}
              className="brut-btn brut-btn-green flex-1 justify-center !py-2 !text-sm disabled:opacity-40"
            >
              {loading ? "Menyiapkan..." : "Kirim via WA"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
