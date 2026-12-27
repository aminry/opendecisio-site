---
title: Certify answers
description: Get answers the server stands behind. You choose the error rate; the server certifies only the answers sure enough to keep it, on traffic like your examples.
---

<!-- Site-written: the second Teach and trust guide, rewritten from decisio's docs/tasks.md ("Certified answers") at the pinned release; its worked example's request is decisio's (::upstream) and the certificate and answers are that example recorded on the pinned release on the 31B, as is example 5's line by hand (src/lib/recorded.mjs), with the manual threshold and abstention from the former Use the probability guide and docs/api.md. The slider is the teach-and-certify runs' support inbox (src/lib/figures/tasks.mjs); the facts are docs/tasks.md's (src/config/sourced.mjs checks them). -->

::covers{links="docs/tasks.md#certified-answers docs/tasks.md#what-certified-means=1-know-the-promise docs/tasks.md#a-worked-example=2-teach-the-task-with-a-certificate docs/tasks.md#how-many-examples-it-takes=4-have-enough-examples docs/tasks.md#where-it-stops=limits docs/api.md#abstention=let-the-server-abstain docs/tasks.md#abstention-on-image-requests=abstain-on-pictures docs/tasks.md#when-an-abstention-threshold-is-kept=when-a-threshold-is-kept docs/tasks.md#labels-from-traffic-opt-in=certify-from-traffic-labels docs/tasks.md#estimated-labels-needed=estimate-how-many-labels-you-need"}

Add a `certify` block when you teach a task, and every answer says whether it is certified.
Pick how often a certified answer may be wrong; the server finds the threshold that keeps that promise:

::figure{name="certify-slider"}

## TL;DR

