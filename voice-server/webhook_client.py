"""
Optional transcript / call-event relay for Ultrasense alert calls.
shortcut: logs locally when WEBHOOK_BASE_URL unset; wire a receiver when you need dashboards.
"""

import os
import asyncio
import json
import aiohttp
from loguru import logger

WEBHOOK_BASE_URL = os.environ.get("WEBHOOK_BASE_URL", "").rstrip("/")
WEBHOOK_PATH = os.environ.get("WEBHOOK_PATH", "/api/night-watch/voice-events")
WEBHOOK_TOKEN = os.environ.get("WEBHOOK_TOKEN", "")


class WebhookClient:
    """Batches transcript lines and POSTs them when a webhook base is configured."""

    def __init__(self, call_id: str, room: str, reason: str):
        self._call_id = call_id
        self._room = room
        self._reason = reason
        self._webhook_url = f"{WEBHOOK_BASE_URL}{WEBHOOK_PATH}" if WEBHOOK_BASE_URL else ""
        self._queue: asyncio.Queue[dict] = asyncio.Queue()
        self._session: aiohttp.ClientSession | None = None
        self._task: asyncio.Task | None = None
        self._timestamp_counter = 0

    async def start(self):
        self._session = aiohttp.ClientSession()
        self._task = asyncio.create_task(self._flush_loop())
        self._log_event("started")

    async def stop(self):
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        if self._session:
            await self._session.close()
        self._log_event("stopped")

    def add_transcript_line(self, speaker: str, text: str):
        if not text.strip():
            return
        self._timestamp_counter += 1
        self._queue.put_nowait({
            "text": text,
            "speaker": speaker,
            "timestamp": self._timestamp_counter * 1000,
        })

    async def send_call_ended(self):
        self._log_event("call_completed")
        await self._post({
            "call_id": self._call_id,
            "room": self._room,
            "reason": self._reason,
            "status": "completed",
            "completed": True,
        })

    async def send_call_failed(self, reason: str = "error"):
        self._log_event("call_failed", details=reason)
        await self._post({
            "call_id": self._call_id,
            "room": self._room,
            "reason": self._reason,
            "status": "failed",
            "details": reason,
        })

    async def _flush_loop(self):
        while True:
            await asyncio.sleep(0.5)
            lines = []
            while not self._queue.empty():
                try:
                    lines.append(self._queue.get_nowait())
                except asyncio.QueueEmpty:
                    break

            if lines:
                self._log_event("transcript_batch_flush", transcript_count=len(lines))
                await self._post({
                    "call_id": self._call_id,
                    "room": self._room,
                    "reason": self._reason,
                    "status": "in-progress",
                    "transcripts": [
                        {
                            "user": line["speaker"],
                            "text": line["text"],
                            "timestamp": line["timestamp"],
                        }
                        for line in lines
                    ],
                })

    async def _post(self, payload: dict):
        if not self._session or not self._webhook_url:
            return

        headers = {"Content-Type": "application/json"}
        if WEBHOOK_TOKEN:
            headers["Authorization"] = f"Bearer {WEBHOOK_TOKEN}"

        try:
            async with self._session.post(
                self._webhook_url,
                json=payload,
                headers=headers,
                timeout=aiohttp.ClientTimeout(total=10),
            ) as resp:
                if resp.status >= 400:
                    body = await resp.text()
                    logger.error(f"Webhook POST failed {resp.status}: {body}")
                else:
                    self._log_event("post_succeeded", status=resp.status)
        except Exception as e:
            logger.error(f"Webhook POST error: {e}")

    def _log_event(self, event: str, **details):
        logger.info(json.dumps({
            "component": "voice-webhook-client",
            "event": event,
            "call_id": self._call_id,
            "room": self._room,
            **details,
        }))
