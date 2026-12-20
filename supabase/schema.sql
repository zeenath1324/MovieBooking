-- CINEVERSE 3D — Supabase / PostgreSQL Complete Database Schema
-- Includes Row Level Security (RLS), anti-double-booking constraints,
-- temporary seat locking RPC with expiration, and Realtime publication.

create extension if not exists "pgcrypto";

create table if not exists public.users (
  id serial primary key,
  uid text not null unique,
  email text not null,
  full_name text not null default '',
  phone text not null default '',
  avatar_url text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.movies (
  id serial primary key,
  title text not null,
  slug text not null unique,
  synopsis text not null,
  genre text not null,
  language text not null default 'English',
  duration_mins integer not null check (duration_mins > 0),
  rating text not null default 'PG-13',
  score real not null default 8.5,
  director text not null,
  cast_list text not null,
  release_date text not null,
  poster_url text not null,
  backdrop_url text not null default '',
  trailer_url text not null default '',
  format text not null default '3D IMAX',
  status text not null default 'now_showing' check (status in ('now_showing', 'coming_soon')),
  featured boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.theatres (
  id serial primary key,
  name text not null,
  location text not null,
  city text not null,
  sound_system text not null default 'Dolby Atmos',
  screen_type text not null default 'Laser 3D IMAX',
  rows_count integer not null default 7 check (rows_count between 3 and 14),
  seats_per_row integer not null default 10 check (seats_per_row between 6 and 20),
  aisle_after_seat integer not null default 5,
  amenities text not null default 'Recliner Seating,Dolby Atmos,Valet Parking,Gourmet Lounge',
  created_at timestamptz not null default now()
);

create table if not exists public.showtimes (
  id serial primary key,
  movie_id integer not null references public.movies(id) on delete cascade,
  theatre_id integer not null references public.theatres(id) on delete cascade,
  show_date text not null,
  show_time text not null,
  format text not null default '3D IMAX',
  standard_price integer not null default 320 check (standard_price > 0),
  premium_price integer not null default 480 check (premium_price > 0),
  vip_price integer not null default 680 check (vip_price > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.seat_locks (
  id serial primary key,
  showtime_id integer not null references public.showtimes(id) on delete cascade,
  seat_code text not null,
  user_uid text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (showtime_id, seat_code)
);

create table if not exists public.bookings (
  id serial primary key,
  booking_code text not null unique,
  user_id integer not null references public.users(id) on delete cascade,
  showtime_id integer not null references public.showtimes(id) on delete cascade,
  seats text not null,
  subtotal integer not null,
  convenience_fee integer not null,
  total_amount integer not null,
  currency text not null default 'INR',
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  payment_order_id text not null default '',
  payment_ref text not null default '',
  payment_method text not null default 'DEMO',
  qr_payload text not null default '',
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.booked_seats (
  id serial primary key,
  showtime_id integer not null references public.showtimes(id) on delete cascade,
  booking_id integer not null references public.bookings(id) on delete cascade,
  seat_code text not null,
  tier text not null default 'standard' check (tier in ('standard', 'premium', 'vip')),
  price integer not null,
  created_at timestamptz not null default now(),
  unique (showtime_id, seat_code)
);

create index if not exists idx_showtimes_movie on public.showtimes(movie_id);
create index if not exists idx_showtimes_theatre on public.showtimes(theatre_id);
create index if not exists idx_showtimes_date on public.showtimes(show_date);
create index if not exists idx_seat_locks_expires on public.seat_locks(expires_at);
create index if not exists idx_bookings_user on public.bookings(user_id);

-- Atomic seat lock function preventing race conditions between concurrent users
create or replace function public.lock_seats_atomic(
  p_showtime_id integer,
  p_user_uid text,
  p_seat_codes text[],
  p_hold_minutes integer default 5
) returns timestamptz
language plpgsql
security definer
as $$
declare
  v_expires timestamptz := now() + make_interval(mins => p_hold_minutes);
  v_conflict text;
begin
  delete from public.seat_locks
  where showtime_id = p_showtime_id and expires_at < now();

  select seat_code into v_conflict
  from public.booked_seats
  where showtime_id = p_showtime_id and seat_code = any(p_seat_codes)
  limit 1;

  if v_conflict is not null then
    raise exception 'Seat % is already booked.', v_conflict;
  end if;

  select seat_code into v_conflict
  from public.seat_locks
  where showtime_id = p_showtime_id
    and seat_code = any(p_seat_codes)
    and user_uid <> p_user_uid
    and expires_at >= now()
  limit 1;

  if v_conflict is not null then
    raise exception 'Seat % is temporarily held by another guest.', v_conflict;
  end if;

  insert into public.seat_locks (showtime_id, seat_code, user_uid, expires_at)
  select p_showtime_id, code, p_user_uid, v_expires
  from unnest(p_seat_codes) as code
  on conflict (showtime_id, seat_code)
  do update set user_uid = excluded.user_uid, expires_at = excluded.expires_at;

  return v_expires;
end;
$$;

-- Enable Row Level Security (Supabase deployments)
alter table public.movies enable row level security;
alter table public.theatres enable row level security;
alter table public.showtimes enable row level security;
alter table public.seat_locks enable row level security;
alter table public.bookings enable row level security;
alter table public.booked_seats enable row level security;

create policy "Public read movies" on public.movies for select using (true);
create policy "Public read theatres" on public.theatres for select using (true);
create policy "Public read showtimes" on public.showtimes for select using (true);
create policy "Public read booked_seats" on public.booked_seats for select using (true);
create policy "Public read seat_locks" on public.seat_locks for select using (true);

-- Enable Supabase Realtime replication for live 3D seat synchronization
alter publication supabase_realtime add table public.seat_locks;
alter publication supabase_realtime add table public.booked_seats;
