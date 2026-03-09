"""Unit tests for validation and safety logic."""
import pytest
from app.services.image_validation import validate_upload
from app.ml.safety_logic import compute_safety, get_recommendation, get_reasons


def test_validate_upload_no_file():
    ok, err = validate_upload(content=None, filename=None)
    assert ok is False
    assert "No file" in (err or "")


def test_validate_upload_unsupported_extension():
    ok, err = validate_upload(content=b"x", filename="x.pdf")
    assert ok is False
    assert "Unsupported" in (err or "")


def test_validate_upload_too_large():
    ok, err = validate_upload(content=b"x" * (11 * 1024 * 1024), filename="x.jpg")
    assert ok is False
    assert "large" in (err or "").lower()


def test_compute_safety_safe():
    label, conf = compute_safety("fresh", 0.9, "ripe", 0.85, is_fruit=True)
    assert label == "safe"
    assert conf >= 0.7


def test_compute_safety_unsafe():
    label, conf = compute_safety("rotten", 0.9, "overripe", 0.8, is_fruit=True)
    assert label == "unsafe"
    assert conf < 0.7


def test_get_recommendation_discard():
    assert get_recommendation("unsafe", "rotten", "overripe", True) == "discard"


def test_get_recommendation_retake():
    assert get_recommendation("moderate_risk", "fresh", "ripe", False) == "retake_photo"


def test_get_reasons_not_fruit():
    reasons = get_reasons("fresh", 0.9, "ripe", 0.8, "safe", [], is_fruit=False)
    assert any("not" in r.lower() or "fruit" in r.lower() for r in reasons)
