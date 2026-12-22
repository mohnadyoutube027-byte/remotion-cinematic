# NOVA VIDEO STUDIO ULTRA — production console (development)
From repository root: Node 22, npm ci, FFmpeg/ffprobe, espeak-ng, Arabic fonts. Start:
```sh
node scripts/nova-ultra-studio.mjs
# Open http://127.0.0.1:4177 on the same computer.
```
This is localhost only; not a public deployment. One job at a time; job history is in-memory, output files are retained on disk. Never expose this development server to the internet.
## CLI
```sh
node scripts/nova-ultra-produce.mjs --topic patience --lang en --seconds 30 --mode stickman --provider demo
node scripts/nova-ultra-produce.mjs --topic "الصبر" --lang ar --seconds 30 --mode nour --provider demo
node scripts/nova-ultra-produce.mjs --topic "مهارات التواصل" --lang ar --seconds 30 --mode stickman --provider local
```
Demo is fixed text about patience; local arbitrary ideas need a running Ollama service and installed model (default qwen2.5:7b, override NOVA_MODEL). Provide a text file (one sentence per line) via --script to bypass generation. Documentary requires a reviewed, sourced script; there is no automated research verification. For optional Gemini set GEMINI_API_KEY and NOVA_GEMINI_MODEL securely, then explicitly select --provider gemini. This may incur charges. No provider call occurs for the demo or supplied script. AI-generated script requires human editorial review before publication.
Voice: eSpeak NG is synthetic demo quality; use --voice piper with installed Piper and NOVA_PIPER_AR / NOVA_PIPER_EN model paths for alternative local voices. The runner times actual audio by scene, not individual words. It rejects unrealistic speech speed. 
## Mode setup and limitations
- Stickman and Nour: SVG animated prototypes, not exact reproductions of original skill.
- Cinema, documentary, motion and reels: editorial motion card prototypes; original product-demo and ComfyUI cinema pipelines remain available separately via scripts/nova-produce.mjs and src/index.ts.
- Chalk: extract the user's original mk-tabasheer-motion skill privately, install Pillow and numpy, set NOVA_TABASHEER_DIR to its root (containing scripts and assets). NOVA_CHALK_PALETTE defaults to navy. Native 720x1280 renderer is upscaled to 1080x1920. No source archive or font is redistributed.
- 3D: install Blender 4.x; set NOVA_BLENDER_BIN if it is not on PATH. Uses actual mesh primitives, animated transforms and camera; native 540x960 frames are upscaled and subtitles burned with FFmpeg/libass. This is a simple rig, not a polished character animation model. Blender adapter is not yet verified.
- External video/image providers and Metricool publishing are not wired to this new console. Existing ComfyUI remains in separate cinema flow. Nothing publishes automatically.
## Deliverables
Each job saves plan.json, timeline.json, captions.srt, voice.wav, final.mp4 and qa.json. QA checks H.264, AAC, 1080x1920, 30 fps and duration. A failed job is not marked completed. Use --plan-only to test planning without rendering. GitHub Actions smoke tests use fixed demo scripts, not paid AI. Keep production branches unchanged until tests pass.
