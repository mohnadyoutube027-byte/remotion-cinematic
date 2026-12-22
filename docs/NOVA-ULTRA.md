# NOVA VIDEO STUDIO ULTRA
Isolated development branch based on nova-video-studio. Existing production entrypoint and workflows are unchanged.

## Run the two visual prototypes
```sh
npm ci
npm run check
npx remotion studio src/nova-ultra/index.tsx
npx remotion render src/nova-ultra/index.tsx NovaStickman out/nova-stickman.mp4 --concurrency=1
npx remotion render src/nova-ultra/index.tsx NovaNour out/nova-nour.mp4 --concurrency=1
```
These are silent 15-second 1080x1920 samples by default. To use narration, place a licensed or original MP3/WAV in public, set voiceFile in a props JSON and specify scene start/end times that match the actual audio. The scenes must be contiguous from zero. Pass --props=your-props.json. No word-level alignment is implemented yet.

## Adapter status
- Cinema: existing original composition via src/index.ts.
- Stickman / Nour: new SVG prototypes, not full implementations of the uploaded Nour skill.
- Chalk: requires the original mk-tabasheer-motion Python engine and its dependency/font licensing review. Do not redistribute bundled fonts without checking permissions.
- Documentary: requires sourced research, a scene map, licensed assets, and geographic data. The uploaded skill provides instructions rather than an executable renderer.
- 3D: requires a rigged Blender or Three.js scene; optional image-to-video providers require separately configured credentials and explicit spending consent.
- Motion and Reels: require dedicated compositions and export/publishing adapters.

## Unified pipeline
Research (when needed) -> script -> storyboard -> audio -> actual word timestamps -> visual assets -> rendering -> ffprobe QA -> export. No automatic publishing or paid API calls are implemented. Catalog planning is not job execution.
Local processing is default; paid providers must be explicitly enabled per job. Keep keys in secrets, never in props or logs. Keep existing Nova VPN and Rashad video projects unchanged.
