# SimpMusic Web

A web music player inspired by [SimpMusic](https://github.com/maxrave-dev/SimpMusic), built with Next.js, React, Tailwind CSS, `youtubei.js`, and LRCLIB.

## Features

- **Search & Quick Picks**: Search YouTube Music songs or browse the home feed via InnerTube.
- **Audio Streaming Proxy**: Streams `audio/mp4` through `/api/stream` with HTTP `Range` support for seeking and in-memory URL caching.
- **Up Next Radio Queue**: Automatically fetches related tracks via `/api/upnext` for continuous playback.
- **Dynamic Artwork Theming**: Extracts dominant, vibrant, and muted colors from album art on the client canvas to theme the mini-player and full-screen Now Playing view.
- **Synced Scrolling Lyrics**: Fetches time-synced LRC and plain lyrics from LRCLIB via `/api/lyrics`, highlights the active line, and seeks when you tap a line.
- **Local Library**: Saves Liked Songs and Recently Played tracks in browser `localStorage`.
- **MediaSession Controls**: Integrates with browser and mobile lock-screen media controls.

## Tech Stack

- Next.js 15 (App Router)
- React 19 + TypeScript
- Tailwind CSS v4
- `youtubei.js` (YouTube Music InnerTube client)
- `lucide-react`

## API Routes

| Route | Purpose |
| --- | --- |
| `GET /api/search?q=` | Searches YouTube Music songs (or loads Quick Picks when `q` is empty) |
| `GET /api/stream?videoId=` | Proxies audio streams with HTTP `Range` support |
| `GET /api/upnext?videoId=` | Fetches the Up Next radio queue for a track |
| `GET /api/lyrics?title=&artist=&duration=` | Fetches synced and plain lyrics from LRCLIB |
| `GET /api/artwork?url=` | Proxies YouTube album art for CORS-safe canvas color extraction |

## Getting Started

```bash
npm install
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000) in your browser. For development mode, run `npm run dev`.
