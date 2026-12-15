"use client";

import { Loan, LoanItemWithItem } from "@/lib/loans";
import { CheckCircle2, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

type LoanWithItems = Loan & {
  loan_items?: LoanItemWithItem[];
};

interface LoanCardProps {
  loan: LoanWithItems;
  index: number;
}

// Kartu publik: hanya menampilkan nama, status, prodi, dan barang.
// Detail lengkap (kode, foto, tanggal, semester, jumlah) tetap tersedia
// melalui QR code di halaman /detail/[kode_unik].
export default function LoanCard({ loan, index }: LoanCardProps) {
  const isDipinjam = loan.status === "dipinjam";

  const itemNames: string[] =
    loan.loan_items && loan.loan_items.length > 0
      ? loan.loan_items.map((li) => li.items?.nama_barang || "Unknown")
      : loan.nama_barang
        ? [loan.nama_barang]
        : [];

  return (
    <div
      className="relative bg-white border-2 border-ink rounded-2xl overflow-hidden shadow-brut-sm p-5 pt-6"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      {/* Status indicator bar */}
      <div
        className={cn(
          "absolute top-0 left-0 right-0 h-2",
          isDipinjam ? "bg-[#2563EB]" : "bg-[#22C55E]",
        )}
      />

      <span
        className={cn(
          "inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg mb-3 border-2 border-ink",
          isDipinjam
            ? "bg-[#DBEAFE] text-[#1D4ED8] shadow-brut-sm"
            : "bg-[#DCFCE7] text-[#15803D] shadow-brut-sm",
        )}
      >
        {isDipinjam ? (
          <>
            <Clock className="w-3 h-3" /> Dipinjam
          </>
        ) : (
          <>
            <CheckCircle2 className="w-3 h-3" /> Dikembalikan
          </>
        )}
      </span>

      <p className="text-ink font-bold font-display text-base truncate">
        {loan.nama}
      </p>
      <p className="text-ink/40 text-sm font-medium truncate">{loan.prodi}</p>

      <div className="mt-3 pt-3 border-t-2 border-dashed border-ink/15">
        <p className="text-ink/40 text-xs font-medium mb-1">Barang dipinjam</p>
        {itemNames.length > 0 ? (
          <p className="text-ink text-sm font-bold">{itemNames.join(", ")}</p>
        ) : (
          <p className="text-ink/40 text-sm font-medium">-</p>
        )}
      </div>
    </div>
  );
}
