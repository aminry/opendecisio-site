---
title: Serve Decisio-mini-4b-v1
description: Run Decisio-mini-4b-v1, a small Qwen3.5-4B tuned for decisions, on one GPU, a Mac or Ollama, with exact arithmetic and pictures, from 9.3 GB of weights.
---

<!-- Site-written: the Serve Decisio-mini-4b-v1 guide. The repositories and start commands are the model cards' (tachara-ai/Decisio-mini-4b-v1, -calibrated and -mlx8-calibrated) with the install pinned to the release; the measurements and the served names are decisio's docs/running.md and docs/upgrading.md at the pinned release (src/config/sourced.mjs checks them); the Ollama pull and request are run against the listing (verification/ollama.json). -->

::covers{links="docs/running.md#images-on-qwen35-4b---images-on=read-pictures"}

Decisio-mini-4b-v1 is for a small machine that has to answer fast: one GPU with room to spare, a Mac, or a laptop with Ollama.
It is a Qwen3.5-4B fully fine-tuned for decisions, 9.3 GB in bf16, with a probability for every option and exact arithmetic for bills, invoices, payslips and dates built in.
It reads pictures too.

On a Linux machine with one NVIDIA GPU and Python 3.12, this starts the commit flavor:

::site-block{name="mini-start"}

The first start downloads the model (9.3 GB) and the calculator's small tagger, and `--images on` lets a request carry a picture.

<span class="fp-anchor" id="1-pick-the-repository"></span>

## Which repository do you pick?

Every repository holds the same weights in one of two flavors:

| Flavor | Use it when |
| --- | --- |
| `commit` | you act on yes/no answers: a yes/no between 20% and 80% is reported as 20% or 80%; the answer never changes |
| `calibrated` | you use the probabilities themselves: thresholds, ranking, expected values |

| Format, size | Repository | Flavor | Runs on |
| --- | --- | --- | --- |
| bf16, 9.3 GB | `tachara-ai/Decisio-mini-4b-v1` | commit | an NVIDIA GPU |
| bf16, 9.3 GB | `tachara-ai/Decisio-mini-4b-v1-calibrated` | calibrated | an NVIDIA GPU |
| MLX 8-bit, 4.5 GB | `tachara-ai/Decisio-mini-4b-v1-mlx8-calibrated` | calibrated | a Mac with Apple silicon |
| Ollama `q8_0`, 5.3 GB | `aminroudaki/decisio-mini-4b-v1` (also `latest`) | calibrated | any machine with Ollama |

The bf16 and MLX repositories serve with the calculator on, and a Mac is offered the calibrated flavor only.
The Ollama listing has none: it comes only with decisio's own server.

## How accurate is it?

Across 11,870 held-out questions in five sets, Decisio-mini-4b-v1 was right on 71.7% where the Qwen3.5-4B it is built on was right on 57.4%.
On a 1,178-question check outside its training distribution, it was right on 81.1% against the base's 71.6%.

By question type, on 800 of those held-out questions (386 yes/no, 299 choice and 115 score):

| Questions | Decisio-mini-4b-v1 | Qwen3.5-4B, untrained |
| --- | --- | --- |
| All | 80.9% | 54.0% |
| Choice | 75.3% | 52.2% |
| Yes/no | 88.6% | 62.2% |
| Score | 69.6% | 31.3% |

Its probabilities are calibrated: on average they are off by 3.0 points from how often it is right, and the untrained model's by 12.0.
Scores are the least settled, off by 11.9 points, and yes/no by 5.3.

