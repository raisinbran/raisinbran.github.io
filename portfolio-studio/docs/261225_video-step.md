# Video step

Date: 2026-12-25. Part of pull request 11 in the [overhaul 4.0 plan](../../docs/overhaul-4.0/261224_overhaul-plan.md), section 3.1.

## What exists

- `scripts/fetch-ffmpeg.mjs` (`npm run ffmpeg`) downloads one pinned build into `vendor/ffmpeg/` and checks each file's SHA-256: `ffmpeg-static` b6.1.1 for Windows x64 and Linux x64, and `jellyfin-ffmpeg` 8.1.3-2 for Apple silicon. `npm test`, `package` and `make` run it, and packaging copies the folder to `resources/ffmpeg/` with its licence.
- `backend/video/encode.ts` probes a clip, makes the smaller copy (`optimizeVideo`) or keeps the picture (`stripVideo`), with Keep sound, progress and cancel.
- Import files in a project opens the import window for each video: `backend/video/clips.ts` (queue), `backend/video/handlers.ts` (calls and playback) and `frontend/media/ClipWindow.tsx`. The limits are in `shared/clips.ts`.
- Optimize in the Library opens the same window for a video already on the site, and replaces it in its place.
- The window's table compares the chosen file with both versions: size, resolution, bit rate, frame rate, format, sound and hidden data, and color when it changes. `probeVideo` reads every value from the finished files, never from the setting. Keep hidden data copies chosen kinds from the chosen file into every finished version without encoding again (`Clips.keep`). A file's color space is not shown.
- The website shows a sound button on a video whose sound was kept.

The plan named `ffmpeg-static` for all three. Its Apple silicon file (FFmpeg 6.0) is built with `--enable-nonfree`, which makes it unlawful to pass on, so it is not used.

## The smaller version

The owner decided on 2026-12-28 that a lower resolution or frame rate is never forced. Both are choices in the window, with 1280 px on the long side and 30 frames a second as the start (`shared/sizes.ts`). CRF 23 and preset `slow` are fixed in `VIDEO_SETTINGS`. The peak is 2.5 Mbit/s at 1280 × 720 and 30 frames, and grows in proportion with a larger or faster picture, so that a choice of more detail is not taken back by the limit.

## Not confirmed

HDR clips are refused. Converting their colors needs a real phone clip to test.

## Not done yet

- A video that keeps its sound and is then removed from every project loses the mark, so adding it again from the Library shows no sound button. Optimize brings it back once a project uses the video.

## No installers from GitHub

The GPL asks for the complete source of everything built into these programs: FFmpeg, x264, the other libraries and the build scripts. None of the three downloads comes with that as one set, so no workflow uploads an installer or creates a release. Both still check that the installers build. `npm run make` on your own computer works as before.

To hand out installers again, either ship the complete source of all three builds with them, or build a small ffmpeg (FFmpeg and x264 only) in CI, whose source is two archives and the build script.
