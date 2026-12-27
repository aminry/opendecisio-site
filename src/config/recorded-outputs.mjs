// Outputs the site shows as recorded from a decisio server, with the release, card and date that recorded them
// (docs/STYLE_GUIDE.md, "Numbers"). scripts/checks/recorded.mjs finds every page that
// shows one (by its marker text) and applies scripts/checks/recorded-rule.mjs: an output older than the pinned minor
// stays if each page labels it with its release, card and date, and if every release since was read for a change to what
// it shows (`reviews`, from the release notes). A recording is made again alongside new measurements on a GPU, not only to verify the site.
// The decisions and the routing example were recorded again on decisio 0.17.0, and the worked certificate on decisio 0.61.0
// (src/lib/recorded.mjs), so the earlier recordings are retired: their marks must appear on no page.
import { certificate, certSession, session } from '../lib/recorded.mjs';
import { recordedResponse } from '../lib/figures/core.mjs';
import { oosReplay } from '../lib/teach-certify.mjs';

// The first recorded decision's routing answer as pages print it (three places): with its text, it marks a page that shows
// the recorded answer, not one that only sends the same text as an example (Scale, the FAQ).
const firstAnswer = () => { const q = Object.values(recordedResponse().answers).find((a) => a.type === 'choice'); return String(q.probabilities[q.choice]); };

