# Ultrasense voice-server (speech-to-speech)

Alfred Financial Intelligence’s local stack, adapted for vacation-mode motion alerts:

**Twilio Media Stream → Distil-Whisper → Llama → Sesame CSM-1B → phone**

Same interruptible CSM voice as Alfred’s vendor calls — often more natural than Bland/Polly Gather because audio stays in one pipeline with barge-in.

## Requirements

**You need an NVIDIA GPU.** No GPU? Use `voice-relay/` (ConversationRelay) or `BLAND_AI_API_KEY` instead — those are the supported no-GPU paths.

- NVIDIA GPU (STT + vLLM + CSM)
- Docker + NVIDIA Container Toolkit
- Hugging Face token with access to gated Llama / CSM models
- Twilio account; Ultrasense app with `VOICE_WS_URL` pointing at this server

## Quick start

```bash
cp .env.example .env   # set HF_TOKEN
docker compose up --build
```

Expose port `8765` with TLS (ngrok, Caddy, Cloudflare Tunnel). In Ultrasense `.env.local`:

```bash
VOICE_WS_URL=wss://your-tunnel.example/   # or ws:// for local Twilio tester
TWILIO_ACCOUNT_SID=…
TWILIO_AUTH_TOKEN=…
TWILIO_FROM_NUMBER=…
NIGHT_WATCH_ALERT_PHONE=…
NEXT_PUBLIC_SITE_URL=https://your-app.example.com
```

When `VOICE_WS_URL` is set, vacation alerts connect Media Streams here (preferred over Bland and Gather). Query params / Stream parameters: `room`, `reason`.

## Call order in the Next.js app

1. **BLAND_AI_API_KEY** — cloud natural voice (no GPU)  
2. **VOICE_RELAY_WS_URL** — ConversationRelay + `voice-relay/` (no GPU)  
3. **HF_TOKEN + Gather** — turn-taking Polly  
4. **VOICE_WS_URL** — this Pipecat/CSM path (GPU)  
5. Static Polly readout

## Self-check (no GPU)

```bash
python3 -c "from alert_llm import build_opening, build_system_prompt; o=build_opening('kitchen','a trip'); assert 'Alfred' in o and 'kitchen' in o; assert 'safe' in build_system_prompt('kitchen','a trip').lower(); print('ok')"
```
