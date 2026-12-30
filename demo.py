"""Preview the dashboard with generated sessions, without reading real logs."""

import json
import os
import random
import sys
import tempfile
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path

from app import main


def generate(folder, today):
    rng = random.Random(416)
    hours = [2, 1, 0, 0, 0, 1, 1, 2, 5, 9, 16, 12,
             5, 6, 10, 14, 8, 6, 4, 7, 13, 11, 7, 3]
    for age, sessions in enumerate([7, 12, 6, 9, 5, 8, 4, 5, 7, 9, 4, 5, 6, 4]):
        day = today - timedelta(days=age)
        for index in range(sessions):
            sid = f"demo-{age}-{index}"
            clock = day.isoformat() + "T00:00:00"
            model = rng.choice(["gpt-5.4", "gpt-5.4-mini", "gpt-5.3-codex"])
            records = [
                dict(timestamp=clock, type="session_meta", payload=dict(id=sid)),
                dict(timestamp=clock, type="turn_context", payload=dict(model=model)),
            ]
            total = Counter()
            times = sorted(rng.choices(range(24), weights=hours, k=rng.randint(12, 24)))
            stamps = sorted(f"{day}T{h:02}:{rng.randrange(60):02}:00" for h in times)
            for stamp in stamps:
                inputs = rng.randrange(12000, 64000)
                outputs = rng.randrange(200, 1700)
                total.update(input_tokens=inputs, output_tokens=outputs,
                             cached_input_tokens=int(inputs * rng.uniform(.65, .98)),
                             reasoning_output_tokens=rng.randrange(outputs),
                             total_tokens=inputs + outputs)
                fields = dict(type="token_count", info=dict(total_token_usage=dict(total)))
                records.append(dict(timestamp=stamp, type="event_msg", payload=fields))
            (folder / f"{sid}.jsonl").write_text(
                "".join(json.dumps(row) + "\n" for row in records), encoding="utf-8")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="codex-pulse-demo-") as home:
        sessions = Path(home) / "sessions"
        sessions.mkdir()
        generate(sessions, datetime.now().date())
        os.environ["CODEX_HOME"] = home
        # Use a separate port even if the normal dashboard is already running.
        sys.argv[1:1] = ["--port", "0"]
        main()
