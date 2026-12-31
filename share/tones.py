#!/usr/bin/env -S uv run -q
# /// script
# dependencies = ["numpy", "pillow"]
# ///
"""Splits the olive pictures into layers that the page paints in any palette: share/tones.py

NAME-tone.webp    grey from 0 (Dark edge) over Window, Panel, Button and Light edge to 255 (Text)
NAME-accent.webp  how much of the accent colour a pixel has
Both are clear where the picture shows artwork, so that the picture under them stays visible there.
"""

from itertools import pairwise
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

MEDIA = Path(__file__).parent.parent / "site" / "media"
TONES = np.array(
	[
		[0x28, 0x2E, 0x22],
		[0x3E, 0x46, 0x37],
		[0x4C, 0x58, 0x44],
		[0x5A, 0x6A, 0x50],
		[0x80, 0x80, 0x80],
		[0xD8, 0xDE, 0xD3],
	],
	float,
)
ACCENT = np.array([0xC4, 0xB5, 0x50], float)

# Artwork in the pictures of the client: left, top, right, bottom. The badges on the covers are no artwork
COVERS = [
	(round(321 + 178.5 * i), top, round(473 + 178.5 * i), bottom)
	for i in range(7)
	for top, bottom in ((453, 680), (704, 828))
]
BADGES = [
	(round(321 + 178.5 * i) + (10 if i < 2 else 22), 662, round(321 + 178.5 * i) + (142 if i < 2 else 130), 684)
	for i in range(7)
]
NEWS = [(round(322 + 291.3 * i), 136, min(round(597 + 291.3 * i), 1566), 291) for i in range(5)]
ART = {
	"client-library": (COVERS + NEWS, [*BADGES, (928, 270, 1180, 291)]),
	"client-game-page": ([(298, 76, 1566, 391)], []),
	"client-settings": ([], []),
}


def load(name: str) -> np.ndarray:
	return np.asarray(Image.open(MEDIA / f"{name}.webp").convert("RGB"), float)


def split(rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
	"""The tone (0 to 5), the share of the accent and the distance to the nearest colour that these two can make"""
	accent = np.clip((rgb[..., 0] - rgb[..., 2] - 14) / 102, 0, 1)
	accent[accent < 0.12] = 0
	rest = (rgb - accent[..., None] * ACCENT) / np.maximum(1 - accent, 0.05)[..., None]
	tone, best = np.zeros(accent.shape), np.full(accent.shape, 1e9)
	for i, (low, high) in enumerate(pairwise(TONES)):
		step = high - low
		at = ((rest - low) @ step / (step @ step)).clip(0, 1)
		far = np.linalg.norm(rest - low - at[..., None] * step, axis=-1)
		near = far < best
		tone[near], best[near] = i + at[near], far[near]
	made = accent[..., None] * ACCENT + (1 - accent)[..., None] * paint(tone, TONES)
	return tone, accent, np.linalg.norm(rgb - made, axis=-1)


def paint(tone: np.ndarray, colours: np.ndarray) -> np.ndarray:
	return np.stack([np.interp(tone, range(6), colours[:, i]) for i in range(3)], -1)


def artwork(name: str, shape: tuple[int, int]) -> np.ndarray:
	art = np.zeros(shape, bool)
	if name in ART:
		for value, boxes in zip((True, False), ART[name], strict=True):
			for left, top, right, bottom in boxes:
				art[top:bottom, left:right] = value
		return art
	# A picture of a page: the artwork is what no palette changes
	looks = [load(name.replace("olive", look)) for look in ("olive", "dark", "grey")]
	same = np.maximum(abs(looks[0] - looks[1]).max(-1), abs(looks[0] - looks[2]).max(-1)) < 16
	return np.asarray(Image.fromarray((same * 255).astype("uint8")).filter(ImageFilter.MedianFilter(7))) > 127


if __name__ == "__main__":
	for name in (*ART, "search-olive-2x", "game-olive-2x", "bundle-olive-2x", "market-olive-2x"):
		rgb = load(name)
		tone, accent, far = split(rgb)
		alpha = np.clip((44 - far) / 20, 0, 1) * ~artwork(name, tone.shape)
		out = MEDIA / name.replace("-olive-2x", "")
		size = {}
		for layer, grey, clear in (("tone", tone * 51, alpha), ("accent", accent * 0, alpha * accent)):
			image = np.stack([grey, grey, grey, clear * 255], -1).round().astype("uint8")
			path = out.with_name(f"{out.name}-{layer}.webp")
			Image.fromarray(image).save(path, quality=82, alpha_quality=90, method=6)
			size[layer] = path.stat().st_size // 1024
		print(out.name, size)
