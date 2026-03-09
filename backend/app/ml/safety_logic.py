"""Rule-based safety grade, reasons, and recommendation from quality/ripeness + confidence."""
from typing import List, Tuple

from app.config import QUALITY_LABELS, RIPENESS_LABELS, SAFETY_LABELS, RECOMMENDATIONS


def apply_conservative_quality_ripeness(
    q_probs: List[float],
    r_probs: List[float],
) -> Tuple[str, float, int, str, float, int]:
    """
    Prefer model argmax; only override when there is strong evidence (e.g. high rotten/damaged prob).
    Reduces wrong predictions from over-aggressive rules.
    Returns (quality_label, q_conf, q_idx, ripeness_label, r_conf, r_idx).
    """
    q = [float(q_probs[i]) if i < len(q_probs) else 0.0 for i in range(3)]
    r = [float(r_probs[i]) if i < len(r_probs) else 0.0 for i in range(3)]
    fresh_p, damaged_p, rotten_p = q[0], q[1], q[2]
    argmax_q = int(max(range(3), key=lambda i: q[i]))

    # Quality: trust argmax unless strong evidence for worse class
    if rotten_p > 0.45:
        q_idx = 2
        q_conf = rotten_p
    elif rotten_p > 0.30 and fresh_p < 0.50:
        q_idx = 2 if rotten_p >= damaged_p else 1
        q_conf = q[q_idx]
    elif damaged_p > 0.50 and fresh_p < 0.45:
        q_idx = 1
        q_conf = damaged_p
    elif argmax_q == 1 and damaged_p > 0.40:
        q_idx = 1
        q_conf = damaged_p
    else:
        q_idx = argmax_q
        q_conf = q[q_idx]

    # Ripeness: trust argmax; override to overripe only when clearly indicated
    if r[2] > 0.45 and r[1] < 0.50:
        r_idx = 2
        r_conf = r[2]
    else:
        r_idx = int(max(range(3), key=lambda i: r[i]))
        r_conf = r[r_idx]

    quality_label = QUALITY_LABELS[q_idx] if q_idx < len(QUALITY_LABELS) else "fresh"
    ripeness_label = RIPENESS_LABELS[r_idx] if r_idx < len(RIPENESS_LABELS) else "ripe"
    return quality_label, round(q_conf, 3), q_idx, ripeness_label, round(r_conf, 3), r_idx


def compute_safety(
    quality_label: str,
    quality_conf: float,
    ripeness_label: str,
    ripeness_conf: float,
    is_fruit: bool = True,
    heatmap_abnormal_coverage: float = 0.0,
) -> tuple[str, float]:
    """Return (safety_label, confidence). Damaged/rotten quality never 'safe'."""
    if not is_fruit:
        return "moderate_risk", 0.5
    if quality_label == "rotten":
        return "unsafe", 0.2
    if quality_label == "damaged":
        # Damaged fruit is never "safe" – at best moderate_risk (inspect or process soon)
        score = 0.65
        if ripeness_label == "overripe":
            score -= 0.15
        elif ripeness_label == "unripe":
            score -= 0.05
        score -= (1.0 - quality_conf) * 0.15
        score = max(0.4, min(0.65, score))
        return "moderate_risk", round(score, 2)
    # Fresh only: score so that clearly fresh+ripe is safe; avoid over-penalizing confidence
    score = 1.0
    if ripeness_label == "overripe":
        score -= 0.18
    elif ripeness_label == "unripe":
        score -= 0.04
    score -= (1.0 - quality_conf) * 0.12   # reduced from 0.2 so good fresh still scores safe
    score -= (1.0 - ripeness_conf) * 0.08  # reduced from 0.1
    if heatmap_abnormal_coverage > 0.3:
        score -= 0.12
    score = max(0.0, min(1.0, score))
    if score >= 0.62:   # slightly lower threshold so more clear fresh get "safe"
        label = "safe"
    elif score >= 0.38:
        label = "moderate_risk"
    else:
        label = "unsafe"
    return label, round(score, 2)


def get_reasons(
    quality_label: str,
    quality_conf: float,
    ripeness_label: str,
    ripeness_conf: float,
    safety_label: str,
    warnings: List[str],
    is_fruit: bool,
) -> List[str]:
    reasons = []
    if not is_fruit:
        reasons.append("Image does not appear to be a supported fruit – please retake or upload a clear fruit image.")
        return reasons
    if quality_label == "rotten":
        reasons.append("High probability of rotten quality – surface/spoilage indicators detected.")
    elif quality_label == "damaged":
        reasons.append("Damage indicators detected – bruising or surface defects.")
    if ripeness_label == "overripe":
        reasons.append("Fruit appears overripe – consider using soon or discarding if combined with poor quality.")
    if quality_conf < 0.7:
        reasons.append("Quality prediction has moderate confidence – visual conditions may affect result.")
    if safety_label == "unsafe":
        reasons.append("Overall safety grade is unsafe – do not consume; discard recommended.")
    elif safety_label == "moderate_risk":
        reasons.append("Moderate risk – inspect physically before consuming or process (e.g. cook) soon.")
    reasons.extend(warnings)
    return reasons


def get_recommendation(
    safety_label: str,
    quality_label: str,
    ripeness_label: str,
    is_fruit: bool,
) -> str:
    if not is_fruit:
        return "retake_photo"
    if safety_label == "unsafe" or quality_label == "rotten":
        return "discard"
    if safety_label == "moderate_risk" or quality_label == "damaged" or ripeness_label == "overripe":
        return "process_soon"
    return "eat_now"


def get_description(
    quality_label: str,
    quality_conf: float,
    ripeness_label: str,
    ripeness_conf: float,
    safety_label: str,
    recommendation: str,
    is_fruit: bool,
) -> str:
    """Human-readable 2–3 sentence summary for the scan result."""
    if not is_fruit:
        return "The image does not appear to show a clear fruit. Please upload or capture a photo of a single fruit (e.g. apple, banana) for a reliable assessment."
    q_pct = int(round(quality_conf * 100))
    r_pct = int(round(ripeness_conf * 100))
    quality_descriptions = {
        "fresh": "in good condition with no significant spoilage or damage",
        "damaged": "showing signs of bruising or surface damage",
        "rotten": "showing spoilage or decay and is not suitable for consumption",
    }
    ripeness_descriptions = {
        "unripe": "still unripe and may need more time to ripen",
        "ripe": "at an ideal ripeness for eating",
        "overripe": "past peak ripeness and best used soon or discarded",
    }
    q_desc = quality_descriptions.get(quality_label, quality_label)
    r_desc = ripeness_descriptions.get(ripeness_label, ripeness_label)
    first = f"The fruit is assessed as {q_desc} (confidence {q_pct}%) and {r_desc} (confidence {r_pct}%)."
    if safety_label == "safe":
        second = "Overall it is considered safe to eat. You can consume it as is or store it for short-term use."
    elif safety_label == "moderate_risk":
        second = "There is moderate risk. Inspect the fruit in person before eating, or use it in cooking or processing soon."
    else:
        second = "It is not recommended for consumption. Discard the fruit to avoid health risk."
    rec_note = {
        "eat_now": " Best enjoyed now.",
        "process_soon": " Consider using it soon (e.g. in a recipe or smoothie).",
        "discard": " Discard it safely.",
        "retake_photo": "",
    }.get(recommendation, "")
    return f"{first} {second}{rec_note}"
