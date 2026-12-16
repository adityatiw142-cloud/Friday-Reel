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

## 12. Interaction and Call UI update

The enhanced build adds:
- A fixed call dock with mute/unmute, camera on/off, camera flip and leave controls.
- A group-call participant stack with initials and a Join call action for active groups.
- A top-of-screen online participant stack.
- Microphone-activity glow indicators on available participant tiles/avatars.
- Host approval for participant-requested shared background changes; approved backgrounds are broadcast to the room.
- Italic, double-underlined activity messages for room join/leave events.
- Disabled browser text selection/context menus outside editable fields.

Call groups are kept to one mode (voice or video); a participant cannot accidentally start a different call mode while another mode is active. Local mic/camera controls remain personal. Existing room playback controls remain restricted to host/moderator roles.

### Verification note
The enhanced JavaScript and server files pass `node --check`, and a static check confirms that every JavaScript `getElementById` reference exists in the page. The automated integration suite could not be executed in this environment because the `socket.io-client` development dependency was not installed; dependency installation timed out. Multi-browser WebRTC, host-approval and Render deployment testing is still required.

## Shared party backgrounds

- Any participant can choose an image and submit it as a shared-background request.
- Guest requests are sent to the current host for approval. The host can approve or decline them in the sliding approval panel.
- Once approved, the server broadcasts the same background image to every participant in the room and stores it with the room state.
- Participants who join later receive the current room background automatically.
- A later approved image replaces the previous shared background for everyone. The host can also clear the shared background.
- Images are resized and compressed in the browser before transfer; the server validates image data and enforces a payload limit.
- Personal browser storage is not used for room backgrounds, so an old image from another room cannot appear as if it were the current party background.


## Latest shared playback and room moderation update

- Any participant in a room can submit a YouTube URL or a direct media URL; accepted playback state is broadcast to the whole room.
- General HTTP(S) webpage URLs are shared as an embedded webpage when the third-party site permits framing.
- Third-party cross-origin players may block iframe embedding and do not expose their playback controls to NotMonday. In those cases NotMonday cannot remotely play, pause, or seek that site; it does not bypass DRM, paywalls, or provider restrictions.
- The room host can kick a participant for the current session or ban their room identity key from rejoining.
- The lobby uses one join action: the primary Create/Join button handles room creation or the invite code field.


## Lobby and call-status indicators
- The home screen remembers up to eight recently joined parties in this browser, with a Rejoin action.
- The lobby shows currently active public parties and their live participant counts. Password-protected rooms are not listed publicly; they remain joinable by invite code and password.
- A Leave party action returns a participant to the lobby and removes them from the active room count.
- Room participant rows show a mute icon only while a participant in a call has muted their microphone, and a camera-off icon only while a participant in a video call has disabled their camera.


## StreamCo update (December 2026)
- StreamCo. branding uses a classic serif wordmark.
- YouTube can be searched and selected inside the room. Configure `YOUTUBE_API_KEY` in Render Environment using a YouTube Data API v3 key; without it, the search endpoint returns a setup message.
- Room guests wait for host approval. Hosts approve or decline join requests. Display names are unique per room and reserved for the room identity.
- Local video files use browser-local object URLs. Every participant must select the same file (same filename and size) on their own device; the file is not uploaded to the server.
- Call tiles and the call dock are draggable. Chrome/Edge browsers supporting Document Picture-in-Picture can pop the video-call tiles into a separate floating window. Browser support varies.
- Emoji reactions show the sender name in a small caption.