// The card as the labels name it, and the reviews of the releases since the recording, from their notes.
const card = () => session().card.replace(/^NVIDIA /, '').replace(/ Blackwell.*$/, '');
const textRoute018 = "0.18.0's changes are adapters (their temperatures and fingerprint), generated reference docs, the image count and the image engines' shares, and W4A16 checkpoints' engine stream; it has no upgrade notes, and none of these touches a text request to the FP8 31B with no adapter";
const recertify0181 = "0.18.1 changes how a re-certification derives its minimum examples, and help text and docs; a text request, an escalation sweep, a first certification and the monitor are as 0.18.0 had them";
const headers0190 = "0.19.0 stops reading the earlier spellings of the debug and route request headers; no recorded request sent them, and nothing else changed";
const tuned0200 = "0.20.0 adds what a tuned model's repository can carry (served defaults, the FP8 merge) and an opt-in --over-limit truncate; the base repositories keep decision_config/1 and --over-limit stays refuse, so a plain request to the base is served as before";
const think0210 = "0.21.0 adds thinking when unsure, off by default; the base repositories keep decision_config/1 with no defaults.think, so a request to the base is one read, as before";
const ci0212 = "0.21.1 and 0.21.2 change only how the release image is built and scanned; the served code is 0.21.0's";
const hub0220 = "0.22.0 changes only the tools that build a tuned model's repository (a 12B one, and what its defaults record); serving is 0.21.2's";
const batch0230 = "0.23.0 adds an opt-in batched mode; a serial server, the default and the one these ran on, gives the same answers and fingerprint, and the engine's lock now serves requests in arrival order";
const fp8_0240 = "0.24.0 adds the 12B in FP8 as a new base, fixes batched mode's stall and makes thinking reason; none of these ran on the Gemma 4 31B served serially without thinking, as these were, and the monitor is unchanged";
const store0250 = "0.25.0 adds saving taught tasks to disk and sharing them between replicas, both opt-in, and applies an abstention task only on its served name; none of these recordings uses an abstention task or a task store, and a request is scored as before";
const layout0260 = "0.26.0 serves the Gemma models with the header layout by default (the request's questions listed before the text), so a new server answers these requests differently; these were recorded on the plain layout, which --layout plain serves token for token, and every label says so";
const plain0260 = { changed: false, why: layout0260, label: 'plain layout' };
const opt0270 = "0.27.0 adds flavors, read twice, think temperatures and per-type profile temperatures, all off unless asked for (no base sets the profile ones), and fixes --over-limit truncate under the header layout; none of these recordings used a flavor, read twice, thinking or truncation, and a server with none of them serves as 0.26.0 did";
const text0271 = "0.27.1 changes documentation text only; the served code is 0.27.0's";
const r0280 = "0.28.0 adds --default-adapter and the 12B's calibrated and commit flavors, and replaces thinking-commit with commit; all opt-in, and none of these recordings used an adapter, a flavor or thinking";
const r0281 = "0.28.1 refits the 12B flavors' yes/no temperature; these are the 31B with no flavor";
const r0290 = "0.29.0 shortens a header that would outgrow the context; these were recorded on the plain layout, where nothing changes";
const r0300 = "0.30.0 adds the 31B in bf16 as a new base; the 31B these ran on stays FP8";
const r0310 = "0.31.0 lets a tuned repository be a flavor; none was used";
const r0320 = "0.32.0 adds opt-in batch-invariant kernels and FP8 merge options; off by default, and none of these used them";
const r0330 = "0.33.0 emulates bf16 rounding by default on FP8 servers, which can move an FP8 answer in its last digits; the pages show these probabilities rounded to two or three places under a label naming the release that recorded them, so what they show stands, and --emulate-precision-casts off keeps the earlier arithmetic";
const r0340 = "0.34.0 lets a tuned model be an MLX repository; these ran on the vLLM server with no tuned model";
const r0350 = "0.35.0 limits thinking to chosen question types, lets a repository set its prompt ceiling, and adds the commit-think flavor for tuned repositories; none of these recordings thought or used a tuned model";
const r0360 = "0.36.0 lets the intent head fit with 2 examples of every option instead of 5; a task with no rare options is unchanged, these recordings teach with 10 per option or use no head, and the head is still kept only where cross-validation prefers it";
const r0370 = "0.37.0 adds tasks whose options change with every request and a fast table, both opt-in at registration, and stops refusing a request whose text quotes a thinking tag; docs/upgrading.md says any existing task or server changes nothing, these recordings use neither and quote no thinking tag"
const r0380 = "0.38.0 adds --deterministic-compile, off unless asked for, and runs the opt-in fast table's encoder through ONNX Runtime; docs/upgrading.md says a server that does not pass the flag and has no fast table changes nothing, and these recordings use neither"
const r0390 = "0.39.0 turns batch-invariant kernels on by default for the Gemma 4 12B and sends no state warm-up when vLLM's prefix cache is off; docs/upgrading.md says the 31B is unchanged, and these ran on the 31B with the prefix cache on"
const r0391 = "0.39.1 keeps System One's exact message for a choice over 255 options; none of these has that many"
const r0392 = "0.39.2 makes x-decisio-server-ms cover the whole request; the header is a time, not an answer"
const r0400 = "0.40.0 runs the opt-in fast table's encoder as a pool of sessions and adds a latency benchmark; these recordings use no fast table"
const r0401 = "0.40.1 changes how the engine's lock hands over to a waiting request, not what a read computes"
const r0410 = "0.41.0 changes which student a new opt-in fast table fits; docs/upgrading.md says a server with no fast table changes nothing, and these recordings use none"
const r0420 = "0.42.0 adds a fast table that learns from a task's traffic, opt-in, and a certificate_kind field on every certified answer, gold for a certificate made on labelled examples; these recordings use no fast table, and the pages show their choice, probabilities and certificate fields, which it does not change"
const r0430 = "0.43.0 lets a request choose its layout; docs/upgrading.md says a request that names none gets the server's layout, built as before, and these recordings name none and were made on the plain layout, which their labels say"
const r0440 = "0.44.0 adds a second image with the fast table's add-on and students built in; docs/upgrading.md says the release image is built as before, and these recordings use no fast table"
const r0450 = "0.45.0 turns batch-invariant mode off by default again for the Gemma 4 12B; these recordings run on the CPU stand-in, which never ran it, so nothing they show changes"
const r0460 = "0.46.0 adds task contexts, yes/no fast tables and a per-task saving bar, all opt-in at registration, and refuses a context over the window; docs/upgrading.md says tasks registered without a context change nothing, and these recordings use none of them"
const r0470 = "0.47.0 adds images on the Gemma bases (opt-in with --images on), Box questions, new image defaults and a new layout for the Qwen image route; docs/running.md says --images off, the default, loads the text path alone, as before, and the Qwen layout and temperature changes apply to image requests only; these recordings send no image and were made without the flag"
const r0480 = "0.48.0 adds images on a Mac (opt-in with --images on and the mlx-images extra), GGUF files for Ollama's decision route and a fix to their template; docs/running.md says --images off, the default, loads the text path alone, as before; these recordings send no image and were made without the flag"
const r0490 = "0.49.0 adds header_questions, a field a client sends to declare the question list its header carries, and a response note when the header layout reads a state again; docs/running.md says a request that does not send the field is built exactly as before and that the note never changes the answers; these recordings send no such field"
const r0500 = "0.50.0 adds exact arithmetic support, a block shown only to a model whose repository records its format (--calculator auto, the default); docs/calculator.md says a base and any model that records nothing never see the block, and the models these recordings ran on record nothing"
const r0501 = "0.50.1 makes a repository's defaults key that this decisio does not know be ignored with a warning, not refused; it changes no request or answer"
const r0502 = "0.50.2 fixes the calculator block for counts with a multiplier or a number word and for a unit factor across kinds of unit; the block is never shown to the models these recordings ran on"
const r0510 = "0.51.0 adds a date and time block and a second reader to the calculator, which shows its blocks only to a model whose repository records the calculator, and two small bases; the models these recordings ran on record no calculator, and their prompts, readouts and settings are unchanged"
const r0511 = "0.51.1 fixes the calculator's cascade reader, which a server uses only for a model whose repository records the calculator; the models these recordings ran on record none"
const r0520 = "0.52.0 fits and serves a task's kept calibration on top of the served temperature; the decisions and replay here use no task with a kept calibration, and the worked certificate's task declined its calibration and applied no head, which the release leaves unchanged"
const r0530 = "0.53.0 adds label review to a task's registration response, in the response only and on Gemma 4 12B and the tuned 12B repositories (on the 31B the field says why there is no review), and stops engines cleanly; no answer, certificate or replay shown here changes"
const r0540 = "0.54.0 removes the second-engine head mode, reads the intent head in the question's own request (other answers unchanged, bit for bit), gives score questions no head and, on the 12B from 50 examples, fits a task's temperature with its calibration; the recordings here use no head mode, no score head and no 12B task, and the worked certificate's 31B task declined its calibration and head, so none changes"
const r0550 = "0.55.0 adds labels from traffic and certification from them for tasks that opt in, Average error (FDR) marks, erasure and a label monitor, changes how fast tables are chosen and judged, and gives the 12B's score tasks a new calibration; the recordings here opt into no labels and use no fast table and no 12B task, so none changes"
const r0560 = "0.56.0 removes the Gemma 4 E4B base, restricts the image formats the server parses, and adds traffic-certificate recomputation, keyed digests for erase and fit records, and an opt-in marks callback on tasks that take labels. These recordings used no E4B, images or traffic labels, so none changes."
const r0570 = "0.57.0 serves a full fine-tune of Qwen3.5-4B as a tuned repository with the calculator, adds an opt-in residual head to choice tasks on Gemma 4 12B, and fixes oversized states and fast-table fits; these recordings used no tuned 4B, no residual head and no oversized state, so none changes."
const r0580 = "0.58.0 serves the tuned Qwen3.5-4B from an MLX conversion on a Mac; the recordings here ran on other models, so none changes."
const r0581 = "0.58.1 renames the tuned 4B's repositories to Decisio-mini-4b-v1 and keeps the first names as aliases; the recordings here ran on other models, so none changes."
const r0590 = "0.59.0 lets Qwen3.5-4B and the models tuned from it read pictures with --images on; these recordings used no such model and no images, so none changes."
const r0600 = "0.60.0 serves the tuned 4B on a Mac in the calibrated flavor, adds --image-budget and Box questions for Qwen3.5-4B and the models tuned from it; the recordings here ran on other models and used no images, so none changes.";
const r0610 = "0.61.0 adds the tuned 31B repositories to the registry and fits a task's calibration on the stock Gemma 4 31B for choice and yes/no tasks with at least 50 labelled examples; the recordings here that register no task on the 31B, or ran on other models, are not changed by it.";
const r0620 = "0.62.0 adds label estimates and refits for tasks that collect traffic labels. These decisions and the monitor replay use neither feature.";
const certificate0620 = "0.62.0 leaves the certificate calculation for this task unchanged. The recorded example uses no traffic labels and alpha 0.15, outside the label estimator's supported levels. The displayed ID belongs to the stated recording release.";
const r0630 = { changed: false, why: "0.63.0 adds a read-only task report and leaves the recorded answers, monitor replay and worked certificate unchanged." };
const r0650 = { changed: false, why: "0.65.0 adds monitoring and request logs; the recorded answers are unchanged." };
const r0640 = { changed: false, why: "0.64.0 adds two image bases; the recordings use earlier bases and their answers are unchanged." };
const r0660 = { changed: false, why: "0.66.0 downloads the Qwen3.8-27B base from a byte-for-byte copy of its weights; the recordings use other bases and their answers are unchanged." };
const r0670 = { changed: false, why: "0.67.0 adds tasks for requests with images and leaves text tasks unchanged; the recordings use no images and their answers are unchanged." };
const r0680 = { changed: false, why: "0.68.0 adds the residual head to image tasks on Gemma 4 12B and leaves text tasks unchanged; the recordings use no images and their answers are unchanged." };
const r0690 = { changed: false, why: "0.69.0 serves the residual head on every Gemma 4 12B and adds --residual-head on; the recordings ran with no residual head and their answers are unchanged." };
const r0700 = { changed: false, why: "0.70.0 adds abstention thresholds on requests with images and Box questions on Qwen3.8-27B; the recordings use no images and other bases, and their answers are unchanged." };
const r0710 = { changed: false, why: "0.71.0 lets a task fitted state first answer header requests, adds a task's own question list on the Mac and fits appended text abstention options on what is served; the recordings register no state-first task, no question list and no abstention task, and their answers are unchanged." };
const since0280 = { 'v0.28.0': { changed: false, why: r0280 }, 'v0.28.1': { changed: false, why: r0281 }, 'v0.29.0': { changed: false, why: r0290 }, 'v0.30.0': { changed: false, why: r0300 }, 'v0.31.0': { changed: false, why: r0310 }, 'v0.32.0': { changed: false, why: r0320 }, 'v0.33.0': { changed: false, why: r0330 }, 'v0.34.0': { changed: false, why: r0340 }, 'v0.35.0': { changed: false, why: r0350 }, 'v0.36.0': { changed: false, why: r0360 }, 'v0.37.0': { changed: false, why: r0370 }, 'v0.38.0': { changed: false, why: r0380 }, 'v0.39.0': { changed: false, why: r0390 }, 'v0.39.1': { changed: false, why: r0391 }, 'v0.39.2': { changed: false, why: r0392 }, 'v0.40.0': { changed: false, why: r0400 }, 'v0.40.1': { changed: false, why: r0401 }, 'v0.41.0': { changed: false, why: r0410 }, 'v0.42.0': { changed: false, why: r0420 }, 'v0.43.0': { changed: false, why: r0430 }, 'v0.44.0': { changed: false, why: r0440 }, 'v0.45.0': { changed: false, why: r0450 }, 'v0.46.0': { changed: false, why: r0460 }, 'v0.47.0': { changed: false, why: r0470 }, 'v0.48.0': { changed: false, why: r0480 }, 'v0.49.0': { changed: false, why: r0490 }, 'v0.50.0': { changed: false, why: r0500 }, 'v0.50.1': { changed: false, why: r0501 }, 'v0.50.2': { changed: false, why: r0502 }, 'v0.51.0': { changed: false, why: r0510 }, 'v0.51.1': { changed: false, why: r0511 }, 'v0.52.0': { changed: false, why: r0520 }, 'v0.53.0': { changed: false, why: r0530 }, 'v0.54.0': { changed: false, why: r0540 }, 'v0.55.0': { changed: false, why: r0550 }, 'v0.56.0': { changed: false, why: r0560 }, 'v0.57.0': { changed: false, why: r0570 }, 'v0.58.0': { changed: false, why: r0580 }, 'v0.58.1': { changed: false, why: r0581 }, 'v0.59.0': { changed: false, why: r0590 }, 'v0.60.0': { changed: false, why: r0600 }, 'v0.61.0': { changed: false, why: r0610 }, 'v0.62.0': { changed: false, why: r0620 }, 'v0.63.0': r0630, 'v0.64.0': r0640, 'v0.65.0': r0650, 'v0.66.0': r0660, 'v0.67.0': r0670, 'v0.68.0': r0680, 'v0.69.0': r0690, 'v0.70.0': r0700, 'v0.71.0': r0710 };
const reviews = {
	decisions: { 'v0.18.0': { changed: false, why: textRoute018 }, 'v0.18.1': { changed: false, why: recertify0181 }, 'v0.19.0': { changed: false, why: headers0190 }, 'v0.20.0': { changed: false, why: tuned0200 }, 'v0.21.0': { changed: false, why: think0210 }, 'v0.21.1': { changed: false, why: ci0212 }, 'v0.21.2': { changed: false, why: ci0212 }, 'v0.22.0': { changed: false, why: hub0220 }, 'v0.23.0': { changed: false, why: batch0230 }, 'v0.24.0': { changed: false, why: fp8_0240 }, 'v0.25.0': { changed: false, why: store0250 }, 'v0.26.0': plain0260, 'v0.27.0': { changed: false, why: opt0270 }, 'v0.27.1': { changed: false, why: text0271 }, ...since0280 },
	example5: { 'v0.18.0': { changed: false, why: textRoute018 }, 'v0.18.1': { changed: false, why: recertify0181 }, 'v0.19.0': { changed: false, why: headers0190 }, 'v0.20.0': { changed: false, why: tuned0200 }, 'v0.21.0': { changed: false, why: think0210 }, 'v0.21.1': { changed: false, why: ci0212 }, 'v0.21.2': { changed: false, why: ci0212 }, 'v0.22.0': { changed: false, why: hub0220 }, 'v0.23.0': { changed: false, why: batch0230 }, 'v0.24.0': { changed: false, why: fp8_0240 }, 'v0.25.0': { changed: false, why: store0250 }, 'v0.26.0': plain0260, 'v0.27.0': { changed: false, why: opt0270 }, 'v0.27.1': { changed: false, why: text0271 }, ...since0280 },
	certificate: { 'v0.18.0': { changed: false, why: `${textRoute018}; a server with no adapter keeps its certificates as before (docs/running.md), though any release change suspends a certificate until it is made again` }, 'v0.18.1': { changed: false, why: `${recertify0181}; the worked certificate is a first certification, not a re-certification` }, 'v0.19.0': { changed: false, why: headers0190 }, 'v0.20.0': { changed: false, why: tuned0200 }, 'v0.21.0': { changed: false, why: think0210 }, 'v0.21.1': { changed: false, why: ci0212 }, 'v0.21.2': { changed: false, why: ci0212 }, 'v0.22.0': { changed: false, why: hub0220 }, 'v0.23.0': { changed: false, why: batch0230 }, 'v0.24.0': { changed: false, why: fp8_0240 }, 'v0.25.0': { changed: false, why: store0250 }, 'v0.26.0': { ...plain0260, why: `${layout0260}; a task and its certificate are kept under the layout they were made on, and a server that loads a task fitted under plain holds plain` }, 'v0.27.0': { changed: false, why: opt0270 }, 'v0.27.1': { changed: false, why: text0271 }, ...since0280 },
};


