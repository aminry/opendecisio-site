---
title: Ask about images
description: Ask yes/no, choice and score questions about pictures, and find an object in one with a Box question, on a server started with images on.
---

<!-- Site-written: the Ask about images guide. Its facts are decisio's docs/api.md, docs/box.md, docs/running.md, docs/upgrading.md, docs/reference/flags.md and EVAL_CARD.md at the pinned release (src/config/sourced.mjs checks them). -->

::covers{links="docs/api.md#images=2-send-the-images docs/api.md#images-on-gemma-4---images-on=start-a-server-for-images docs/box.md=ask-where-something-is docs/running.md#images-on-qwen35-9b---images-on=qwen35-9b docs/running.md#images-on-qwen38-27b---images-on=qwen38-27b EVAL_CARD.md#1013-qwen35-9b-image-decisions=qwen35-9b EVAL_CARD.md#1014-qwen38-27b-image-decisions=qwen38-27b docs/box.md#box-on-qwen38-27b=box-on-qwen38-27b docs/box.md#not-on-qwen35-9b=not-on-qwen35-9b EVAL_CARD.md#1015-box-on-qwen35-9b-and-qwen38-27b=box-on-qwen38-27b"}

A picture goes in the request, and the answer is the one you already read for text.
This script sends one photo as a data URL and asks whether the parcel in it is damaged:

```python
import base64
import json
import urllib.request

with open("photo.jpg", "rb") as f:
    image = "data:image/jpeg;base64," + base64.b64encode(f.read()).decode()

body = {
    "state": "A photo of a delivered parcel.",
    "images": [image],
    "questions": {"damaged": {"type": "noul", "instructions": "Is the parcel visibly damaged?"}},
}
request = urllib.request.Request(
    "http://127.0.0.1:8000/v1/systemone",
    data=json.dumps(body).encode(),
    headers={"Content-Type": "application/json"},
)
with urllib.request.urlopen(request) as response:
    print("damaged:", json.load(response)["answers"]["damaged"]["noul"])
```

It prints the probability that the parcel is damaged.
Choice and score questions work the same way, and a Box question finds where something is in the picture.

## Start a server for images

A Gemma 4 base started with `--images on` reads the pictures with the engine that reads its text.
There is no second engine and no second copy of the weights:

::site-block{name="images-start"}

