---
title: Teach a task
description: Teach decisio a question you ask again and again, from your own labelled examples. The model does not change; the server learns what your labels mean.
---

<!-- Site-written: the first of the three Teach and trust guides, rewritten from decisio's docs/tasks.md at the pinned release, whose commands it shows (::upstream); what teaching did is EVAL_CARD.md section 7.2's, through src/lib/teach.mjs; the other facts are docs/tasks.md's (src/config/sourced.mjs checks them). -->

::covers{links="docs/tasks.md README.md#teach-it-your-question docs/tasks.md#what-a-task-is=1-check-that-it-is-a-task docs/tasks.md#why-register-one=what-it-does docs/tasks.md#what-you-need=2-gather-your-examples docs/tasks.md#walk-through=3-register docs/tasks.md#3-read-the-response=4-read-what-it-kept docs/tasks.md#5-list-export-reload-delete=6-keep-it-across-restarts docs/tasks.md#saved-to-disk---tasks-dir=6-keep-it-across-restarts docs/tasks.md#what-you-get=what-it-does docs/tasks.md#when-it-helps-and-when-it-does-not=what-it-does docs/tasks.md#what-it-costs=what-it-costs docs/tasks.md#label-review=check-the-flagged-labels docs/tasks.md#find-common-errors"}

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

On Gemma 4 12B (bf16), a choice task of 3 or more options that the intent head does not serve can also get a residual head, recorded in `head_v2`.
It needs more than 50 labelled examples and a server whose engine reads layer 36's state mean, which is off by default.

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

- A task applies only under the model it was taught on, and only to requests of the [prompt layout](/docs/layout/) it was taught under: `"layout"` at registration, or the server's.
- A Gemma server that loads tasks taught under the plain layout keeps plain as its default and says so, so the tasks keep applying; requests may still ask for the header.
- Renaming, adding or reordering an option makes a new task: teach it again.
- To reproduce a task exactly, export and import it rather than registering it again.

## What it does

On the default model, Gemma 4 31B, teaching with 10 examples per intent:

::teach-gains

These compare the taught server with the untaught one on the same messages, which none of the examples were.

- **Good fit:** a long list of fine-grained options, where a model reading only the option names is weakest; a question your team already labels.
- **Not a good fit:** a clear yes/no question the model already answers well. The server declines the correction and says so, and the answers stay as they were.

## What it costs

- **Teaching:** every example is scored once, plus the fit, as in the times above.
- **Each later question:** a correction costs nothing extra. With the engine in the server's process, the default, a question the intent head answers reads its hidden state in its own request, with no extra request: on Gemma 4 12B about 55 ms of client time, where a plain question took 76 ms on first sight and 55 ms repeated (300 BANKING77 questions on one RTX PRO 6000).

::source{name="triage-demo"}

## What next

- [Certify answers](/docs/tasks/certify/): get answers the server stands behind, at the error rate you choose.
- [Watch for drift](/docs/tasks/drift/): know when traffic moves away from your examples.
- [Add a decision fast path](/docs/tasks/fast-table/): an opt-in learned classifier on the server's CPU, before the model, for recurring choice and yes/no decisions.
- [Send a fixed text once](/docs/tasks/context/): a policy or rubric every request is read against, sent once at registration.
- [The HTTP API](/docs/api/): the task routes, field by field.
