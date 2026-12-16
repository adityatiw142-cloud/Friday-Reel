# Friday Reel

## Run locally

1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Run `npm start`.
4. Open http://localhost:3000.
5. Create a room and share its invitation URL with friends.

Run the server tests with `npm test`.

## NetMirror and external websites

The room now includes **Open NetMirror** and **Share NetMirror with room** actions. It also accepts ordinary `http://` and `https://` webpage URLs in the movie-link box and shares them with the room. Each participant must click **Open shared website** themselves; browsers generally block websites from opening tabs on another participant's behalf.

External pages are opened in a separate browser tab. The app does not extract protected streams, bypass DRM, or synchronize playback inside third-party pages. For external pages, use a separately supported playback source or a screen-sharing tool if you need everyone to see the same content. Direct MP4/WebM/Ogg/HLS URLs and supported YouTube links continue to use the in-app player.

## Deployment

Deploy to a Node host with WebSocket support (for example Render). Use HTTPS; browsers require a secure context for camera and microphone access. Configure a TURN server for more reliable calls across restrictive networks.

Optional environment variables: `PORT`, `DATA_FILE`, `TURN_URL`, `TURN_USER`, `TURN_PASS`. Room settings and the last shared external URL are saved in `DATA_FILE`; on hosts without persistent storage, they reset after redeploy.
