"""Train model with pretrained backbone, augmentation, and validation.

Use ResNet18 (better accuracy): set env FRUIT_BACKBONE=resnet18 or run with default.
Use MobileNetV3 (faster): set env FRUIT_BACKBONE=mobilenet_v3_small.
"""
import random
import time
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image
from torch.utils.data import Dataset, DataLoader, Subset, WeightedRandomSampler

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import (
    DEMO_IMAGES_DIR,
    DEFAULT_WEIGHTS_PATH,
    MODEL_BACKBONE,
    QUALITY_LABELS,
    RIPENESS_LABELS,
    FRUIT_TYPE_LABELS,
)
from app.ml.preprocess import preprocess_image
from app.ml.model import FruitQualityModel

# Fruit type index from folder name (must match FRUIT_TYPE_LABELS order: apple, banana, strawberry)
FRUIT_NAME_TO_IDX = {"apple": 0, "banana": 1, "strawberry": 2}

# Probability that a "fresh" image is shown as synthetic "damaged" (teaches model borderline cases)
DAMAGED_AUGMENT_PROB = 0.28
VAL_SPLIT = 0.15
LABEL_SMOOTHING = 0.05
EARLY_STOPPING_PATIENCE = 6


def _augment_damage(img: np.ndarray) -> np.ndarray:
    """Simulate damage: darken and add brownish tint in a region."""
    out = img.astype(np.float32) / 255.0
    h, w = out.shape[:2]
    # Darken overall slightly and reduce green (brownish)
    out = out * np.array([1.0, 0.88, 0.82], dtype=np.float32)
    # Local dark spot (bruise-like)
    cx, cy = random.randint(w // 4, 3 * w // 4), random.randint(h // 4, 3 * h // 4)
    r = min(w, h) // 3
    y, x = np.ogrid[:h, :w]
    mask = np.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * (r ** 2)))
    out = out * (1.0 - 0.4 * mask[:, :, np.newaxis])
    out = (np.clip(out, 0, 1) * 255).astype(np.uint8)
    return out


def _augment_train(img: np.ndarray) -> np.ndarray:
    """Light augmentation: flip, slight color jitter."""
    if random.random() < 0.5:
        img = np.ascontiguousarray(img[:, ::-1, :])
    # Slight brightness/contrast
    if random.random() < 0.4:
        img = img.astype(np.float32) * random.uniform(0.9, 1.1)
        img = np.clip(img, 0, 255).astype(np.uint8)
    return img


class FruitDataset(Dataset):
    def __init__(self, image_paths, quality_labels, ripeness_labels, fruit_type_labels, augment=True):
        self.image_paths = image_paths
        self.quality_labels = quality_labels
        self.ripeness_labels = ripeness_labels
        self.fruit_type_labels = fruit_type_labels
        self.augment = augment

    def __len__(self):
        return len(self.image_paths)

    def __getitem__(self, i):
        img = np.array(Image.open(self.image_paths[i]).convert("RGB"))
        if img.ndim == 2:
            img = np.stack([img, img, img], axis=-1)
        q_label = self.quality_labels[i]
        # Synthetic damaged: sometimes show a fresh image as "damaged" with damage-style augmentation
        if self.augment and q_label == 0 and random.random() < DAMAGED_AUGMENT_PROB:
            img = _augment_damage(img)
            q_label = 1
        elif self.augment:
            img = _augment_train(img)
        x = preprocess_image(img, input_color_space="RGB").squeeze(0)
        return x, q_label, self.ripeness_labels[i], self.fruit_type_labels[i]


def _compute_quality_weights(labels: list[int]) -> torch.Tensor:
    counts = np.bincount(labels, minlength=len(QUALITY_LABELS)).astype(np.float32)
    # Approximate the synthetic damaged samples added during training so the
    # damaged class weight does not explode when the raw dataset has only
    # fresh/rotten labels.
    synthetic_damaged = counts[0] * DAMAGED_AUGMENT_PROB
    counts[0] = max(1.0, counts[0] - synthetic_damaged)
    counts[1] = max(1.0, counts[1] + synthetic_damaged)
    counts[counts == 0] = 1.0
    weights = counts.sum() / (len(counts) * counts)
    weights = weights / weights.mean()
    weights = np.clip(weights, 0.5, 2.5)
    return torch.tensor(weights, dtype=torch.float32)


def _build_sample_weights(
    quality_labels: list[int],
    fruit_labels: list[int],
    indices: list[int],
) -> list[float]:
    combo_counts: dict[tuple[int, int], int] = {}
    for i in indices:
        key = (fruit_labels[i], quality_labels[i])
        combo_counts[key] = combo_counts.get(key, 0) + 1

    weights: list[float] = []
    for i in indices:
        key = (fruit_labels[i], quality_labels[i])
        weights.append(1.0 / max(1, combo_counts[key]))
    return weights


