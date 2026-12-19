# elembi-desktop

Project rules for this repository. The user's global CLAUDE.md still applies; these come first where
they say more.

## Panel requests (never get the user banned)

IPTV panels lock an address out for 24 hours when they see a burst of requests or a client that is not
a player ("bot" in the panel's firewall), and the lock cannot be lifted. It happened on 2026-12-10 to
the user's home IP. The mobile apps follow the same rules (elembi-mobile CLAUDE.md, "Panel requests").

- **One gate.** Every request to the panel (player_api.php, get.php, xmltv.php, get_vod_info) goes
  through `withProvider` in `src/main/ratelimit.ts`: at most 60 a minute, **at least 300 ms between
  two requests** whatever the bucket holds, and one request out at a time. `getJson` in `src/main/http.ts` applies it to any
  URL on the panel's host, and to a panel being checked before it is saved (`provider: true`). A new
  panel call uses `getJson` or wraps its fetch in `withProvider`; nothing calls the panel around it.
- **Only the main process talks to the panel.** The renderer asks over IPC (`window.elembi.iptv.*`) and
  never fetches a panel URL itself, so the gate cannot be bypassed from a component.
- **One honest name.** Every request to the panel says `User-Agent: Elembi/<version> (macOS|Windows|Linux;
  Electron)` (`src/main/userAgent.ts`): main-process fetches through `panelFetch`/`panelHeaders`, ffmpeg and
  ffprobe through `-user_agent`, and the window's streams and panel-hosted artwork through the session's
  `onBeforeSendHeaders` hook (`setRequestHeaders` in `src/main/index.ts`, which also follows redirects to a
  stream host). Node's default "node" and ffmpeg's "Lavf" read as bots to a panel's firewall. Never imitate
  another player or a browser; TMDB, the sports feed and the update check keep their own.
- **No parallel panel calls.** A `Promise.all` over panel endpoints still leaves through the gate one at
  a time, and only one panel request is in flight at once. Streams themselves (video through hls.js,
  ffmpeg and ffprobe) are not panel API calls.
- **No repeats.** One login check per connect (`xtream.connect` reuses its answer for `status()`); a
  second submit while one runs is ignored. A login, the catalogue and the guide are never fetched twice
  in a row: reuse the answer just read. The catalogue is cached on disk (`src/main/catalog.ts`: channels
  6 h, films and series 12 h) and the guide every 3 hours (`src/main/xmltv.ts`); a failed guide is
  retried after 30 minutes, not sooner. Finishing setup reloads from that cache, never with a refresh.
- **Background work is rare and spread out.** No refresh on every launch, window focus or page change;
  the refresh button and an expired cache are the only reasons to read the catalogue again.
- **Browsing sends nothing.** Moving between pages, scrolling, hovering and reading cards ask the panel nothing
  after the catalogue is loaded: badges come from the catalogue (`audioVariant` on the name and category), never
  one `get_vod_info` per card (removed 2026-12-19: 116 lookups in 4 minutes of browsing, about one a second, is
  what a panel's firewall cuts). A series page asks `get_series_info` once and keeps it on disk; the live rail's
  now/next comes from the XMLTV guide only.
- **One copy per panel.** `npm run dev` uses its own profile (`Elembi IPTV (dev)`; `ELEMBI_SHARED_PROFILE=1` or
  `--user-data-dir` says otherwise), and every copy, dev, direct download or App Store (sandboxed, so its profile
  sits in its container), holds a loopback lock keyed on the panel account (`src/main/instanceLock.ts`): a second
  copy on the same panel brings the first forward and quits. A test build on the fake panel has another key.
- **Testing uses only the fake panel** (`tools/fake-panel.mjs` in elembi-mobile, port 8787, demo/demo)
  or the demo panel, in a build that reads no `.env` and uses its own `--user-data-dir`. Never call the
  user's real panel from scripts, tests, tools or loops, and never run a build that talks to it in an
  automated test.
- **Never contact the real panel outside the app, not even by hand.** No `curl`, `wget`, browser, script,
  `nc` or other tool against its host, and never ask the user to run one. The panel's firewall takes any
  client that is not a player for a bot, right password or not: two hand-run `curl` downloads of get.php
  and xmltv.php got the home IP locked for 24 hours on 2026-12-10. Real-panel data is read only by the
  Elembi apps themselves; checks against it are done in the app.
- **A change to any panel call** says in its report how many requests it sends and how far apart,
  checked against the fake panel's request log (a logging proxy in front of port 8787) before it ships.
