# Third-party notices

Elembi IPTV ships with, or uses, the software and services below. Each keeps
its own licence; this file says where to find it.

## FFmpeg

The macOS and Windows packages carry FFmpeg's `ffmpeg` and `ffprobe`, which
the app starts as separate programs to read and repackage streams. They are
not linked into the app.

FFmpeg is licensed under the GNU Lesser General Public License. The builds
shipped here are configured without any GPL or non-free component, and the
licence text travels with them, in the package's `ffmpeg` folder as `LICENSE`.

| Package | Build | Licence | Source |
|---|---|---|---|
| macOS (arm64, x64) | FFmpeg 8.1.3, compiled by [`scripts/build-ffmpeg-macos.sh`](scripts/build-ffmpeg-macos.sh) with `--disable-gpl --disable-nonfree` | LGPL 2.1 or later | <https://ffmpeg.org/releases/ffmpeg-8.1.3.tar.xz> |
| Windows (x64) | FFmpeg 8.1, the `win64-lgpl-shared` build from [BtbN/FFmpeg-Builds](https://github.com/BtbN/FFmpeg-Builds), fetched by [`scripts/prepare-ffmpeg.mjs`](scripts/prepare-ffmpeg.mjs) | LGPL 3 | <https://github.com/BtbN/FFmpeg-Builds> |

The Linux packages carry no FFmpeg; they depend on the distribution's.

Because FFmpeg runs as its own program, it can be replaced with another build
by swapping the two files in the package's `ffmpeg` folder.

## Electron and Chromium

The app runs on [Electron](https://github.com/electron/electron) (MIT
licence), which includes Chromium and its dependencies. Their licences ship in
every package as `LICENSE.electron.txt` and `LICENSES.chromium.html`.

## Services

- **TMDB.** This product uses the TMDB API but is not endorsed or certified
  by TMDB. Film and series information and artwork come from
  [The Movie Database](https://www.themoviedb.org/).
- **TheSportsDB.** Team badges come from [TheSportsDB](https://www.thesportsdb.com/).

No programme, film or channel is provided by Elembi IPTV. Everything played
comes from the subscription the viewer enters.
