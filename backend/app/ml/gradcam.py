"""Grad-CAM for last conv layer of backbone; overlay on input image."""
import base64
import io
from typing import Optional

import cv2
import numpy as np
import torch
import torch.nn.functional as F

from app.config import INPUT_SIZE
from app.ml.model import FruitQualityModel


class GradCAM:
    def __init__(self, model: FruitQualityModel, target_layer: Optional[torch.nn.Module] = None):
        self.model = model
        self.model.eval()
        if target_layer is None and hasattr(model, "get_gradcam_target_layer"):
            self.target_layer = model.get_gradcam_target_layer()
        elif target_layer is not None:
            self.target_layer = target_layer
        else:
            self.target_layer = model.backbone[-1]
        self.activations: Optional[torch.Tensor] = None
        self.gradients: Optional[torch.Tensor] = None
        self._register_hooks()

    def _register_hooks(self) -> None:
        def forward_hook(module, input, output):
            self.activations = output.detach()

        def backward_hook(module, grad_input, grad_output):
            self.gradients = grad_output[0].detach()

        self.target_layer.register_forward_hook(forward_hook)
        self.target_layer.register_full_backward_hook(backward_hook)

    def generate(
        self,
        input_tensor: torch.Tensor,
        target_head: str = "quality",
        target_class: Optional[int] = None,
    ) -> np.ndarray:
        """Generate CAM (H,W) in range ~0-1."""
        self.model.zero_grad()
        quality_logits, ripeness_logits, _ = self.model(input_tensor)
        if target_head == "quality":
            logits = quality_logits
        else:
            logits = ripeness_logits
        if target_class is None:
            target_class = logits.argmax(dim=1).item()
        target_score = logits[0, target_class]
        target_score.backward()
        if self.activations is None or self.gradients is None:
            return np.zeros((INPUT_SIZE, INPUT_SIZE), dtype=np.float32)
        weights = self.gradients.mean(dim=(2, 3), keepdim=True)
        cam = (weights * self.activations).sum(dim=1, keepdim=True)
        cam = F.relu(cam)
        cam = cam.squeeze().cpu().numpy()
        cam = cv2.resize(cam, (INPUT_SIZE, INPUT_SIZE))
        cam = (cam - cam.min()) / (cam.max() - cam.min() + 1e-8)
        return cam.astype(np.float32)


def apply_gradcam_overlay(
    orig_image: np.ndarray,
    cam: np.ndarray,
    alpha: float = 0.5,
) -> np.ndarray:
    """Overlay heatmap on image; both resized to INPUT_SIZE for alignment."""
    if orig_image.ndim == 2:
        orig_image = cv2.cvtColor(orig_image, cv2.COLOR_GRAY2BGR)
    orig_small = cv2.resize(orig_image, (INPUT_SIZE, INPUT_SIZE))
    heatmap = cv2.applyColorMap((cam * 255).astype(np.uint8), cv2.COLORMAP_JET)
    heatmap = cv2.cvtColor(heatmap, cv2.COLOR_BGR2RGB)
    overlay = (alpha * heatmap + (1 - alpha) * orig_small).astype(np.uint8)
    return overlay


def overlay_to_base64_png(overlay: np.ndarray) -> str:
    """Encode overlay image as base64 PNG."""
    overlay_bgr = cv2.cvtColor(overlay, cv2.COLOR_RGB2BGR)
    success, buf = cv2.imencode(".png", overlay_bgr)
    if not success:
        return ""
    return base64.b64encode(buf.tobytes()).decode("ascii")
