-- Khazar Barber Supabase PostgreSQL starter schema. Apply after setting up Supabase.
-- Supabase Auth manages phone OTP. Do not store passwords in this database.
create extension if not exists pgcrypto;
create type public.app_role as enum ('customer','admin');
create type public.booking_status as enum ('pending','confirmed','completed','cancelled','no_show');
create table public.profiles(id uuid primary key references auth.users(id) on delete cascade,full_name text not null default '',phone text unique,role public.app_role not null default 'customer',loyalty_points int not null default 0 check(loyalty_points>=0),loyalty_tier text not null default 'basic',created_at timestamptz not null default now());
create table public.services(id uuid primary key default gen_random_uuid(),name text not null,description text not null default '',price_irr bigint not null check(price_irr>=0),duration_minutes int not null check(duration_minutes between 5 and 600),active boolean not null default true,created_at timestamptz not null default now());
create table public.bookings(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.profiles(id) on delete restrict,service_id uuid not null references public.services(id) on delete restrict,starts_at timestamptz not null,ends_at timestamptz not null,status public.booking_status not null default 'pending',tracking_code text unique not null default ('KHB-'||upper(substr(encode(gen_random_bytes(8),'hex'),1,10))),price_at_booking bigint not null check(price_at_booking>=0),customer_note text not null default '',created_at timestamptz not null default now(),check(ends_at>starts_at));
create table public.reviews(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.profiles(id) on delete cascade,booking_id uuid unique not null references public.bookings(id) on delete cascade,rating smallint not null check(rating between 1 and 5),body text not null default '',created_at timestamptz not null default now());
create table public.offers(id uuid primary key default gen_random_uuid(),title text not null,details text not null default '',discount_percent numeric(5,2) not null default 0 check(discount_percent between 0 and 100),starts_at timestamptz,ends_at timestamptz,active boolean not null default false);
create table public.gallery(id uuid primary key default gen_random_uuid(),image_path text not null,caption text not null default '',active boolean not null default false,created_at timestamptz not null default now());
alter table public.profiles enable row level security; alter table public.services enable row level security; alter table public.bookings enable row level security; alter table public.reviews enable row level security; alter table public.offers enable row level security; alter table public.gallery enable row level security;
create policy "profile read self" on public.profiles for select to authenticated using(id=auth.uid());
create policy "profile update self" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid() and role='customer');
create policy "active services public read" on public.services for select to anon,authenticated using(active);
create policy "active offers public read" on public.offers for select to anon,authenticated using(active);
create policy "active gallery public read" on public.gallery for select to anon,authenticated using(active);
create policy "booking read own" on public.bookings for select to authenticated using(customer_id=auth.uid());
create policy "booking create own" on public.bookings for insert to authenticated with check(customer_id=auth.uid() and status='pending');
create policy "booking cancel own" on public.bookings for update to authenticated using(customer_id=auth.uid() and status in('pending','confirmed')) with check(customer_id=auth.uid() and status='cancelled');
create policy "review read own" on public.reviews for select to authenticated using(customer_id=auth.uid());
create policy "review own completed booking" on public.reviews for insert to authenticated with check(customer_id=auth.uid() and exists(select 1 from public.bookings b where b.id=booking_id and b.customer_id=auth.uid() and b.status='completed'));
-- Admin role must be granted only from trusted Supabase dashboard/service-role backend, never client-side.
-- Add server-side transactional slot conflict checks, salon hours/cancellation rules, and admin CRUD before live launch.