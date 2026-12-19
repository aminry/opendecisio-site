---
title: "decisio 0.64.0: two new image bases"
summary: "Serve a small image model on NVIDIA or Apple silicon, or choose the FP8 27B for image probability calibration."
date: 2026-12-18
tags: [release]
---

Qwen3.5-9B reads pictures on an NVIDIA card and on Apple silicon with a 6-bit MLX conversion.
Qwen3.8-27B FP8 is an NVIDIA option for better-calibrated image probabilities.
Both have strong results on satellite pictures, German questions and printed-number reading in the December 17 image comparison.

The tuned 12B remains the recommended model for images, given the losses on some kinds of images and the first-read latency of the new bases.
See [Choose an image model](/docs/images/#choose-an-image-model) for the start commands, measurements and limits and the [release notes](/docs/releases/) for the full list of changes.
