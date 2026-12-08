# Touchline AI LiveKit streaming service

## Architecture
- GitHub Pages hosts the PWA.
- This Node service signs short-lived LiveKit room tokens. API secrets stay on the server.
- The broadcaster publishes the rear camera to a LiveKit room and records that same video track locally at the same time.
- Viewer devices join with subscribe-only tokens and watch the published track.
- The first release saves the recording on the broadcaster device. It does not yet upload recordings to cloud storage.

## Deploy
1. Create a LiveKit Cloud project and copy its WebSocket URL, API key and API secret.
2. Deploy this folder as a Node 20+ web service (Render, Railway, Fly.io or another HTTPS host).
3. Set environment variables from .env.example. Never put the API secret in GitHub Pages or browser JavaScript.
4. Set ALLOWED_ORIGINS to the exact GitHub Pages origin.
5. Deploy and check GET /health.
6. Open Touchline AI, enter the deployed HTTPS service URL in "Streaming service URL", and use the same room name for broadcaster and viewers.

## Use
- Broadcaster: Go live + record; allow camera access; share the viewer link.
- Viewer: open the shared URL on another device. That device must have the streaming service URL stored in its browser once; easiest is to open Touchline AI, enter the same service URL, then open the shared viewer link.
- Broadcaster: End broadcast. Wait for the local recording download link and save the file.

## Important
- LiveKit Cloud credentials and this token server are required. The GitHub Pages site alone cannot securely issue tokens.
- Live streaming consumes mobile upload data and depends on venue upload bandwidth. Test at the ground before matchday.
- Keep the broadcaster page foregrounded and plugged into power. Mobile browsers may suspend camera/recording when backgrounded or screen-locked.
- Simultaneous local recording is device/browser dependent; test a short clip on the target phone.
- Viewer links are unguessable only if the room name is private; this initial version does not implement user accounts or expiring invitation links. Treat links as private.
- Local browser recording is not cloud archival. Cloud recording/replay requires LiveKit Egress plus an object-storage destination and server-side start/stop controls.
