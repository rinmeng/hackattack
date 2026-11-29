"""Assert-based self-check for alert prompt helpers (no GPU)."""

from alert_llm import build_opening, build_system_prompt, parse_alert_params, trim_context


def main() -> None:
    opening = build_opening("kitchen", "a trip")
    assert "Alfred" in opening and "kitchen" in opening and "safe" in opening.lower()

    prompt = build_system_prompt("kitchen", "a trip")
    assert "Ultrasense" in prompt
    assert "Never say you are an AI" in prompt
    assert "1–3 short sentences" in prompt or "1-3 short sentences" in prompt

    ctx = parse_alert_params("", "")
    assert ctx["room"] == "the house"
    assert "motion" in ctx["reason"]

    msgs = [{"role": "system", "content": "s"}] + [
        {"role": "user" if i % 2 == 0 else "assistant", "content": str(i)} for i in range(30)
    ]
    trimmed = trim_context(msgs, max_turns=4)
    assert trimmed[0]["role"] == "system"
    assert len(trimmed) == 5  # system + 4 turns
    print("ok")


if __name__ == "__main__":
    main()
