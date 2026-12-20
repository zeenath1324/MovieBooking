# CINEVERSE 3D — Database & Vercel Deployment Setup

This workspace runs against the provisioned **PostgreSQL** database with real-time WebSocket seat synchronization and a simulated **Demo Payment** checkout (no real money deducted and no payment gateway credentials required).

## Deploying with Supabase + Vercel

1. **Create a Supabase Project**
   - Go to [supabase.com](https://supabase.com), create a new PostgreSQL project, and open the **SQL Editor**.
2. **Run the Schema Migration**
   - Paste and execute `supabase/schema.sql`. It creates all tables (`users`, `movies`, `theatres`, `showtimes`, `seat_locks`, `bookings`, `booked_seats`), unique double-booking constraints `(showtime_id, seat_code)`, the `lock_seats_atomic` PostgreSQL function, RLS policies, and Realtime publications.
3. **Configure Environment Variables on Vercel**
   - Add the optional variables from `.env.example` in **Vercel Project Settings -> Environment Variables**:
     - `ADMIN_EMAILS` (Comma-separated list of admin email addresses)
     - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (when targeting Supabase directly)
4. **Demo Payment Mode**
   - Checkout runs purely as a simulated demo payment screen with a 2-second processing animation.
   - No payment gateway SDKs or API keys are needed, and zero real transactions occur.
   - Confirmed demo bookings still lock seats atomically in PostgreSQL, update the 3D hall in real time, and issue downloadable QR code tickets.
