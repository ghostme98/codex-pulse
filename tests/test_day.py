"""Regression coverage for selected local dates. Uses only synthetic logs."""

import json
import os
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from usage import UsageReader


NOW = datetime(2026, 4, 9, 7, 31)
OLD = datetime(2026, 1, 1)
ASTRA = "gpt-6.3-astra"
OTHER = "gpt-5.4"


def write_session(home, name, calls):
    """Each call adds n units of 1,000 input (500 cached) and 200 output."""
    path = home / "sessions" / f"rollout-{name}.jsonl"
    path.parent.mkdir(exist_ok=True)
    total = 0

    def counts(n):
        return dict(input_tokens=n*1000, cached_input_tokens=n*500,
                    output_tokens=n*200, reasoning_output_tokens=n*50, total_tokens=n*1200)

    with path.open("w", encoding="utf-8") as stream:
        def emit(when, kind, **payload):
            stamp = when.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
            record = dict(timestamp=stamp, type=kind, payload=payload)
            stream.write(json.dumps(record) + "\n")

        emit(calls[0][0], "session_meta", id=name)
        for when, model, n in calls:
            emit(when, "turn_context", model=model)
            total += n
            emit(when, "event_msg", type="token_count",
                 info=dict(total_token_usage=counts(total), last_token_usage=counts(n)))
    # A real historical rollout can also have an old file modification time.
    modified = calls[-1][0].timestamp()
    os.utime(path, (modified, modified))


class SelectedDayTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        self.reader = UsageReader(self.home)

    def select(self, day):
        report = self.reader.report(now=NOW, selected=day)
        selected = report["selectedDay"]
        self.assertEqual((selected["start"], selected["end"]), (str(day), str(day)))
        self.assertEqual([r["hour"] for r in selected["hours"]], list(range(24)))
        self.assertEqual([(r["hour"], r["minute"]) for r in selected["quarters"]],
                         [(i // 4, (i % 4) * 15) for i in range(96)])
        for key in ("hours", "quarters"):
            self.assertEqual({r["date"] for r in selected[key]}, {str(day)})
            for field in ("total", "input", "cached", "output", "reasoning", "calls"):
                self.assertEqual(sum(r[field] for r in selected[key]), selected["summary"][field])
            self.assertAlmostEqual(sum(r["usd"] for r in selected[key]), selected["summary"]["usd"])
        return report

    def test_old_date_preserves_rollups_and_uses_full_local_day(self):
        write_session(self.home, "old", [
            (OLD - timedelta(seconds=1), ASTRA, 10),
            (OLD, ASTRA, 1),
            (OLD.replace(minute=14, second=59), ASTRA, 2),
            (OLD.replace(minute=15), ASTRA, 4),
            (OLD.replace(hour=23, minute=59, second=59), OTHER, 8),
            (OLD + timedelta(days=1), OTHER, 16),
        ])
        write_session(self.home, "live", [(NOW, ASTRA, 3)])
        normal = self.reader.report(now=NOW)["periods"]
        report = self.select(OLD.date())
        self.assertEqual(report["periods"], normal)
        self.assertEqual(report["periods"]["1"]["summary"]["total"], 3600)
        selected = report["selectedDay"]
        self.assertEqual(selected["previous"], 12000)
        self.assertEqual(selected["summary"]["sessions"], 1)
        self.assertEqual(selected["summary"]["calls"], 4)
        self.assertEqual(selected["summary"]["total"], 18000)
        self.assertEqual(selected["hours"][0]["total"], 8400)
        self.assertEqual(selected["hours"][23]["total"], 9600)
        quarters = selected["quarters"]
        self.assertEqual([quarters[i]["total"] for i in (0, 1, 95)], [3600, 4800, 9600])
        self.assertEqual(quarters[0]["sessions"], 1)
        self.assertEqual(quarters[0]["calls"], 2)
        self.assertAlmostEqual(quarters[95]["usd"], 8 * .004375)
        models = {row["model"]: row for row in selected["models"]}
        self.assertAlmostEqual(models[ASTRA]["usd"], 7 * .0122)
        self.assertAlmostEqual(models[OTHER]["usd"], 8 * .004375)
        self.assertAlmostEqual(selected["summary"]["usd"], 7 * .0122 + 8 * .004375)

    def test_today_excludes_future_usage_even_in_current_quarter(self):
        write_session(self.home, "live", [
            (NOW, ASTRA, 1),
            (NOW + timedelta(seconds=1), ASTRA, 2),
            (NOW + timedelta(hours=1), OTHER, 4),
            (NOW + timedelta(days=1), OTHER, 8),
        ])
        report = self.select(NOW.date())
        day = report["selectedDay"]
        self.assertEqual(day["summary"], report["periods"]["1"]["summary"])
        self.assertEqual(day["summary"]["total"], 1200)
        self.assertEqual(day["quarters"][30]["total"], 1200)

    def test_empty_selected_day_has_zero_filled_slots(self):
        write_session(self.home, "adjacent", [(NOW - timedelta(days=1), ASTRA, 1),
                                              (NOW, ASTRA, 2)])
        self.select(NOW.date())
        empty = self.select((NOW - timedelta(days=2)).date())["selectedDay"]
        self.assertEqual(empty["summary"]["total"], 0)
        self.assertFalse(empty["models"])
        self.assertFalse(any(r["total"] for r in empty["hours"] + empty["quarters"]))


if __name__ == "__main__":
    unittest.main()
