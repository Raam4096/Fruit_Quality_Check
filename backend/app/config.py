"""App configuration."""
import os
from pathlib import Path

# Paths
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "app" / "data"
DEMO_IMAGES_DIR = DATA_DIR / "demo_images"
MODELS_DIR = BASE_DIR / "models"
DEFAULT_WEIGHTS_PATH = MODELS_DIR / "baseline.pt"

# Limits
MAX_UPLOAD_MB = 10
MAX_IMAGE_PIXELS = 4096 * 4096
SUPPORTED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
SUPPORTED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

# Model
INPUT_SIZE = 224
# Backbone: "mobilenet_v3_small" (faster, smaller) or "resnet18" (often more accurate)
MODEL_BACKBONE = os.environ.get("FRUIT_BACKBONE", "resnet18").lower()
if MODEL_BACKBONE not in ("mobilenet_v3_small", "resnet18"):
    MODEL_BACKBONE = "resnet18"
QUALITY_LABELS = ["fresh", "damaged", "rotten"]
RIPENESS_LABELS = ["unripe", "ripe", "overripe"]
SAFETY_LABELS = ["safe", "moderate_risk", "unsafe"]
FRUIT_TYPES = ["apple", "banana", "strawberry"]
FRUIT_TYPE_LABELS = ["apple", "banana", "strawberry"]  # Order for model head
RECOMMENDATIONS = ["eat_now", "process_soon", "discard", "retake_photo"]

# Quality gates (warnings)
BLUR_THRESHOLD_LAPLACIAN = 100  # below = blurry
DARK_MEAN_THRESHOLD = 40
BRIGHT_MEAN_THRESHOLD = 220
