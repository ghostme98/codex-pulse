"""Regression tests using synthetic logs only. Run from CodexPulse with
python -m unittest discover -s tests
"""

import json
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from usage import UsageReader


NOW = datetime(2026, 1, 3, 16, 40)
MIDNIGHT = NOW.replace(hour=0, minute=0)
SESSION = "00000000-0000-4000-8000-000000000001"
CHILD = "00000000-0000-4000-8000-000000000002"


def event(when, kind, **payload):
    # The reader takes a local wall clock; Codex writes UTC timestamps.
    stamp = when.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
    return {"timestamp": stamp, "type": kind, "payload": payload}


def meta(sid=SESSION, **fields):
    return event(MIDNIGHT - timedelta(days=31), "session_meta", id=sid, **fields)


def tokens(when, cumulative=None, last=1):
    def usage(n):
        return dict(input_tokens=8*n, cached_input_tokens=6*n, output_tokens=2*n,
                    reasoning_output_tokens=n, total_tokens=10*n)

    info = {"last_token_usage": usage(last)}
    if cumulative is not None:
        info["total_token_usage"] = usage(cumulative)
    return event(when, "event_msg", type="token_count", info=info)


def write(path, *rows, append=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a" if append else "w", encoding="utf-8") as out:
        for row in rows:
            out.write(json.dumps(row, separators=(",", ":")) + "\n")


class UsageTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        home = Path(temp.name)
        name = f"rollout-2025-12-03T00-00-00-{SESSION}.jsonl"
        self.log = home / "sessions" / "2025" / "12" / "03" / name
        self.archive = home / "archived_sessions" / name
        self.reader = UsageReader(home)

    def periods(self):
        return self.reader.report(NOW)["periods"]

    def check_counts(self, row, units, calls, sessions):
        expected = dict(total=10*units, input=8*units, cached=6*units,
                        output=2*units, reasoning=units, sessions=sessions, calls=calls)
        self.assertEqual({k: row[k] for k in expected}, expected)

    def test_empty_home(self):
        periods = self.periods()
        for days in (1, 3, 7, 30):
            period = periods[str(days)]
            self.check_counts(period["summary"], 0, 0, 0)
            self.assertEqual(len(period["hours"]), days * 24)

    def test_local_calendar_windows_include_today_and_preserve_prior_baseline(self):
        ages = (30, 29, 7, 6, 3, 2, 1, 0)
        rows = [tokens(MIDNIGHT - timedelta(days=d) + timedelta(minutes=1), i)
                for i, d in enumerate(ages, 1)]
        write(self.log, meta(), *rows)
        periods = self.periods()
        for days in (1, 3, 7, 30):
            period = periods[str(days)]
            count = sum(age < days for age in ages)
            self.check_counts(period["summary"], count, count, 1)
            start = MIDNIGHT - timedelta(days=days-1)
            times = [start + timedelta(hours=h) for h in range(days * 24)]
            self.assertEqual([(r["date"], r["hour"]) for r in period["hours"]],
                             [(t.date().isoformat(), t.hour) for t in times])
            self.assertEqual(sum(r["total"] for r in period["hours"]), 10 * count)
        self.check_counts(periods["1"]["hours"][0], 1, 1, 1)

    def test_repeated_snapshot_and_delta_across_midnight(self):
        write(self.log, meta(), tokens(MIDNIGHT - timedelta(seconds=1), 3, 3),
              tokens(MIDNIGHT, 3, 3), tokens(MIDNIGHT + timedelta(seconds=2), 5, 2),
              tokens(NOW - timedelta(minutes=1), 6))
        periods = self.periods()
        self.check_counts(periods["1"]["summary"], 3, 2, 1)
        self.check_counts(periods["1"]["hours"][0], 2, 1, 1)
        self.check_counts(periods["3"]["summary"], 6, 3, 1)

    def test_archived_last_usage_only_and_duplicate_session(self):
        rows = [meta(), tokens(MIDNIGHT, last=2), tokens(MIDNIGHT + timedelta(hours=1))]
        write(self.archive, *rows)
        self.check_counts(self.periods()["1"]["summary"], 3, 2, 1)
        write(self.log, *rows)
        self.check_counts(self.periods()["1"]["summary"], 3, 2, 1)

    def test_child_inherited_totals_are_a_baseline_not_new_usage(self):
        write(self.log, meta(), tokens(MIDNIGHT, 4, 4))
        child = self.log.with_name(self.log.name.replace(SESSION, CHILD))
        write(child, meta(CHILD, parent_thread_id=SESSION, subagent_history_start_ordinal=3),
              meta(), tokens(MIDNIGHT + timedelta(minutes=1), 4, 4),
              event(MIDNIGHT + timedelta(minutes=2), "turn_context", model="example"),
              tokens(MIDNIGHT + timedelta(minutes=3), 6, 2))
        self.check_counts(self.periods()["1"]["summary"], 6, 2, 2)

    def test_append_then_truncate_and_rewrite(self):
        write(self.log, meta(), tokens(MIDNIGHT, 1))
        self.check_counts(self.periods()["1"]["summary"], 1, 1, 1)
        write(self.log, tokens(MIDNIGHT + timedelta(minutes=5), 4, 3), append=True)
        self.check_counts(self.periods()["1"]["summary"], 4, 2, 1)
        write(self.log, meta(), tokens(MIDNIGHT, 2, 2))
        self.check_counts(self.periods()["1"]["summary"], 2, 1, 1)

    def test_partial_last_line_and_unterminated_archive(self):
        write(self.log, meta(), tokens(MIDNIGHT, 1))
        row = json.dumps(tokens(NOW, 3)).encode()
        with self.log.open("ab") as out:
            out.write(row[:-8])
        self.check_counts(self.periods()["1"]["summary"], 1, 1, 1)
        with self.log.open("ab") as out:
            out.write(row[-8:])
        self.check_counts(self.periods()["1"]["summary"], 3, 2, 1)
        with self.log.open("ab") as out:
            out.write(b"\n")
        self.check_counts(self.periods()["1"]["summary"], 3, 2, 1)

    def test_model_change_counter_reset_and_future_records(self):
        write(self.log, meta(), event(MIDNIGHT, "turn_context", model="alpha"),
              tokens(MIDNIGHT, 7, 7), event(MIDNIGHT, "turn_context", model="beta"),
              tokens(MIDNIGHT, 1), tokens(NOW + timedelta(seconds=1), 3))
        period = self.periods()["1"]
        self.check_counts(period["summary"], 8, 2, 1)
        self.assertEqual([(m["model"], m["total"]) for m in period["models"]],
                         [("alpha", 70), ("beta", 10)])


if __name__ == "__main__":
    unittest.main()
