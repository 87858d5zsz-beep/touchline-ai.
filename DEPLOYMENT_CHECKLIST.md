# Touchline AI deployment checklist

The code is committed to the `main` branch. GitHub Pages and Render will deploy automatically only if those hosts are already connected to this repository and automatic deploys are enabled. This repository integration cannot change settings or add secrets inside your Render or Supabase accounts.

## 1. Supabase — one-time database setup

1. Open the Supabase project configured in `website/config.js`.
2. Open **SQL Editor**.
3. Run `supabase/platform-schema.sql`.
4. Open **Storage → Buckets** and confirm a private bucket named `match-videos` exists. The SQL migration creates it if it does not already exist.
5. In **Authentication → URL Configuration**, allow the published GitHub Pages URL and set the account page as an allowed redirect URL:
   `https://87858d5zsz-beep.github.io/touchline-ai./website/account.html`

## 2. Render — one-time server configuration

Open the existing `touchline-ai-0k7q` web service. Under **Environment**, add or confirm:

- `SUPABASE_URL` — the Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` — the server-only service role key

Do not add the service role key to `website/config.js`, GitHub source files, or any browser setting. The public browser key already in `website/config.js` is intended for client-side authentication.

Keep the existing LiveKit, Stripe, broadcast PIN and allowed-origin settings. The Render Blueprint has the Supabase environment variable names marked as secret/sync-false. Save changes and deploy the latest `main` commit.

## 3. Verify deployment

Open these endpoints after Render finishes deploying:

- `https://touchline-ai-0k7q.onrender.com/health`
- `https://touchline-ai-0k7q.onrender.com/api/platform/health`

The second endpoint should return `platformApi: true`. Its `storageConfigured` field only confirms the Supabase URL exists; it does not prove that the service-role key or bucket permissions are correct.

Open the published Touchline AI app, choose **Archive → Club & team workspace**, sign in, load teams and create a test team. Add one test player to the local squad, upload it, then download it to confirm round-trip sync. Create a test match and upload it to confirm match/event sync. Remove test data when satisfied.

## 4. Current product boundaries

The new cloud workspace syncs team, squad, match and coach-tagged event records. It is not yet a complete Hudl/Veo replacement. Full-match identity re-identification, jersey-number OCR, ball tracking, automatic event models, pitch calibration, validated speed/distance statistics, video review tools and live broadcast production remain separate engineering work. Do not use the current short-gap visual tracker as a verified player-performance measurement system.
