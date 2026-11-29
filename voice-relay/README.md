# Ultrasense voice-relay (no GPU)

Middle ground between robotic Gather+Polly and the GPU `voice-server/` stack:

**Twilio ConversationRelay** does speech-to-text and text-to-speech (ElevenLabs by default).  
This tiny Node process only runs Alfred’s LLM (Hugging Face or local keyword fallback).

Runs on a laptop, Fly, Railway, or Render — **CPU only**.

## Quick start

```bash
cd voice-relay
cp .env.example .env   # optional HF_TOKEN
npm install
npm start              # :8787
```

Expose with TLS (`ngrok http 8787`, Cloudflare Tunnel, etc.) then in the Ultrasense app:

```bash
VOICE_RELAY_WS_URL=wss://your-tunnel.example
TWILIO_ACCOUNT_SID=…
TWILIO_AUTH_TOKEN=…
TWILIO_FROM_NUMBER=…
NIGHT_WATCH_ALERT_PHONE=…
NEXT_PUBLIC_SITE_URL=https://your-app.example.com
```

## Call order (app)

1. **BLAND_AI_API_KEY** — zero infra, cloud natural voice  
2. **VOICE_RELAY_WS_URL** — this ConversationRelay path (no GPU)  
3. **HF_TOKEN + Gather** — turn-taking Polly  
4. **VOICE_WS_URL** — optional GPU Pipecat/CSM (`voice-server/`)  
5. Static Polly readout  

## Self-check

```bash
npm run selfcheck
```
