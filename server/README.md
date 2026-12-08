# Touchline AI LiveKit streaming service

## What is included
- GitHub Pages hosts the Touchline AI PWA.
- This Node service issues short-lived LiveKit room tokens. LiveKit credentials stay on the server.
- A broadcaster publishes the rear camera to a LiveKit room and records the same video locally at the same time.
- Viewers join with subscribe-only tokens.
- Broadcaster access is protected by a PIN stored as a server environment variable.
- The initial recording is downloaded to the broadcaster's device after the stream ends. It is not cloud archival.

## Deploy with Render
1. In LiveKit Cloud, open your project and create/copy its server URL, API key and API secret.
2. In Render, choose **New → Blueprint** and connect this GitHub repository.
3. Render detects the root `render.yaml` and creates the `touchline-ai-livekit` web service.
4. When prompted, enter values for `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` and `BROADCAST_PIN`. Use a private PIN of at least 4 characters.
5. Deploy. Wait until the service is live, then open its `/health` address. It should return JSON with `ok: true`.
6. Copy the service's HTTPS URL into Touchline AI's **Streaming service URL** field.

Do not put the LiveKit API secret in GitHub files, app JavaScript, screenshots or chat messages. Enter it only in Render's private environment-variable form.

## Use
- Broadcaster: enter the service URL, broadcaster PIN and room name, then select **Go live + record**. Allow camera access and share the generated viewer link.
- Viewer: open the full shared link. The backend address is included in the link; viewers do not need the broadcaster PIN.
- Broadcaster: select **End broadcast**. Wait for the local recording download link and save the file.

## Important
- Keep the broadcaster page foregrounded, prevent the phone from sleeping and keep it plugged into power.
- Mobile browser camera and recording support varies. Test a short recording on the actual iPhone before a match.
- Streaming uses mobile upload data and depends on ground connectivity.
- The room name and viewer link should be treated as private. This first release does not include user accounts or individual viewer invitations.
- This is local recording alongside live broadcast. Server-side cloud recording/replay storage needs a separate LiveKit Egress and object-storage configuration.
