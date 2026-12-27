---
title: "decisio 0.71.0: several certified questions in one request, fast"
summary: "Ask several certified questions about one picture or text in one request without reading the state again for each, and pick the way by what it costs."
date: 2026-12-27
tags: [release]
---

You can now ask several certified questions about one picture in one request and keep it fast.
Register the tasks state first (`"layout": "plain"`), and on vLLM a request with six certified questions about a picture took 1.67 times the server time of the same request with no task, against 3.74 under the header layout; on a Mac, 0.97 (Decisio v3, 5 runs per cell).
Each way round the cost changes something else, so decisio measured what each one costs in answers as well as in time.

A task fitted state first now answers its questions in every request, header requests included, and image tasks take `layout` at registration.
On a Mac, a task can instead keep its own question list (`header_questions`): several certified text questions with calibration only then cost what they cost without the task, within half a point of accuracy.
On vLLM, a single question about a picture whose state was already registered no longer sends a second warm-up.

Abstention thresholds also get stricter: a threshold on a text option the server appends is now fitted on what the server serves, and every threshold, text or image, is kept only where a sign test on your examples says it helps.
Register appended text abstention tasks again.

See [Make task requests fast](/docs/tasks/fast-requests/) for the decision table, the measured costs and copy-paste examples, [When a threshold is kept](/docs/tasks/certify/#when-a-threshold-is-kept) for the abstention rule, and the [release notes](/docs/releases/) for the full list of changes.
