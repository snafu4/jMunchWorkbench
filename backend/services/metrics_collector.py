"""
Normalizes metrics from both run paths into a Metrics model.
"""
from models.run import Metrics


def collect_from_usage(usage: dict, elapsed_ms: float) -> Metrics:
    """Build base Metrics from Anthropic API usage dict."""
    return Metrics(
        input_tokens=usage.get("input_tokens", 0),
        output_tokens=usage.get("output_tokens", 0),
        total_tokens=usage.get("input_tokens", 0) + usage.get("output_tokens", 0),
        latency_ms=round(elapsed_ms, 1),
    )


def merge_jmri_meta(metrics: Metrics, meta_fields: list[dict]) -> Metrics:
    """
    Fold _meta fields collected from jCodeMunch/jDocMunch responses
    into a Metrics instance.

    meta_fields is a list of dicts, each being a _meta object from one
    tool response.  We accumulate tokens_saved and timing_ms.
    """
    tokens_saved = 0
    timing_ms = 0.0
    cost_avoided = 0.0

    for meta in meta_fields:
        tokens_saved += meta.get("tokens_saved", 0) or meta.get("total_tokens_saved", 0)
        timing_ms += meta.get("timing_ms", 0.0)
        # cost_avoided is a per-model dict; sum all model values into a scalar
        ca = meta.get("cost_avoided", 0.0)
        if isinstance(ca, dict):
            ca = sum(ca.values())
        cost_avoided += ca

    if tokens_saved:
        metrics.tokens_saved = tokens_saved
    if timing_ms:
        metrics.retrieval_timing_ms = round(timing_ms, 1)
    if cost_avoided:
        metrics.cost_avoided = round(cost_avoided, 6)

    return metrics
