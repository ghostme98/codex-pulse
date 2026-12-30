"""Check API-equivalent USD estimates against synthetic Codex records."""

import json
import tempfile
import unittest
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

from usage import UsageReader


ASTRA = "gpt-6.3-astra"
OTHER = "example-internal"
MIDNIGHT = datetime(2026, 1, 3)


def request(hour, model, inputs, outputs, *, cached=0, writes=0, reasoning=0):
    counts = dict(input_tokens=inputs, cached_input_tokens=cached,
                  cache_write_input_tokens=writes, output_tokens=outputs,
                  reasoning_output_tokens=reasoning, total_tokens=inputs + outputs)
    return hour, model, counts


def periods(*requests):
    # Emit a single session with cumulative counters spanning multiple turns.
    with tempfile.TemporaryDirectory() as directory:
        home = Path(directory)
        log = home / "sessions" / "rollout-pricing.jsonl"
        log.parent.mkdir()
        total = Counter()
        with log.open("w", encoding="utf-8") as stream:
            def emit(hour, kind, **fields):
                time = (MIDNIGHT + timedelta(hours=hour)).astimezone(timezone.utc)
                record = dict(timestamp=time.isoformat(), type=kind, payload=fields)
                stream.write(json.dumps(record) + "\n")

            emit(-24, "session_meta", id="pricing")
            for hour, model, latest in requests:
                emit(hour, "turn_context", model=model)
                total.update(latest)
                emit(hour, "event_msg", type="token_count",
                     info=dict(last_token_usage=latest, total_token_usage=dict(total)))
        return UsageReader(home).report(MIDNIGHT + timedelta(hours=12))["periods"]


class PricingTests(unittest.TestCase):
    def check(self, row, usd, unpriced=0):
        self.assertEqual(row["unpriced"], unpriced)
        if usd is None:
            self.assertIsNone(row["usd"])
        else:
            self.assertAlmostEqual(row["usd"], usd, places=10)

    def test_long_rate_applies_per_request_to_all_categories(self):
        today = periods(
            request(1, ASTRA, 272000, 2000, cached=200000, writes=22000, reasoning=500),
            request(2, ASTRA, 272001, 2000, cached=210000, writes=22000, reasoning=1000),
            request(3, ASTRA, 100, 20, cached=50, writes=5, reasoning=2),
        )["1"]
        # The first request has 50,000 plain inputs. The next has 40,001.
        # Both have 2,000 outputs including reasoning. The third reverts to short.
        self.check(today["hours"][1], 0.78)
        self.check(today["hours"][2], 1.368016)
        self.check(today["hours"][3], 0.00123)
        self.check(today["summary"], 2.149246)
        self.check(today["models"][0], 2.149246)

    def test_unpriced_models_keep_tokens_without_fabricating_a_price(self):
        report = periods(
            request(-1, ASTRA, 100000, 1000, cached=50000),
            request(0, OTHER, 400, 30, cached=200, reasoning=10),
        )
        today = report["1"]
        self.check(today["summary"], None, 430)
        self.check(today["hours"][0], None, 430)
        self.check(today["hours"][1], 0)
        for n in ("3", "7", "30"):
            with self.subTest(days=n):
                window = report[n]
                models = {m["model"]: m for m in window["models"]}
                self.check(window["summary"], 0.46, 430)
                self.assertEqual(window["summary"]["total"], 101430)
                self.check(models[ASTRA], 0.46)
                self.check(models[OTHER], None, 430)
                self.check(window["days"][-2], 0.46)
                self.check(window["days"][-1], None, 430)

    def test_subcent_costs_survive_aggregation_and_empty_buckets_are_zero(self):
        today = periods(request(0, ASTRA, 1, 0, cached=1),
                        request(1, ASTRA, 1, 0, cached=1))["1"]
        self.check(today["hours"][0], 0.0000004)
        self.check(today["days"][0], 0.0000008)
        self.check(today["summary"], 0.0000008)
        self.check(periods()["1"]["summary"], 0)


if __name__ == "__main__":
    unittest.main()
