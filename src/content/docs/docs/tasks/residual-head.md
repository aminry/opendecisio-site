---
title: Correct a task with the residual head
description: When a taught task still gets too many answers wrong, on texts or on pictures, the residual head learns from your labels what the model's answer misses, and the server keeps it only where it helps.
---

<!-- Site-written: the residual head guide, rewritten from decisio's docs/tasks.md ("The residual head", "On image tasks") and docs/monitoring.md at the pinned release, with the measured figures of runs/2026-12-25_image-residual-head/ as decisio's docs give them; the start commands are site blocks whose engine setting is read from docs/tasks.md (src/lib/site-blocks.mjs); the facts are checked by src/config/sourced.mjs. -->

::covers{links="docs/tasks.md#the-residual-head docs/tasks.md#on-image-tasks"}

You taught a task, and it still gets too many answers wrong: a land-use question about satellite pictures, or a choice of many options on your own texts.
Calibration makes the model's confidence honest, but it cannot change what the model sees.
The residual head can: it learns from your labelled examples what the model's answer misses, reading the model's own internal states, and the server keeps it only where it helps on examples it was not fitted on.

## Where it works

It gains the most where the model alone is weakest, and it did no harm where the model was already right.
On pictures, measured offline on Decisio v3:

| Task | Labels | Accuracy without, with the head | Log loss without, with |
| --- | ---: | --- | --- |
| Land use (EuroSAT, 10 options) | 200 | 50.7%, 86.1% | 1.397, 0.436 |
| Land use | 100 | 47.1%, 66.8% | 1.490, 0.955 |
| Garment type (Fashion-MNIST, 10 options) | 200 | 71.3%, 76.8% | 0.813, 0.673 |
| Garment type | 100 | 70.9%, 73.0% | 0.835, 0.769 |
| Footwear or not (yes/no) | 200 | 96.2%, 99.7% | 0.105, 0.008 |
| Cat or not (Oxford-IIIT Pet, yes/no) | 200 | 100%, 100% | 0.0141, 0.0001 |

::source[Means over 20 draws of the labelled examples, half of them held back for a certificate, on the same 320 held-out pictures per set, each picture alone in the request; Decisio v3's six-bit MLX conversion on a Mac, decisio 0.68.0, 2026-12-25; decisio's run record runs/2026-12-25_image-residual-head/ and docs/tasks.md, "On image tasks".]

No task got worse in accuracy, log loss or calibration error, and every certified error stayed within the noise of its target.
On text, English tasks gained about 2.0 accuracy points at 200 labelled examples (five tasks), and multilingual topic and sentiment tasks a median of about 0.7 points across 25 languages, with no loss in any language tested.

- **A good fit:** a choice of many options that the model confuses, such as land use or garment type, with 200 labelled examples.
- **Little to gain:** a question the model already gets right, such as cat or not, where accuracy stays at 100% and only the log loss falls.

## Quick start

**1. Start the server.**
On vLLM, the engine must read layer 36's mean, which is off by default.
Add the engine setting to the start:

::site-block{name="residual-head-start"}

For text tasks alone, leave out `--images on`; `--base gemma-4-12b` serves Google's 12B instead of Decisio v3.

On a Mac (`--backend mlx`), an image task needs nothing extra: the image engine reads the mean in the state's own forward, so a question whose state was just read costs no extra call.

::site-block{name="residual-head-mac-start"}

