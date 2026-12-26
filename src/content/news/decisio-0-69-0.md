---
title: "decisio 0.68.0 and 0.69.0: the residual head on every Gemma 4 12B, for texts and pictures"
summary: "Let a task learn from your labels what the model misses, on text and image questions, on every Gemma 4 12B, kept only where it helps."
date: 2026-12-26
tags: [release]
---

Your tasks can now learn from your own labels what the model's answer misses, on questions about pictures as well as texts.
On land-use satellite pictures (EuroSAT) with 200 labels, the residual head took accuracy from 50.7% to 86.1%, and the task could certify answers it could not certify before (Decisio v3 on a Mac, measured offline over 20 draws, 2026-12-25).
The server keeps the head only where cross-validation on your examples says it helps, and otherwise serves the task exactly as before.

decisio 0.68.0 brings the head to image tasks, for choice questions of 3 or more options and for yes/no questions.
decisio 0.69.0 serves it on every Gemma 4 12B: bf16 and FP8 on vLLM, and 6-bit and 8-bit MLX on a Mac, where text tasks now get it too.
Start a vLLM server with `--residual-head on` and register a task with more than 50 labelled examples; on a Mac nothing extra is needed.

See [Correct a task with the residual head](/docs/tasks/residual-head/) for the command, which models get it, the response fields and how to check it is serving, and the [release notes](/docs/releases/) for the full list of changes.
