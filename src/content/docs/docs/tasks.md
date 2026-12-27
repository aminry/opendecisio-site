---
title: Teach a task
description: Teach decisio a question you ask again and again, from your own labelled examples. The model does not change; the server learns what your labels mean.
---

<!-- Site-written: the first of the three Teach and trust guides, rewritten from decisio's docs/tasks.md at the pinned release, whose commands it shows (::upstream); what teaching did is EVAL_CARD.md section 7.2's, through src/lib/teach.mjs; the other facts are docs/tasks.md's (src/config/sourced.mjs checks them). -->

::covers{links="docs/tasks.md README.md#teach-it-your-question docs/tasks.md#what-a-task-is=1-check-that-it-is-a-task docs/tasks.md#why-register-one=what-it-does docs/tasks.md#what-you-need=2-gather-your-examples docs/tasks.md#walk-through=3-register docs/tasks.md#3-read-the-response=4-read-what-it-kept docs/tasks.md#5-list-export-reload-delete=6-keep-it-across-restarts docs/tasks.md#saved-to-disk---tasks-dir=6-keep-it-across-restarts docs/tasks.md#what-you-get=what-it-does docs/tasks.md#when-it-helps-and-when-it-does-not=what-it-does docs/tasks.md#what-it-costs=what-it-costs docs/tasks.md#label-review=check-the-flagged-labels docs/tasks.md#find-common-errors docs/tasks.md#image-tasks=image-tasks"}

Register the question once, with labelled examples, and every later request that asks it is answered with what the server learned.
Run this from the root of a release checkout, with your server running.
The supplied ticket fixture gives you a complete registration to try:

::upstream{file="docs/overview.md" section="Teach it your question" block="1"}

::figure{name="teach-flow-teach"}

## 1. Check that it is a task

- A task is one question you ask again and again, with the same options in the same order every time: "Which support queue should handle this ticket?" over the same twelve queues.
- A question whose options change every time is a [dynamic task](/docs/tasks/dynamic/), when its instructions stay the same: which brand a product title names, each title with its own candidates.

## 2. Gather your examples

| You need | For |
| --- | --- |
| At least 10 labelled examples | a correction per option that removes a steady lean toward some options |
| A question with 10 or more options, and at least 2 examples of each; we recommend 10, which the measured gains used | the intent head, which learns what your labels mean in your data |
| Examples from your own traffic | the same kind of text, and the same mix of options, as the server will see |
| More examples, if you will certify | half of them are held back to set the threshold ([Certify answers](/docs/tasks/certify/)) |

Each example is one real input with the option you would want chosen, asked with the exact question and options you will use later.

## 3. Register

A task is one `POST /v1/tasks`: an `id`, and the examples, each an ordinary request with one question plus the answer you want.

::upstream{file="docs/tasks.md" section="1. Build the examples file" block="1"}

With a server running ([Get started](/docs/) starts one) and from the root of the clone, register the example's 120 tickets, from a CSV:

::upstream{file="docs/tasks.md" section="2. Register" block="1"}

