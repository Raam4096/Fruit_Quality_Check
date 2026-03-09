"""Image preprocessing, EXIF fix, resize, normalize; quality gates (blur, brightness)."""
from typing import Any

import cv2
import numpy as np
from PIL import Image
import torch

from app.config import (
    INPUT_SIZE,
    BLUR_THRESHOLD_LAPLACIAN,
    DARK_MEAN_THRESHOLD,
    BRIGHT_MEAN_THRESHOLD,
)


def fix_exif_orientation(img: Image.Image) -> Image.Image:
    try:
        exif = img.getexif()
        if exif is None:
            return img
        orientation = exif.get(274)  # 274 = Orientation
        if orientation == 3:
            return img.rotate(180, expand=True)
        if orientation == 6:
            return img.rotate(270, expand=True)
        if orientation == 8:
            return img.rotate(90, expand=True)
    except Exception:
        pass
    return img


def resize_and_center_crop(
    img: np.ndarray,
    size: int = INPUT_SIZE,
) -> np.ndarray:
    h, w = img.shape[:2]
    if h == w:
        out = cv2.resize(img, (size, size), interpolation=cv2.INTER_LINEAR)
        return out
    if h > w:
        new_h = int(size * h / w)
        resized = cv2.resize(img, (size, new_h), interpolation=cv2.INTER_LINEAR)
        top = (new_h - size) // 2
        return resized[top : top + size, :]
    else:
        new_w = int(size * w / h)
        resized = cv2.resize(img, (new_w, size), interpolation=cv2.INTER_LINEAR)
        left = (new_w - size) // 2
        return resized[:, left : left + size]


def normalize_for_imagenet(tensor: torch.Tensor) -> torch.Tensor:
    mean = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)
    std = torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)
    return (tensor - mean) / std


def preprocess_image(
    img: np.ndarray,
    size: int = INPUT_SIZE,
    input_color_space: str = "BGR",
) -> torch.Tensor:
    """Convert image to normalized RGB tensor 1xCxHxW.

    `input_color_space` should be "BGR" for OpenCV-decoded images and "RGB"
    for PIL/NumPy RGB images used during training.
    """
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2RGB)
    elif img.shape[2] == 3:
        if input_color_space.upper() == "BGR":
            img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        elif input_color_space.upper() != "RGB":
            raise ValueError(f"Unsupported input_color_space: {input_color_space}")
    img = resize_and_center_crop(img, size)
    img = img.astype(np.float32) / 255.0
    tensor = torch.from_numpy(img).permute(2, 0, 1).unsqueeze(0)
    tensor = normalize_for_imagenet(tensor)
    return tensor


def check_image_quality(img: np.ndarray) -> tuple[list[str], dict[str, Any]]:
    """Return (warnings, metrics)."""
    warnings: list[str] = []
    metrics: dict[str, Any] = {}
    if img.ndim == 2:
        gray = img
    else:
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    # Blur (Laplacian variance)
    lap_var = cv2.Laplacian(gray, cv2.CV_64F).var()
    metrics["blur_laplacian_variance"] = float(lap_var)
    if lap_var < BLUR_THRESHOLD_LAPLACIAN:
        warnings.append("Image appears blurry – results may be less reliable.")
    # Brightness
    mean_brightness = float(np.mean(gray))
    metrics["mean_brightness"] = mean_brightness
    if mean_brightness < DARK_MEAN_THRESHOLD:
        warnings.append("Image is quite dark – results may be less reliable.")
    if mean_brightness > BRIGHT_MEAN_THRESHOLD:
        warnings.append("Image is very bright – results may be less reliable.")
    return warnings, metrics
