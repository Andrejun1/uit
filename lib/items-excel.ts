import {
  createItem,
  updateItem,
  generateKodeBarang,
  getAllItems,
  Item,
} from "./items";

const HEADERS = [
  "Kode Barang",
  "Nama Barang",
  "Deskripsi",
  "Kategori",
  "Stok Total",
  "Barcode",
];

export const MAX_IMPORT_SIZE = 5 * 1024 * 1024;

export interface ImportRow {
  baris: number;
  kode_barang: string;
  nama_barang: string;
  deskripsi: string;
  kategori: string;
  stok_total: number | null;
  barcode: string;
  existingId: string | null;
}

export interface ImportPreview {
  rows: ImportRow[];
  errors: string[];
}

async function writeWorkbook(data: (string | number)[][], filename: string) {
  const XLSX = await import("xlsx");
  const sheet = XLSX.utils.aoa_to_sheet(data);
  sheet["!cols"] = data[0].map(() => ({ wch: 22 }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Barang");
  XLSX.writeFile(book, filename);
}

export async function exportItemsToExcel(items: Item[]) {
  const rows = items.map((item) => [
    item.kode_barang,
    item.nama_barang,
    item.deskripsi ?? "",
    item.kategori ?? "",
    item.stok_total,
    item.barcode ?? "",
  ]);
  const tanggal = new Date().toLocaleDateString("en-CA");
  await writeWorkbook([HEADERS, ...rows], `katalog-barang-${tanggal}.xlsx`);
}

export async function downloadImportTemplate() {
  await writeWorkbook([HEADERS], "template-import-barang.xlsx");
}

export async function parseItemsExcel(
  file: File,
  categories: string[],
): Promise<ImportPreview> {
  if (file.size > MAX_IMPORT_SIZE) throw new Error("Ukuran file maksimal 5MB");

  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = book.Sheets[book.SheetNames[0]];
  const table = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
  });

  const header = (table[0] ?? []).map((h) => String(h).trim().toLowerCase());
  const columns = HEADERS.map((h) => header.indexOf(h.toLowerCase()));
  if (columns[1] === -1) {
    throw new Error("Kolom 'Nama Barang' tidak ditemukan. Gunakan template.");
  }

  const existing = await getAllItems();
  const rows: ImportRow[] = [];
  const errors: string[] = [];
  const seenKode: Record<string, boolean> = {};

  table.slice(1).forEach((cells, index) => {
    const baris = index + 2;
    const [kode, nama, deskripsi, kategoriRaw, stokRaw, barcode] = columns.map(
      (col) => (col === -1 ? "" : String(cells[col] ?? "").trim()),
    );
    if (!kode && !nama && !deskripsi && !kategoriRaw && !stokRaw && !barcode) {
      return;
    }

    const current = existing.find((item) => item.kode_barang === kode);
    const kategori =
      categories.find((c) => c.toLowerCase() === kategoriRaw.toLowerCase()) ??
      kategoriRaw;
    const stok = stokRaw === "" ? null : Number(stokRaw);

    const masalah: string[] = [];
    if (!current && !nama) masalah.push("nama barang wajib diisi");
    if (stok !== null && (!Number.isInteger(stok) || stok < 1)) {
      masalah.push("stok total harus bilangan bulat minimal 1");
    }
    if (
      kategori &&
      categories.indexOf(kategori) === -1 &&
      kategori !== current?.kategori
    ) {
      masalah.push(`kategori '${kategori}' tidak dikenal`);
    }
    if (kode && seenKode[kode]) masalah.push("kode barang ganda di file");
    if (kode) seenKode[kode] = true;

    if (masalah.length > 0) {
      errors.push(`Baris ${baris}: ${masalah.join(", ")}`);
      return;
    }

    rows.push({
      baris,
      kode_barang: kode,
      nama_barang: nama,
      deskripsi,
      kategori,
      stok_total: stok,
      barcode,
      existingId: current?.id ?? null,
    });
  });

  return { rows, errors };
}

export async function importItems(rows: ImportRow[]) {
  let ditambah = 0;
  let diperbarui = 0;
  const errors: string[] = [];

  // Baris berkode diproses dulu agar kode otomatis tidak bentrok
  const ordered = [
    ...rows.filter((r) => r.kode_barang),
    ...rows.filter((r) => !r.kode_barang),
  ];

  for (const row of ordered) {
    try {
      if (row.existingId) {
        await updateItem(row.existingId, {
          ...(row.nama_barang && { nama_barang: row.nama_barang }),
          ...(row.deskripsi && { deskripsi: row.deskripsi }),
          ...(row.kategori && { kategori: row.kategori }),
          ...(row.stok_total !== null && { stok_total: row.stok_total }),
          ...(row.barcode && { barcode: row.barcode }),
        });
        diperbarui++;
      } else {
        await createItem({
          kode_barang: row.kode_barang || (await generateKodeBarang()),
          nama_barang: row.nama_barang,
          deskripsi: row.deskripsi || null,
          kategori: row.kategori || null,
          stok_total: row.stok_total ?? 1,
          barcode: row.barcode || null,
        });
        ditambah++;
      }
    } catch (err: any) {
      errors.push(`Baris ${row.baris}: ${err?.message || "gagal disimpan"}`);
    }
  }

  return { ditambah, diperbarui, errors };
}
