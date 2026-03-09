"""
Download a sample fruit quality dataset for training.

Option A - Kaggle (recommended if you have a Kaggle account):
  1. Install: pip install kaggle
  2. Get API key: https://www.kaggle.com/settings -> "Create New Token"
  3. Place kaggle.json in ~/.kaggle/ (or set KAGGLE_USERNAME + KAGGLE_KEY)
  4. Run: python scripts/download_sample_data.py

Option A2 - KaggleHub (no Kaggle CLI):
  1. Install: pip install kagglehub
  2. Run: python scripts/download_sample_data.py

Option B - Manual download:
  See backend/DATA.md for links (Mendeley Fresh and Rotten Fruits, etc.).
  Download the zip, unzip into backend/data/raw/ with folders like:
    fresh_apple/, rotten_apple/, fresh_banana/, rotten_banana/
"""
import os
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
RAW_DIR = BACKEND / "data" / "raw"
DOWNLOAD_DIR = BACKEND / "data" / "downloaded"
DATASET_SLUG = "abdulrafeyyashir/fresh-vs-rotten-fruit-images"


def _is_image(path: Path) -> bool:
    return path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".jfif"}


def _safe_name(s: str) -> str:
    return s.lower().strip().replace(" ", "_")


def _infer_labels_from_path(p: Path) -> tuple[str | None, str | None]:
    """
    Infer (fruit_name, freshness) from a dataset path.

    Supports layouts like:
      Apple/fresh/*.jpg
      Banana/rotten/*.png
      ...and a few common variations.
    """
    parts = [_safe_name(x) for x in p.parts]
    fruit = None
    for f in ("apple", "banana", "strawberry"):
        if f in parts:
            fruit = f
            break
    freshness = None
    if "fresh" in parts:
        freshness = "fresh"
    elif "rotten" in parts:
        freshness = "rotten"
    return fruit, freshness


def prepare_from_folder(dataset_root: Path) -> int:
    """
    Copy images from an extracted dataset folder into our training layout:
      backend/data/raw/fresh_apple, rotten_banana, ...
    Returns number of images copied.
    """
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    copied = 0
    for p in dataset_root.rglob("*"):
        if not p.is_file() or not _is_image(p):
            continue
        fruit, freshness = _infer_labels_from_path(p)
        if fruit is None or freshness is None:
            continue
        out_dir = RAW_DIR / f"{freshness}_{fruit}"
        out_dir.mkdir(parents=True, exist_ok=True)
        out_path = out_dir / p.name
        if out_path.exists() and out_path.stat().st_size > 0:
            continue
        try:
            out_path.write_bytes(p.read_bytes())
            copied += 1
        except OSError:
            # Skip unreadable/corrupt files
            continue
    return copied


def download_kagglehub() -> bool:
    """Download via kagglehub and prepare data/raw."""
    try:
        import kagglehub  # type: ignore
    except Exception:
        return False

    print("Downloading via kagglehub...")
    path = kagglehub.dataset_download(DATASET_SLUG)
    dataset_root = Path(path)
    print("KaggleHub dataset path:", dataset_root)
    copied = prepare_from_folder(dataset_root)
    if copied <= 0:
        print("Could not infer labels from KaggleHub folder layout.")
        print("Tip: ensure the dataset contains Apple/Banana/Strawberry and fresh/rotten subfolders.")
        return False
    print(f"Prepared {copied} images into {RAW_DIR}")
    return True


def download_kaggle():
    """Download Fresh vs Rotten Fruit Images from Kaggle."""
    try:
        import subprocess
        env = os.environ.copy()
        # Skip SSL verify if behind corporate proxy (e.g. self-signed cert)
        env.setdefault("KAGGLE_VERIFY_SSL", "false")
        result = subprocess.run(
            ["kaggle", "datasets", "download", "-d", DATASET_SLUG, "-p", str(DOWNLOAD_DIR)],
            capture_output=True,
            text=True,
            env=env,
        )
        if result.returncode != 0:
            print("Kaggle download failed:", result.stderr or result.stdout)
            return False
        print("Downloaded to", DOWNLOAD_DIR)
        return True
    except FileNotFoundError:
        print("Kaggle CLI not found. Install with: pip install kaggle")
        print("Then add your API key: https://www.kaggle.com/settings")
        return False


def _class_folder_name(zip_folder: str) -> str:
    """Map zip folder name to our layout: fresh_apple, rotten_banana, etc."""
    folder = zip_folder.lower().strip().replace(" ", "_")
    if folder.startswith("fresh_") and "rotten" not in folder:
        return folder  # fresh_apple
    if folder.startswith("rotten_"):
        return folder  # rotten_apple
    if folder == "fresh" or (folder.startswith("fresh") and len(folder) <= 8):
        return "fresh_fruit"
    if folder == "rotten" or (folder.startswith("rotten") and len(folder) <= 10):
        return "rotten_fruit"
    # "Fresh Apple" -> fresh_apple, "Rotten Banana" -> rotten_banana
    if folder.startswith("fresh"):
        return "fresh_" + folder[5:].strip("_") or "fruit"
    if folder.startswith("rotten"):
        return "rotten_" + folder[6:].strip("_") or "fruit"
    return folder


def unpack_and_prepare():
    """Unzip and arrange into raw folder structure (fresh_*, rotten_*)."""
    import zipfile
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    zips = list(DOWNLOAD_DIR.glob("*.zip"))
    if not zips:
        print("No zip file found in", DOWNLOAD_DIR)
        return
    with zipfile.ZipFile(zips[0], "r") as z:
        for name in z.namelist():
            if name.endswith("/") or not name.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
                continue
            parts = name.replace("\\", "/").split("/")
            if len(parts) < 2:
                continue
            zip_folder = parts[-2]
            out_dir = RAW_DIR / _class_folder_name(zip_folder)
            out_dir.mkdir(parents=True, exist_ok=True)
            out_path = out_dir / Path(name).name
            if not out_path.exists() or out_path.stat().st_size == 0:
                out_path.write_bytes(z.read(name))
    print("Extracted to", RAW_DIR)


def main():
    DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)
    # Prefer KaggleHub if available; fall back to Kaggle CLI zip download.
    if download_kagglehub():
        print("Done. Run: python scripts/train_baseline.py")
    elif download_kaggle():
        unpack_and_prepare()
        print("Done. Run: python scripts/train_baseline.py")
    else:
        print("\n--- Manual download ---")
        print("1. Open https://data.mendeley.com/datasets/bdd69gyhv8/1 (or Kaggle fresh vs rotten fruit)")
        print("2. Download and unzip into:", RAW_DIR)
        print("3. Create folders: fresh_apple, rotten_apple, fresh_banana, rotten_banana (etc.)")
        print("4. Run: python scripts/train_baseline.py")
        print("\nSee backend/DATA.md for more dataset links.")


if __name__ == "__main__":
    main()
