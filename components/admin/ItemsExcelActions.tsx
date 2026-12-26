"use client";

import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import type { Item } from "@/lib/items";
import {
  downloadImportTemplate,
  exportItemsToExcel,
  importItems,
  parseItemsExcel,
  ImportPreview,
} from "@/lib/items-excel";

export default function ItemsExcelActions({
  items,
  categories,
  onImported,
}: {
  items: Item[];
  categories: string[];
  onImported: () => Promise<void>;
}) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const showError = (err: any) =>
    toast({
      title: "Error",
      description: err?.message || "Gagal memproses file Excel",
      variant: "destructive",
    });

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setBusy(true);
    try {
      setFailed([]);
      setPreview(await parseItemsExcel(file, categories));
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async () => {
    if (!preview) return;

    setBusy(true);
    try {
      const result = await importItems(preview.rows);
      toast({
        title: "Import selesai",
        description: `${result.ditambah} ditambah, ${result.diperbarui} diperbarui, ${result.errors.length} gagal`,
      });
      setFailed(result.errors);
      setPreview(null);
      await onImported();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const baru = preview?.rows.filter((r) => !r.existingId).length ?? 0;
  const update = (preview?.rows.length ?? 0) - baru;
  const messages = preview ? preview.errors : failed;
  const buttonClass = "brut-btn border-2 border-ink bg-white text-ink";

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls"
        onChange={handleFile}
        className="hidden"
      />
      <Button
        type="button"
        variant="outline"
        onClick={() => downloadImportTemplate().catch(showError)}
        className={buttonClass}
      >
        <FileSpreadsheet className="h-4 w-4" /> Template
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className={buttonClass}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Upload className="h-4 w-4" />
        )}{" "}
        Import Excel
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={items.length === 0}
        onClick={() => exportItemsToExcel(items).catch(showError)}
        className={buttonClass}
      >
        <Download className="h-4 w-4" /> Export Excel
      </Button>

      <Dialog
        open={!!preview || failed.length > 0}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setPreview(null);
            setFailed([]);
          }
        }}
      >
        <DialogContent className="max-w-lg w-[95vw] sm:w-full max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-ink">
              {preview ? "Pratinjau Import" : "Baris Gagal Disimpan"}
            </DialogTitle>
            <DialogDescription>
              {preview
                ? `${baru} barang baru, ${update} barang diperbarui, ${preview.errors.length} baris dilewati.`
                : "Perbaiki baris berikut, lalu import ulang hanya baris tersebut."}
            </DialogDescription>
          </DialogHeader>
          {messages.length > 0 && (
            <ul className="max-h-48 overflow-y-auto text-sm text-red-600 space-y-1">
              {messages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}
          {preview && (
            <Button
              type="button"
              disabled={busy || preview.rows.length === 0}
              onClick={handleImport}
              className="brut-btn brut-btn-primary !py-3"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy ? "Menyimpan..." : `Import ${preview.rows.length} baris`}
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
