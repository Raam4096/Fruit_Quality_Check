"""Three-head classifier: quality, ripeness, fruit_type. Supports MobileNetV3-Small or ResNet18."""
from pathlib import Path
from typing import Optional, Union

import torch
import torch.nn as nn
from torchvision import models
from torchvision.models import MobileNet_V3_Small_Weights, ResNet18_Weights

from app.config import (
    DEFAULT_WEIGHTS_PATH,
    MODEL_BACKBONE,
    QUALITY_LABELS,
    RIPENESS_LABELS,
    FRUIT_TYPE_LABELS,
)

BACKBONE_CHOICES = ("mobilenet_v3_small", "resnet18")


def _make_mobilenet_backbone(pretrained: bool):
    weights = MobileNet_V3_Small_Weights.IMAGENET1K_V1 if pretrained else None
    m = models.mobilenet_v3_small(weights=weights)
    return m.features, 576, m.features[-1]


def _make_resnet18_backbone(pretrained: bool):
    weights = ResNet18_Weights.IMAGENET1K_V1 if pretrained else None
    m = models.resnet18(weights=weights)
    # Feature extractor: conv1 -> layer4 (no avgpool, no fc)
    backbone = nn.Sequential(
        m.conv1, m.bn1, m.relu, m.maxpool,
        m.layer1, m.layer2, m.layer3, m.layer4,
    )
    return backbone, 512, m.layer4


class FruitQualityModel(nn.Module):
    """Configurable backbone (MobileNetV3-Small or ResNet18) + deeper shared head + three task heads."""

    def __init__(
        self,
        num_quality: int = 3,
        num_ripeness: int = 3,
        num_fruit_types: int = 3,
        backbone: str = "mobilenet_v3_small",
        pretrained: bool = True,
    ):
        super().__init__()
        self.num_quality = num_quality
        self.num_ripeness = num_ripeness
        self.num_fruit_types = num_fruit_types
        self.backbone_name = backbone if backbone in BACKBONE_CHOICES else "mobilenet_v3_small"

        if self.backbone_name == "resnet18":
            self.backbone, self.backbone_out, self._gradcam_layer = _make_resnet18_backbone(pretrained)
        else:
            self.backbone, self.backbone_out, self._gradcam_layer = _make_mobilenet_backbone(pretrained)

        self.pool = nn.AdaptiveAvgPool2d(1)
        # Deeper shared head for better discrimination
        self.fc = nn.Sequential(
            nn.Flatten(),
            nn.Linear(self.backbone_out, 256),
            nn.ReLU(inplace=True),
            nn.Dropout(0.35),
            nn.Linear(256, 256),
            nn.ReLU(inplace=True),
            nn.Dropout(0.3),
        )
        self.head_quality = nn.Linear(256, num_quality)
        self.head_ripeness = nn.Linear(256, num_ripeness)
        self.head_fruit_type = nn.Linear(256, num_fruit_types)

    def forward(self, x: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
        features = self.backbone(x)
        pooled = self.pool(features)
        out = self.fc(pooled)
        quality = self.head_quality(out)
        ripeness = self.head_ripeness(out)
        fruit_type = self.head_fruit_type(out)
        return quality, ripeness, fruit_type

    def get_features(self, x: torch.Tensor) -> torch.Tensor:
        return self.backbone(x)

    def get_gradcam_target_layer(self) -> nn.Module:
        """Last conv layer for Grad-CAM (works for both backbones)."""
        return self._gradcam_layer


def load_model(
    device: Optional[torch.device] = None,
    weights_path: Optional[Path] = None,
) -> tuple[FruitQualityModel, torch.device]:
    if device is None:
        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    path = weights_path or DEFAULT_WEIGHTS_PATH
    pretrained = not path.exists()

    # Checkpoint may be {"backbone": str, "state_dict": dict} or legacy state_dict only
    backbone_name = MODEL_BACKBONE if MODEL_BACKBONE in BACKBONE_CHOICES else "mobilenet_v3_small"
    if path.exists():
        ckpt = torch.load(path, map_location=device, weights_only=False)
        if isinstance(ckpt, dict) and "backbone" in ckpt:
            backbone_name = ckpt["backbone"]
            if backbone_name not in BACKBONE_CHOICES:
                backbone_name = "mobilenet_v3_small"
        else:
            backbone_name = "mobilenet_v3_small"  # legacy checkpoint
        pretrained = False  # we have weights

    model = FruitQualityModel(
        num_quality=len(QUALITY_LABELS),
        num_ripeness=len(RIPENESS_LABELS),
        num_fruit_types=len(FRUIT_TYPE_LABELS),
        backbone=backbone_name,
        pretrained=pretrained,
    )

    if path.exists():
        ckpt = torch.load(path, map_location=device, weights_only=False)
        state = ckpt.get("state_dict", ckpt) if isinstance(ckpt, dict) else ckpt
        model.load_state_dict(state, strict=False)
    model.to(device)
    model.eval()
    return model, device
