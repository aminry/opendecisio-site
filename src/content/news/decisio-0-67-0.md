---
title: "decisio 0.67.0: teach and certify questions about pictures"
summary: "Teach decisio a recurring question about your own pictures, get confidence checked on your labels, and certify the answers you can act on."
date: 2026-12-25
tags: [release]
---

Teach decisio a question you ask about your own pictures again and again, such as which land cover a satellite image shows.
The server keeps its calibration only when it does no harm on your own labels, and a certificate marks the answers you can act on without a review.

Register labelled examples whose requests carry their pictures, on a server started with `--images on` with a Gemma 4 base, Qwen3.5-4B, Qwen3.5-9B or Qwen3.8-27B.
Text tasks are unchanged.

decisio 0.66.0 serves `--base qwen3.8-27b` from `tachara-ai/decisio-qwen3.8-27b`, a byte-for-byte copy of Qwen's FP8 weights, so its answers do not change.

See [Image tasks](/docs/tasks/#image-tasks) for the registration, the no-harm check and the limits, and the [release notes](/docs/releases/) for the full list of changes.
