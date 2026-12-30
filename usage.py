"""Local Codex usage. Only counters, timestamps and model names reach the UI."""
from __future__ import annotations

import json
import os
import re
import threading
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import NamedTuple

from pricing import LONG_LIMIT, NANO, Rates, estimate, rates


class Counts(NamedTuple):
    total: int
    input: int
    cached: int
    output: int
    reasoning: int
    written: int = 0


ZERO = Counts(0, 0, 0, 0, 0)
RANGES = (1, 3, 7, 30)
UNKNOWN = "未知模型"
RECORD = re.compile(rb'"type"\s*:\s*"(event_msg|turn_context|session_meta)"')


def counts(raw):
    if not isinstance(raw, dict) or not raw:
        return None
    inp = int(raw.get("input_tokens") or 0)
    out = int(raw.get("output_tokens") or 0)
    return Counts(int(raw.get("total_tokens", inp + out)), inp,
                  int(raw.get("cached_input_tokens") or 0), out,
                  int(raw.get("reasoning_output_tokens") or 0),
                  int(raw.get("cache_write_input_tokens") or 0))


def local_time(timestamp):
    dt = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
    return dt.astimezone().replace(tzinfo=None) if dt.tzinfo else dt


@dataclass
class Log:
    identity: tuple
    size: int = 0
    modified: int = 0
    offset: int = 0
    ordinal: int = 0
    session: str = ""
    model: str = UNKNOWN
    history: int = 0
    fork_time: datetime | None = None
    previous: Counts = ZERO
    events: list = field(default_factory=list)
    errors: int = 0
    tail_length: int = 0
    tail_check: int = 0
    unterminated: bool = False

    def consume(self, line):
        # Do not deserialize prompts, messages, tool results or embedded images.
        head = line[:384]
        match = RECORD.search(head)
        if not match or (match[1] == b"event_msg" and b'"token_count"' not in head):
            return
        record = json.loads(line)
        if not isinstance(record, dict):
            return
        kind = record.get("type")
        payload = record.get("payload")
        if not isinstance(payload, dict):
            return
        if kind == "session_meta" and not self.session:
            # A fork can also contain its parent's session_meta further down.
            self.session = str(payload.get("id") or payload.get("session_id") or "")
            self.history = int(payload.get("subagent_history_start_ordinal") or 0)
            if payload.get("forked_from_id") and payload.get("timestamp"):
                self.fork_time = local_time(payload["timestamp"])
        elif kind == "turn_context":
            name = payload.get("model")
            if isinstance(name, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_./:-]{0,99}", name):
                self.model = name
        elif kind == "event_msg" and payload.get("type") == "token_count":
            info = payload.get("info")
            if not isinstance(info, dict):
                return
            when = local_time(record["timestamp"])
            total = counts(info.get("total_token_usage"))
            last = counts(info.get("last_token_usage"))
            if total is not None:
                if total.total == self.previous.total:
                    return
                if total.total < self.previous.total:
                    # Runtime counters can restart after a reset.
                    delta = last or total
                else:
                    delta = Counts(*(a - b for a, b in zip(total, self.previous)))
                self.previous = total
            elif last is not None:
                delta = last
                self.previous = Counts(*(a + b for a, b in zip(self.previous, last)))
            else:
                return
            # Inherited history sets the baseline only. Its timestamps may have
            # been rewritten at the time the child thread was created.
            if self.ordinal < self.history or (self.fork_time and when < self.fork_time):
                return
            if delta.total > 0:
                self.events.append((when, self.model, delta, estimate(self.model, delta)))

    def read(self, path, st):
        with path.open("rb", buffering=256 * 1024) as stream:
            if self.offset:
                stream.seek(self.offset - self.tail_length)
                if hash(stream.read(self.tail_length)) != self.tail_check or self.unterminated:
                    # A replacement can be longer than the previous file.
                    self.__init__(self.identity)
                    stream.seek(0)
            while self.offset < st.st_size:
                line = stream.readline(st.st_size - self.offset)
                if not line:
                    break
                self.unterminated = not line.endswith(b"\n")
                try:
                    self.consume(line)
                except (ValueError, KeyError, TypeError, OverflowError, AttributeError, RecursionError):
                    if self.unterminated:
                        break  # A writer still owns this record. Wait for the next append.
                    self.errors += 1
                self.offset += len(line)
                self.tail_length = min(96, len(line))
                self.tail_check = hash(line[-self.tail_length:])
                self.ordinal += 1
            self.size, self.modified = st.st_size, st.st_mtime_ns