export const recordedOutputs = [
	{
		name: 'the recorded decisions (decisio-examples, support routing and three more), sent again',
		version: () => session().decisio,
		marker: 'I was charged twice for October',
		card,
		date: () => session().date,
		reviews: reviews.decisions,
		alsoShows: firstAnswer,
	},
	{
		name: 'the routing example (decisio-examples example 5)',
		version: () => session().decisio,
		marker: 'Escalate only when unsure',
		card,
		date: () => session().date,
		reviews: reviews.example5,
	},
	{
		name: "docs/tasks.md's worked certificate, on the 31B",
		version: () => certSession().decisio,
		marker: certificate().certificate.id,
		card: () => certSession().card.replace(/^NVIDIA /, '').replace(/ Blackwell.*$/, ''),
		date: () => certSession().date,
		reviews: { 'v0.62.0': { changed: false, why: certificate0620 }, 'v0.63.0': r0630, 'v0.64.0': r0640, 'v0.65.0': r0650, 'v0.66.0': r0660, 'v0.67.0': r0670, 'v0.68.0': r0680, 'v0.69.0': r0690, 'v0.70.0': r0700, 'v0.71.0': r0710 },
	},
	{
		name: 'the out-of-scope fix, replayed through the monitor (Teach and certify, Demos)',
		version: () => oosReplay().decisio,
		marker: 'Out of scope taught',
		card,
		date: () => oosReplay().date,
		reviews: { 'v0.18.1': { changed: false, why: `${recertify0181}; the monitor (monitor.py) is unchanged since 0.18.0` }, 'v0.19.0': { changed: false, why: `${headers0190}; the replay sends no request` }, 'v0.20.0': { changed: false, why: `${tuned0200}; the monitor is unchanged` }, 'v0.21.0': { changed: false, why: `${think0210}; the monitor is unchanged` }, 'v0.21.1': { changed: false, why: ci0212 }, 'v0.21.2': { changed: false, why: ci0212 }, 'v0.22.0': { changed: false, why: hub0220 }, 'v0.23.0': { changed: false, why: `${batch0230}; the monitor's one change skips answers scored in a shared call, which a serial server never makes` }, 'v0.24.0': { changed: false, why: fp8_0240 }, 'v0.25.0': { changed: false, why: store0250 }, 'v0.26.0': { ...plain0260, why: `${layout0260}; the replay sends no request, and its readouts were recorded on plain` }, 'v0.27.0': { changed: false, why: `${opt0270}; the monitor is unchanged` }, 'v0.27.1': { changed: false, why: text0271 }, ...since0280 },
	},
];

// The recordings these replaced: decisio 0.9.0's box label for the twelve decisions and example 5, and the certificate of
// decisio's own worked example on a Mac, made before 0.16.0.
export const retired = [
	{ name: "the recorded decisions' decisio 0.9.0 box", marker: 'Gemma 4 31B, decisio 0.9.0' },
	{ name: "docs/tasks.md's worked certificate on a Mac", marker: 'ticket-queue#c2e4cc6e431b' },
];
