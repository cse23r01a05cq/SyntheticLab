"""Configurable async LLM provider abstraction with explicit demo mode and retry handling."""

import asyncio
import json
import logging
import re
from dataclasses import dataclass
from typing import Any

import httpx

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)

AI_SIMULATION_DISCLAIMER = (
    "AI-Simulated Output: Generated synthetically for exploratory product research. "
    "Does not represent real human customer feedback or market demand."
)


class LLMServiceError(Exception):
    """Raised when a configured live LLM provider fails after retries."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass(frozen=True)
class LLMResult:
    """Result returned by LLMProvider.generate_text / generate_json."""

    content: str
    parsed_json: dict[str, Any] | list[Any] | None
    is_simulated: bool
    generation_mode: str
    model_used: str


def extract_json_payload(raw_text: str) -> dict[str, Any] | list[Any]:
    """Extract a JSON object or array from raw LLM text, stripping markdown code fences."""
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", cleaned, re.IGNORECASE)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        # Attempt to locate the outermost JSON object or array
        obj_start = cleaned.find("{")
        obj_end = cleaned.rfind("}")
        arr_start = cleaned.find("[")
        arr_end = cleaned.rfind("]")

        candidates: list[str] = []
        if obj_start != -1 and obj_end > obj_start:
            candidates.append(cleaned[obj_start : obj_end + 1])
        if arr_start != -1 and arr_end > arr_start:
            candidates.append(cleaned[arr_start : arr_end + 1])

        for candidate in candidates:
            try:
                return json.loads(candidate)
            except json.JSONDecodeError:
                continue

        raise LLMServiceError("Model returned invalid JSON structure", status_code=502)


class LLMProvider:
    """Unified async client for OpenAI, Anthropic, Gemini, OpenAI-compatible, or Demo mode."""

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()

    @property
    def is_demo_mode(self) -> bool:
        return self.settings.is_demo_ai_mode

    @property
    def generation_mode(self) -> str:
        return "demo" if self.is_demo_mode else f"live:{self.settings.LLM_PROVIDER}"

    @property
    def model_used(self) -> str:
        return (
            "synthetic-demo-simulator"
            if self.is_demo_mode
            else self.settings.LLM_MODEL
        )

    async def generate_text(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float | None = None,
        json_mode: bool = False,
    ) -> LLMResult:
        """Send a prompt to the configured live LLM provider with retries and error handling."""
        if self.is_demo_mode:
            raise LLMServiceError(
                "LLMProvider.generate_text called while in demo mode; use domain demo generator.",
                status_code=500,
            )

        temp = self.settings.LLM_TEMPERATURE if temperature is None else temperature
        last_error: Exception | None = None

        for attempt in range(self.settings.LLM_MAX_RETRIES + 1):
            try:
                raw_text = await self._dispatch_request(
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    temperature=temp,
                    json_mode=json_mode,
                )
                parsed = extract_json_payload(raw_text) if json_mode else None
                return LLMResult(
                    content=raw_text,
                    parsed_json=parsed,
                    is_simulated=True,
                    generation_mode=self.generation_mode,
                    model_used=self.model_used,
                )
            except LLMServiceError as exc:
                last_error = exc
                if exc.status_code not in (429, 502, 503, 504) or attempt >= self.settings.LLM_MAX_RETRIES:
                    raise
            except httpx.TimeoutException as exc:
                last_error = LLMServiceError("LLM provider request timed out", status_code=504)
                if attempt >= self.settings.LLM_MAX_RETRIES:
                    raise last_error from exc
            except httpx.RequestError as exc:
                last_error = LLMServiceError(
                    f"Network error contacting LLM provider: {exc}", status_code=502
                )
                if attempt >= self.settings.LLM_MAX_RETRIES:
                    raise last_error from exc

            backoff = 0.8 * (2**attempt)
            logger.warning("Retrying LLM call in %.1fs after error: %s", backoff, last_error)
            await asyncio.sleep(backoff)

        raise LLMServiceError("LLM request failed after retries", status_code=502)

    async def _dispatch_request(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        json_mode: bool,
    ) -> str:
        provider = self.settings.LLM_PROVIDER
        if provider in ("openai", "openai_compatible"):
            return await self._call_openai_compatible(
                system_prompt, user_prompt, temperature, json_mode
            )
        if provider == "anthropic":
            return await self._call_anthropic(system_prompt, user_prompt, temperature)
        if provider == "gemini":
            return await self._call_gemini(system_prompt, user_prompt, temperature, json_mode)
        raise LLMServiceError(f"Unsupported LLM provider: {provider}", status_code=400)

    async def _call_openai_compatible(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        json_mode: bool,
    ) -> str:
        base_url = (self.settings.LLM_BASE_URL or "https://api.openai.com/v1").rstrip("/")
        url = f"{base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.settings.LLM_API_KEY}",
            "Content-Type": "application/json",
        }
        payload: dict[str, Any] = {
            "model": self.settings.LLM_MODEL,
            "temperature": temperature,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        async with httpx.AsyncClient(timeout=self.settings.LLM_TIMEOUT_SECONDS) as client:
            resp = await client.post(url, headers=headers, json=payload)

        self._raise_for_provider_status(resp)
        data = resp.json()
        try:
            return str(data["choices"][0]["message"]["content"])
        except (KeyError, IndexError, TypeError) as exc:
            raise LLMServiceError("Unexpected response structure from OpenAI-compatible API") from exc

    async def _call_anthropic(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
    ) -> str:
        base_url = (self.settings.LLM_BASE_URL or "https://api.anthropic.com").rstrip("/")
        url = f"{base_url}/v1/messages"
        headers = {
            "x-api-key": self.settings.LLM_API_KEY,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.settings.LLM_MODEL,
            "max_tokens": 3000,
            "temperature": temperature,
            "system": system_prompt,
            "messages": [{"role": "user", "content": user_prompt}],
        }

        async with httpx.AsyncClient(timeout=self.settings.LLM_TIMEOUT_SECONDS) as client:
            resp = await client.post(url, headers=headers, json=payload)

        self._raise_for_provider_status(resp)
        data = resp.json()
        try:
            blocks = data["content"]
            return "".join(block.get("text", "") for block in blocks if block.get("type") == "text")
        except (KeyError, TypeError) as exc:
            raise LLMServiceError("Unexpected response structure from Anthropic API") from exc

    async def _call_gemini(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        json_mode: bool,
    ) -> str:
        base_url = (
            self.settings.LLM_BASE_URL or "https://generativelanguage.googleapis.com/v1beta"
        ).rstrip("/")
        url = f"{base_url}/models/{self.settings.LLM_MODEL}:generateContent"
        params = {"key": self.settings.LLM_API_KEY}
        generation_config: dict[str, Any] = {"temperature": temperature}
        if json_mode:
            generation_config["responseMimeType"] = "application/json"

        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": generation_config,
        }

        async with httpx.AsyncClient(timeout=self.settings.LLM_TIMEOUT_SECONDS) as client:
            resp = await client.post(url, params=params, json=payload)

        self._raise_for_provider_status(resp)
        data = resp.json()
        try:
            parts = data["candidates"][0]["content"]["parts"]
            return "".join(part.get("text", "") for part in parts)
        except (KeyError, IndexError, TypeError) as exc:
            raise LLMServiceError("Unexpected response structure from Gemini API") from exc

    @staticmethod
    def _raise_for_provider_status(resp: httpx.Response) -> None:
        if resp.status_code == 429:
            raise LLMServiceError("LLM provider rate limit exceeded", status_code=429)
        if resp.status_code in (401, 403):
            raise LLMServiceError("LLM provider rejected API credentials", status_code=502)
        if resp.status_code >= 500:
            raise LLMServiceError(
                f"LLM provider server error ({resp.status_code})", status_code=502
            )
        if resp.status_code >= 400:
            raise LLMServiceError(
                f"LLM provider rejected request ({resp.status_code})", status_code=502
            )