- Gemma 4 12B, including Decisio v3 and the FP8 repositories, and Gemma 4 31B take `--images on`, on the vLLM server or on a Mac.
- So do Qwen3.5-4B and [Decisio-mini-4b-v1](/docs/deploy/decisio-mini/#read-pictures), which take `--image-budget` too, at 1120 unless set: a picture costs one token per 32 by 32 pixels, up to the budget.
- [Qwen3.5-9B and Qwen3.8-27B](#choose-an-image-model) also read pictures with `--images on`.
  The 27B is NVIDIA-only.
- `--images on` does not combine with `--image-model`, `--one-engine` or `--mode packed`.
- `--max-images` is the most images one request may carry, 16 unless set.

On a Mac, the same flag works with the MLX backend and the extra `mlx-images`:

::site-block{name="images-mac-start"}

- Google's bf16 checkpoint has the vision weights.
  An MLX conversion made for text drops them and takes the base's vision add-on, which `--vision-weights` names.
- Box questions are not served on a Mac with a Gemma base; Decisio-mini-4b-v1 answers them there.

On Ollama, the untrained Gemma listing `aminroudaki/decisio-gemma` reads images through Ollama's own `images` field, on Ollama 0.40.4 or later.
Ollama puts the images before the state and has no Box question.
[On a Mac or a laptop](/docs/deploy/mac/) has the commands.

The Qwen3.6-35B-A3B base serves images through a second engine instead, started with `--image-model`:

::site-block{name="images-qwen-start"}

- Its two engines' default shares of the card fit one card together, so no memory flag is needed.
- `--one-engine` loads only the image engine and serves text on it too, for a card that cannot hold both.
- With an image engine, the longest text stays at 32,768 tokens, and a request may carry up to 128 images.

## Send the images

An image goes where its reference stands, inside the state or inside a question, and not all at the start.
A photo in the state is read by every question of the request.

A photo in a question's `instructions` or `criteria` is read by that question alone.

::figure{name="image-placement"}

Four ways to send one:

| How | What it looks like |
| --- | --- |
| A data URL in `images` | the list; an image no text names opens the state, and `[image N]` in the text places the Nth |
| A `data:image/...` URI inside the state | the image stands where the URI stands |
| An `assets` placeholder | `{"type": "image", "format": "png", "data_base64": "..."}`, named in the text, as System One sends images |
| A `multipart/form-data` request | the JSON in `request`, each file in its own part |

- The image route accepts only PNG, JPEG and WebP. An animated image is refused.
- Up to 20 MB and 20 megapixels each; a request body over 32 MiB is refused with 413.
- A multipart request needs an `X-Decisio-Client` header, any value, or it is refused with 415.
- TypeSafe's Python SDK sends images as it does to System One, with nothing added.

## Ask where something is

A Box question finds an object and answers with one box, as fractions of the image, with a confidence.
Say what to find in `instructions`, a short noun phrase:

::figure{name="image-box"}

The request:

::site-block{name="images-box-request"}

The answer:

::site-block{name="images-box-answer"}

- Multiply `left` and `right` by the image's width and `top` and `bottom` by its height to crop.
- When the model says the target is absent, the answer is the whole image at `confidence` 0.
- `confidence` is the probability that the target is in the picture times how sure the model is of the edges.
  Use it to rank and compare, not as a probability of a correct box.
- To decide in code whether something is there, ask a yes/no question beside the Box and use the Box only where it says yes.
- Ask one thing per question: to find three mugs, ask for the left, the middle and the right one.

A Box question needs a Gemma server, a Decisio-mini-4b-v1 server or a Qwen3.8-27B server started with `--images on`, on vLLM; Decisio-mini-4b-v1 answers it on a Mac too.
It is not served on a Mac with a Gemma base, by the Ollama listings or on Qwen3.5-9B.

### Box on Qwen3.8-27B

Qwen3.8-27B finds objects almost as well as Gemma 4 12B, and better than Qwen3.5-4B, on the vLLM server:
- **Generated scenes:** mean IoU 0.91, and 99% of boxes at IoU 0.5 or more (Qwen3.5-4B: 0.66 and 70%; Gemma 4 12B at budget 560: 0.93 and 99%).
- **Real photographs:** 0.82 and 89%, a little above the 4B's 0.81 and 87%.
- **"Is it there":** its `confidence` tells present from absent targets with an AUROC of 0.93 on the generated scenes, against the 4B's 0.80; a yes/no question beside the Box is still the way to decide.
- **Large pictures:** its default budget of 16,384 tokens reads a large picture at its own size, and its lead over the 4B is the same on pictures over 1.1 megapixels and on the others.

::source[Box on Qwen3.5-9B and Qwen3.8-27B, 2026-12-26, one RTX PRO 6000 Blackwell, decisio 0.69.0 evaluation card, section 10.15.]

It asks and answers as Qwen3.5-4B and Decisio-mini-4b-v1 do, with the same fields, headers and refusals, and never replies that a target is absent.
A Box question took 1.3 s at the median, one per request, against 0.44 s on the 4B.
Start it with `--base qwen3.8-27b --images on` ([Qwen3.8-27B](#qwen38-27b)).

### Not on Qwen3.5-9B

A server on Qwen3.5-9B refuses a request with a Box question with 422, on vLLM and on a Mac, and the message names the bases that answer one.
`/health` reports `images.box` as false, and a request without a Box question is answered as before, pictures included.
On plain pictures this model writes the box in the picture's pixels instead of on the grid the server reads, and the reply looks the same either way, so a box could be wrong with no error.
For Box, serve Qwen3.8-27B or Qwen3.5-4B, Decisio-mini-4b-v1 included.

## Choose an image model

The tuned 12B ([Decisio v3](/docs/deploy/tuned-12b/)) remains the recommended model for images.
Two other bases are available for satellite imagery, German questions and reading printed numbers on pages.
The models were measured on an RTX PRO 6000 Blackwell (96 GB) with vLLM 0.31.0, a 32,768-token context and up to six images per request.

The reference is the FP8 calibrated tuned 12B at image budget 560.
The two new bases were measured at their default image budget of 16,384 tokens.

### Qwen3.5-9B

Qwen3.5-9B is a small image model with a 6-bit MLX conversion for Apple silicon.
On 2,584 labelled image questions held apart from temperature fitting, its accuracy was 88.0% and the tuned 12B’s was 86.5% (+1.43 points, paired 95% interval +0.31 to +2.55).

| Image questions | Number | Tuned 12B | Qwen3.5-9B | Accuracy change (points, paired 95% interval) |
| --- | ---: | ---: | ---: | --- |
| EuroSAT satellite images | 318 | 44.7% | 58.8% | +14.15 (+9.12, +19.18) |
| German questions | 216 | 87.0% | 95.8% | +8.80 (+4.63, +12.96) |
| Printed-number reading | 592 | 93.1% | 98.0% | +4.90 (+2.87, +6.93) |

::source[Image comparison, 2026-12-17, decisio 0.64.0 evaluation card, section 10.13.]

Start it on an NVIDIA server from the pinned bf16 checkpoint:

::upstream{file="docs/running.md" section="Images on Qwen3.5-9B (--images on)" block="1"}

On a Mac, use the conversion with its vision weights from a release checkout:

::upstream{file="docs/running.md" section="Images on Qwen3.5-9B (--images on)" block="2"}

Accuracy fell on receipts, score questions and generated scenes.

| Image questions | Number | Accuracy change (points, paired 95% interval) |
| --- | ---: | --- |
| CORD receipts (Indonesian) | 362 | -5.52 (-8.01, -3.31) |
| Score questions | 71 | -8.45 (-16.90, -1.41) |
| Generated scenes | 208 | -4.33 (-7.69, -0.96) |
| Fashion-MNIST clothing images | 321 | -3.74 (-8.72, +0.93) |

The interval for clothing images includes zero.

In 100 first reads of one image question at concurrency eight, median vLLM latency was 1,648.4 ms and p90 was 7,144.6 ms.
Single-question latency at concurrency one has yet to be measured on vLLM.

On a 64 GB Mac, all 100 top answers in the conversion check agreed with vLLM, median latency was 509.5 ms and p90 was 17,122.1 ms.
Peak MLX memory was 11.4 GB, and peak process footprint was 18.3 GiB.

The conversion check ran one-token generation without HTTP serving.
HTTP latency and full-context memory have yet to be measured.

### Qwen3.8-27B

Qwen3.8-27B FP8 is an option for better-calibrated image probabilities on an NVIDIA card.
Expected calibration error (ECE) measures how closely stated probabilities match observed correctness.
On the same image questions after temperature fitting, ECE (10 bins) was 0.0124 for the 27B and 0.0247 for the tuned 12B (paired 95% interval for the difference -0.0234 to -0.0004).

| Image questions | Number | Tuned 12B | Qwen3.8-27B | Accuracy change (points, paired 95% interval) |
| --- | ---: | ---: | ---: | --- |
| All image questions | 2,584 | 86.5% | 88.7% | +2.13 (+1.01, +3.25) |
| EuroSAT satellite images | 318 | 44.7% | 64.8% | +20.13 (+14.47, +25.79) |
| German questions | 216 | 87.0% | 96.3% | +9.26 (+5.56, +13.43) |
| Printed-number reading | 592 | 93.1% | 97.6% | +4.56 (+2.53, +6.76) |

::source[Image comparison, 2026-12-17, decisio 0.64.0 evaluation card, section 10.14.]

Start the server with the pinned FP8 checkpoint.
`--base qwen3.8-27b` downloads it from `tachara-ai/decisio-qwen3.8-27b`, a byte-for-byte copy of Qwen's `Qwen/Qwen3.8-27B-FP8`, and `--model Qwen/Qwen3.8-27B-FP8` serves Qwen's repository instead, with the same tensors:

::upstream{file="docs/running.md" section="Images on Qwen3.8-27B (--images on)" block="1"}

On a 96 GB GPU, the 27B image server can share the card with the tuned 12B text server.
Start these two commands in separate terminals on the same card, then send image questions to port 8001:

::upstream{file="docs/running.md" section="Images on Qwen3.8-27B (--images on)" block="2"}

At a GPU share of 0.49 or less the 27B defaults to 128 sequences and refuses a larger explicit `max_num_seqs`.
At the measured allocation, 256 sequences failed to fit.
With 128, both servers ran and the text server stayed healthy.

The combined allocation was 95,366 of 97,887 MiB.

| One-question latency at concurrency one (100 reads each) | Tuned 12B median / p90 | Qwen3.8-27B median / p90 |
| --- | ---: | ---: |
| First image read | 155.9 / 383.6 ms | 757.1 / 3,094.4 ms |
| Cached image | 105.6 / 271.1 ms | 114.2 / 288.6 ms |

On 321 Fashion-MNIST clothing images, accuracy was 62.3% for the 27B and 71.3% for the tuned 12B (-9.03 points, paired 95% interval -13.71 to -4.36).
Its first image read takes substantially longer at the selected budget.

The 6-bit Mac conversion was stopped by the memory guard before any reads on a 64 GB Mac.
This base is vLLM-only.

It also answers [Box questions](#box-on-qwen38-27b), near Gemma 4 12B on generated scenes.

### Limits of the two bases

Both bases use their own multimodal class with thinking off and have no intent head.
Text-only accuracy and image probability calibration at the smaller budget on the held-apart questions have yet to be measured.
Qwen3.8-27B answers [Box questions](#box-on-qwen38-27b), and Qwen3.5-9B [refuses them](#not-on-qwen35-9b).

Printed-number recognition is a narrower ability than general document understanding.

Use `--images on` for these models.
`--image-model` is refused.

## Choose the image budget

`--image-budget` is the soft tokens one image may take: 70, 140, 280, 560 or 1120.
On a Gemma base the picture is scaled to fill it, so a bigger budget gives small objects more tokens and costs more per image.

Qwen3.5-9B and Qwen3.8-27B also accept 16,384, their default, at most 16,777,216 pixels.
Set `--image-budget 560` for a cap of 573,440 pixels.
The dense Qwen bases use the budget as an upper bound.

| Model | Default budget | What to know |
| --- | --- | --- |
| Gemma 4 12B | 560 | 1120 is refused at start: the 12B's window is 1,024 tokens, shorter than the block |
| Gemma 4 31B | 280 | 1120 is an opt-in; the 31B reads pictures through its own vision encoder |

::figure{name="image-budget"}

At 560 an image costs about 1.8 times the tokens of 280, and Box answers read better.
A small object in a large image is found better after you crop to its region and ask again, or at a higher budget.

A first read, with the image new to the server, was a median of this many milliseconds for one image, on one RTX PRO 6000 Blackwell at 600 W, with generated 512 by 512 pictures:

| Model and budget | One image (ms) | Four images (ms) | Sixteen images (ms) |
| --- | ---: | ---: | ---: |
| Gemma 4 12B, 280 | 85 | 202 | 727 |
| Gemma 4 12B, 560 | 117 | 353 | 1,379 |
| Gemma 4 31B, 280 | 143 | 372 | 1,426 |
| Gemma 4 31B, 1120 | 504 | 1,955 | 8,728 |
| Decisio-mini-4b-v1, 256 tokens a picture | 59 | 107 | 333 |

A second question on the same pictures reads them from the cache.
`/health` reports the budget in use and the budgets the base allows.

## Read the probabilities

Probabilities for a request with images are read at a temperature fitted for images.
Gemma 4 31B multiplies its text temperature by 1.376, fitted on images at budget 280.
Gemma 4 12B reads images at its text temperatures.

The Qwen route reads at 0.80, fitted on its layout.
Qwen3.5-9B and Qwen3.8-27B multiply their text temperature of 1.0 by 1.2014 and 1.0753 respectively (rounded), fitted at their default image size on 2,370 labelled questions.

An adapter keeps its own temperatures.
The image figures above use the FP8 calibrated Decisio v3 checkpoint at budget 560 as the tuned 12B reference.

## Teach and certify a question about pictures

A question you ask about your own pictures again and again can be taught from labelled pictures, as a text question is.
The server keeps a calibration only if it does no harm on your labels, and a certificate marks the answers you can act on without a review.

On every Gemma 4 12B, Decisio v3 and its FP8 repository included, the [residual head](/docs/tasks/residual-head/) also learns from your labels what the model's own answer misses: on land-use satellite pictures it took accuracy from 50.7% to 86.1% at 200 labels.
[Image tasks](/docs/tasks/#image-tasks) has the registration, [Correct a task with the residual head](/docs/tasks/residual-head/) the server setting, and [Certify answers](/docs/tasks/certify/#image-tasks) the certificate.

To ask several certified questions about one picture in one request, register the tasks state first (`"layout": "plain"`): on vLLM, six took 1.67 times the server time of the same request with no task, against 3.74 under the header layout.
[Make task requests fast](/docs/tasks/fast-requests/) has the options and what each costs in answers.

The server can also say "can't tell" on pictures the question cannot be answered on, from a threshold registered on labelled pictures: on a yes/no question about pets with satellite pictures mixed in, it abstained on all 107 unanswerable held-out pictures with no false abstention.
[Abstain on pictures](/docs/tasks/certify/#abstain-on-pictures) has how, and where it did not apply.

## Limits

- **The 31B's text answers can shift with images on.**
  The 31B then serves text requests through its multimodal class too.
  On 100 BANKING77 questions the right answers moved from 73 to 69 at budget 280, beyond the spread between two images-off starts.
  A deployment that serves mostly text on the 31B can keep images off, or serve images from a separate server.
- **The 12B refuses budget 1120.**
- **Only image tasks apply to a request with images.**
  An [image task](/docs/tasks/#image-tasks), registered from labelled pictures, brings calibration, the residual head on Gemma 4 12B and a certificate, and an [abstention threshold](/docs/tasks/certify/#abstain-on-pictures) registered on pictures applies too; no text task, text threshold, intent head, fast table or thinking when unsure is applied.
- **Box needs a vLLM server, or Decisio-mini-4b-v1 on a Mac.**
  It is not answered on a Mac with a Gemma base, by the Ollama listings, on the `--image-model` route or on Qwen3.5-9B.
- **The Qwen route's figures were measured on its earlier layout.**
  `--image-prompt legacy` keeps that layout, is deprecated, and a later release removes it.
- **Generated scenes are easier than photographs.**
  Measure your own pictures before you rely on a figure.

## What next

- [Server flags](/docs/flags/): every flag of the image engines.
- [The HTTP API](/docs/api/): the images field, the multipart form and the System One `assets` field.
- [Requirements and limits](/docs/limits/): what was measured on what.
- [Release notes](/docs/releases/): what changed in each release.
- [Images on Gemma 4](https://github.com/aminry/decisio/blob/v0.47.0/docs/design/gemma-images.md): how a request's images reach the prompt, who sees them and where the cache ends, for anyone who wants the design.
