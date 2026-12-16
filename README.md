# NotMonday

NotMonday is a room-based watch-party app with synchronized playback for supported YouTube and direct video URLs, chat, reactions, room invitations, themes, and WebRTC audio/video calls.

## Run locally

1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Run `npm start`.
4. Open http://localhost:3000.
5. Create a room or join using a room code/invitation URL.

Run tests with `npm test`.

## Features

- Create private rooms or join by room code/invitation link.
- Room password support, chat, reactions, and host/moderator roles.
- Synchronized playback for supported YouTube videos and direct MP4/WebM/Ogg/HLS URLs.
- Plum, Ocean, Ember, and custom room colours (background and accent).
- WebRTC video and audio-only calls, floating participant video tiles, mute/camera controls, and front/rear camera switching where supported by the device/browser.
- Local camera preview is mirrored for a natural self-view; remote video is not mirrored.

## NetMirror and external websites

The app can open NetMirror in a separate tab and share external website links with room participants. This shares the URL only: third-party pages may block embedding, cross-origin playback control, or synchronization. NotMonday does not extract protected streams, bypass DRM, or control third-party protected players. For synchronized viewing, use the built-in supported player sources or a source that explicitly permits embedding and playback control.

## Deployment

Deploy as a Node web service with WebSocket support (for example Render). Use HTTPS for camera/microphone access. Configure a TURN server for more reliable WebRTC calls across restrictive networks.

Optional environment variables: `PORT`, `DATA_FILE`, `TURN_URL`, `TURN_USER`, `TURN_PASS`. Room settings persist in `DATA_FILE`; use a persistent disk if your hosting plan supports it.


## Voice and video calls
Calls use browser WebRTC media capture and peer-to-peer audio/video. Serve over HTTPS (Render does this automatically), grant microphone/camera permissions, and configure a TURN provider using `TURN_URL`, `TURN_USER`, and `TURN_PASS` on Render for reliable connections across restrictive networks. STUN alone cannot guarantee connectivity on every network.
