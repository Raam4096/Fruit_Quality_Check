"""Generate demo images so the app works immediately. Creates simple colored images as placeholders."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

# Add backend to path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import DEMO_IMAGES_DIR

DEMO_IMAGES_DIR.mkdir(parents=True, exist_ok=True)

# Simple placeholder images: colored rectangles (fruit-like colors)
def make_placeholder(name: str, r: int, g: int, b: int, size: int = 224) -> None:
    arr = np.zeros((size, size, 3), dtype=np.uint8)
    arr[:, :] = [r, g, b]
    # Add a darker "spot" to simulate fruit
    center = size // 2
    for i in range(center - 30, center + 30):
        for j in range(center - 30, center + 30):
            if 0 <= i < size and 0 <= j < size:
                arr[i, j] = [max(0, r - 20), max(0, g - 20), max(0, b - 20)]
    img = Image.fromarray(arr)
    img.save(DEMO_IMAGES_DIR / name)


def main():
    # Banana-like (yellow), apple-like (red), green (unripe)
    make_placeholder("demo_banana_fresh.jpg", 255, 220, 100)
    make_placeholder("demo_apple_fresh.jpg", 220, 80, 60)
    make_placeholder("demo_apple_ripe.jpg", 200, 50, 50)
    make_placeholder("demo_banana_overripe.png", 180, 140, 60)
    print(f"Created demo images in {DEMO_IMAGES_DIR}")
    for p in sorted(DEMO_IMAGES_DIR.iterdir()):
        if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp"):
            print(f"  - {p.name}")


if __name__ == "__main__":
    main()
