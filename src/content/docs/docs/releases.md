---
title: Release notes
description: What changed in each release.
---

<!-- Site-written: the intro, the command, the summaries of the latest releases and the links. The upgrade notes are decisio's docs/upgrading.md and the changelog its CHANGELOG.md, at the pinned release: the site's one page of version history. -->

Every change in every decisio release, newest first, and for the releases that change what a deployment serves, who is affected and what to do.
After upgrading, certify your tasks again ([Upgrade](/docs/upgrading/)).
To see which release a checkout has:

```bash
uv run python -c "from importlib.metadata import version; print(version('decisio'))"
```

::figure{name="release-timeline"}

## The latest release: 0.71.0

Released on 2026-12-27.
A request with several certified questions about one picture or text can now be made fast: [Make task requests fast](/docs/tasks/fast-requests/) has the ways, what each costs in time and in answers, and which to pick.
A task fitted state first (`"layout": "plain"`) now answers its questions in every request, header requests included, and image tasks take `layout` at registration.

On a Mac, a task can keep its own question list (`header_questions`), so its certified questions share the header and the state; vLLM refuses it with 422.
On vLLM, a single question about a picture whose state was already registered sends no second warm-up.

A text threshold on an appended option is now fitted on what the server serves, and [every threshold](/docs/tasks/certify/#when-a-threshold-is-kept), text or image, also needs a sign test to be kept.
Register appended text abstention tasks again.

## 0.70.0

Released on 2026-12-26.
A question about pictures can now [abstain](/docs/tasks/certify/#abstain-on-pictures) on pictures it cannot be answered on, from a threshold registered on labelled pictures, on a base that reads images itself (`--images on`).

The threshold is kept only where the labelled pictures justify it, and otherwise the question keeps its plain answers.
A text threshold no longer decides a request with pictures: register one on pictures for those requests.

Qwen3.8-27B now answers [Box questions](/docs/images/#box-on-qwen38-27b), near Gemma 4 12B on generated scenes, and Qwen3.5-9B [refuses them](/docs/images/#not-on-qwen35-9b) with 422.
Two counters, `decisio_abstention_answers_total` and `decisio_abstention_registrations_total`, count abstention by route in [Monitoring](/docs/monitoring/#features).

## 0.69.0

Released on 2026-12-26.
The [residual head](/docs/tasks/residual-head/) now serves on every Gemma 4 12B, for text and image tasks: bf16 and FP8 on vLLM, and 6-bit and 8-bit MLX on a Mac, where text tasks now get it too.

Start a vLLM server with the new `--residual-head on`, which keeps the default engine setting; on a Mac nothing is needed.
Tasks registered on a server that could not read the head (FP8, or text on a Mac) serve as before until registered again.

## 0.68.0

Released on 2026-12-26.
On Gemma 4 12B, an [image task](/docs/tasks/#image-tasks) can now get the residual head, for choice questions of 3 or more options and for yes/no questions, kept only where cross-validation on your labels says it helps.

On vLLM it needed the same engine setting as on text tasks, replaced in 0.69.0 by `--residual-head on`, and on a Mac nothing extra ([Correct a task with the residual head](/docs/tasks/residual-head/)).
Two counters, `decisio_teach_residual_head_answers_total` and `decisio_teach_residual_head_registrations_total`, count it in [Monitoring](/docs/monitoring/#features).
Image tasks registered before serve as they did until registered again, and text tasks are unchanged.

## 0.67.0

Released on 2026-12-25.
[Image tasks](/docs/tasks/#image-tasks) teach and certify a question about pictures from labelled pictures, on a base that reads images itself.

Calibration is kept by a no-harm check on your own labels, and [certificates](/docs/tasks/certify/#image-tasks) work as for text tasks.
Text tasks are unchanged.

## 0.66.0

Released on 2026-12-25.
`--base qwen3.8-27b` now downloads `tachara-ai/decisio-qwen3.8-27b`, a byte-for-byte copy of `Qwen/Qwen3.8-27B-FP8`, so answers do not change.
Registered tasks keep serving, and `--model Qwen/Qwen3.8-27B-FP8` keeps downloading Qwen's repository.

## 0.65.0

Released on 2026-12-22.
[Monitoring](/docs/monitoring/) explains how to track service health, latency, engine and hardware metrics, feature use and request logs.

## 0.64.0

Released on 2026-12-18.
[Choose an image model](/docs/images/#choose-an-image-model) describes Qwen3.5-9B on NVIDIA and Apple silicon, and Qwen3.8-27B FP8 on NVIDIA.
The tuned 12B remains recommended for images.

## 0.63.0

Released on 2026-12-10.
Use the [task error report](/docs/tasks/#find-common-errors) to see which labels your task confuses and which examples to review first.

## 0.62.0

Released on 2026-12-10.
See [how many labels you may need for a certificate](/docs/tasks/certify/#estimate-how-many-labels-you-need) and [update task calibration as you label traffic](/docs/tasks/#update-calibration-from-traffic).

## 0.59.0

Released on 2026-11-30.
Decisio-mini-4b-v1, a small Qwen3.5-4B tuned for decisions, serves on a GPU and on a Mac, and reads pictures.

**0.59.0**, [on GitHub](https://github.com/aminry/decisio/releases/tag/v0.59.0)

- **Images:** Qwen3.5-4B and Decisio-mini-4b-v1 read pictures with `--images on`, on vLLM and on a Mac ([Serve Decisio-mini-4b-v1](/docs/deploy/decisio-mini/#read-pictures)).
- **Decisio-mini-4b-v1** (0.57.0 to 0.58.1): a full fine-tune of Qwen3.5-4B is a tuned repository served with the calculator, on vLLM and from an 8-bit MLX conversion on a Mac. Its repositories are `tachara-ai/Decisio-mini-4b-v1` and `-mlx8`, and the first names still work.
- **Tasks:** On Gemma 4 12B, a choice task of 3 or more options can get a residual head, with an engine setting ([Teach a task](/docs/tasks/)).

## The earlier release summary: 0.56.0

Released on 2026-11-23.
A certificate from traffic labels is recomputed when you erase an answer from its cohort.

**0.56.0**, [on GitHub](https://github.com/aminry/decisio/releases/tag/v0.56.0)

- **Traffic certificates:** The old certificate is withdrawn at once. An erased answer counts as wrong at confidence 1. Answers that age out under `ttl_days` are dropped, and the certificate is recomputed on the smaller cohort.
- **Label records:** Erase events keep a keyed digest of the request ID. Fit records identify the labels they used by keyed digest.
- **Average error (FDR):** Opt in to a signed HTTPS callback for each closed window's marks.
- **Images:** The image route accepts only PNG, JPEG and WebP.
- **Small base:** Gemma 4 E4B support is removed. Use `--base qwen3.5-4b` and register your tasks again for the new model.
- **Serving engine:** The serving image uses vLLM 0.31.0.

The upgrade notes below say who is affected, and what to do.

## Upgrade notes

::upstream{file="docs/upgrading.md" depth="3"}

## The changelog

::upstream{file="CHANGELOG.md"}

## What next

- [Upgrade](/docs/upgrading/): the steps of every upgrade.
- [Choosing a model](/docs/bases/): which model is the default, and why.
- [Evaluate a task](/docs/evaluation-card/): check your application after an upgrade.