To [estimate how many labels you need for a certificate](/docs/tasks/certify/#estimate-how-many-labels-you-need) from examples, you can also send a separate set of unlabelled text states in `coverage_examples`.

Registering the same `id` again replaces the task.

## 4. Read what it kept

The answer has one record for each correction, `calibration` and `head`:

| Field | What it says |
| --- | --- |
| `applied` | `true` when later questions with this option list are answered with the correction |
| `reason` | why, in words: "cross-validated gain" when it was kept, because it helped on examples it was not fitted on, or what was missing |

The server keeps a correction only when it helps on examples held out from fitting.
On Gemma 4 12B and Decisio v3, from 50 labelled examples, choice and yes/no tasks and score tasks of 3 to 4 or 10 or more levels instead get a calibration that fits a temperature and a bias per option together, weighted by how well each fit explains your examples; it is always applied, and its record says `method: "evidence_averaged_temperature_bias"`.

On Gemma 4 12B, in every form decisio serves it, a choice task of 3 or more options that the intent head does not serve can also get a residual head, recorded in `head_v2`.
It needs more than 50 labelled examples and, on vLLM, a server started with `--residual-head on`: [Correct a task with the residual head](/docs/tasks/residual-head/) shows how.

When the server declines a correction, the question is answered exactly as before:
- **Too few examples:** add more, up to 20 for the correction or 10 per option for the head, and register again. When the head is declined for this, `short_options` names the options that have too few, each with its count.
- **The plain answer is already as good:** common for a clear yes/no question.
- **Labels that disagree:** two people labelling the same kind of input differently look like noise, and the server declines.

### Update calibration from traffic

As you label live traffic, decisio can improve the probabilities your task serves by updating its temperature and per-option biases.
Register the task with `"labels": true` or full traffic label settings, then [label the answers the server draws](/docs/tasks/certify/#certify-from-traffic-labels).

The server tries a fit at 50 eligible traffic labels and each time that count doubles.
It combines the original fitting examples with sampled traffic labels and keeps the current calibration unless the new fit passes a paired test on separate audit labels.

Read the current fit in `calibration` and the last completed fit's time and label counts in `status.calibration` on `GET /v1/tasks/{id}`.
If a new fit takes effect, the status also records when and how many traffic labels it used.
A task store keeps the fit across restarts.

Automatic refits apply only to tasks that serve this calibration directly, without a head or a table that learns from traffic.
If the status says automatic refits need re-registration, register the task again to save the fitting examples' readouts.
Traffic certificates continue to use label-free scores.

### Check the flagged labels

The answer also carries `label_review`: the labelled examples whose label looks wrong, each with the option the model suggests.
A flag means the model, fitted on your other examples, is at least 90% sure of another option and gives your label 2% or less.

decisio never drops or changes a label, so check each flagged example, correct it if it is wrong, and register again.
A flag is a reason to look, not proof, and no flag does not mean every label is right.
Label review covers choice tasks of 3 or more options and yes/no tasks with at least 20 labelled examples on Gemma 4 12B and Decisio v3; elsewhere the field says why there is no review.

### Find common errors

See which labels your task confuses most often and which examples to check first.
Call `GET /v1/tasks/{id}/report` with your task ID to get the report.
It shows confusion counts, precision and recall for each label, references for the most common errors, and the label review result when a review ran.

Use the request ID and question name to look up a traffic example in your own system, or use the position in your original list to find a registration example.
Each precision and recall measure includes its sample size (`n`).
A sample size under 20 is marked `too_few`.

The report stores and returns no example text.
Register older tasks again to get the registration part of the report.

See the [HTTP API report fields](/docs/api/#task-error-report) for details.

### Correct it with the residual head

If the task still gets too many answers wrong, the residual head can learn from your labels what the model's answer misses, on every Gemma 4 12B, Decisio v3 included, for texts and for pictures.
[Correct a task with the residual head](/docs/tasks/residual-head/) has where it works, the start command and the fields to read.

## 5. Ask, and check that it applied

Ask the question exactly as registered:

::upstream{file="docs/tasks.md" section="4. Ask a question and see the task applied" block="1"}

The response header `x-decisio-tasks: ticket-routing` says the task answered it.
No header means the question matched no task: check that its question and options are exactly the ones you registered.

## 6. Keep it across restarts

Start the server with `--tasks-dir` and every task you teach is saved to disk before the server answers, and loaded again at the next start:

::upstream{file="docs/tasks.md" section="Saved to disk (--tasks-dir)" block="1" images="on"}

Put the directory on a volume that outlives the server: [Set up for production](/docs/production/#keep-tasks-across-restarts-and-replicas) has the rest, and one directory belongs to one server.

`/health` says where the server saves its tasks, and how many it loaded and applies:

::site-block{name="tasks-health"}

To move a task to another machine, export it and import it there, or start the server with `--tasks-file tasks.json`:

::upstream{file="docs/tasks.md" section="5. List, export, reload, delete" block="1"}

- A task applies only under the model it was taught on, and under the [prompt layout](/docs/layout/) it was taught under: `"layout"` at registration, or the server's.
  A task taught under the header answers header requests only, and one taught state first (`"plain"`) answers every request.
- A Gemma server that loads tasks taught under the plain layout keeps plain as its default and says so, so the tasks keep applying; requests may still ask for the header.
- Renaming, adding or reordering an option makes a new task: teach it again.
- To reproduce a task exactly, export and import it rather than registering it again.

## Image tasks

You ask the same question about your own pictures again and again: which land cover a satellite image shows, or whether a receipt's total reaches an amount.
Teach it from labelled pictures, and the server answers it with confidence checked on your own labels, corrected by the [residual head](/docs/tasks/residual-head/) on Gemma 4 12B where that helps.
Add a certificate, and the answers it certifies are the ones you can act on without a review.

### Which servers take one

| Base | Where |
| --- | --- |
| Gemma 4 12B and 31B, Decisio v3 included | the vLLM server and a Mac |
| Qwen3.5-4B | the vLLM server and a Mac |
| Qwen3.5-9B | the vLLM server and a Mac |
| Qwen3.8-27B | the vLLM server only |

Start the server with `--images on` ([Ask about images](/docs/images/#start-a-server-for-images) has the commands).
The `--image-model` route, a second engine, applies no registered task.

### Register an image task

Each example is an ordinary request with its pictures and one question, plus the answer you want, as for text:

::upstream{file="docs/tasks.md" section="Image tasks" block="1"}

- **Pictures in the state.** Send them in `images` with `[image 1]` in the state, in `assets`, or as a `data:image` URL in the state.
  A question that carries a picture of its own, in its instructions or options, is refused.
- **Choice or yes/no.** A score question is refused.
- **Pictures in every example.** A task is text or image, not both, so a registration that mixes examples with and without pictures is refused with 422.
  The same question can have a text task and an image task side by side.
- **A layout, if you name one.** Without `layout`, an image task is fitted under the server's layout, as before.
  With `"layout": "plain"` it is fitted state first, so several certified questions about one picture share its read ([Make task requests fast](/docs/tasks/fast-requests/#state-first)).

To register your own pictures, list them in `labels.csv`, one `path,label` row each (for example `photos/0001.jpg,forest`), and run this from the folder that holds them:

```python
import base64
import csv
import json
import urllib.request

question = {
    "type": "choice",
    "instructions": "Which land cover is shown?",
    "criteria": {"forest": None, "river": None, "pasture": None},
}


def data_url(path):
    kind = "png" if path.lower().endswith(".png") else "jpeg"
    with open(path, "rb") as f:
        return f"data:image/{kind};base64," + base64.b64encode(f.read()).decode()


def example(path, label):
    request = {"state": "[image 1]", "images": [data_url(path)], "questions": {"q": question}}
    return {"request": request, "answer": label}


with open("labels.csv", newline="") as f:
    rows = [row for row in csv.reader(f) if row]

body = {
    "id": "land-cover",
    "examples": [example(path, label) for path, label in rows],
    "certify": {"alpha": 0.1},
}
request = urllib.request.Request(
    "http://127.0.0.1:8000/v1/tasks",
    data=json.dumps(body).encode(),
    headers={"Content-Type": "application/json"},
)
with urllib.request.urlopen(request) as response:
    task = json.load(response)

calibration = task["calibration"]
head = task["head_v2"]
certificate = task.get("certificate") or {}
shown = {
    "route": task["route"],
    "calibration": {k: calibration.get(k) for k in ("applied", "reason", "gate")},
    "head_v2": {k: head.get(k) for k in ("applied", "reason", "weight", "alpha")},
    "certificate": {k: certificate.get(k) for k in ("alpha", "n", "threshold", "certified_n")},
}
print(json.dumps(shown, indent=1))
```

The task's record says `"route": "image"`, in this response, in `GET /v1/tasks` and in an export.
The script prints `head_v2` too: on a server that can fit the [residual head](/docs/tasks/residual-head/), it says whether the head was kept and why.

### What the gate does

On pictures, calibration does not always help: on the image tasks measured so far it improved the weaker choice tasks, and on near-perfect yes/no tasks it made log loss and calibration error about twice as bad, with the same accuracy.
So the server keeps an image task's calibration only if it does no harm on your own labels.
It needs no extra labels.

1. It deals the examples it fits on into 5 folds.
2. It fits the calibration on four folds and applies it to the fifth, in turn.
3. It keeps the calibration if, on those answers, its mean log loss is lower than the model's own confidence and its calibration error is no higher.

When the calibration does not pass, the task serves the model's own confidence and says so in the response's `calibration`:

| Field | What it says |
| --- | --- |
| `applied` | `false` when the gate kept the model's own confidence |
| `reason` | starts with "no-harm gate" when the gate decided it |
| `gate` | the figures: `base` and `calibrated`, each with `log_loss` and `ece`, then `folds`, `n`, `passed` and `reason` |

Text tasks keep their own rule, measured on text: the gate is not applied to them.

### The residual head on pictures

On Gemma 4 12B, Decisio v3 included, an image task can also get the residual head, for choice questions of 3 or more options and for yes/no questions.
It gains the most where the model alone is weakest: on land-use satellite pictures with 200 labels, accuracy went from 50.7% to 86.1%.
It is fitted after the gate has decided and kept only where cross-validation on your examples says it helps; [Correct a task with the residual head](/docs/tasks/residual-head/) has the measured gains, the server setting and the limits.

### Ask a question about a picture

Ask the question exactly as registered, with the pictures, and the image task answers it, as `x-decisio-tasks` says.
To name the task, send `"task": "land-cover"` on the request.

Naming a text task on a request with pictures, or an image task on one without, is a 422 that says which.
A text task never answers a request with pictures, and an image task never answers one without.

Several certified questions about one picture in one request each read the picture again under the header layout: on vLLM, six took 3.74 times the server time of the same request with no task.
[Make task requests fast](/docs/tasks/fast-requests/) has the ways round it and what each costs.

[Certify answers](/docs/tasks/certify/#image-tasks) has what a certificate on pictures promises and how many labels it takes.

### Let it say "can't tell" on a picture

A question about pictures can also abstain on pictures it cannot be answered on, from a threshold registered on labelled pictures with `POST /v1/abstention/tasks`.
On a yes/no question about pets with satellite pictures mixed in, it abstained on all 107 unanswerable held-out pictures with no false abstention; where your labels do not justify a threshold, the question keeps its plain answers.
[Abstain on pictures](/docs/tasks/certify/#abstain-on-pictures) has the registration, the measured results and the rule.

### What an image task does not have

These are refused at registration with 422, or not served on a request with pictures:
- the intent head (the [residual head](/docs/tasks/residual-head/) applies);
- a fast table, labels from traffic, the `average_error` mode, a `context`, `"options": "dynamic"` and `coverage_examples`;
- thinking when unsure and `over_limit: "truncate"`;
- the label review, which was measured on text tasks.

A server with another image budget or another vision add-on does not apply an image task, and refuses to import it.
[Monitoring](/docs/monitoring/#features) counts its registrations and answers in `decisio_teach_registrations_total` and `decisio_teach_answers_total`, by route and by what calibration did, and the residual head's in `decisio_teach_residual_head_registrations_total` and `decisio_teach_residual_head_answers_total`.

## What it does

On the default model, Gemma 4 31B, teaching with 10 examples per intent:

::teach-gains

These compare the taught server with the untaught one on the same messages, which none of the examples were.

- **Good fit:** a long list of fine-grained options, where a model reading only the option names is weakest; a question your team already labels.
- **Not a good fit:** a clear yes/no question the model already answers well. The server declines the correction and says so, and the answers stay as they were.

## What it costs

- **Teaching:** every example is scored once, plus the fit, as in the times above.
- **Each later question:** a correction costs nothing extra. With the engine in the server's process, the default, a question the intent head answers reads its hidden state in its own request, with no extra request: on Gemma 4 12B about 55 ms of client time, where a plain question took 76 ms on first sight and 55 ms repeated (300 BANKING77 questions on one RTX PRO 6000).
- **Several certified questions in one request:** each is read alone, as it was certified, so under the header layout each one past the first reads the text again; [Make task requests fast](/docs/tasks/fast-requests/) has what that costs and the ways round it.

::source{name="triage-demo"}

## What next

- [Certify answers](/docs/tasks/certify/): get answers the server stands behind, at the error rate you choose.
- [Correct a task with the residual head](/docs/tasks/residual-head/): on Gemma 4 12B, learn from your labels what the model's answer misses, on texts and pictures.
- [Watch for drift](/docs/tasks/drift/): know when traffic moves away from your examples.
- [Add a decision fast path](/docs/tasks/fast-table/): an opt-in learned classifier on the server's CPU, before the model, for recurring choice and yes/no decisions.
- [Send a fixed text once](/docs/tasks/context/): a policy or rubric every request is read against, sent once at registration.
- [The HTTP API](/docs/api/): the task routes, field by field.