def _save_checkpoint(path: Path, ckpt: dict) -> None:
    """Write checkpoint via temp file, then replace target with retries."""
    tmp_path = path.with_suffix(path.suffix + ".tmp")
    torch.save(ckpt, tmp_path)
    last_error = None
    for _ in range(5):
        try:
            if path.exists():
                path.unlink()
            tmp_path.replace(path)
            return
        except PermissionError as e:
            last_error = e
            time.sleep(1.0)
    raise last_error or RuntimeError(f"Failed to save checkpoint to {path}")


def load_raw_data(raw_dir: Path):
    """Load from data/raw: subdirs like fresh_apple, rotten_banana -> (paths, q, r, fruit_idx)."""
    paths, q_labels, r_labels, f_labels = [], [], [], []
    for subdir in sorted(raw_dir.iterdir()):
        if not subdir.is_dir():
            continue
        name = subdir.name.lower()
        q_idx, r_idx = 1, 1
        if name.startswith("fresh_"):
            q_idx, r_idx = 0, 1
        elif name.startswith("rotten_"):
            q_idx, r_idx = 2, 2
        elif name.startswith("damaged_"):
            q_idx, r_idx = 1, 1
        fruit_name = name.replace("fresh_", "").replace("rotten_", "").replace("damaged_", "").strip("_") or "apple"
        f_idx = FRUIT_NAME_TO_IDX.get(fruit_name, 0)
        for ext in ["*.jpg", "*.jpeg", "*.png", "*.webp", "*.jfif"]:
            for p in subdir.glob(ext):
                paths.append(p)
                q_labels.append(q_idx)
                r_labels.append(r_idx)
                f_labels.append(f_idx)
    return paths, q_labels, r_labels, f_labels


def load_downloaded_data(downloaded_dir: Path):
    """Load from data/downloaded: Fruit/Fresh and Fruit/Rotten (e.g. Apple/Fresh, Banana/Rotten)."""
    paths, q_labels, r_labels, f_labels = [], [], [], []
    exts = ["*.jpg", "*.jpeg", "*.png", "*.webp", "*.jfif"]
    for fruit_dir in sorted(downloaded_dir.iterdir()):
        if not fruit_dir.is_dir():
            continue
        fruit_name = fruit_dir.name.lower()
        f_idx = FRUIT_NAME_TO_IDX.get(fruit_name, 0)
        for quality_dir in sorted(fruit_dir.iterdir()):
            if not quality_dir.is_dir():
                continue
            name = quality_dir.name.lower()
            if name == "fresh":
                q_idx, r_idx = 0, 1
            elif name == "rotten":
                q_idx, r_idx = 2, 2
            else:
                q_idx, r_idx = 1, 1
            for ext in exts:
                for p in quality_dir.glob(ext):
                    paths.append(p)
                    q_labels.append(q_idx)
                    r_labels.append(r_idx)
                    f_labels.append(f_idx)
    return paths, q_labels, r_labels, f_labels


def load_demo_data():
    """Load from app/data/demo_images with dummy labels."""
    paths = []
    for ext in ["*.jpg", "*.jpeg", "*.png", "*.webp", "*.jfif"]:
        paths.extend(DEMO_IMAGES_DIR.glob(ext))
    paths = sorted(paths)
    n = len(paths)
    q_labels = [i % len(QUALITY_LABELS) for i in range(n)]
    r_labels = [i % len(RIPENESS_LABELS) for i in range(n)]
    f_labels = [i % len(FRUIT_TYPE_LABELS) for i in range(n)]
    return paths, q_labels, r_labels, f_labels


