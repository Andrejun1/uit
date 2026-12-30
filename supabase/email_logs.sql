-- Jalankan di Supabase SQL Editor

create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  kode_unik text not null,
  jenis text not null check (jenis in ('konfirmasi', 'h2', 'hari_h', 'pengembalian')),
  resend_id text unique,
  status text not null default 'menunggu'
    check (status in ('menunggu', 'terkirim', 'tertunda', 'gagal')),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists email_logs_kode_idx
  on public.email_logs (kode_unik, jenis);

alter table public.email_logs enable row level security;

-- Admin yang sudah login boleh membaca status email (untuk halaman admin)
create policy "admin can read email_logs"
  on public.email_logs
  for select
  to authenticated
  using (true);

-- Tidak ada policy insert/update untuk anon atau authenticated.
-- Penulisan dilakukan dari server dengan service role key (bypass RLS).