With a server running, from the root of the clone ([Teach a task](/docs/tasks/#3-register) has both), add `certify` to the 120 labelled tickets decisio ships and register them:

```bash
uv run python -c 'import json; b = json.load(open("examples/tasks/examples.json")); b["certify"] = {"alpha": 0.05}; json.dump(b, open("certify.json", "w"))'
curl -s http://127.0.0.1:8000/v1/tasks -H 'Content-Type: application/json' -d @certify.json \
  | uv run python -c 'import json, sys; c = json.load(sys.stdin)["certificate"]; print(json.dumps({k: c.get(k) for k in ("alpha", "n", "threshold", "certified_n", "errors_at_threshold", "summary")}, indent=1))'
```

The reply is the certificate, and every later answer of the task says whether it is certified.

## 1. Know the promise

Pick an error rate, say 5%: of the answers decisio certifies, at most 5% are wrong, for traffic like your examples, nine times in ten (the default `delta` of 0.1).

- The promise is about the rate: even so, one certified answer can still be wrong.
- A stricter rate certifies fewer answers, and too few examples certify none; the rest go to a person.

## 2. Teach the task with a certificate

Your error target is `alpha`.
The server holds back half the examples, teaches on the rest, reads the held-back ones as it will serve them, and answers with the certificate.

The CPU stand-in is a small development model, so its certificate is its own.
On the default model, Gemma 4 31B, decisio's worked example, a three-queue ticket question at an error target of 15%, answered:

::site-block{name="certificate-response"}

Here, :value{name="certify-result"}.

::source{value="certify-recorded"}

<p class="src-note">Recorded with decisio 0.61.0. The certificate ID includes the installed version, so your ID will differ.</p>

If no threshold can keep the promise, `threshold` is `null` and the task works as before, with every answer marked not certified.
Give a choice task an "other" option: a message that fits none of the options gets a wrong answer, and that answer can be certified.
The server warns when a choice task has no such option.

## 3. Read each answer

Every answer for the task says whether it is certified, and why not when it is not:

::site-block{name="certificate-answers"}

:::caution[Heads up]
Check that `certified` is `true` and `certificate_kind` is `gold` before taking a correctness-based action.
A learned table can return an `agreement` certificate, which concerns matching the model, mistakes included.
:::

Send answers that do not meet your policy to a person or larger model, and handle service errors through the same fallback.

## 4. Have enough examples

The server refuses to certify below the fewest held-back examples at which anything could be certified, at the default 90%:

| Error target | Fewest held-back examples |
| ---: | ---: |
| 2% | 149 |
| 5% | 59 |
| 10% | 29 |
| 20% | 14 |

The server holds back half of what you send, so a 5% certificate needs at least 118 labelled examples.
That floor is for a task the model always gets right; yours needs more.

With 75 examples, four of five test tasks certified nothing at 5% or 10%.
Set `certify.min_examples` above the floor to refuse a certificate that thin.

## Estimate how many labels you need

For supported Gemma 4 12B tasks, check `status.labels_needed` on `GET /v1/tasks/{id}` to see the estimated total label count for your target certified share.
Set `certify.target_share` to 0.10, 0.30 (the default) or 0.50 and use `delta: 0.1`.
The estimate was within about 1.5 times either way in most cases tested.

- **From examples.** Use `alpha` 0.10 or 0.05 with 50, 100 or 200 labelled examples split evenly between fit and holdout.
  Supply at least 300 representative answer scores through live requests or by sending up to 1,000 unlabelled text states in `coverage_examples` at registration.
  Use distinct states that are separate from the labelled examples.
  When those states give enough scores and an estimate is available, registration also returns `labels_needed`.
- **From traffic.** Use `alpha` 0.05 with a single certification look.
  The estimate uses separate samples for request scores and labels in the certification region.
  It needs at least 50 labelled answers in that region and counts only labels in that region.

The count is unavailable on unsupported models or certificate settings, while certification is suspended or showing an alert, or while the samples are too small.
The estimate from examples is also unavailable with a fast table, the residual head, or the yes/no commit rule.

If the estimate falls outside the evaluated label range, the count is unavailable.
When unavailable, `status.labels_needed` gives a reason and omits the count.

## Keep it valid

<span class="fp-anchor" id="5-keep-it-valid"></span>
<span class="fp-anchor" id="6-certify-under-the-layout-your-clients-send"></span>

A certificate covers one task on one serving setup, so a change to the setup means certifying again.
[Set up for production](/docs/production/#keep-a-certificate-valid) lists what to pin and when to certify again.
A task is also fitted under one [prompt layout](/docs/layout/#certify-under-the-layout-your-clients-send) and certifies only that layout's requests.

## Certify from traffic labels

A certificate can come from the requests the task really serves, not only from examples you gathered beforehand.
Register the task with a `labels` block beside its `certify` block: the server picks which answers to ask you about, by a draw that does not depend on the right answer, and the labels you post for them make the certificate.

In our tests on classification tasks where 30% of answers could be certified, drawing the certification labels from live traffic needed about a third as many labels as labelling at random at alpha 0.10, and under half as many at alpha 0.05. This is a measured saving, not a promise, and it applies to tasks whose most confident answers are almost always right.

On the hard multilingual tasks we tested (60-option intent sets and paraphrase detection), certified coverage stayed small: the largest share at alpha 0.05 was 4%, with up to 2,000 labels.
At alpha 0.01 and 0.005, none of those multilingual tasks reached a certificate with up to 2,000 labels, so we make no saving or coverage claim at those levels.

- **Opt in:** `"labels": true`, or settings such as `{"audit_pi": 0.05, "due_days": 7}`. Nothing is logged per request unless the task opts in, and never the request's text or state.
- **Label:** `GET /v1/tasks/{id}/labels/queue` lists the drawn answers to label, without the served answer, and `POST /v1/tasks/{id}/labels` takes up to 1,000 labels by `request_id`. A drawn answer not labelled by its due date counts as an error.
- **Serve:** the certificate from examples serves until the first look, at 300 drawn labels by default, and that look's certificate replaces it. A label monitor suspends certification when the labelled error rises above your rate.
- **Level:** alpha is 0.05 by default, and the level you ask for is the level you get. At alpha 0.01 or 0.005 the task needs hundreds of labels in its region and labels on at least 5% of its answers, and a cohort with labels for fewer than 1 - alpha of its answers certifies nothing.
- **Fast table:** a task with a fast table keeps its certificate from examples, since the table's answers have no label-free score.

Erasing an answer in the current traffic certificate's cohort withdraws that certificate at once. The server recomputes it, counting the erased answer as wrong at confidence 1. Answers that age out under `ttl_days` are dropped from the cohort before recomputing.

The same labelling workflow can [update calibration in the background](/docs/tasks/#update-calibration-from-traffic) for eligible tasks.

With `"certify": {"mode": "average_error"}` a task that takes labels marks windows of its answers instead, and never certifies them.
Its promise at alpha 0.05:

:::note
On average over the labelled examples and over windows of answers like this one, at most 5% of the answers marked in a window are wrong. A particular window can have a higher share. Marks are given when the window closes.
:::

To receive each closed window's marks as a signed HTTPS callback, set `certify.callback` when registering the task or use the [callback endpoints](/docs/api/#tasks).

The measurements are in decisio's [labels-needed run record](https://github.com/aminry/decisio/tree/v0.56.0/runs/2026-11-23_labels-needed).

## Pick a line by hand

Without a certificate, you can still keep the answers above a line you choose and escalate the rest.
Pick the line from the cost of an escalation against the cost of a wrong answer, measured on examples like yours.
On :value{name="example5-recorded"}:

::escalation-table

::source{value="example5-source"}

A line on the raw probability promises nothing for new traffic; a certificate does.
To keep answers above a line of your own:

```python
import json
import urllib.request

THRESHOLD = 0.8

body = {
    "state": "My card keeps getting declined when I renew.",
    "questions": {
        "queue": {
            "type": "choice",
            "instructions": "Which team should handle this ticket?",
            "criteria": {"billing": "Invoices, payments, refunds", "access": "Login, passwords, permissions", "bug": "The product behaves wrongly"},
        }
    },
}
request = urllib.request.Request(
    "http://127.0.0.1:8000/v1/systemone",
    data=json.dumps(body).encode(),
    headers={"Content-Type": "application/json"},
)
with urllib.request.urlopen(request) as response:
    answer = json.load(response)["answers"]["queue"]

top = max(answer["probabilities"].values())
if top >= THRESHOLD:
    print("keep:", answer["choice"], round(top, 3))
else:
    print("escalate: the likeliest is", answer["choice"], "at", round(top, 3))
```

## Let the server abstain

A question can carry a "can't tell" option, and the server can decline to answer when that option is likely enough:
1. Offer the option in the request, or start the server with `--abstain-option` to add one.
2. Register a threshold on it from labelled examples that include ones with no answer: `POST /v1/abstention/tasks`.
3. Read the answer: the server abstains when the option's probability is over the threshold, and otherwise answers the best of the other options.

Register the task first and its abstention threshold second, and register both again together.
A threshold applies only on the served name it was fitted for, so fit it on the model you serve.

### When a threshold is kept

The server keeps a threshold only where your labelled examples show it does better than the question served without it, and otherwise the question keeps its plain answers, on text and on pictures alike:
- at least 10 examples, with 2 or more unanswerable (`"answer": null`) and 2 or more answerable ones;
- with each example left out in turn, the threshold gets at least one more example right than the question served without it, with no more false abstentions;
- and that gain is clear: among the examples where the two differ, the threshold's wins against its losses pass a one-sided exact sign test at 0.01.

In practice the threshold needs at least 7 such wins with no loss, 10 with one loss, 12 with two, so a task with few unanswerable examples rarely keeps one.
The record's `config` shows the counts: `acceptance`, `loo_wins`, `loo_losses` and `sign_p`.

**Measured on text.**
On three text questions from public intent sets with a quarter of their rows replaced by out-of-scope messages, no task got significantly fewer held-out rows right, or made significantly more false abstentions, than the question served without it, in any draw.
It kept a threshold only on the BANKING77 question, in 5 of 20 draws at 100 examples, with 22.9 more rows right on average out of 400.

::source[Text abstention, 2026-12-26: the tuned Gemma 4 12B on a Mac, CLINC150 with its declared "out of scope" option, BANKING77's 77 intents and a yes/no question on BANKING77 messages, each with an appended "can't tell"; 20, 100 or 200 labelled examples per task, 20 draws each, 400 held-out rows per task.]

Without the sign test, thresholds kept on small margins added false abstentions, so a task with few unanswerable examples now keeps the plain answers instead.

**Register appended text options again.**
A text threshold on an option the server appends (`{"append": "can't tell"}`) is now fitted on what the server serves: the question's own temperature, and the plain question in the server's rendering with its readout task.

A task registered on an earlier release keeps the threshold it stored, which was fitted on other probabilities than the ones it decides, so register it again; it may then keep a different threshold, or none.
A task with a declared option (`option.key`) was already fitted on what is served, and changes only by the sign test when you register it again.

### Abstain on pictures

Some pictures cannot answer the question at all: a satellite image sent to a question about pets, or a photo of the wrong thing.
On a server whose base reads images itself (`--images on`), the server can say "can't tell" on those pictures instead of guessing, from a threshold registered on your labelled pictures.

**Where it works.**
On the yes/no question "Is the animal shown a cat?", with satellite pictures mixed in that the question cannot be answered on, the threshold applied in all 40 draws and abstained on all 107 unanswerable held-out pictures, with no false abstention.
Without it, the server answers every one of them.

In no draw of any question did a task get significantly fewer pictures right, or make significantly more false abstentions, than the question served without it.

::source[Abstention on pictures, 2026-12-26: the tuned Gemma 4 12B with its vision add-on on a Mac, four public image questions (Oxford-IIIT Pet, Fashion-MNIST, EuroSAT), 100 or 200 labelled pictures per task with a quarter of them unanswerable, 20 draws each, about 428 held-out pictures per question.]

**Where it did not apply.**
On footwear and garment type (Fashion-MNIST) and land use (EuroSAT), the labelled pictures did not justify a threshold, so the tasks served exactly the plain answers.
With a declared "cannot tell" option, the plain answer already abstains when that option is the likeliest: on 90.7% of the unanswerable garment pictures and 89.7% of the land-use ones.

On footwear, the model answers "no" on satellite pictures with confidence, which leaves a threshold nothing to add.

**Register one.**
Send `POST /v1/abstention/tasks` with the same body as on text, from examples whose requests carry their pictures.
An `answer` of `null` marks a picture the question cannot be answered on:

::upstream{file="docs/tasks.md" section="Abstention on image requests" block="1"}

- Give at least 10 examples, with 2 or more unanswerable and 2 or more answerable ones.
- The abstain option is one of the question's own keys (`option.key`) or an appended one (`{"append": "can't tell"}`, through imajev's extension).
- Where an [image task](#image-tasks) asks the same question, register the image task first and the threshold second, as on text: the threshold is fitted on what the task serves.

**Read the record.**
The task's record carries `"route": "image"`, and `GET /v1/abstention/tasks` lists it with whether its threshold is applied.
Its `config` also holds `acceptance`, `loo_wins`, `loo_losses` and `sign_p`, the counts of the rule below.

**The rule.**
The same as on text ([When a threshold is kept](#when-a-threshold-is-kept)): with each example left out in turn, at least one more example right than the question served without it, with no more false abstentions, and a one-sided exact sign test at 0.01 on that gain.

There is no error target: the threshold is the one that gets the most of your examples right, so it is as good as your examples are like your traffic.

**Good to know.**
- A threshold registered on pictures decides requests with pictures only, and one registered on text decides requests without pictures only; the two can be registered side by side for the same question.
- A registration that mixes examples with and without pictures, or that gives a `layout`, is refused with 422.
- On a server that reads pictures with a second engine (`--image-model`), a threshold registered on pictures works as before.
- The measurement covers one model on a Mac and four questions on three public sets, each picture alone in the request, with pictures of another set as the unanswerable ones; the vLLM path is covered by tests of the same code, not measured on a GPU.
- [Monitoring](/docs/monitoring/#features) counts abstention by route in `decisio_abstention_answers_total` and `decisio_abstention_registrations_total`.

## Image tasks

A certificate works on pictures as it does on text: you pick the error rate, and the answers it certifies are the ones you can act on without a review.
Add the `certify` block to an [image task](/docs/tasks/#image-tasks)'s registration, and every later answer of the task on a request with pictures says whether it is certified.

- **The same promise and settings:** the held-back share, `alpha`, `delta` and `min_examples`, the threshold, and `certified`, `certificate` and `certified_reason` on each answer.
- **Read alone:** a certified question about pictures is read alone with the request's pictures, as a certified text question is.
- **The same rule for change:** the certificate covers the image setting as well as the rest of the serving setup, so a new decisio version or another engine suspends it (`serving_stack_changed`) until you certify again.
- **Certify again on new pictures:** `POST /v1/tasks/{id}/certify` with new image examples.
- **With the residual head:** where an image task keeps the [residual head](/docs/tasks/residual-head/) on Gemma 4 12B, the certificate is made on the answers the task serves with it, so a weak question can certify answers it could not before.
  On land-use pictures at 200 labels, the head took the certified share at a 10% target from none to 27%.

How many labelled pictures it takes: the server holds back half, and a 10% target needs 29 held back, a 5% target 59 ([Have enough examples](#4-have-enough-examples)).

| Labelled pictures | 10% target | 5% target |
| ---: | --- | --- |
| 100 | can certify | too few |
| 200 | can certify | can certify |

These are the floors for a task the model always gets right; yours needs more.
`status.labels_needed` has no estimate for an image task, since the estimate was measured on text tasks only.

## Limits

- Certified: choice and yes/no questions, on text and, through an [image task](#image-tasks), on requests with pictures, asked in one order.
- Score questions carry no certificate, and neither does a request with pictures whose question has no image task.
- A certified question is scored on its own, the way the certificate was made, so it does not share the read of the text with the other questions of its request.

## What next

- [Watch for drift](/docs/tasks/drift/): know when traffic moves away from the examples a certificate was made on.
- [Certified answers on real tasks](/demos/teach-and-certify/): the support inbox, a drift alarm and a coding-agent gatekeeper.
- [The HTTP API](/docs/api/#tasks): the certify block, the label routes and every field of a certificate.
