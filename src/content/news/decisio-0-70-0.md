---
title: "decisio 0.70.0: questions about pictures can say they cannot tell, and Box on Qwen3.8-27B"
summary: "Let a question about pictures abstain on pictures it cannot be answered on, from your own labels, and find objects with Qwen3.8-27B."
date: 2026-12-26
tags: [release]
---

A question about pictures can now say "can't tell" on a picture it cannot be answered on, instead of guessing.
On a yes/no question about pets with satellite pictures mixed in, the threshold applied in all 40 draws and abstained on all 107 unanswerable held-out pictures, with no false abstention (the tuned Gemma 4 12B on a Mac, 100 or 200 labelled pictures, 20 draws each).
The server keeps a threshold only where your labelled pictures justify it on a strict test, and otherwise the question keeps its plain answers.

Register it with `POST /v1/abstention/tasks` on a server started with `--images on`, from examples whose requests carry their pictures, as you would on text.
A text threshold now decides requests without pictures only.

decisio 0.70.0 also answers Box questions on Qwen3.8-27B, near Gemma 4 12B on generated scenes (mean IoU 0.91 against 0.93), and refuses them on Qwen3.5-9B with 422.

See [Abstain on pictures](/docs/tasks/certify/#abstain-on-pictures) for the registration, the measured results and the rule, [Box on Qwen3.8-27B](/docs/images/#box-on-qwen38-27b) for its figures, and the [release notes](/docs/releases/) for the full list of changes.
