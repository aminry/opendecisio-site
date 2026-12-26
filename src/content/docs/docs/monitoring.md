---
title: Monitoring
description: Watch service health, latency, queueing, feature usage, cache and hardware, with Prometheus, Grafana and JSON logs.
---

::covers{links="docs/monitoring.md"}

Know whether your decisio server is healthy, where a slow request spends its time, and which decision features your traffic is using.
Use the built-in metrics for a live view of a server, then collect them in Prometheus to follow it over time and alert on failures.

## Quick start

Start from your installed decisio environment and add the model or backend flags for your usual setup.
Metrics are on by default.

```bash
python -m decisio.serve.vllm_engine --metrics on
```

Once the server is ready, run these in another terminal.

```bash
curl -fsS http://127.0.0.1:8000/metrics
```

You should see Prometheus text with metric names, labels and values, including `decisio_engine_alive` set to 1.

```bash
curl -fsS http://127.0.0.1:8000/v1/metrics/summary
```

You should see a JSON object with recent request counts, latency percentiles, feature counts and the engine state.
Send a few decisions to populate the request-dependent values.

## What you can watch

Counters accumulate since startup, gauges report the current value, and histograms record distributions.
Times are in seconds, and Prometheus histograms expose `_bucket` (with the `le` label), `_count` and `_sum` series.
The Prometheus client also exports `_created` timestamps for counters and histograms.

### Health

Is the service ready, handling traffic and healthy?
Start here after a deployment or when callers see errors.

| Metric | Type | Labels | Meaning |
| --- | --- | --- | --- |
| `decisio_build_info` | gauge | version, base, engine, card, dtype, max_model_len | Value 1 identifying the served build and configuration. |
| `decisio_start_time_seconds` | gauge | | Unix time of monitoring startup. |
| `decisio_uptime_seconds` | gauge | | Elapsed time since monitoring startup. |
| `decisio_engine_alive` | gauge | | 1 while the engine is alive and 0 after a confirmed failure. |
| `decisio_engine_deaths_total` | counter | reason | Confirmed engine deaths, by `engine_flag`, `engine_error`, `probe_failed` or `other`. |
| `decisio_requests_total` | counter | endpoint, route, status | Completed HTTP requests by endpoint template, decision route (`text`, `image`, or `none`), and HTTP status. |
| `decisio_requests_in_flight` | gauge | | HTTP requests currently being handled. |
| `decisio_errors_total` | counter | reason | HTTP errors by `validation`, `over_limit`, `engine_dead`, `store_unavailable`, `unavailable` or `server`. |

The `route` label is `text`, `image` or `none`.
A value of `none` covers requests without a selected decision route, such as health, registration and monitoring requests or early refusals.

The **Requests per second** and **Latency p50/p95** panels show that route as `other`.
The latency panel labels each line with its route and percentile, such as `text p95`.

### Latency

Where does the time go when a decision is slow?
Compare total server time with the stage timings, then check queueing if the wait grows.

| Metric | Type | Labels | Meaning |
| --- | --- | --- | --- |
| `decisio_server_seconds` | histogram | endpoint, route | HTTP request duration through sending the response. |
| `decisio_first_answer_seconds` | histogram | endpoint, route | Time until response headers for a successful answer request (the API sends all answers together). |
| `decisio_stage_seconds` | histogram | stage | The measured stages of an answer request. |

Stage labels are `prepare`, `wait`, `warm`, `questions`, `engine`, `readout`, `task`, `head`, `context`, `think`, `calculator` and `box`.
Stages appear when measured and may overlap, so adding all stage durations would count some time twice.

### Queue and batching

Is the engine keeping up with incoming work, and is batching doing useful work?
Watch wait time and queue depth during bursts, and inspect batch sizes when using [batched serving](/docs/concurrency/).

| Metric | Type | Labels | Meaning |
| --- | --- | --- | --- |
| `decisio_engine_queue_wait_seconds` | histogram | | Time an answer request waited to enter the engine. |
| `decisio_engine_queue_waiting` | gauge | | Requests waiting to enter the engine when its queue length is exposed. |
| `decisio_requests_per_batch` | histogram | | Requests taken together by the engine's batch scheduler. |
| `decisio_rows_per_batch` | histogram | | Question rows submitted together by the batch scheduler. |

