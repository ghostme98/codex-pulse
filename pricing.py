"""API-equivalent Standard token prices. No network calls or account access.

Reference 2026-12-29: https://developers.openai.com/api/docs/pricing
https://developers.openai.com/api/docs/models/gpt-5.3-codex
"""
import re
from typing import NamedTuple


class Rates(NamedTuple):
    # USD per million tokens. A request's cache writes assume 30m retention.
    input: float
    cached: float
    write: float
    output: float


PRICES = {
    "gpt-6.3-astra": Rates(8, .40, 10, 40),
    "gpt-6.2-astra": Rates(8, .40, 10, 40),
    "gpt-6.2-sol": Rates(2, .10, 2.50, 10),
    "gpt-6.1-sol": Rates(2, .10, 2.50, 10),
    "gpt-6.1-terra": Rates(1, .05, 1.25, 5),
    "gpt-6-astra": Rates(10, 1, 12.50, 50),
    "gpt-6-sol": Rates(2, .20, 2.50, 10),
    "gpt-6-luna": Rates(.10, .01, .125, .50),
    "gpt-5.6-sol": Rates(5, .50, 6.25, 30),
    "gpt-5.6-terra": Rates(2, .20, 2.50, 12),
    "gpt-5.6-luna": Rates(.20, .02, .25, 1.20),
    "gpt-5.5": Rates(5, .50, 5, 30),
    "gpt-5.4": Rates(2.50, .25, 2.50, 15),
    "gpt-5.4-mini": Rates(.75, .075, .75, 4.50),
    "gpt-5.4-nano": Rates(.20, .02, .20, 1.25),
    "gpt-5.3-codex": Rates(1.75, .175, 1.75, 14),
    "gpt-5.2": Rates(1.75, .175, 1.75, 14),
    "gpt-5.1": Rates(1.25, .125, 1.25, 10),
}
FIXED = {"gpt-5.4-mini", "gpt-5.4-nano", "gpt-5.3-codex", "gpt-5.2", "gpt-5.1"}
LONG_LIMIT = 272_000
NANO = 1_000_000_000


def rates(model, long=False):
    name = re.sub(r"-\d{4}-\d{2}-\d{2}$", "", model)
    base = PRICES.get(name)
    if base is None or not long or name in FIXED:
        return base
    return Rates(base.input * 2, base.cached * 2, base.write * 2, base.output * 1.5)


def estimate(model, delta):
    """Return nanodollars by component for this increment, or None if unpriced."""
    rate = rates(model, delta.input > LONG_LIMIT)
    plain = delta.input - delta.cached - delta.written
    quantities = (plain, delta.cached, delta.written, delta.output)
    if rate is None or min(quantities) < 0 or delta.total != delta.input + delta.output:
        return None
    return tuple(n * round(price * 1000) for n, price in zip(quantities, rate))