class Bucket:
    def __init__(self):
        self.values = [0] * len(ZERO)
        self.sessions = set()
        self.calls = 0
        self.charges = [0] * len(Rates._fields)
        self.unpriced = 0
        self.long_calls = 0

    def add(self, session, delta, charges):
        for i, value in enumerate(delta):
            self.values[i] += value
        self.sessions.add(session)
        self.calls += 1
        if charges is None:
            self.unpriced += delta.total
        else:
            self.long_calls += int(delta.input > LONG_LIMIT)
            for i, cost in enumerate(charges):
                self.charges[i] += cost

    def as_dict(self, breakdown=False):
        usd = None if self.unpriced and self.unpriced == self.values[0] else sum(self.charges) / NANO
        row = dict(zip(Counts._fields, self.values), sessions=len(self.sessions), calls=self.calls,
                   usd=usd, unpriced=self.unpriced)
        if breakdown:
            row["charges"] = {k: n / NANO for k, n in zip(Rates._fields, self.charges)}
            row["longCalls"] = self.long_calls
        return row


def period(events, today, length):
    start = today - timedelta(days=length - 1)
    previous_start = start - timedelta(days=length)
    previous = 0
    summary = Bucket()
    models, hours, days, quarters = {}, {}, {}, {}
    for when, session, model, delta, charges in events:
        date = when.date()
        if date > today:
            continue
        if date < start:
            if date >= previous_start:
                previous += delta.total
            continue
        idx = (date - start).days * 24 + when.hour
        summary.add(session, delta, charges)
        for groups, key in ((models, model), (hours, idx), (days, date)):
            if key not in groups:
                groups[key] = Bucket()
            groups[key].add(session, delta, charges)
        if length == 1:
            quarter = when.hour * 4 + when.minute // 15
            if quarter not in quarters:
                quarters[quarter] = Bucket()
            quarters[quarter].add(session, delta, charges)
    empty = Bucket()
    result = {
        "start": str(start), "end": str(today), "summary": summary.as_dict(breakdown=True),
        "previous": previous, "activeDays": len(days),
        "models": [dict(data.as_dict(breakdown=True), model=name, rates=rates(name),
                        longRates=rates(name, True) if data.long_calls else None) for name, data in
                   sorted(models.items(), key=lambda item: -item[1].values[0])],
        "hours": [dict(hours.get(i, empty).as_dict(), date=str(start + timedelta(days=i // 24)), hour=i % 24)
                  for i in range(length * 24)],
        "days": [dict(days.get(date, empty).as_dict(), date=str(date))
                 for date in (start + timedelta(days=i) for i in range(length))],
    }
    if length == 1:
        result["quarters"] = [dict(quarters.get(i, empty).as_dict(), date=str(today),
                                   hour=i // 4, minute=(i % 4) * 15) for i in range(96)]
    return result


class UsageReader:
    def __init__(self, home: Path):
        self.home = home
        self.logs = {}
        self.lock = threading.Lock()

    def scan(self, oldest):
        updated = {}
        errors = 0
        sessions = {}
        def unreadable(exc):
            nonlocal errors
            if not isinstance(exc, FileNotFoundError):
                errors += 1
        for name in ("sessions", "archived_sessions"):
            root = self.home / name
            for folder, _, files in os.walk(root, onerror=unreadable):
                for filename in files:
                    if not filename.endswith(".jsonl"):
                        continue
                    path = Path(folder) / filename
                    try:
                        st = path.stat()
                        if datetime.fromtimestamp(st.st_mtime).date() < oldest:
                            continue
                        identity = st.st_dev, st.st_ino
                        log = self.logs.get(path)
                        if (not log or log.identity != identity or st.st_size < log.size
                                or (st.st_size == log.size and st.st_mtime_ns != log.modified)):
                            log = Log(identity)
                        if st.st_size != log.size:
                            log.read(path, st)
                    except OSError:
                        errors += 1
                        continue
                    updated[path] = log
                    errors += log.errors
                    sid = log.session or filename
                    if sid not in sessions or len(log.events) > len(sessions[sid].events):
                        sessions[sid] = log
        self.logs = updated
        return sessions, errors

    def report(self, now=None, selected=None):
        with self.lock:
            now = now or datetime.now()
            if now.tzinfo:
                now = now.astimezone().replace(tzinfo=None)
            today = now.date()
            oldest = today - timedelta(days=59)
            if selected is not None and not date.min < selected <= today:
                raise ValueError("Date out of range")
            first = min(oldest, selected - timedelta(days=1)) if selected else oldest
            sessions, errors = self.scan(first)
            events = [(dt, sid, model, delta, cost) for sid, log in sessions.items()
                      for dt, model, delta, cost in log.events
                      if dt <= now and (dt.date() >= oldest or (selected and first <= dt.date() <= selected))]
            result = {
                "updated": now.isoformat(timespec="seconds"),
                "issues": errors,
                "periods": {str(n): period(events, today, n) for n in RANGES},
            }
            if selected is not None:
                result["selectedDay"] = (result["periods"]["1"] if selected == today
                                         else period(events, selected, 1))
            return result
