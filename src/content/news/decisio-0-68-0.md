---
title: "decisio 0.68.0: a residual head for questions about pictures"
summary: "Let an image task learn from your labels what the model misses, on Gemma 4 12B, kept only where it helps."
date: 2026-12-26
tags: [release]
---

Your image tasks can now learn from your own labels what the model's answer misses.
On land-use satellite pictures (EuroSAT) with 200 labels, the residual head took accuracy from 50.7% to 86.1%, and the task could certify answers it could not certify before (Decisio v3 on a Mac, measured offline over 20 draws, 2026-12-25).
The server keeps the head only where cross-validation on your examples says it helps, and otherwise serves the task exactly as before.

It works on Gemma 4 12B, Decisio v3 included, for choice questions of 3 or more options and for yes/no questions.
Register an image task with more than 50 labelled pictures; on vLLM, start the server with the residual head's engine setting, and on a Mac nothing extra is needed.
Text tasks are unchanged.

See [Correct a task with the residual head](/docs/tasks/residual-head/) for the command, the response fields and how to check it is serving, and the [release notes](/docs/releases/) for the full list of changes.