### Traffic and cache

How much work is going through the server, and how much of a prompt can it reuse?
Look here when request mix or prefix reuse changes, especially with long states and pictures.

| Metric | Type | Labels | Meaning |
| --- | --- | --- | --- |
| `decisio_questions_total` | counter | type | Questions answered by type (`noul`, `choice`, `score`, `box`). |
| `decisio_questions_per_request` | histogram | | Questions answered per successful decision request. |
| `decisio_prompt_tokens_total` | counter | | Prompt tokens reported by the engine. |
| `decisio_cached_tokens_total` | counter | | Prompt tokens reported as cached by the engine. |
| `decisio_prefix_cache_hit_ratio` | gauge | | Cached divided by prompt tokens since start (0 until there are tokens). |
| `decisio_images_per_request` | histogram | | Loaded images per decision request. |
| `decisio_image_load_seconds` | histogram | | Time spent loading and checking image data. |
| `decisio_image_budget` | gauge | | Maximum images per request. |
| `decisio_image_budget_tokens` | gauge | | Image token budget when the engine exposes it. |
| `decisio_states_truncated_total` | counter | | Requests whose state was shortened. |
| `decisio_header_limited_total` | counter | | Requests whose question header was shortened. |
| `decisio_header_refused_total` | counter | | Requests refused because their question header exceeded the limit. |
| `decisio_header_rereads_total` | counter | | Requests that reread a state with different headers. |

### Features

Which decision features are being used, and are certified tasks and tables still available?
Inspect these counts when introducing a feature, and use the suspension gauges and task statistics to investigate drift.