**2. Register the task with more than 50 labelled examples.**
Register it as usual: [Teach a task](/docs/tasks/#3-register) for texts, or the [image task script](/docs/tasks/#register-an-image-task) for pictures, which prints `head_v2` for you.

**3. Read `head_v2`.**
Every task's record has it, in the registration response and in `GET /v1/tasks/{id}`:

::site-block{name="residual-head-read"}

| Field | What it says |
| --- | --- |
| `applied` | `true` when later questions of the task are answered with the head; `false` when the task serves exactly as without it |
| `reason` | why the head is off: the base, the question, too few examples, the engine setting missing, or cross-validation preferring the answer without it |
| `weight` | the share the label count allows ([below](#how-it-decides-to-keep-itself)) |
| `alpha_fitted`, `alpha` | the correction cross-validation fitted, and the weighted one that serves |
| `cv_logloss`, `lambda`, `layer`, `n_request` | the five-fold evidence, the penalty chosen, the layer read, and the examples counted |

**4. Check that it is serving.**
The [metrics](#metrics-to-watch) count the head's registrations and answers:

::site-block{name="residual-head-metrics"}

## How it decides to keep itself

The head is a small linear layer on the mean of the model's layer-36 states over your text or your picture.
It corrects the answer the task serves without it, its calibration or the model's own confidence, so it only moves what that answer got wrong on your examples.

1. **It counts your labels.** At 50 labelled examples or fewer there is no head, and the task is served exactly as before.
2. **It checks itself on examples it was not fitted on.** Your examples are split into five folds, and the head is fitted on four and scored on the fifth, in turn, at each penalty strength and with no head at all.
3. **It keeps itself only if it wins.** If no head scores best, or the fitted weight is 0, the head is off and the task is served exactly as before, bit for bit.
4. **It grows with your labels.** A kept head serves at a weight set by the label count: `clip((n - 50) / 150, 0, 1)`.

| Labelled examples | Weight of the head |
| ---: | --- |
| 50 or fewer | none |
| 51 | 1/150 |
| 125 | half |
| 200 or more | full |

On an image task, the head is fitted after the [no-harm gate](/docs/tasks/#what-the-gate-does) has decided, on what the task serves: the calibration where the gate kept it, else the model's own confidence.
It reads the mean over the picture's own tokens, from its begin-of-image token to its end-of-image token, not the state's text.

## Which models get it

| Model | Text tasks | Image tasks |
| --- | --- | --- |
| Gemma 4 12B in bf16 on vLLM (`--base gemma-4-12b`) | yes, with the engine setting | yes, with the engine setting and `--images on` |
| Decisio v3 in bf16 on vLLM (`tachara-ai/Decisio-12b-tuned-v3-calibrated`) | yes, with the engine setting | yes, with the engine setting and `--images on` |
| Gemma 4 12B and Decisio v3 on a Mac (MLX) | no | yes, with `--images on` and nothing else |
| Gemma 4 12B in FP8, Decisio v3's FP8 repository included | not yet | not yet |
| Gemma 4 31B, the Qwen bases and Decisio-mini-4b-v1 | no | no |

The FP8 12B is its own base, and it does not get the head yet.
On a model without the head, a task registers with `head_v2.applied` false, `head_v2.reason` says why, and the task serves exactly as it did.

The question must be a choice of 3 or more options that have content of their own, which the [intent head](/docs/tasks/#4-read-what-it-kept) does not serve; on an image task, a yes/no question too.
A two-option choice, a text yes/no question, a score question, options that change with every request, and letter-choice options ("option A", with nothing of their own) get no head.

## Certificates with the head

A certificate made from examples is made on the answers the task serves, with the head where it is kept, so a weak question can certify answers it could not before.
On land use at 200 labels, the head took the share certified at a 10% target from none to 27%; on footwear at 100 labels, from 68.4% to 93.4%.

- **Register, then certify.** A task whose head, calibration or fit is edited is suspended, as before: register and [certify](/docs/tasks/certify/) it again.
- **Turning the setting on later.** A task registered on a server without the engine setting serves without the head even when the server is started again with it, until you register it again.
- **Certificates from traffic labels** do not read the head: their certified answers are served without it.

## Metrics to watch

| Metric | Type | Labels | Meaning |
| --- | --- | --- | --- |
| `decisio_teach_residual_head_registrations_total` | counter | route, applied | Successful task registrations from examples, by route (`text` or `image`) and by whether the head was kept (`true`) or not (`false`). |
| `decisio_teach_residual_head_answers_total` | counter | route | Answers served with a task's residual head, by route. |

A registration with `applied="false"` where you expected the head means its `reason` has something to fix; an answers counter that stays flat while the task answers means the head is not serving.
In `/health`, `systemone.readout_tasks.<id>.head_v2` is `true` for each task the head serves, and `systemone.head_v2_skipped` counts the text requests served without it because their state could not be found in their prompt.
[Monitoring](/docs/monitoring/#features) has the rest of the task metrics.

## What it costs

- **On vLLM:** a state's mean is read in one more engine call the first time that state is asked about, without the prefix cache; on a picture, that call computes the whole prompt.
  The server keeps the mean, so later questions about the same state reuse it.
- **On a Mac, for image tasks:** no extra call; the mean comes out of the state's own forward.

## Limits

- **Not with two orders or thinking.** The head is not applied with `orders: 2` or thinking when unsure, which serve the task as before.
- **Measured on pictures in one setup.** One base on a Mac, with each picture alone in the request; states that mix text and pictures, several pictures, and other bases were not measured.
- **Fewer labels, less gain.** At 100 labelled examples the head serves at about a third of its weight, which is where it leaves the most on the table.
- **Text calibration.** A small calibration worsening is possible on some topic and sentiment tasks, and a calibration offset of about one point was measured on one English task.
- **Kept by chance.** On a state that carries nothing useful, the head's weight is fitted small, but it can still be kept by chance.
- **Older tasks.** Image tasks registered before decisio 0.68.0 serve as they did, with no head, until you register them again.

## What next

- [Teach a task](/docs/tasks/): register a task from your labelled examples.
- [Image tasks](/docs/tasks/#image-tasks): teach a question about your own pictures.
- [Certify answers](/docs/tasks/certify/): the answers you can act on without a review.
- [Monitoring](/docs/monitoring/): every metric the server exports.
