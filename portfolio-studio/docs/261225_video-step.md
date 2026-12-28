# Video step: encoder

Date: 2026-12-25. Part of pull request 11 in the [overhaul 4.0 plan](../../docs/overhaul-4.0/261224_overhaul-plan.md), section 3.1.

## What exists

- `scripts/fetch-ffmpeg.mjs` (`npm run ffmpeg`) downloads one pinned build into `vendor/ffmpeg/` and checks each file's SHA-256: `ffmpeg-static` b6.1.1 for Windows x64 and Linux x64, and `jellyfin-ffmpeg` 8.1.3-2 for Apple silicon. `npm test`, `package` and `make` run it, and packaging copies the folder to `resources/ffmpeg/` with its licence.
- `backend/video/encode.ts` probes a clip, makes the smaller copy (`optimizeVideo`) or keeps the picture (`stripVideo`), with Keep sound, progress and cancel. Nothing in the app calls it yet.

The plan named `ffmpeg-static` for all three. Its Apple silicon file (FFmpeg 6.0) is built with `--enable-nonfree`, which makes it unlawful to pass on, so it is not used.

## Not confirmed

The picture setting is the plan's recommendation for decision 13: long side at most 1280 px, at most 30 frames a second, CRF 23, preset `slow`, peak 2.5 Mbit/s. `VIDEO_SETTINGS` is the one place to change it.

HDR clips are refused. Converting their colors needs a real phone clip to test.

## Not wired up yet

The Projects screen is merged, so these can follow: the import window, `.mov` import, size and length limits, a queue for more than one clip, stopping ffmpeg when Studio closes, the site's sound button, playback inside Studio, the manual, the glossary and the About text.

## Releases are off

The GPL asks for the complete source of everything built into these programs: FFmpeg, x264, the other libraries and the build scripts. None of the three downloads comes with that as one set, so the release workflow stops before it creates a release. Building installers still works (`npm run make`, or running the workflow by hand).

To turn releases back on, either attach the complete source of all three builds, or build a small ffmpeg (FFmpeg and x264 only) in CI, whose source is two archives and the build script.

Installers that CI keeps as run artifacts carry the same programs, and this block does not cover them.
