# Touchline AI private camera monitor
Render provides WebRTC pairing/signalling only. Video is intended to travel peer-to-peer between phones over the camera phone's hotspot; it is not publicly broadcast or stored on Render.

## Deploy
Render Blueprint uses render.yaml and server as the service root. Keep ALLOWED_ORIGINS=https://87858d5zsz-beep.github.io. Set BROADCAST_PIN to a private PIN of at least 4 characters. Existing LiveKit credentials may remain configured for backward compatibility; this monitor mode does not use them.

Deploy the latest GitHub commit, then check /health. Expected service: Touchline AI private camera signalling.

## Use
1. Enable Personal Hotspot on the camera phone.
2. Connect the monitor phone to that hotspot.
3. Open Touchline AI on both devices.
4. On camera phone enter Render service URL, a 4-20 character room code and private PIN. Tap Start camera & record.
5. Copy the monitor link and open it on the second phone. Enter the same PIN.
6. Camera phone records locally; WebRTC sends live preview directly to monitor phone.
7. Stop & save on the camera phone.

Render exchanges connection signalling only. Internet access is currently needed to reach Render and STUN for setup. Video is not sent through Render. One monitor is supported. Keep both browsers open and screens awake. Browser support, hotspot isolation and ICE negotiation must be tested on the actual iPhone/Android pair before match use.