-- ============================================================================
-- IZISONG — Schéma PostgreSQL Supabase (indépendant)
-- Exécuter dans Supabase SQL Editor
-- ============================================================================

create table if not exists public.izisong_orders (
  id text primary key,
  slug text unique not null,
  status text not null default 'draft' check (status in ('draft', 'pending_payment', 'paid', 'generating', 'ready', 'failed')),
  pack text not null default 'single' check (pack in ('single', 'pack3')),
  occasion text not null default 'noel',
  recipient_name text not null,
  recipient_age text,
  relationship text,
  sender_name text not null,
  personal_details text not null,
  music_style text not null default 'christmas_magic',
  voice_gender text not null default 'female',
  language text not null default 'fr',
  song_title text not null,
  lyrics text not null,
  music_prompt text not null,
  customer_email text,
  customer_phone text,
  customer_country text,
  payment_provider text,
  payment_ref text,
  amount_xof integer not null default 3000,
  amount_eur numeric(8,2) not null default 4.99,
  audio_url text,
  audio_provider text,
  error_message text,
  views_count integer not null default 0,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_izisong_orders_slug on public.izisong_orders(slug);
create index if not exists idx_izisong_orders_status on public.izisong_orders(status);
create index if not exists idx_izisong_orders_payment_ref on public.izisong_orders(payment_ref);
create index if not exists idx_izisong_orders_created_at on public.izisong_orders(created_at desc);

alter table public.izisong_orders enable row level security;

-- Lecture publique uniquement des cartes cadeaux prêtes (ou démos) via le service serveur
-- Toutes les écritures passent par le backend (SUPABASE_SECRET_KEY).
drop policy if exists "izisong_public_read_ready" on public.izisong_orders;
create policy "izisong_public_read_ready"
  on public.izisong_orders
  for select
  using (status = 'ready');
