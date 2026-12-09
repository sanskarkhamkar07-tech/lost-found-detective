-- Lost & Found Detective — Supabase PostgreSQL + pgvector Schema
-- Run this script in your Supabase SQL Editor to provision tables, vector search, and RLS policies.

create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- 1. User profiles extending Supabase auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  student_id text,
  department text,
  phone text,
  role text not null default 'student' check (role in ('student', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Lost & Found item reports
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  reporter_name text not null,
  reporter_email text not null,
  report_type text not null check (report_type in ('lost', 'found')),
  category text not null check (category in ('wallet', 'id_card', 'phone', 'book', 'accessory', 'electronics', 'keys', 'bag', 'other')),
  title text not null,
  description text not null,
  brand text,
  color text,
  distinguishing_features text,
  campus_zone text not null,
  location_detail text not null,
  custody_location text,
  event_timestamp timestamptz not null,
  image_url text,
  status text not null default 'open' check (status in ('open', 'under_review', 'matched', 'claimed', 'resolved', 'archived')),
  -- CLIP ViT-B/32 produces 512-dimensional normalized embeddings
  image_embedding vector(512),
  text_embedding vector(512),
  ai_tags jsonb default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Computed match candidates between a lost item and a found item
create table if not exists public.item_matches (
  id uuid primary key default gen_random_uuid(),
  lost_item_id uuid not null references public.items(id) on delete cascade,
  found_item_id uuid not null references public.items(id) on delete cascade,
  overall_score double precision not null,
  image_similarity double precision,
  text_similarity double precision not null,
  location_score double precision not null,
  time_score double precision not null,
  matching_mode text not null,
  gemini_reasoning text,
  verification_questions jsonb default '[]'::jsonb,
  status text not null default 'suggested' check (status in ('suggested', 'claim_pending', 'confirmed', 'rejected')),
  created_at timestamptz not null default now(),
  unique (lost_item_id, found_item_id)
);

-- 4. Ownership claims submitted by students & verified by campus admins
create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  match_id uuid references public.item_matches(id) on delete set null,
  claimant_id uuid references public.profiles(id) on delete set null,
  claimant_name text not null,
  claimant_email text not null,
  ownership_proof text not null,
  verification_answers jsonb default '[]'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'handed_over')),
  admin_notes text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes for fast filtering & pgvector cosine similarity
create index if not exists idx_items_report_type_status on public.items (report_type, status);
create index if not exists idx_items_category on public.items (category);
create index if not exists idx_items_campus_zone on public.items (campus_zone);
create index if not exists idx_items_event_timestamp on public.items (event_timestamp desc);
create index if not exists idx_items_image_embedding on public.items using ivfflat (image_embedding vector_cosine_ops) with (lists = 50);
create index if not exists idx_claims_status on public.claims (status);

-- Vector similarity RPC for finding opposite-type candidate matches
create or replace function public.match_items_by_embedding(
  query_embedding vector(512),
  target_report_type text,
  match_limit int default 10
)
returns table (
  id uuid,
  title text,
  category text,
  campus_zone text,
  event_timestamp timestamptz,
  similarity double precision
)
language sql stable as $$
  select
    items.id,
    items.title,
    items.category,
    items.campus_zone,
    items.event_timestamp,
    1 - (items.image_embedding <=> query_embedding) as similarity
  from public.items
  where items.report_type = target_report_type
    and items.status in ('open', 'under_review', 'matched')
    and items.image_embedding is not null
  order by items.image_embedding <=> query_embedding
  limit match_limit;
$$;

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.item_matches enable row level security;
alter table public.claims enable row level security;

-- Basic RLS policies (customize for your campus domain)
create policy "Public can view open lost and found items"
  on public.items for select
  using (true);

create policy "Authenticated users can create items"
  on public.items for insert
  with check (auth.uid() is not null);

create policy "Reporters or admins can update items"
  on public.items for update
  using (
    auth.uid() = reporter_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

create policy "Users can view their own profile or admins view all"
  on public.profiles for select
  using (
    auth.uid() = id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Authenticated users can submit claims"
  on public.claims for insert
  with check (auth.uid() is not null);

create policy "Claimants and admins can view claims"
  on public.claims for select
  using (
    auth.uid() = claimant_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

-- Storage bucket for item photos
insert into storage.buckets (id, name, public)
values ('item-images', 'item-images', true)
on conflict (id) do nothing;

