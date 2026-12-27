---
title: Make task requests fast
description: When a request asks several certified questions about one picture or text, pick the way that keeps it fast, and see what each way costs in time and in answers.
---

<!-- Site-written: the guide to fast requests with tasks, from decisio's docs/tasks.md ("Make task requests fast", "Which layout a task reads", "A task's question list") and docs/upgrading.md at the pinned release. The cost tables, their method and the commands are decisio's own (::upstream); the decision table and the rest are in the site's words, checked by src/config/sourced.mjs. -->

::covers{links="docs/tasks.md#make-task-requests-fast docs/tasks.md#which-layout-a-task-reads=state-first docs/tasks.md#a-tasks-question-list-header_questions=the-tasks-question-list-mac"}

You ask several questions about each picture or text, and some of them are certified tasks.
A request with one certified question costs what it costs without the task, but every certified question is read alone, as it was certified, so under the header layout (the Gemma 4 12B's default) the state is read again for each one.
On vLLM, a request with six certified questions about one picture took 3.74 times the server time of the same request with no task.

Most of that time goes away with one field on the task's registration, which fits the task state first; the requests need nothing more:

::upstream{file="docs/tasks.md" section="Which to use" block="2"}

Every way round the cost changes something else, so pick it from the table below.

## Pick your way

The figures are decisio's measurements on Decisio v3, as multiples of the server time of the same request with no task.

| Your requests | Use | What it costs |
| --- | --- | --- |
| One certified question per request | Nothing: it costs what it costs without the task | Nothing |
| Several certified questions about one picture, latency first | [State first](#state-first) (`"layout": "plain"`), or [one request per certified question](#one-request-per-certified-question) | State first: 1.28 at 3 questions and 1.67 at 6 on vLLM, 0.97 at both on a Mac, at pooled accuracy 85.66% against 87.07%. One request each: the same answers, each request costing what one question costs |
| Several certified questions about one picture, accuracy first | The default (the header layout) | 2.39 at 3 questions and 3.74 at 6 on vLLM, 2.39 and 3.62 on a Mac |
| Several certified text questions on a Mac, calibration only | [The task's question list](#the-tasks-question-list-mac) (`header_questions`) | 0.98 at 3 questions and 1.00 at 6, within half a point: 80.33% against 80.83% |
| Several certified text questions on a Mac, residual head kept | State first or the task's question list, or the default and its time | The list: 72.04% against 72.88%. State first: accuracy 1.2 points lower |
| Several certified text questions on vLLM | State first, or the default and its time | State first: 1.01 at 3 and 6 questions, accuracy 1.2 to 1.5 points lower. The default: 1.47 and 1.65 |
| The residual head kept, no certificate | State first: under the header the head reads the state once per question | On vLLM, 1.45 on a picture at 6 questions, against 3.90 under the header |
| Calibration only, no certificate | Register without `certify`: the questions are read together | Nothing: 0.98 to 1.05 |

## How much time each way takes

::upstream{file="docs/tasks.md" section="What a task costs, by route and question count"}

## What each way costs in answers

::upstream{file="docs/tasks.md" section="What each way costs in answers"}

## Copy-paste examples

### One request per certified question

Each request then costs what one question costs (the N = 1 column), and the answers are the same:

::upstream{file="docs/tasks.md" section="Which to use" block="1"}

### State first

Register the task with `"layout": "plain"`, as at the top of this page; the requests need nothing more.

- **It answers every request.** A task fitted state first answers its own questions state first in every request, header requests included, as it was fitted and certified.
- **The other questions do not change.** The request's questions that no such task asks keep the request's layout, so their answers are what they were.
- **Text and image tasks alike.** On the 12B, state first is an opt-in for every task type, because it costs accuracy on some tasks.
  An image task now takes `layout` at registration as a text task does; without it, it is fitted under the server's layout, as before.

### The task's question list (Mac)

On a Mac (`--backend mlx`), register the task with every question the client asks about a state, and send the same list on every text request about that state:

::upstream{file="docs/tasks.md" section="Which to use" block="3"}

- **The lines are the task's.** Each example's question must be among them (else 422, naming the example), and an example's own request may not carry `header_questions`.
- **Answers as certified.** Every read of the task's question lists exactly those lines, in that order, so a certified question's answer is the one its certificate was made on, bit for bit.
- **Register every task of a workload with the same list,** so all their rows share the header and the state.
- **Not on vLLM.** There a read from the prefix cache can move the last digits of a certified answer, so a registration with `header_questions` is refused with 422, naming the Mac; register the task without it, or with `"layout": "plain"`.
- **Not for every task.** An abstention task, and a task that learns from traffic with no examples, refuse it with 422.

## A request that mixes both kinds

On a header server, a request with questions of tasks fitted state first and other questions is read in two parts, one per layout, and answered as one response.
It reads the state once per part: on the Mac, N such task questions and one more question cost 1.83 and 1.66 times on a picture (N = 3, 6), and 1.41 and 1.20 on text.
Give the request's other questions tasks fitted state first too, or keep the state-first questions in their own request.

The response says how it was read:
- `x-decisio-layouts: header=N; plain=M` counts the questions each part read;
- `x-decisio-tasks` names the tasks, and `x-decisio-stages` sums the stages of both parts;
- a residual head's reads of the state mean outside `task` are the `state_mean` stage.

A request that names a task fitted under the header, carries an adapter, a Box question or `"calculator": false`, asks for `"orders": 2`, or names `"layout": "plain"` is read whole, as before.

## No second warm-up for a picture on vLLM

On vLLM, a single question about a picture whose state the engine already registered now sends no second warm-up, as a single text question already did.
On the 12B, a certified image question read state first now costs 15 to 20 ms past the first instead of about 40.
The answers are the same, and there is nothing to do.

## Limits

- **One model.** The times are measured on Decisio v3, on vLLM on one RTX PRO 6000 and on a Mac with MLX, with one picture or a short text state and 5 runs per cell.
- **The accuracy figures are the Mac's,** against the same tasks certified under the header, on the same labelled rows.
- **Older tasks serve as they were fitted:** a text task registered under the header before this release is still read under the header, and none is served under a layout it was not fitted under.
  To move one to state first, register it again with `"layout": "plain"` and certify it again.

## What next

- [Certify answers](/docs/tasks/certify/): the promise a certificate makes, and why a certified question is read alone.
- [Correct a task with the residual head](/docs/tasks/residual-head/): what the head adds, and what it reads.
- [Choose the prompt layout](/docs/layout/): the header and plain layouts, and the server-wide question list.
- [The HTTP API](/docs/api/): the registration fields and the response headers.
