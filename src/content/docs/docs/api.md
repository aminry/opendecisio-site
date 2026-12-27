---
title: HTTP API
description: The supported HTTP routes and fields for decisions, tasks, abstention, health and metrics.
---

<!-- Site-written: the intro, the commands and the links. The reference below is decisio's docs/api.md at the pinned release. -->

::covers{links="docs/api.md docs/api.md#where-this-route-differs-from-system-one=good-to-know"}

The server answers questions on `POST /v1/systemone`; its other routes teach and certify tasks, set abstention thresholds, and say what it serves.
With a server running, send one choice question:

::site-block{name="question-choice"}

A 422 or 400 carries a `detail` naming the problem; see [Errors](#errors).
The answer's `confidence` field is System One's own figure, the top probability rescaled; thresholds and certificates use the top probability itself, the largest of `probabilities`.

## Reference

| What you need | Route |
| --- | --- |
| Ask questions | [POST /v1/systemone](#post-v1systemone) |
| Find the served model | [GET /v1/models](#get-v1models) |
| Register, inspect or move tasks | [Task routes](#tasks) |
| Manage an abstain option | [Abstention routes](#abstention) |
| Check readiness and task metrics | [Health and metrics](#get-health) |
| Read an error | [Errors](#errors) |

## POST /v1/systemone

Send JSON with `Content-Type: application/json`.
The `model` field labels the response; it does not switch the model running on the server.

### Request

::upstream{file="docs/api.md" section="Request" depth="4"}

### Response

::upstream{file="docs/api.md" section="Response" depth="4"}

## GET /v1/models

Returns `models`, a list of entries with `name`, `description` and `release_date`.
Use its served name in clients that require `model`.

## Tasks

Use [Teach a task](/docs/tasks/) for a complete registration and [Certify answers](/docs/tasks/certify/) to select an error target.
A request with several certified questions costs more than the same request without tasks; [Make task requests fast](/docs/tasks/fast-requests/) has what each way round it costs.

| Method and route | Request or result |
| --- | --- |
| `POST /v1/tasks` | Register or replace a task using the fields below |
| `GET /v1/tasks` | List task records and their status; `?full=1` includes the complete export |
| `GET /v1/tasks/{task_id}` | Inspect one task and its live status |
| `GET /v1/tasks/{task_id}/report` | [Find common label errors](#task-error-report) and which examples to check first |
| `DELETE /v1/tasks/{task_id}` | Remove the task; 404 when it does not exist |
| `POST /v1/tasks/import` | Import an exported object with a `tasks` array |
| `POST /v1/tasks/{task_id}/certify` | Certify again with new `examples`; optionally set `alpha`, `delta`, `min_examples` and `suspend_on_alert` |
| `POST /v1/tasks/{task_id}/fast_table/rollback` | Select a retained learned-table version with a JSON `version` number |
| `POST /v1/tasks/{task_id}/labels` | Post up to 1,000 labels for a task that takes labels, each with an `answer` and one reference (`request_id`, `digest`, `state` or `text`) |
| `GET /v1/tasks/{task_id}/labels/queue` | List the drawn answers still to label, oldest first, without the served answer |
| `POST /v1/tasks/{task_id}/labels/decline` | Take items you will not label out of the queue, as `{"request_ids": [...]}` |
| `GET /v1/tasks/{task_id}/labels/status` | Counts by state and slice, revisions, and the labels the certificate's region still needs |
| `PUT /v1/tasks/{task_id}/labels/settings` | Change label settings, which starts a new epoch |
| `GET /v1/tasks/{task_id}/labels/export` | Every logged question with its stored fields, draw, state and label, as JSON lines |
| `PUT /v1/tasks/{task_id}/labels/callback` | Set or change the HTTPS URL for Average error (FDR) marks and return a new signing secret once |
| `POST /v1/tasks/{task_id}/labels/callback/rotate` | Make a new signing secret for the same URL and return it once |
| `DELETE /v1/tasks/{task_id}/labels/callback` | Turn off delivery. The marks stay in the status and export |
| `DELETE /v1/tasks/{task_id}/labels/{request_id}` | Erase one request's logged answers and labels |
| `DELETE /v1/tasks/{task_id}/labels` | With `?before=<seconds since the epoch>`, erase every answer served and every label received before that time |

### Task error report

See which labels the task confuses and which examples to check first.
Send `GET /v1/tasks/{task_id}/report` to read the report for one task.

- Confusion counts pair the supplied `label` with the `predicted` label.
- `top_confusions` lists up to five incorrect pairs by count, with up to five example references per pair.
- Precision measures how often predictions of a label were correct.
  Recall measures how often examples with that label were predicted correctly.
  Both measures include a sample size (`n`) for each label.
  For `n` under 20, `too_few` is true.
  At zero, the measure is `null`.
- `traffic` covers retained requests with labels, using each request's latest label.
  References give the request ID and question name.
  The counts describe the labelled sample, which may differ from all traffic.
- `registration` includes `fit` counts from before fitting, `held_out` counts from the certificate examples, and the label review result if it ran.
  References give zero-based positions in `examples` or `certify.examples`.

The report stores and returns no example text.
Register older tasks again to get registration counts.
Reading the report leaves answers, calibration and certificates unchanged.

### Registration fields

| Field | Use |
| --- | --- |
| `id` | The task name; registering the same id replaces it |
| `examples` | Labelled examples, each with a one-question `request` and its desired `answer` |
| `coverage_examples` | Optional sample of up to 1,000 distinct unlabelled text states, separate from `examples`, for the [label estimate](/docs/tasks/certify/#estimate-how-many-labels-you-need) from examples |
| `question` | The question for a table that learns from traffic, instead of labelled examples |
| `context` | A fixed string, object or array read before each changing state; see [fixed context](/docs/tasks/context/) |
| `layout` | `plain` or `header`, otherwise the server's layout; a task fitted under `plain` (state first) answers its questions in every request, and one fitted under `header` only in header requests |
| `header_questions` | On a Mac, every question the client asks about a state, as their instructions: the task's question is read on that list's header; refused on vLLM with 422. See [Make task requests fast](/docs/tasks/fast-requests/#the-tasks-question-list-mac) |
| `certify` | Certificate settings in the table below |
| `labels` | `true`, or settings such as `{"audit_pi": 0.05, "due_days": 7}`, to collect labels from the task's traffic; without it the task logs nothing per request and its answers carry no request id |
| `fast_table` | `true` for the default student, or the table settings below |
| `options` | `dynamic` for a [question whose options change](/docs/tasks/dynamic/) |
| `match` | `instructions` for a dynamic task |
| `none_option` | The dynamic question's none-of-these key, `none` by default |

### Certificate settings

Every key in `certify` is optional.

| Field | Use |
| --- | --- |
| `alpha` | Error target; default 0.05 |
| `delta` | Allowed chance the bound does not hold; default 0.1 |
| `min_examples` | Raise the minimum held-out count; the server derives its floor from the targets |
| `holdout` | Share of the registration examples held back, default 0.5 |
| `suspend_on_alert` | Suspend certification while the monitor alerts, default `true` |
| `examples` | Separate labelled certification examples, never used for fitting |
| `target_share` | The certified share to aim at for the label estimate and for drawing labels from traffic |
| `looks` | For a task that takes labels: the counts of labelled answers at which a certificate is made, default `[300]` |
| `mode` | `certificate`, the default, or `average_error`, which marks windows of a task's answers and never certifies them |
| `window` | In `average_error` mode, the answers per window, default 250 |
| `callback` | In `average_error` mode, set `{"url": "https://..."}` to receive signed marks for each closed window |

The returned `certificate` includes `threshold`, `alpha`, `delta`, `n`, `certified_share`, `split` and `summary`.
A `null` threshold certifies nothing.
Each decision says `certified`, `certificate`, `certificate_kind` and, when relevant, `certified_reason`; check these fields in your application.

A task that takes labels and asks for a certificate certifies from its traffic labels by default, and its response carries `traffic_certification`; a task with a fast table keeps its certificate from examples.

On `GET /v1/tasks/{task_id}`, `status.labels_needed` reports the estimated total count (`estimate`), `route`, `alpha` and `target_share` when available.
If the estimate is unavailable, it reports a `reason` and omits `estimate`.
Registration also returns `labels_needed` at the top level when the estimate is available.

For tasks that [update calibration from traffic](/docs/tasks/#update-calibration-from-traffic), `calibration` shows the current fit and `status.calibration` reports the time and label counts of the last completed fit.

Each answer of a task that takes labels has a `request_id`, which `x-decisio-request-id` also gives for the first question, and `label_requested: true` when the server drew it for a label; send the request's language as `meta.lang` or `x-decisio-lang`.

### Fast-table settings

| Field | Use |
| --- | --- |
| `kind` | `static`, `encoder` or `auto` |
| `static_model` | Select the static model, such as `multilingual` |
| `min_saving` | Minimum mean saving, default 0.10, from 0.01 to 0.90 |
| `learn` | Learn from the model's traffic with `true` |
| `explore` | Share sent to the model even when the table can answer, default 0.02 |
| `max_rows` | Maximum retained learning rows, default 200,000 |

A response's `fast_table_report` says what was kept; each answer's `answered_by` is `table` or `decisio`.
A table learned from model answers has an `agreement` certificate; a certificate based on human labels is `gold`.
See [Add a decision fast path](/docs/tasks/fast-table/) for installation, learning, states and rollback.

### Task records

A task record includes `format`, `id`, `key`, `type`, `options`, `fingerprint`, `calibration`, `head`, `certificate`, `context` and `status`.
The `calibration` and `head` results say `applied` and `reason`; a declined correction leaves the original model answer available.

The registration response of a choice or yes/no task also carries `label_review`, the labelled examples whose label looks wrong ([Teach a task](/docs/tasks/#check-the-flagged-labels)).
The complete export includes the data needed to import the record.

With a shared store, `store_version` names the version served.

<span id="task-records-and-errors"></span>

## Abstention

An abstention threshold tells the server when to choose a designated can't-tell option.
It is separate from a certificate and its application review policy.

::figure{name="abstention-gate"}

| Method and route | Request or result |
| --- | --- |
| `POST /v1/abstention/tasks` | Register `id`, `option`, `match`, `examples` and optional `layout` |
| `GET /v1/abstention/tasks` | List/export abstention tasks |
| `POST /v1/abstention/tasks/import` | Import the exported tasks |
| `DELETE /v1/abstention/tasks/{task_id}` | Remove an abstention task |

Use `option.key` for an option already in the request, or `option.append` for text the server adds.
Each example carries `request` and `answer`; `null` means unanswerable.

| `match` | Applies to |
| --- | --- |
| `option_set` | The same option keys and descriptions, in any order |
| `option_keys` | Exactly the same set of keys, with varying descriptions or instructions |
| `imajev_extension` | Clients using that abstention extension |

An exact option-set task takes precedence over an option-keys task.
The server abstains above the fitted threshold and otherwise chooses among the remaining options; reported probabilities stay unchanged.
Abstention tasks do not take a fixed `context`.

## Errors

| What you see | Why | What to do |
| --- | --- | --- |
| 422 with `detail` | The server cannot read the request | Fix what `detail` names |
| 400 with `detail` | The model cannot answer this request | Change the request |
| 404 | `DELETE /v1/tasks/{task_id}` names no task | Check the task id |
| 409 | A concurrent write, or a write to a read-only replica | Read the current version, then replace it, using `x-decisio-replaces` when needed or `?replace=1` |
| 503 | The store is unreachable | The change was not made |
| 500 | A persistent write failed | The change was not made |

<span id="get-health"></span>

## GET /health

Use the HTTP status for readiness: 200 while serving, 503 once the engine is dead.
The body names what is running; it can gain fields between releases.

| Field | Use |
| --- | --- |
| `ok`, `engine` | Readiness and engine identity |
| `base`, `profile` | Model and serving settings |
| `max_model_len`, `max_model_len_source` | Prompt ceiling and why it was chosen |
| `systemone` | Layout, task and other decision-route settings |
| `image_engine` | Image engine when configured |
| `reason`, `exit_code` | Failure details when the engine is dead |

`GET /metrics` returns Prometheus metrics for service, engine, features, hardware and certified tasks.
`GET /v1/metrics/summary` returns recent latency, feature, cache and engine statistics as JSON.

See [Monitoring](/docs/monitoring/) for setup, settings and metric names.
See [Operate](/docs/operating/) for supervision and latency headers, and [Watch for drift](/docs/tasks/drift/) for task metrics.

<span id="where-this-route-differs-from-system-one"></span>
<span id="what-one-request-can-hold"></span>
<span id="calling-the-server-from-a-browser"></span>
<span id="what-to-watch"></span>
<span id="post-v1answer"></span>

## Good to know

- Keep the server private and call it from your backend; it has no authentication or CORS configuration.
- Unknown request fields are ignored; confirm any field you depend on is documented here.
- A request that is too long returns 422; truncation and layout changes can leave answers uncertified.
- [Move from System One](/docs/migrating/#what-changes) explains supported wire differences.

## What next

- [Call it from your code](/docs/use-from/): the same request from Python, JavaScript and TypeScript.
- [Teach a task](/docs/tasks/): the task routes, in use.
- [Operate](/docs/operating/): health, restarts and security.
