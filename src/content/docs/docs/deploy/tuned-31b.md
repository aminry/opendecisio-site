---
title: Serve Decisio 31B
description: Run Decisio 31B, a Gemma 4 31B tuned for decisions and the most accurate Decisio model, on an NVIDIA GPU, a 64 GB Mac or Ollama, with calibrated probabilities or committed yes/no answers.
---

<!-- Site-written: the Serve Decisio 31B guide. The repositories, sizes, accuracy and memory figures are decisio's README at the pinned release ("The 31B") and docs/running.md ("The tuned 31B"; src/config/sourced.mjs holds each line). -->

::covers{links="README.md#the-31b=which-repository-do-you-pick docs/running.md#the-tuned-31b=start-it"}

Decisio 31B is the most accurate Decisio model: it answers closed questions about a text or a picture, with a probability for every option.
Pick it for choices among several options and for text in other languages, when a wrong answer costs more than a bigger machine.
Pick [Decisio v3](/docs/deploy/tuned-12b/) when memory, price or speed matter more.

On a Linux machine with one NVIDIA GPU and Python 3.12, this starts the calibrated one:

::site-block{name="tuned-31b-start"}

<span class="fp-anchor" id="1-pick-the-repository"></span>

## Which repository do you pick?

Every repository holds the same weights in one of two flavors, and every one has a `commit` twin:

| Flavor | Use it when |
| --- | --- |
| `calibrated`, recommended | you use the probabilities themselves: thresholds, ranking, expected values |
| `commit` | you act on yes/no answers: a yes/no between 20% and 80% is reported as 20% or 80%; the answer never changes |

| Format | Repository | Size | Runs on |
| --- | --- | --- | --- |
| FP8 | `tachara-ai/Decisio-31b-tuned-v1-fp8-calibrated` | 33 GB | an NVIDIA GPU, measured on 96 GB; decisio 0.60.0 or later |
| MLX 6-bit | `tachara-ai/Decisio-31b-tuned-v1-mlx-calibrated` | 25 GB | a Mac with Apple silicon and 64 GB; 26.8 to 38.7 GB in use, by text length |
| Ollama | `aminroudaki/decisio-31b-tuned-v1` (`q4_k_m`, `q8_0`) | 19.9 / 33.8 GB | `q4_k_m`: about 18 GB in use; `q8_0` needs more than 64 GB, so on a 64 GB Mac use `q4_k_m` or MLX 6-bit |

For the `commit` flavor, end the repository's name in `-commit` instead of `-calibrated`.

## How accurate is it?

On held-out questions it answers 84.8% right on a mixed set of 800 against 81.5% for Decisio v3, both as served with the calculator on, and 71.3% against 66.4% on 4,848 questions in other languages.
It reads pictures with `--images on`, in every format.

::source[Held-out questions, each model at its own temperatures; they are not scores on an independent benchmark. The mixed set and a 1,178-question check were also used to choose the checkpoint; the questions in other languages were not. The training data is not disclosed. decisio's README.]

<span class="fp-anchor" id="2-start-it"></span>

## Start it

- **`--base owner/name`** takes the repository's weights and its settings, the calculator included; no other flag is needed.
- **`--images on`** turns on pictures; the commands here include it.
- **Pin a revision** with `@`, as `--base tachara-ai/Decisio-31b-tuned-v1-fp8-calibrated@<revision>`.

## Serve it on a Mac

A Mac with Apple silicon and 64 GB serves the 6-bit MLX repository:

::site-block{name="tuned-31b-mlx-start"}

The model takes 26.8 GB after loading and up to 38.7 GB with a 32,000-token text.
Close memory-hungry programs before you start it, and run one model server at a time.
A Mac with less than 64 GB is not supported.

## Pull it on Ollama

`ollama pull aminroudaki/decisio-31b-tuned-v1` takes the `q4_k_m` file (19.9 GB, about 18 GB in use); the `q8_0` tag (33.8 GB) needs more than 64 GB of memory.
Ollama answers the same `/v1/systemone` route with the model's own temperatures; the calculator comes only with decisio's own server.
The Modelfile sets `num_ctx 16384`; a longer text is refused with an error.

## How fast is it, and what does it cost?

Against Decisio v3 on one RTX PRO 6000, one request at a time, the 31B costs about 1.3 times the latency and 8 GiB more memory:

::source[One card, the same 500 held-out texts and the same calculator setting for both models; the FP8 repositories. decisio's README.]

## Good to know

- **Decisio 31B was not trained on pictures;** it reads them through the base's image path.
- **The residual head and label review are for the 12B only;** every other feature runs on the 31B.
- **The accuracy figures are on held-out questions;** your questions may differ, so check it on yours with [Evaluate your task](/docs/evaluation-card/).

## What next

- [Monitoring](/docs/monitoring/) for service metrics, dashboards and request logs.

- [Teach a task](/docs/tasks/): fit your own task on Decisio 31B.
- [Exact arithmetic](/docs/calculator/): what the calculator adds to bills, invoices, payslips and dates.
- [Choosing a model](/docs/bases/): the untrained models and their flavors.
