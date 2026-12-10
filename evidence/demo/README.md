# Demo captures

## Tranche 3

| File | Length | Contents |
|------|--------|----------|
| **[t3-demo.mp4](./t3-demo.mp4)** | 2:51 | **T3 submission cut**, 1920x1080, narrated. Beat 1: `policywright@1.0.0` from npm (CLI help, MCP server listing its four tools), docs site. Beat 2: SEP-41 subscription recorded, synthesized and dry-run with the published package. Beat 3: testnet enforcement proof. Beat 4: the D3.4 mainnet run from its captures and stellar.expert. Beat 5: CI, threat model, release, npm, Stellar Docs PR, banner. |
| [t3-narration.txt](./t3-narration.txt) | — | Narration text, taken from the SAY blocks of [docs/demo-script-t3.md](../../docs/demo-script-t3.md). |

How it was made (2026-12-10): terminal panels show output captured that day,
from the published package in an empty directory (beats 1–2) or from committed
captures (beats 3–4, file names on screen). Browser panels are headless-Chrome
screenshots of the live pages. Narration is edge-tts `en-US-GuyNeural`. Frames
and audio were joined with ffmpeg. The mainnet beat replays the captured
terminal output of the run; it is not a live screen recording of it.

## Tranche 2

Narrated submission videos (audio = edge-tts `en-US-GuyNeural` from `narration-script.txt`).

| File | Length | Contents |
|------|--------|----------|
| **[t2-demo-complete-with-audio.mp4](./t2-demo-complete-with-audio.mp4)** | ~2:33 | **Primary submission cut.** Auto-advancing beat deck (D2.0–D2.5) with full narration: cold open, skill/MCP, simulate ± args, compose+generate, install+verify, Freighter honest blocker, evidence, end card. |
| [t2-demo-live-cli-docs-with-audio.mp4](./t2-demo-live-cli-docs-with-audio.mp4) | ~4:00 | Live Chrome + terminal B-roll (docs site, synth/simulate/verify CLI, wallet Freighter status) with narration. |
| [t2-demo-beats-docs-cli-wallet.mp4](./t2-demo-beats-docs-cli-wallet.mp4) | earlier | Silent partial capture (superseded by narrated cuts). |
| [player.html](./player.html) | — | Self-playing beat deck used for the primary cut. |
| [audio/](./audio/) | — | `narration.mp3`, per-beat clips, `narration-live.mp3`. |
| [narration-script.txt](./narration-script.txt) | — | Teleprompter / TTS source. |

Teleprompter: [docs/demo-script-t2.md](../../docs/demo-script-t2.md).

**Freighter:** preferred path attempted; unpacked extension page-bridge remained BLOCKED-honest — see [../freighter/SESSION-2026-09-17.md](../freighter/SESSION-2026-09-17.md). Local-signer verify is green on camera.