| Metric | Type | Labels | Meaning |
| --- | --- | --- | --- |
| `decisio_feature_answers_total` | counter | feature | Answers using a feature, including teach, intent head, dynamic options, context, abstention, table answered, table deferred, table explored, calculator, thinking, header layout, state truncation and header limiting. |
| `decisio_abstention_ratio` | gauge | | Share of answered questions that abstained. |
| `decisio_abstention_eligible_ratio` | gauge | | Share of questions with an abstention option that abstained. |
| `decisio_abstention_answers_total` | counter | route, abstained | Questions answered through an abstention task, by route (`text` or `image`) and by whether they abstained ([abstention on pictures](/docs/tasks/certify/#abstain-on-pictures)). |
| `decisio_abstention_registrations_total` | counter | route, applied | Successful abstention task registrations, by route and by whether the threshold was kept (`true`) or not (`false`). |
| `decisio_certificate_answers_total` | counter | certified, reason | Answers reporting a certificate, by whether it certified and reason (`certified`, the reasons in [the API](/docs/api/), or `other`). |
| `decisio_certificates_suspended` | gauge | | Registered certificates currently suspended. |
| `decisio_registrations_total` | counter | kind, outcome | Teach and certify attempts by `success` or `error`. |
| `decisio_teach_answers_total` | counter | route, calibration | Answers through a registered task, by route (`text` or `image`) and by what its calibration did: `applied`, `gate_kept_base` (an [image task](/docs/tasks/#image-tasks) whose no-harm gate kept the model's confidence) or `not_applied`. |
| `decisio_teach_registrations_total` | counter | route, calibration | Successful task registrations from examples, by route and by the same calibration outcome. |
| `decisio_teach_residual_head_answers_total` | counter | route | Answers served with a task's [residual head](/docs/tasks/residual-head/), by route. |
| `decisio_teach_residual_head_registrations_total` | counter | route, applied | Successful task registrations from examples, by route and by whether the residual head was kept (`true`) or not (`false`). |
| `decisio_registration_seconds` | histogram | kind | Duration of those attempts. |
| `decisio_adapter_answers_total` | counter | adapter | Answers using a named loaded adapter. |
| `decisio_fast_tables_suspended` | gauge | | Fixed and learning tables currently suspended. |
| `decisio_fast_table_latency_seconds` | gauge | | Median recent fixed-table read time when there are samples. |
| `decisio_learning_rows_logged` | gauge | | Rows logged by current learning tasks. |
| `decisio_learning_rows_dropped_total` | counter | | Rows dropped by the learning encoder queue. |
| `decisio_learning_refits_total` | counter | | Refits by the learning worker. |
| `decisio_learning_tables_certified` | gauge | | Learning tasks currently serving a live table. |

For certified tasks, the following series give a closer view of the current task and shared store.

| Metric | Type | Labels | Meaning |
| --- | --- | --- | --- |
| `decisio_task_state` | gauge | task, state | One series for each `state` (`ok`, `traffic_changed`, `suspended`), set to 1 for the current state. |
| `decisio_task_answers_total` | counter | task | Monitored answers. |
| `decisio_task_certified_answers_total` | counter | task | Monitored certified answers. |
| `decisio_task_mix_alerts_total` | counter | task | Answer mix alerts. |
| `decisio_task_window_answers` | gauge | task | Answers in the current mix window. |
| `decisio_task_mix_line` | gauge | task | Alert threshold for the mix distance. |
| `decisio_task_mix_distance` | gauge | task | Total variation distance from the registration mix, when available. |
| `decisio_task_confidence_statistic` | gauge | task | Confidence drift statistic. |
| `decisio_task_confidence_limit` | gauge | task | Confidence drift alarm threshold. |
| `decisio_task_confidence_alerts_total` | counter | task | Confidence alerts. |
| `decisio_task_store_ok` | gauge |  | Shared store reachable (1) or unreachable (0), without task label. |
| `decisio_task_store_last_sync_age_seconds` | gauge |  | Time since last sync, or -1 before the first, without task label. |
| `decisio_task_store_manifest_version` | gauge |  | Replica's current manifest version, without task label. |

See [Watch for drift](/docs/tasks/drift/) for the actions to take on a suspended certificate.

### The engine (vLLM)

Is the underlying scheduler or KV cache under pressure?
Use the native `vllm:` families to follow scheduler counts, cache, throughput and engine timings.

| Metric | Type | Labels | Meaning |
| --- | --- | --- | --- |
| `vllm:kv_cache_usage_perc` | gauge | Native vLLM labels | KV cache occupancy, used by the supplied dashboard and cache alert. |

The full native metric set is exported from the in-memory Prometheus registry.
See the [vLLM 0.31.0 metrics reference](https://docs.vllm.ai/en/v0.31.0/usage/metrics/) for the engine's metric names and labels.

### Hardware and process

Is the hardware busy, running hot or running out of memory?
Check these series alongside the queue and latency when investigating a slowdown.

| Metric | Type | Labels | Meaning |
| --- | --- | --- | --- |
| `decisio_gpu_utilization_ratio` | gauge | gpu | GPU busy fraction (0 to 1). |
| `decisio_gpu_memory_used_bytes` | gauge | gpu | Used device memory. |
| `decisio_gpu_memory_total_bytes` | gauge | gpu | Total device memory. |
| `decisio_gpu_temperature_celsius` | gauge | gpu | Device temperature. |
| `decisio_gpu_power_watts` | gauge | gpu | Power draw. |
| `decisio_gpu_power_limit_watts` | gauge | gpu | Power management limit. |
| `decisio_gpu_sm_clock_hertz` | gauge | gpu | SM clock rate. |
| `decisio_gpu_memory_clock_hertz` | gauge | gpu | Memory clock rate. |
| `decisio_gpu_throttle_reasons` | gauge | gpu | NVML clock throttle bit mask. |
| `decisio_gpu_throttled` | gauge | gpu | Power or thermal throttling active (1). |
| `decisio_gpu_ecc_corrected_errors_total` | counter | gpu | Volatile corrected ECC errors. |
| `decisio_gpu_ecc_uncorrected_errors_total` | counter | gpu | Volatile uncorrected ECC errors. |
| `decisio_process_threads` | gauge | | Server process threads. |
| `decisio_process_resident_memory_bytes` | gauge | | Server process RSS (Mac). |
| `decisio_process_open_fds` | gauge | | Server process open file descriptors (Mac). |
| `decisio_process_cpu_seconds_total` | counter | | Server process CPU time (Mac). |
| `decisio_mlx_physical_footprint_bytes` | gauge | | Process physical footprint on macOS. |
| `decisio_mlx_active_memory_bytes` | gauge | | Active Metal allocations. |
| `decisio_mlx_cache_memory_bytes` | gauge | | MLX's cache of freed buffers. |
| `decisio_mlx_peak_memory_bytes` | gauge | | Peak active Metal allocations. |
| `decisio_unified_memory_total_bytes` | gauge | | Mac's total unified memory. |
| `decisio_unified_memory_available_bytes` | gauge | | Mac's available unified memory. |
| `decisio_unified_memory_pressure_ratio` | gauge | | Fraction of unified memory unavailable. |
| `decisio_unified_memory_pressure_level` | gauge | | macOS pressure level (1 normal, 2 warning, 4 critical). |

On Linux the Prometheus Python process collector also reports these series.

| Metric | Type | Labels | Meaning |
| --- | --- | --- | --- |
| `process_cpu_seconds_total` | counter | | Server process CPU time. |
| `process_resident_memory_bytes` | gauge | | Resident memory. |
| `process_virtual_memory_bytes` | gauge | | Virtual memory. |
| `process_start_time_seconds` | gauge | | Unix process start time. |
| `process_open_fds` | gauge | | Open file descriptors. |
| `process_max_fds` | gauge | | Maximum open file descriptors. |

Hardware readings are sampled on scrape and cached for two seconds.

## Prometheus and Grafana

Add `--metrics-port 9091` to your server command to keep monitoring on a separate port.
Save the following in your Prometheus configuration, replacing `decisio` with the hostname that Prometheus can reach.
Download the [alert rules](https://github.com/aminry/decisio/blob/v0.65.0/docs/monitoring/alerts.yml) as `alerts.yml` beside it.

```yaml
scrape_configs:
  - job_name: decisio
    scrape_interval: 15s
    static_configs:
      - targets: ['decisio:9091']
rule_files:
  - alerts.yml
```

In Grafana, add your Prometheus data source, open Dashboards and choose Import.
Download the [dashboard JSON](https://github.com/aminry/decisio/blob/v0.65.0/docs/monitoring/grafana-decisio.json), upload it and select your Prometheus data source.

<a href="/media/grafana-monitoring.webp"><img src="/media/grafana-monitoring.webp" width="1600" height="2960" loading="lazy" alt="Live Grafana dashboard with request rate, latency percentiles, stage timings, engine queue, Alive status, errors, question rate, cumulative feature bars, cache hit ratio, GPU readings, KV cache, no suspended certificates, one suspended table, process RSS and a shared store marked Not configured." /></a>

::source[Live Grafana capture from decisio 0.65.0 monitoring, 2026-12-22.]

In this capture, one fast table was suspended, which the Suspended tables tile shows in red.

Open the image for a closer view.
Start with **Requests per second**, **Latency p50/p95**, **Stages p95** and **Engine queue** to see traffic and where requests wait.
The **Engine alive** stat shows `Alive` or `Down`, and **Errors** shows error rates by reason.

The **Feature answers since start** panel is a horizontal bar list of cumulative answer counts.
It omits the frequently counted `calculator_declined` series so other features remain visible.
That series remains available in Prometheus.

**Questions** shows the question rate by type, and **Cache hit ratio** shows the share of prompt tokens reported as cached.

The **GPU utilization**, **GPU memory**, **GPU temperature** and **GPU power** panels identify each device by its GPU number.
**KV cache** shows occupancy by engine, and **Process RSS** shows the server's resident memory.

**Suspended certificates** and **Suspended tables** display `None` when their counts are zero.
The **Shared store** stat shows `Reachable` or `Unavailable` according to the reported store state.
It displays `Not configured` when the store metric is absent.

## Alerts

Load the supplied rules with Prometheus and connect its alerts to your notification system.
Treat the thresholds as starting points and adjust them for your workload and hardware.

| Alert | What it means | What to do |
| --- | --- | --- |
| `DecisioEngineDead` | Engine reports dead or the scrape target is down for 30 seconds. | Check readiness and connectivity, stop routing to the affected replica and let its supervisor restart it. |
| `DecisioQueueGrowing` | Queue exceeds 3 and is growing over 5 minutes, for 2 minutes. | Check throughput and queue wait, reduce incoming concurrency or add capacity. |
| `DecisioKVCacheNearFull` | vLLM KV cache occupancy exceeds 90% for 2 minutes. | Inspect prompt lengths and concurrency, and review cache capacity. |
| `DecisioGPUHot` | GPU temperature exceeds 85°C for 2 minutes. | Check cooling and airflow, then reduce load as needed. |
| `DecisioGPUThrottled` | Power or thermal throttling persists for 2 minutes. | Check temperature, power draw and power limit. |
| `DecisioErrorRate` | Errors exceed 5% of requests over 5 minutes, for 2 minutes. | Inspect error reasons and request logs to find validation, engine or service failures. |
| `DecisioCertificateSuspended` | At least one certificate is suspended. | Check its task status and route uncertified answers for review. |
| `DecisioFastTableSuspended` | At least one fast table is suspended. | Inspect the affected task and its table state before restoring fast-path use. |
| `DecisioTaskStoreUnavailable` | Shared store is unreachable for 30 seconds. | Check store access and restore it before registering more tasks. |

## The JSON summary

The summary covers the latest five minutes, limited to the 10,000 most recent decision requests.
Fields can be null until data becomes available.

```json
{
  "window_seconds": 300,
  "requests": 100,
  "latency_seconds": {"p50": 0.045, "p95": 0.090, "p99": 0.110},
  "feature_answers": {"teach": 30, "intent_head": 12},
  "prefix_cache_hit_ratio": 0.83,
  "engine_alive": true,
  "engine_queue_waiting": 0,
  "hardware": {"decisio_process_threads": 20, "decisio_gpu_temperature_celsius:0": 54}
}
```

This example gives a recent latency distribution and feature counts alongside the current cache ratio, engine state, queue and hardware readings.
The summary contains no request text.

## The JSON request log

Start with `--log-format json` to emit a compact JSON record per HTTP request alongside startup and diagnostic output.

```json
{"endpoint":"/v1/systemone","status":200,"server_seconds":0.045,"route":"text","questions":{"choice":1},"features":{"teach":1},"certificates":{"certified":1},"stages":{"engine":0.041,"wait":0.001},"prompt_tokens":400,"cached_tokens":320,"images":0,"image_load_seconds":0.000001,"first_answer_seconds":0.044}
```

The record includes the route template, HTTP status, timings, question and feature counts, cache token counts, adapter name when used, batch sizes when batched and certificate reason counts when applicable.
Request text, states, options, answers, contexts and image bytes are excluded.

## Settings

| Flag | Default | Use |
| --- | --- | --- |
| `--metrics` | `on` | Set `off` to disable both endpoints and vLLM statistics. |
| `--metrics-port` | API port | Choose a separate HTTP port on the same host for both endpoints. |
| `--vllm-metrics` | `on` | Set `off` to disable native vLLM statistics while keeping decisio metrics. |
| `--metrics-task-labels` | `on` | Set `off` on servers with many registered tasks to omit individual task series. |
| `--log-format` | `text` | Use `json` for structured HTTP request records. |

The shared-store and aggregate certificate and feature metrics remain when task labels are off.
Both monitoring endpoints require no credentials, so restrict access to your monitoring network.

## Limits

These endpoints belong to the decisio server described in this guide.

- On a Mac, vLLM and NVML GPU series are absent, while MLX allocation, unified memory and process readings are available.
- When text and image engines run separately, only the primary engine registers native vLLM metrics because vLLM replaces the previous engine’s registry entries.
- Tensor-parallel ranks report aggregate engine statistics, while each physical GPU visible to NVML has its own hardware readings.
- A hardware field is omitted when the device cannot report it.
- Stages and queue depth appear only when the engine or serving path measures them.

## What next

- [Operate](/docs/operating/) for readiness checks, supervision and failure recovery.
- [Set up for production](/docs/production/) for replica and shared-store operation.