def main():
    DEFAULT_WEIGHTS_PATH.parent.mkdir(parents=True, exist_ok=True)
    data_dir = Path(__file__).resolve().parent.parent / "data"
    raw_dir = data_dir / "raw"
    downloaded_dir = data_dir / "downloaded"
    if raw_dir.exists():
        paths, q_labels, r_labels, f_labels = load_raw_data(raw_dir)
        print(f"Using data/raw: {len(paths)} images")
    elif downloaded_dir.exists():
        paths, q_labels, r_labels, f_labels = load_downloaded_data(downloaded_dir)
        print(f"Using data/downloaded: {len(paths)} images")
    else:
        paths, q_labels, r_labels, f_labels = load_demo_data()
        print(f"Using demo_images: {len(paths)} images (put data in data/raw or data/downloaded for real training)")
    if len(paths) < 2:
        print("Not enough images. Run scripts/seed_demo_data.py or add data to data/raw/")
        return
    indices = list(range(len(paths)))
    random.Random(42).shuffle(indices)
    val_size = max(1, int(len(indices) * VAL_SPLIT))
    train_indices = indices[val_size:]
    val_indices = indices[:val_size]
    if not train_indices:
        train_indices, val_indices = indices, []

    train_dataset = FruitDataset(paths, q_labels, r_labels, f_labels, augment=True)
    val_dataset = FruitDataset(paths, q_labels, r_labels, f_labels, augment=False)
    train_sample_weights = _build_sample_weights(q_labels, f_labels, train_indices)
    train_sampler = WeightedRandomSampler(
        weights=train_sample_weights,
        num_samples=len(train_indices),
        replacement=True,
    )
    train_loader = DataLoader(
        Subset(train_dataset, train_indices),
        batch_size=24,
        sampler=train_sampler,
        num_workers=0,
    )
    val_loader = DataLoader(Subset(val_dataset, val_indices), batch_size=24, shuffle=False, num_workers=0) if val_indices else None
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    backbone = MODEL_BACKBONE
    print(f"Building model with backbone={backbone} (pretrained ImageNet)...")
    model = FruitQualityModel(
        num_quality=len(QUALITY_LABELS),
        num_ripeness=len(RIPENESS_LABELS),
        num_fruit_types=len(FRUIT_TYPE_LABELS),
        backbone=backbone,
        pretrained=True,
    ).to(device)
    opt = torch.optim.AdamW(model.parameters(), lr=2e-4, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(opt, mode="min", factor=0.5, patience=3)
    num_epochs = 32
    train_q_labels = [q_labels[i] for i in train_indices]
    q_weights = _compute_quality_weights(train_q_labels).to(device)
    print(f"Train samples: {len(train_indices)} | Val samples: {len(val_indices)}")
    print(f"Quality class weights: {q_weights.tolist()}")
    best_val_loss = float("inf")
    best_state = None
    epochs_without_improvement = 0
    for epoch in range(num_epochs):
        model.train()
        total_loss = 0.0
        for x, y_q, y_r, y_f in train_loader:
            x = x.to(device)
            y_q, y_r, y_f = y_q.to(device), y_r.to(device), y_f.to(device)
            opt.zero_grad()
            out_q, out_r, out_f = model(x)
            loss_q = F.cross_entropy(out_q, y_q, weight=q_weights, label_smoothing=LABEL_SMOOTHING)
            loss = (
                loss_q
                + F.cross_entropy(out_r, y_r, label_smoothing=LABEL_SMOOTHING)
                + F.cross_entropy(out_f, y_f, label_smoothing=LABEL_SMOOTHING)
            )
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            total_loss += loss.item()
        avg_loss = total_loss / len(train_loader)

        val_loss = avg_loss
        val_quality_acc = 0.0
        if val_loader is not None:
            model.eval()
            val_total_loss = 0.0
            val_correct_q = 0
            val_count = 0
            with torch.no_grad():
                for x, y_q, y_r, y_f in val_loader:
                    x = x.to(device)
                    y_q, y_r, y_f = y_q.to(device), y_r.to(device), y_f.to(device)
                    out_q, out_r, out_f = model(x)
                    batch_loss = (
                        F.cross_entropy(out_q, y_q, weight=q_weights)
                        + F.cross_entropy(out_r, y_r)
                        + F.cross_entropy(out_f, y_f)
                    )
                    val_total_loss += batch_loss.item()
                    val_correct_q += (out_q.argmax(dim=1) == y_q).sum().item()
                    val_count += y_q.size(0)
            val_loss = val_total_loss / len(val_loader)
            val_quality_acc = val_correct_q / max(1, val_count)
            if val_loss < best_val_loss:
                best_val_loss = val_loss
                best_state = {k: v.detach().cpu() for k, v in model.state_dict().items()}
                epochs_without_improvement = 0
                ckpt = {"backbone": backbone, "state_dict": best_state}
                _save_checkpoint(DEFAULT_WEIGHTS_PATH, ckpt)
                print(f"Saved improved checkpoint at epoch {epoch+1} with val_loss={val_loss:.4f}")
            else:
                epochs_without_improvement += 1

        scheduler.step(val_loss)
        lr = opt.param_groups[0]["lr"]
        print(
            f"Epoch {epoch+1}/{num_epochs} "
            f"train_loss={avg_loss:.4f} val_loss={val_loss:.4f} "
            f"val_q_acc={val_quality_acc:.3f} lr={lr:.2e}"
        )
        if val_loader is not None and epochs_without_improvement >= EARLY_STOPPING_PATIENCE:
            print(f"Early stopping at epoch {epoch+1} (no validation improvement for {EARLY_STOPPING_PATIENCE} epochs)")
            break
    ckpt = {"backbone": backbone, "state_dict": best_state or model.state_dict()}
    _save_checkpoint(DEFAULT_WEIGHTS_PATH, ckpt)
    print(f"Saved best weights (backbone={backbone}) to {DEFAULT_WEIGHTS_PATH}")


if __name__ == "__main__":
    main()
