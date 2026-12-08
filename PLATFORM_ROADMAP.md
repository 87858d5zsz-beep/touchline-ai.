# Touchline AI — platform foundation

This repository currently contains an installable browser app and an Express service. The platform API adds authenticated cloud teams, squad records, match records, match events, secure video upload URLs and coach-confirmed player-track assignments.

## Apply the database schema

1. Open the Supabase project connected to Touchline AI.
2. Open SQL Editor.
3. Run the existing `supabase/schema.sql` if it has not already been applied.
4. Run `supabase/platform-schema.sql`.
5. Confirm the private `match-videos` Storage bucket exists.

## Configure Render

The Render service uses `server/` as its root directory. In Render → Environment, add:

- `SUPABASE_URL`: the project URL
- `SUPABASE_SERVICE_ROLE_KEY`: the Supabase service-role key (server only; never place in browser config)

The existing `ALLOWED_ORIGINS`, LiveKit and Stripe settings should be retained. Deploy the latest commit and check:

- `/health` — service health
- `/api/platform/health` — platform API and storage configuration

## Authenticated API

Every route below except the health route requires `Authorization: Bearer <Supabase access token>`.

- `GET /api/teams`
- `POST /api/teams` — `{ "name": "First Team", "club_name": "Club" }`
- `GET /api/teams/:teamId/players`
- `POST /api/teams/:teamId/players` — `{ "name": "Player", "shirt_number": 9, "position": "Forward", "preferred_foot": "right" }`
- `PATCH /api/players/:playerId`
- `GET /api/teams/:teamId/matches`
- `POST /api/teams/:teamId/matches` — home/away names, date, venue and competition
- `GET /api/matches/:matchId/events`
- `POST /api/matches/:matchId/events` — `{ "events": [...] }`
- `POST /api/matches/:matchId/player-tracks` — `{ "assignments": [{ "track_key": "P01", "player_id": "UUID", "confidence": 0.92 }] }`
- `GET /api/matches/:matchId/player-tracks`
- `POST /api/matches/:matchId/video-upload` — `{ "extension": "mp4" }`; returns a time-limited signed Storage upload URL.

The API verifies the Supabase user session and checks team membership before accessing team records. Service-role credentials remain on the server. Database read policies are enabled; writes are routed through the membership-checking API.

## Product development status

### Present in the browser prototype
- Match setup, clock, event tagging and local match archive
- Squad and lineup builder
- Browser-based person detection and short-gap visual track association
- Coach-confirmed mapping of visual track IDs to squad players
- Player notes and coaching reports
- Private camera-to-monitor signalling prototype

### Platform foundation committed
- Multi-team and team-member data model
- Cloud squad, match and event API
- Private video storage bucket and signed-upload endpoint
- Persisted coach-confirmed player track assignments
- Team membership checks in the server API

### Still required before a competitive production release
- Connect the browser account/session to the new cloud API and migrate local squad/match data
- Implement reliable full-match player re-identification, team/kit classification, jersey-number OCR and ball tracking
- Train/validate football-specific event models and pitch calibration
- Implement server-side video processing jobs, queues, retries and storage lifecycle
- Build interactive video review, clip editor, drawing/telestration, share permissions and live broadcast controls
- Build tested heat maps, pitch coordinates, speed/distance metrics and event-linked analytics
- Add club invitations, role management, retention controls, monitoring, backups and privacy workflows
- Test on real full-match recordings and supported camera/phone combinations

The current in-browser tracking prototype is not equivalent to Veo or Hudl's production-grade player analytics. Track IDs can switch when players overlap, leave the frame or appear similar. Do not present estimated physical metrics as measured performance until calibrated and validated.