::source[Held-out questions never trained on, each model read the same way (bf16, the same prompt layout, without the calculator); they are not scores on an independent benchmark. Read on 2026-11-26, the tuned model at the calibrated flavor's temperatures and the base at its own, calibration error over 15 bins. The model's Hugging Face card and decisio's docs/running.md.]

<span class="fp-anchor" id="2-start-it"></span>

## Start it

- **`--base owner/name`** takes the repository's weights and its settings, the calculator included; no other flag is needed.
- **A flag you give still applies,** and is recorded as an override, as on [a flavor](/docs/bases/#serve-a-flavor).
- **Pin a revision** with `@`, as `--base tachara-ai/Decisio-mini-4b-v1@<revision>`: each repository's page lists its revisions.

<span class="fp-anchor" id="read-pictures"></span>

## Read pictures

The start command above has `--images on`, and the same engine that reads the text reads the pictures.

- Text answers are the same with images on: 300 held-out text questions gave identical probabilities, all 300.
- A picture costs one token per 32 by 32 pixels, at most `--image-budget` tokens: 70, 140, 280, 560 or 1120, and 1120 unless set.
- A larger picture is scaled down to fit the budget, so a large photo is not slow.
- A Box question finds an object in a picture, on a GPU and on a Mac, with no other flag.
- The calculator does not run on a request with pictures, and a registered task does only when it is an [image task](/docs/tasks/#image-tasks), taught from labelled pictures.
- [Ask about images](/docs/images/) has the request.

On 257 image questions about synthetic scenes and real photos, it was right on 90.27%, where Qwen3.5-4B was right on 88.33%.
A new picture took a median of 87 ms, and 31 ms when the same picture was asked about again.
A new 512 by 512 picture took a median of 59 ms in a request of its own, 107 ms with four in one request and 333 ms with sixteen.

::source[One RTX PRO 6000 (96 GB), vLLM 0.31.0, bf16, one picture each, one request at a time; decisio's docs/running.md.]

## Serve it on a Mac

decisio serves the 8-bit MLX repository on a Mac with Apple silicon, with pictures on:

::site-block{name="mini-mlx-start"}

The weights take 4.5 GB, and MLX peaks at 6.4, 7.3 and 9.5 GB with about 8k, 16k and 32k tokens of text.
Against the bf16 model on vLLM, it gave the same top answer on 98.8% of 2,389 held-out questions, with a median of 297 ms per question and 883 ms at the 95th percentile.

::source[One Apple M5 Pro (64 GB), calculator on, one request at a time; decisio's docs/running.md.]

The `mlx-images` extra reads the pictures, and the vision tower, 0.67 GB, is in the repository and is downloaded once.
A new picture took a median of 721 ms on the same Mac, with the same top answer as the bf16 model on 99.2% of the image questions, and a new 512 by 512 picture a median of 0.39 s.

## How fast is it?

One question, median and 95th percentile, with the first start's time:

| Setup | Weights | First start, with the download | One question |
| --- | --- | --- | --- |
| RTX PRO 6000, bf16 | 9.3 GB | 2 min 4 s to install, 5 min 45 s to start | 100 / 239 ms |
| Mac M5 Pro (64 GB), MLX 8-bit | 4.5 GB | 30 s to install, 1 min 7 s to start | 297 / 883 ms |

::source[One request at a time with three questions over 500 texts of mixed length on the GPU (a median of 341 words, up to 4,421), decisio 0.59.0 installed with pip and the published repositories; the Mac's is the 2,389 held-out questions above; decisio's docs/running.md.]

A second start with the weights cached took 3 min on the GPU.
A text can be up to 32,768 tokens on a GPU and 32,767 on a Mac, and the weights take 7.94 GiB on a card, with 73.78 GiB left for the cache at the default share.

## Pull it on Ollama

Ollama 0.40.4 or later runs the listing on Mac, Linux or Windows:

::site-block{name="ollama-pull-mini"}

Ask a question on Ollama's decision route, on port 11434, with the listing named in `model`; a picture goes in the request's `images` field, base64-encoded:

::site-block{name="ollama-request-mini"}

Ollama answers with the model's own temperatures and reads a picture through the listing's projector.

Its context is 16,384 tokens, and it took 7.6 GB in Ollama on the Mac.
On 100 texts it gave the same top answer as decisio's Mac build on 93.3% of 300 answers.
It gave the same top answer as the bf16 model on 99.2% of the image questions above.

[On a Mac or a laptop](/docs/deploy/mac/#on-a-laptop-with-ollama) says how Ollama differs from a decisio server.

<span class="fp-anchor" id="6-check-what-it-serves"></span>

## Check what it serves

`GET /v1/models` and `/health` report the served name: `Decisio-mini-4b-v1-commit`, or `Decisio-mini-4b-v1-mlx8-calibrated` on a Mac.

<span class="fp-anchor" id="7-teach-and-certify-on-it"></span>

## Teach and certify on it

Tasks and certificates are per model and per flavor: register and certify your tasks again on Decisio-mini-4b-v1, as on [Teach a task](/docs/tasks/).

## Good to know

- **It was tuned on text;** its picture reading is the base's, measured on one set of 257 questions.
- **Its gains are largest on questions about the text it is given;** it is weaker on some general-knowledge choice sets.
- **Arithmetic over a text is its hardest area;** the calculator puts exact line values in front of it where it can read them.
- **It is English-centred:** trained and measured mostly in English.
- **The accuracy figures are on held-out questions of the training distribution;** your questions may differ, so check it on yours with [Evaluate your task](/docs/evaluation-card/).

The weights are Apache-2.0, as the base's, and the training data is not disclosed.

## What next

- [Monitoring](/docs/monitoring/) for service metrics, dashboards and request logs.

- [Teach a task](/docs/tasks/): fit your own task on Decisio-mini-4b-v1.
- [Exact arithmetic](/docs/calculator/): what the calculator adds to bills, invoices, payslips and dates.
- [Ask about images](/docs/images/): the request for a picture.
- [Choosing a model](/docs/bases/): every model and its flavors.
