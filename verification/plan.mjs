// How every published code block is checked, in the order a newcomer meets
// them. scripts/verify-commands.mjs runs this plan from a fresh clone of the
// pinned release against the CPU stand-in and writes verification/commands.json.
//
// Each step names a block by its page and its position on the page, and the
// text the block starts with, so a release that moves or changes a block stops
// the run instead of checking the wrong one.
//
// mode:
//   run               run the block in the clone's root with bash -e
//   run-then-server   run every line but the last, then start the last as the server
//   verbatim          not runnable here; shown as taken from the repository's tested docs
//   shown             not run, and not from tested docs: why says what it needs, or that it was never run
//   output            a recorded response, not a command
//   example           a shape to fill in, not a command
//   same-as           the same text as another planned block
//   python            run the block with python, with the packages named in with
//   ollama            run against Ollama with the model named in model, by scripts/verify-ollama.mjs
//                     on a machine that has it (needs and upTo: the Ollama versions the docs give)
//
// optional: the step applies only to a release whose page has this block.
//
// skip and ci: lines of a block that are not run here, because decisio's own CI
// ran them on the pinned commit; the check named by ci must have passed there.
// (A private repository's runner has too little memory for decisio's unit tests.)
//
// assert(stdout, ctx) throws when a run's output is not what the docs promise.

import { pin } from '../src/lib/upstream.mjs';

const json = (stdout) => JSON.parse(stdout);

// A pull reports its end on stderr, one "success" per model.
function pulled(_stdout, stderr, expected = 2) {
	const n = (stderr.match(/\bsuccess\b/g) ?? []).length;
	if (n !== expected) throw new Error(`the pulls ended in ${n} "success", not ${expected}`);
}
const pulledOne = (stdout, stderr) => pulled(stdout, stderr, 1);
const pulledThree = (stdout, stderr) => pulled(stdout, stderr, 3);
const pulledFour = (stdout, stderr) => pulled(stdout, stderr, 4);

// The README's support-ticket request answers all three of its questions.
function ticketAnswers(stdout) {
	const { answers } = json(stdout);
	if (answers?.urgent?.type !== 'noul' || typeof answers.urgent.noul !== 'number') throw new Error('no yes/no answer for "urgent"');
	if (!['billing', 'access', 'bug', 'other'].includes(answers?.category?.choice)) throw new Error('no choice for "category"');
	if (answers?.impact?.type !== 'score' || typeof answers.impact.score !== 'number') throw new Error('no score for "impact"');
}

// Check response contracts, not model judgments or exact probabilities.
function questionAnswer(stdout, name, type, options) {
	const answer = json(stdout).answers?.[name];
	const probability = (p) => typeof p === 'number' && Number.isFinite(p) && p >= 0 && p <= 1;
	if (answer?.type !== type) throw new Error(`no ${type} answer for ${name}`);
	if (type === 'noul') {
		if (!probability(answer.noul)) throw new Error('yes probability is outside [0, 1]');
		return;
	}
	const distribution = answer.probabilities;
	if (!distribution || JSON.stringify(Object.keys(distribution).sort()) !== JSON.stringify([...options].sort())) throw new Error('answer options differ from the request');
	if (!Object.values(distribution).every(probability) || Math.abs(Object.values(distribution).reduce((a, b) => a + b, 0) - 1) > 0.0001) throw new Error('invalid probability distribution');
	if (type === 'choice') {
		if (!options.includes(answer.choice) || distribution[answer.choice] !== Math.max(...Object.values(distribution))) throw new Error('choice is not the likeliest option');
	} else {
		const mean = Object.entries(distribution).reduce((sum, [key, p]) => sum + Number(key) * p, 0);
		if (typeof answer.score !== 'number' || !Number.isFinite(answer.score) || Math.abs(answer.score - mean) > 0.0001) throw new Error('score is not the probability-weighted mean');
		if (!answer.legend || options.some((k) => typeof answer.legend[k] !== 'string')) throw new Error('score has no level descriptions');
	}
}

// A client of the recorded support ticket prints one line for each of its three questions.
function printsThreeAnswers(stdout) {
	const lines = stdout.trim().split('\n').filter((l) => !l.startsWith('#'));
	const names = lines.map((l) => l.split(' ')[0]);
	if (!['urgent', 'queue', 'impact'].every((n) => names.includes(n))) throw new Error(`it printed ${JSON.stringify(names)}, not the three questions' answers`);
}

// The recorded support ticket's request (docs' first pages) is answered for all three of its questions.
function recordedAnswers(stdout) {
	const { answers } = json(stdout);
	if (answers?.urgent?.type !== 'noul' || typeof answers.urgent.noul !== 'number') throw new Error('no yes/no answer for "urgent"');
	if (!['billing', 'access', 'bug', 'feature', 'cancellation', 'other'].includes(answers?.queue?.choice)) throw new Error('no choice for "queue"');
	if (answers?.impact?.type !== 'score' || typeof answers.impact.score !== 'number') throw new Error('no score for "impact"');
}

// What a JSON answer shows on its page: the fields a reader checks, in this order (a step with this show is `trimmed`).
const fields = (...keys) => (stdout) => {
	const o = json(stdout);
	const kept = keys.filter((k) => k in o);
	if (!kept.length) throw new Error(`the answer has none of ${keys.join(', ')}`);
	return JSON.stringify(Object.fromEntries(kept.map((k) => [k, o[k]])), null, 1);
};
// What a script printed, as it printed it.
const asPrinted = (stdout) => stdout;

// The directory the stand-in saves taught tasks to, from Teach a task's first step on: a path that persists, not /tmp,
// since the page is about tasks that survive a restart (relative to the clone, where the runner can write).
const TASKS_DIR = 'decisio-tasks';

export const plan = [
	{ page: '/docs/ai-skills/', n: 1, mode: 'skills', expect: 'DECISIO_PROJECT=' },
	{ page: '/docs/ai-skills/', n: 2, mode: 'skills', expect: 'node ' },
	{ page: '/docs/ai-skills/', n: 3, mode: 'skills', expect: 'node ' },
	{ page: '/docs/ai-skills/', n: 4, mode: 'skills', expect: 'node ' },
	{ page: '/docs/ai-skills/', n: 5, mode: 'shown', expect: 'node ', why: 'personal installation changes your own skill directory; the package tests exercise user scope in isolated homes' },
	{ page: '/docs/ai-skills/', n: 6, mode: 'skills', expect: 'node ' },
	{ page: '/docs/ai-skills/', n: 7, mode: 'skills', expect: 'node ' },
	{ page: '/docs/ai-skills/', n: 8, mode: 'skills', expect: 'node ' },
	{ page: '/docs/build-request/', n: 1, mode: 'same-as', expect: 'curl --fail-with-body', of: ['/docs/', 1] },
	// Get started, on the stand-in, the path every machine can take: the small choice request (src/lib/site-blocks.mjs).
	{
		page: '/docs/', n: 5, mode: 'run-then-server', expect: `git clone --branch ${pin.tag} https://github.com/${pin.repository}`,
		skip: [`git clone --branch ${pin.tag} https://github.com/${pin.repository}`, 'cd decisio'],
		note: 'the clone is the pinned release, as the check has it; the install and the server start',
	},
	{
		page: '/docs/', n: 6, mode: 'run', expect: 'curl -s http://127.0.0.1:8000/health', show: fields('ok', 'base', 'max_model_len', 'max_model_len_source', 'max_model_len_ceiling'), trimmed: true,
		assert(stdout) {
			if (json(stdout).ok !== true) throw new Error('/health did not answer ok');
		},
	},
	{
		page: '/docs/', n: 1, mode: 'run', expect: 'curl --fail-with-body',
		note: "the answers are the stand-in's, not the default model's",
		assert: (stdout) => questionAnswer(stdout, 'category', 'choice', ['billing', 'access', 'bug']),
	},
		// The three machines' start commands and the Ollama request: Decisio v3, the recommended model (src/lib/site-blocks.mjs).
	{ page: '/docs/', n: 2, mode: 'same-as', expect: 'python3.12 -m venv .venv', of: ['/docs/deploy/tuned-12b/', 1] },
	{ page: '/docs/', n: 3, mode: 'same-as', expect: 'pip install "decisio[mlx-images]', of: ['/docs/deploy/decisio-mini/', 2] },
	{ page: '/docs/', n: 4, mode: 'ollama', expect: 'ollama pull aminroudaki/decisio-v3', models: ['aminroudaki/decisio-v3'], needs: '0.40.4', assert: pulledOne },
	{ page: '/docs/', n: 7, mode: 'ollama', expect: 'curl http://localhost:11434/v1/systemone', models: ['aminroudaki/decisio-v3'], needs: '0.40.4', assert: ticketAnswers },
	{ page: '/docs/', n: 8, mode: 'example', expect: '{\n  "type": "choice",' },
	{ page: '/docs/concepts/choice/', n: 1, mode: 'same-as', expect: 'curl --fail-with-body', of: ['/docs/', 1] },
	{ page: '/docs/concepts/choice/', n: 2, mode: 'same-as', expect: '{\n  "type": "choice",', of: ['/docs/', 8] },
	{ page: '/docs/concepts/noul/', n: 1, mode: 'run', expect: 'curl --fail-with-body', assert: (stdout) => questionAnswer(stdout, 'refund', 'noul'), note: "the answer is the stand-in's, not a model-quality measurement" },
	{ page: '/docs/concepts/noul/', n: 2, mode: 'example', expect: '{"type": "noul",' },
	{ page: '/docs/concepts/score/', n: 1, mode: 'run', expect: 'curl --fail-with-body', assert: (stdout) => questionAnswer(stdout, 'impact', 'score', ['0', '1', '2', '3']), note: "the answer is the stand-in's, not a model-quality measurement" },
	{ page: '/docs/concepts/score/', n: 2, mode: 'example', expect: '{\n  "type": "score",' },
	{ page: '/docs/api/', n: 1, mode: 'same-as', expect: 'curl --fail-with-body', of: ['/docs/', 1] },
	// Call it from your code, on the stand-in: the recorded support ticket sent from each language (src/lib/site-blocks.mjs),
	// then decisio's programs for the frameworks (docs/integrations.md), the Python ones run with the versions they name.
	{ page: '/docs/use-from/', n: 1, mode: 'run', expect: 'curl http://127.0.0.1:8000/v1/systemone', assert: recordedAnswers, note: "the answers are the stand-in's, not the default model's" },
	{ page: '/docs/use-from/', n: 2, mode: 'python', expect: 'import json\nimport urllib.request', assert: printsThreeAnswers, note: "the answers are the stand-in's, not the default model's" },
	{
		page: '/docs/use-from/', n: 3, mode: 'python', expect: 'from typesafe_sdk import TypeSafeClient', with: ['typesafe-sdk==0.7.2'],
		assert: printsThreeAnswers, note: "with TypeSafe's Python SDK 0.7.2, the version the page names",
	},
	{ page: '/docs/use-from/', n: 4, mode: 'node', expect: 'const body = {', assert: printsThreeAnswers, note: "the answers are the stand-in's, not the default model's" },
	{ page: '/docs/use-from/', n: 5, mode: 'node', ts: true, expect: 'const body: {', assert: printsThreeAnswers, note: "the answers are the stand-in's, not the default model's" },
	{
		page: '/docs/use-from/', n: 6, mode: 'python', expect: 'import json\nimport urllib.error',
		assert(stdout) {
			if (!/^422 True$/m.test(stdout)) throw new Error('a request with no questions was not answered with 422 and a detail');
		},
	},
	{
		page: '/docs/use-from/frameworks/', n: 1, mode: 'python', expect: 'from langchain_typesafe import Choice, Noul, NoulCriteria, TypeSafeClassifier', with: ['langchain-typesafe==0.0.1a3'],
		note: 'with langchain-typesafe 0.0.1a3, the version the page names',
		assert(stdout) {
			if (!/^(billing|access) [0-9.e-]+$/m.test(stdout)) throw new Error('the LangChain program did not print a queue and a probability');
		},
	},
	{ page: '/docs/use-from/frameworks/', n: 2, mode: 'verbatim', expect: 'import { experimental_decide as decide } from "ai";', needs: 'Node 22 with ai 7.0.131 and @ai-sdk/typesafe-ai 3.0.15' },
	{ page: '/docs/use-from/frameworks/', n: 3, mode: 'verbatim', expect: '{\n  "name": "decisio: ask a question about a text",', needs: 'n8n 2.35.7' },
	{ page: '/docs/use-from/frameworks/', n: 4, mode: 'verbatim', expect: 'import { boolean, choice, decide } from "@tanstack/ai";', needs: 'Node 22 with @tanstack/ai 0.65.1 and @tanstack/ai-typesafe 0.1.8' },
	{
		page: '/docs/use-from/frameworks/', n: 5, mode: 'python', expect: 'import asyncio', with: ['pipecat-ai[jev]==1.12.0'],
		note: 'with pipecat-ai 1.12.0, the version the page names',
		assert(stdout) {
			if (!/choice='(billing|access)'/.test(stdout)) throw new Error('the Pipecat program did not print a choice');
		},
	},

	// Scale and Ask about images, on the stand-in.
	{
		page: '/docs/scale/', n: 1, mode: 'python', expect: 'import json\nimport urllib.request', show: asPrinted,
		assert(stdout) {
			if (!/^answers: 50$/m.test(stdout) || !/^server ms: \d/m.test(stdout)) throw new Error('the fifty questions were not all answered, or no server time came back');
		},
	},
	{
		page: '/docs/scale/', n: 2, mode: 'python', expect: 'import json\nimport urllib.request', show: asPrinted,
		assert(stdout) {
			if (!/^options answered: 120$/m.test(stdout)) throw new Error('a question with 120 options did not come back with 120 probabilities');
		},
	},
	{
		page: '/docs/scale/', n: 3, mode: 'python', expect: 'import json\nimport urllib.request', show: asPrinted,
		assert(stdout) {
			if (!/^first question: \d/m.test(stdout) || !/^a different question about the same text: \d/m.test(stdout)) throw new Error('no server time came back for both questions');
		},
	},
	{
		// From here on the stand-in saves its tasks, as Teach a task's step 6 starts a server.
		page: '/docs/tasks/', n: 1, mode: 'run', expect: 'curl http://127.0.0.1:8000/v1/tasks', trimmed: true,
		restart: `rm -rf ${TASKS_DIR} && uv run python -m decisio.serve.vllm_engine --backend hf --model Qwen/Qwen3-0.6B-Base --tasks-dir ${TASKS_DIR}`,
		show: (stdout) => { const t = json(stdout); return JSON.stringify({ id: t.id, n_examples: t.n_examples, calibration: { applied: t.calibration?.applied, reason: t.calibration?.reason }, head: { applied: t.head?.applied, reason: t.head?.reason } }, null, 1); },
		assert(stdout) {
			if (json(stdout).id !== 'ticket-routing') throw new Error('the registration did not answer with the task');
		},
	},
	{ page: '/docs/images/', n: 1, mode: 'example', expect: 'import base64' },
	{ page: '/docs/images/', n: 2, mode: 'shown', expect: 'pip install "decisio[serve]', why: 'it needs Linux with one NVIDIA card, which this check does not have' },
	{ page: '/docs/images/', n: 3, mode: 'shown', expect: 'uv sync --extra mlx-images', why: 'it needs an Apple silicon Mac with room for the model' },
	{ page: '/docs/images/', n: 4, mode: 'shown', expect: 'python -m decisio.serve.vllm_engine --base qwen3.6-35b-a3b', why: 'it needs Linux with one NVIDIA card, which this check does not have' },
	{ page: '/docs/images/', n: 5, mode: 'shown', expect: '{"state": "The photo: PHOTO"', why: 'it needs a Gemma server started with --images on, on one NVIDIA card, and a photo of your own' },
	{ page: '/docs/images/', n: 6, mode: 'shown', expect: '{"mug": {"type": "box"', why: 'it is the shape of an answer from a Gemma server started with --images on, on one NVIDIA card' },
	{ page: '/docs/images/', n: 7, mode: 'shown', expect: 'python -m decisio.serve.vllm_engine --base qwen3.5-9b', why: 'it needs Linux with an NVIDIA card with room for the checkpoint' },
	{ page: '/docs/images/', n: 8, mode: 'shown', expect: 'uv sync --extra mlx-images', why: 'it needs an Apple silicon Mac with room for the vision conversion; the conversion check ran outside the HTTP server' },
	{ page: '/docs/images/', n: 9, mode: 'shown', expect: 'python -m decisio.serve.vllm_engine --base qwen3.8-27b', why: 'it needs Linux with an NVIDIA card with room for the checkpoint' },
	{ page: '/docs/images/', n: 10, mode: 'shown', expect: 'python -m decisio.serve.vllm_engine --base tachara-ai/Decisio-12b-tuned-v3-fp8-calibrated', why: 'start the two servers in separate terminals on the same NVIDIA card; the measured allocation was on a 96 GB card' },
	// The original release announcement keeps its historical install command.
	{ page: '/news/images-gpu-mac-ollama/', n: 1, mode: 'shown', expect: 'pip install "decisio[serve]==0.61.0"', why: 'it needs Linux with one NVIDIA card, which this check does not have' },
	{ page: '/news/images-gpu-mac-ollama/', n: 2, mode: 'same-as', expect: '{"state": "The photo: PHOTO"', of: ['/docs/images/', 5] },
	{ page: '/news/images-gpu-mac-ollama/', n: 3, mode: 'same-as', expect: 'uv sync --extra mlx-images', of: ['/docs/images/', 3] },
	// The use-case recipes, on the stand-in: each asks its question and routes on the certificate (src/lib/use-cases.mjs);
	// the stand-in certifies nothing, so every answer takes the person's branch, which the assertion accepts like the other.
	{
		page: '/docs/use-cases/support-routing/', n: 1, mode: 'python', expect: 'import json\nimport os', show: asPrinted,
		assert(stdout) {
			if (!stdout.trim()) throw new Error('the support-routing recipe printed no route');
		},
	},
	{ page: '/docs/use-cases/support-routing/', n: 2, mode: 'shown', expect: 'import json\nimport os', why: 'it needs the reader’s own human-labelled JSONL file; the recipe transport tests check its request shape' },
	{
		page: '/docs/use-cases/gatekeeper/', n: 1, mode: 'python', expect: 'import json\nimport os', show: asPrinted,
		assert(stdout) {
			if (!stdout.trim()) throw new Error('the gatekeeper recipe printed no route');
		},
	},
	{ page: '/docs/use-cases/gatekeeper/', n: 2, mode: 'shown', expect: 'import json\nimport os', why: 'it needs the reader’s own human-labelled JSONL file; the recipe transport tests check its request shape' },
	{
		page: '/docs/use-cases/issue-triage/', n: 1, mode: 'python', expect: 'import json\nimport os', show: asPrinted,
		assert(stdout) {
			if (!stdout.trim()) throw new Error('the issue-triage recipe printed no route');
		},
	},
	{ page: '/docs/use-cases/issue-triage/', n: 2, mode: 'shown', expect: 'import json\nimport os', why: 'it needs the reader’s own human-labelled JSONL file; the recipe transport tests check its request shape' },
	{
		page: '/docs/use-cases/guardrails/', n: 1, mode: 'python', expect: 'import json\nimport os', show: asPrinted,
		assert(stdout) {
			if (!stdout.trim()) throw new Error('the guardrails recipe printed no route');
		},
	},
	{ page: '/docs/use-cases/guardrails/', n: 2, mode: 'shown', expect: 'import json\nimport os', why: 'it needs the reader’s own human-labelled JSONL file; the recipe transport tests check its request shape' },
	{
		page: '/docs/use-cases/rag-gate/', n: 1, mode: 'python', expect: 'import json\nimport os', show: asPrinted,
		assert(stdout) {
			if (!stdout.trim()) throw new Error('the rag-gate recipe printed no route');
		},
	},
	{ page: '/docs/use-cases/rag-gate/', n: 2, mode: 'shown', expect: 'import json\nimport os', why: 'it needs the reader’s own human-labelled JSONL file; the recipe transport tests check its request shape' },
	{
		page: '/docs/use-cases/document-classification/', n: 1, mode: 'python', expect: 'import json\nimport os', show: asPrinted,
		assert(stdout) {
			if (!stdout.trim()) throw new Error('the document-classification recipe printed no route');
		},
	},
	{ page: '/docs/use-cases/document-classification/', n: 2, mode: 'shown', expect: 'import json\nimport os', why: 'it needs the reader’s own human-labelled JSONL file; the recipe transport tests check its request shape' },
	{ page: '/docs/use-cases/', n: 1, mode: 'same-as', expect: 'import json\nimport os', of: ['/docs/use-cases/support-routing/', 1] },
	// Operate and Troubleshoot, on the stand-in.
	{
		page: '/docs/operating/', n: 1, mode: 'run', expect: 'until curl -sf http://127.0.0.1:8000/health',
		assert(stdout) {
			if (json(stdout).ok !== true) throw new Error('/health did not answer ok');
		},
	},
	{
		page: '/docs/operating/', n: 2, mode: 'run', expect: 'curl -s -D - -o /dev/null http://127.0.0.1:8000/v1/systemone', show: (stdout) => stdout.split(/\r?\n/).filter((l) => /^(HTTP\/|x-decisio-)/i.test(l)).join('\n'), trimmed: true,
		assert(stdout) {
			if (!/^x-decisio-server-ms:/im.test(stdout)) throw new Error('the server-time header is missing');
		},
	},
	{
		page: '/docs/troubleshooting/', n: 1, mode: 'run', expect: '# 200 when the engine is up', show: asPrinted,
		assert(stdout) {
			if (!/^200$/m.test(stdout)) throw new Error('/health did not answer 200');
		},
	},
	// How it works, on the stand-in.
	{ page: '/docs/evaluation-card/', n: 1, mode: 'same-as', expect: 'curl -s http://127.0.0.1:8000/health', of: ['/docs/', 6] },
	{ page: '/docs/limits/', n: 1, mode: 'same-as', expect: 'curl -s http://127.0.0.1:8000/health', of: ['/docs/', 6] },
	// Batch concurrent requests: the server's mode read from /health on the stand-in (serial, the default); the batched
	// start is decisio's command on a card.
	{
		page: '/docs/concurrency/', n: 2, mode: 'run', expect: 'curl -s http://127.0.0.1:8000/health \\', show: asPrinted,
		assert(stdout) {
			if (json(stdout).mode !== 'serial') throw new Error('/health does not report the serial mode, the default');
		},
	},
	{ page: '/docs/concurrency/', n: 1, mode: 'shown', expect: 'pip install "decisio[serve]', why: 'it needs Linux with one NVIDIA card, which this check does not have' },
	// Serve Decisio v3: decisio's README commands on a card or a Mac, which this check does not have.
	{ page: '/docs/deploy/tuned-12b/', n: 1, mode: 'shown', expect: 'python3.12 -m venv .venv', why: 'it needs Linux with one NVIDIA card and room for 22 GB of bf16 weights, which this check does not have' },
	{ page: '/docs/deploy/tuned-12b/', n: 2, mode: 'shown', expect: 'pip install "decisio[serve]', why: 'it needs Linux with an NVIDIA card that supports FP8, which this check does not have' },
	{ page: '/docs/deploy/tuned-12b/', n: 3, mode: 'shown', expect: 'pip install "decisio[mlx-images]', why: 'it needs a Mac with Apple silicon, which this check does not have' },
	{ page: '/docs/deploy/tuned-31b/', n: 1, mode: 'shown', expect: 'python3.12 -m venv .venv', why: 'it needs Linux with an NVIDIA card that supports FP8 and room for 33 GB of weights, which this check does not have' },
	{ page: '/docs/deploy/tuned-31b/', n: 2, mode: 'shown', expect: 'pip install "decisio[mlx-images]', why: 'it needs a Mac with Apple silicon and 64 GB, which this check does not have' },
	// Serve Decisio-mini-4b-v1: the cards' commands on a card or a Mac, which this check does not have; the Ollama pull and request are run against the listing by scripts/verify-ollama.mjs (site-written: src/lib/site-blocks.mjs).
	{ page: '/docs/deploy/decisio-mini/', n: 1, mode: 'shown', expect: 'python3.12 -m venv .venv', why: 'it needs Linux with one NVIDIA card and room for 9.3 GB of bf16 weights, which this check does not have' },
	{ page: '/docs/deploy/decisio-mini/', n: 2, mode: 'shown', expect: 'pip install "decisio[mlx-images]', why: 'it needs a Mac with Apple silicon, which this check does not have' },
	{ page: '/docs/deploy/decisio-mini/', n: 3, mode: 'ollama', expect: 'ollama pull aminroudaki/decisio-mini-4b-v1', models: ['aminroudaki/decisio-mini-4b-v1'], needs: '0.40.4', assert: pulledOne },
	{ page: '/docs/deploy/decisio-mini/', n: 4, mode: 'ollama', expect: 'curl http://localhost:11434/v1/systemone', models: ['aminroudaki/decisio-mini-4b-v1'], needs: '0.40.4', assert: ticketAnswers },
	// Teach a task whose options change: the registration as decisio's docs give it.
	{ page: '/docs/tasks/dynamic/', n: 1, mode: 'shown', expect: 'import json\nimport os', why: 'it needs the reader’s own complete dynamic-task.json with labelled requests; transport tests check the registration' },
	// Answer short tasks faster: the registration as decisio's docs give it.
	{ page: '/docs/tasks/context/', n: 1, mode: 'shown', expect: 'import json\nimport os', why: 'it needs a complete labelled task.json and a context.txt policy supplied by the reader; transport tests check both files' },
	{ page: '/docs/tasks/fast-table/', n: 1, mode: 'shown', expect: 'import json\nimport os', why: 'it needs the table extra, a running server, a complete task.json and a context.txt policy; transport tests execute the registration with fixture data' },
	{ page: '/docs/tasks/fast-table/', n: 2, mode: 'example', expect: '{' },
	{ page: '/docs/tasks/fast-table/', n: 3, mode: 'shown', expect: 'import json\nimport os', why: 'it needs a registered task, its task.json and a new state.json; transport tests execute the call and check the exact question and task id' },
	{ page: '/docs/tasks/fast-table/', n: 4, mode: 'example', expect: '{' },
	{ page: '/docs/tasks/fast-table/', n: 5, mode: 'shown', expect: 'python -m decisio.bench.table_latency', why: 'it needs a running server and the reader’s own labelled examples and probes' },
	// Choose the prompt layout: the layout read from /health on the stand-in (the Qwen model's default, plain), a request that asks for plain, and the start
	// with --layout plain is decisio's command on a card.
	{
		page: '/docs/layout/', n: 1, mode: 'run', expect: 'curl -s http://127.0.0.1:8000/health \\', show: asPrinted,
		assert(stdout) {
			const l = json(stdout);
			if (l.value !== 'plain' || l.default !== 'plain' || l.why !== 'the default of the base') throw new Error(`/health does not report the Qwen model's default layout, plain: ${stdout}`);
		},
	},
	{
		page: '/docs/layout/', n: 2, mode: 'run', expect: 'curl -s http://127.0.0.1:8000/v1/systemone \\', show: (stdout) => JSON.stringify(json(stdout), null, 1),
		assert(stdout) {
			const body = json(stdout);
			if (!body.answers?.urgent) throw new Error(`a request that asks for the plain layout was not answered: ${stdout}`);
		},
	},
	{ page: '/docs/layout/', n: 3, mode: 'shown', expect: 'pip install "decisio[serve]', why: 'it needs Linux with one NVIDIA card, which this check does not have' },
	// Think when unsure: the server's think setting read from /health on the stand-in (thinking off, its default); the start
	// and a thinking request need the vLLM engine, which writes the reasoning.
	// Exact arithmetic: decisio's own blocks and request; the CPU development model records no calculator format, so this check cannot read them.
	{ page: '/docs/calculator/', n: 1, mode: 'example', expect: 'Shipment SH-310, shipper: Teo Barrand.' },
	{ page: '/docs/calculator/', n: 2, mode: 'example', expect: 'Calculator, times (exact):' },
	{ page: '/docs/calculator/', n: 3, mode: 'shown', expect: '{\n  "state": "Shipment SH-310', why: 'it needs a model whose repository records the calculator format, such as Decisio v3, on a GPU or a Mac; the CPU development model records none' },
	{ page: '/docs/think/', n: 1, mode: 'shown', expect: 'pip install "decisio[serve]', why: 'it needs Linux with one NVIDIA card, which this check does not have' },
	{ page: '/docs/think/', n: 2, mode: 'shown', expect: 'curl -s http://127.0.0.1:8000/v1/systemone', why: "it needs a server that thinks; the CPU stand-in cannot write reasoning, only the vLLM engine on a card can" },
	{
		page: '/docs/think/', n: 3, mode: 'run', expect: 'curl -s http://127.0.0.1:8000/health \\', show: asPrinted,
		assert(stdout) {
			const t = json(stdout);
			if (t.default !== false || t.factor !== 1 || t.budget !== 512) throw new Error('/health does not show thinking off with factor 1 and budget 512');
		},
	},
	// Serve your own adapter: decisio's adapter file checked by decisio's own tool on the CPU (what it printed is shown); the
	// start, a question with the adapter and the /health read need a card, and the fit needs an adapter's readouts.
	{
		page: '/docs/deploy/adapter/', n: 3, mode: 'run', expect: "cat > decisio_adapter.json <<'EOF'", show: asPrinted,
		assert(stdout) {
			const f = json(stdout);
			if (!f.temperatures?.choice || !f.choice_bands?.['2-10']) throw new Error('the check did not print the temperatures and the choice bands');
		},
	},
	{ page: '/docs/deploy/adapter/', n: 1, mode: 'shown', expect: 'pip install "decisio[serve]', why: 'it needs Linux with one NVIDIA card and a LoRA adapter, which this check does not have' },
	{ page: '/docs/deploy/adapter/', n: 4, mode: 'shown', expect: 'python -m decisio.serve.adapter_temperatures fit --reads', why: "it needs your adapter's readouts on your labelled items" },
	{ page: '/docs/deploy/adapter/', n: 2, mode: 'shown', expect: 'curl -s http://127.0.0.1:8000/v1/systemone', why: 'it needs a server with an adapter loaded, on one NVIDIA card' },
	{ page: '/docs/deploy/adapter/', n: 5, mode: 'shown', expect: 'curl -s http://127.0.0.1:8000/health \\', why: 'it needs a server with an adapter loaded, on one NVIDIA card' },
	{ page: '/docs/deploy/development/', n: 1, mode: 'same-as', expect: `git clone --branch ${pin.tag}`, of: ['/docs/', 5] },
	{ page: '/docs/deploy/development/', n: 2, mode: 'same-as', expect: 'curl -s http://127.0.0.1:8000/health', of: ['/docs/', 6] },

	{
		page: '/docs/releases/', n: 1, mode: 'run', expect: 'uv run python -c "from importlib.metadata import version', show: asPrinted,
		assert(stdout) {
			if (stdout.trim() !== pin.tag.replace(/^v/, '')) throw new Error(`the installed release is ${stdout.trim()}, not ${pin.tag}`);
		},
	},

	// Teach a task, end to end on the stand-in that is already up.
	{ page: '/docs/tasks/', n: 2, mode: 'example', expect: '{\n  "id": "ticket-routing",' },
	{
		page: '/docs/tasks/', n: 3, mode: 'run', expect: 'uv run python examples/tasks/register.py', show: asPrinted,
		assert(stdout) {
			if (!/task 'ticket-routing'/.test(stdout)) throw new Error('register.py did not report the task');
		},
	},
	{
		page: '/docs/tasks/', n: 4, mode: 'run', expect: 'uv run python examples/tasks/ask.py', show: asPrinted,
		assert(stdout) {
			if (!/x-decisio-tasks: ticket-routing/.test(stdout)) throw new Error('the question did not match the registered task');
		},
	},
	// decisio's start with a task directory, which needs a card and a volume; then where this server saves its tasks.
	{ page: '/docs/tasks/', n: 5, mode: 'shown', expect: 'python -m decisio.serve.vllm_engine --tasks-dir', why: "it is the start of a server on a card, with a directory on a volume; its other flags are the reader's" },
	{
		page: '/docs/tasks/', n: 6, mode: 'run', expect: 'curl -s http://127.0.0.1:8000/health \\', show: asPrinted,
		note: `on the stand-in started with --tasks-dir ${TASKS_DIR}, after the task above was registered`,
		assert(stdout) {
			const t = json(stdout);
			if (t.saved_to?.backend !== 'dir' || t.saved_to?.path !== TASKS_DIR || !(t.readout?.loaded >= 1)) throw new Error(`/health does not show the tasks saved to ${TASKS_DIR} with the task registered`);
		},
	},
	{
		page: '/docs/tasks/', n: 7, mode: 'run', expect: 'curl -s http://127.0.0.1:8000/v1/tasks',
		async assert(stdout, ctx) {
			const tasks = await (await fetch('http://127.0.0.1:8000/v1/tasks')).json();
			if (JSON.stringify(tasks).includes('"ticket-routing"')) throw new Error('the task is still registered after the delete');
			if (!ctx.fileHasContent('tasks.json')) throw new Error('the export wrote no tasks.json');
		},
	},
	// Image tasks: decisio's registration shape, then a script that registers the reader's own labelled pictures.
	{ page: '/docs/tasks/', n: 8, mode: 'example', expect: "curl -s http://127.0.0.1:8000/v1/tasks -H 'Content-Type: application/json' -d '{\n  \"id\": \"land-cover\"," },
	{ page: '/docs/tasks/', n: 9, mode: 'shown', expect: 'import base64\nimport csv', why: 'it needs a server whose base reads images, started with --images on, and labelled pictures of your own; the CPU stand-in reads text only' },
	// Correct a task with the residual head: a 12B start on a card and on a Mac, then reading the record and the counters of a task
	// with the head, which the stand-in (another base) never fits.
	{ page: '/docs/tasks/residual-head/', n: 1, mode: 'shown', expect: 'pip install "decisio[serve]==', why: 'it needs Linux with an NVIDIA card with room for the 12B in bf16' },
	{ page: '/docs/tasks/residual-head/', n: 2, mode: 'shown', expect: 'pip install "decisio[mlx-images]==', why: 'it needs an Apple silicon Mac with room for the 12B and its vision add-on' },
	{ page: '/docs/tasks/residual-head/', n: 3, mode: 'shown', expect: 'curl -s http://127.0.0.1:8000/v1/tasks/land-cover \\', why: 'it needs a task registered on a Gemma 4 12B server' },
	{ page: '/docs/tasks/residual-head/', n: 4, mode: 'shown', expect: 'curl -s http://127.0.0.1:8000/metrics | grep decisio_teach_residual_head', why: 'it needs a 12B server started with --residual-head on, where the counters have something to count' },
	// Make task requests fast: decisio's registration and request shapes, with examples and pictures elided.
	{ page: '/docs/tasks/fast-requests/', n: 1, mode: 'example', expect: "curl -s http://127.0.0.1:8000/v1/tasks -H 'Content-Type: application/json' \\\n  -d '{\"id\": \"damaged\"," },
	{ page: '/docs/tasks/fast-requests/', n: 2, mode: 'example', expect: 'for q in "Is the item damaged?" "Is the label readable?"; do' },
	{ page: '/docs/tasks/fast-requests/', n: 3, mode: 'example', expect: "LIST='[\"Which queue?\", \"Is the customer angry?\", \"Is it urgent?\"]'" },
	// Certify answers: the walk-through's 120 tickets registered with a certificate on the stand-in (what it printed is shown),
	// then the certificate and answers of decisio's worked example recorded on the 31B at the pinned release
	// (src/lib/recorded.mjs), then the threshold picked by hand, on the stand-in.
	{
		page: '/docs/tasks/certify/', n: 1, mode: 'run', expect: 'uv run python -c \'import json; b = json.load(open("examples/tasks/examples.json"))', show: asPrinted,
		assert(stdout) {
			const c = json(stdout);
			if (c.alpha !== 0.05 || typeof c.n !== 'number' || !('threshold' in c)) throw new Error('the registration did not answer with a certificate at 0.05');
		},
	},
	{ page: '/docs/tasks/certify/', n: 2, mode: 'output', expect: '{\n "certificate": {\n  "id": "ticket-queue#da125ad3ef9b"' },
	{ page: '/docs/tasks/certify/', n: 3, mode: 'output', expect: '[\n {\n  "ticket":' },
	{
		page: '/docs/tasks/certify/', n: 4, mode: 'python', expect: 'import json\nimport urllib.request', show: asPrinted,
		assert(stdout) {
			if (!/^(keep|escalate)/m.test(stdout)) throw new Error('the script reached no decision');
		},
	},
	// Abstain on pictures: decisio's registration shape, with images elided, which the stand-in (text only) cannot read.
	{ page: '/docs/tasks/certify/', n: 5, mode: 'example', expect: "curl -s http://127.0.0.1:8000/v1/abstention/tasks -H 'Content-Type: application/json' -d '{\n  \"id\": \"land-cover-unsure\"," },
	// Watch for drift: the status and the metrics of the task Certify answers registered, on the stand-in.
	{
		page: '/docs/tasks/drift/', n: 1, mode: 'run', expect: 'curl -s http://127.0.0.1:8000/v1/tasks/ticket-routing \\', show: asPrinted,
		assert(stdout) {
			if (typeof json(stdout).state !== 'string') throw new Error('the task answered with no state');
		},
	},
	{
		page: '/docs/tasks/drift/', n: 2, mode: 'run', expect: "curl -s http://127.0.0.1:8000/metrics | grep '^decisio_task_'", show: (stdout) => stdout.trim().split('\n').slice(0, 14).join('\n'), trimmed: true,
		assert(stdout) {
			if (!/^decisio_task_state\{/m.test(stdout)) throw new Error('/metrics has no decisio_task_state line for the certified task');
		},
	},


	// Upgrade, on the stand-in, on the walk-through task Certify answers registered with a certificate.
	{
		page: '/docs/upgrading/', n: 1, mode: 'run', expect: "curl -s 'http://127.0.0.1:8000/v1/tasks?full=1' > tasks.json",
		assert(stdout, ctx) {
			if (!ctx.fileHasContent('tasks.json')) throw new Error('the export wrote no tasks.json');
		},
	},
	{
		page: '/docs/upgrading/', n: 2, mode: 'run', expect: 'uv run python examples/tasks/register.py --id ticket-routing --data examples/tasks/heldout.csv', show: asPrinted,
		assert(stdout) {
			const c = json(stdout.slice(stdout.indexOf('{')));
			if (c.alpha !== 0.1 || typeof c.n !== 'number') throw new Error('the certify route did not answer with a certificate at 0.1');
		},
	},
	{
		page: '/docs/upgrading/', n: 3, mode: 'run', expect: 'curl -s http://127.0.0.1:8000/v1/tasks/ticket-routing', trimmed: true,
		show: (stdout) => { const o = json(stdout); return JSON.stringify({ id: o.id, status: { state: o.status?.state, text: o.status?.text } }, null, 1); },
		assert(stdout) {
			if (json(stdout).id !== 'ticket-routing') throw new Error('the task did not answer with itself');
		},
	},

	// Paths that need hardware this check does not have.
	// The deploy guides: decisio's commands at the pinned release, from a package, a clone or the release image.
	{ page: '/docs/deploy/cloud-gpu/', n: 1, mode: 'shown', expect: 'python3.12 -m venv .venv', why: "it needs Linux with one NVIDIA card, which this check does not have; decisio's README timed the same install, of decisio 0.11.0, on 2026-10-09" },
	{ page: '/docs/deploy/cloud-gpu/', n: 2, mode: 'output', expect: '{\n "ok": true,\n "base": "gemma-4-31b"' },
	{ page: '/docs/deploy/cloud-gpu/', n: 3, mode: 'shown', expect: `git clone --branch ${pin.tag}`, why: 'it needs Linux with one NVIDIA card, which this check does not have' },
	{ page: '/docs/deploy/cloud-gpu/', n: 4, mode: 'shown', expect: 'uv run python -m decisio.serve.vllm_engine --base tachara-ai/decisio-gemma-4-31b', why: "it needs Linux with one NVIDIA card, which this check does not have; decisio's commands, with --images on" },
	{ page: '/docs/deploy/cloud-gpu/', n: 5, mode: 'shown', expect: '# /etc/systemd/system/decisio.service', why: "decisio wrote it for its docs and has not run it; the options are systemd's documented ones" },
	{ page: '/docs/deploy/cloud-gpu/', n: 6, mode: 'shown', expect: 'apiVersion: apps/v1', why: "decisio wrote it for its docs, with the release image in place of its placeholder, and has not run it; the probes read /health as measured" },
	{ page: '/docs/deploy/docker/', n: 1, mode: 'shown', expect: 'docker run -d --gpus all', why: 'it needs a GPU host with the NVIDIA Container Toolkit, which this check does not have' },
	{
		page: '/docs/deploy/docker/', n: 2, mode: 'shown', expect: 'name: decisio', record: 'runs/2026-10-01_docker-first-gpu-start/',
		why: "decisio's compose.yaml, with the release image in place of its local build; not run at this release (an image built from decisio's main came up with the file on a card on 2026-10-01)",
	},
	{ page: '/docs/deploy/docker/', n: 3, mode: 'shown', expect: 'docker run -d --gpus all', why: 'it needs a GPU host with the NVIDIA Container Toolkit, which this check does not have' },
	{ page: '/docs/deploy/docker/', n: 4, mode: 'shown', expect: `git clone --branch ${pin.tag}`, why: 'it builds a 10 GB image on the release image, which this check does not pull; decisio builds the variant in CI on every pull request' },
	{ page: '/docs/deploy/docker/', n: 5, mode: 'shown', expect: `git clone --branch ${pin.tag}`, why: 'it needs a GPU host with the NVIDIA Container Toolkit, which this check does not have' },
	{ page: '/docs/deploy/mac/', n: 1, mode: 'shown', expect: `git clone --branch ${pin.tag}`, why: 'it needs a Mac with Apple silicon, which this check does not have' },
	{ page: '/docs/deploy/mac/', n: 2, mode: 'shown', expect: 'uv run python -m decisio.serve.vllm_engine --backend mlx --base gemma-4-31b --model mlx-community/gemma-4-31b-it-6bit', why: "it needs a Mac with Apple silicon, which this check does not have; decisio's command, with --images on", record: 'runs/2026-10-07_mlx-gemma-31b/' },
	{ page: '/docs/deploy/mac/', n: 3, mode: 'shown', expect: 'uv run python -m decisio.serve.vllm_engine --backend mlx --base gemma-4-31b --model tachara-ai/decisio-gemma-4-31b-mlx-4bit', why: "it needs a Mac with Apple silicon, which this check does not have; decisio's command, with --images on", record: 'runs/2026-10-16_mlx-gemma-31b-4bit/' },
	{ page: '/docs/deploy/mac/', n: 4, mode: 'shown', expect: 'uv run python -m decisio.serve.vllm_engine --backend mlx --base gemma-4-12b', why: "it needs a Mac with Apple silicon, which this check does not have; decisio's command, with --images on", record: 'runs/2026-10-05_mlx-gemma/' },
	{ page: '/docs/deploy/mac/', n: 5, mode: 'shown', expect: 'uv sync --extra mlx-images', why: 'it needs a Mac with Apple silicon, which this check does not have' },
	{ page: '/docs/deploy/mac/', n: 6, mode: 'output', expect: 'decisio: the gemma-4-12b base needs about 16.6 GiB under MLX' },
	// The pulls are Decisio v3's card's and decisio's; both Ollama blocks are run against Ollama by scripts/verify-ollama.mjs
	// (both are site-written: src/lib/site-blocks.mjs).
	{ page: '/docs/deploy/mac/', n: 7, mode: 'ollama', expect: 'ollama pull aminroudaki/decisio-v3', models: ['aminroudaki/decisio-v3', 'aminroudaki/decisio-v3:q4_k_m', 'aminroudaki/decisio-mini-4b-v1', 'aminroudaki/decisio-gemma'], needs: '0.40.4', assert: pulledFour },
	{ page: '/docs/deploy/mac/', n: 8, mode: 'ollama', expect: 'curl http://localhost:11434/v1/systemone', models: ['aminroudaki/decisio-gemma'], needs: '0.40.4', assert: ticketAnswers },
	{ page: '/docs/bases/', n: 1, mode: 'shown', expect: 'uv run python -m decisio.serve.vllm_engine --images on', why: "it needs an NVIDIA card, which this check does not have; decisio's commands, with --images on except the Qwen3.6 base's", record: 'runs/2026-10-04_gemma-base/' },
	{ page: '/docs/bases/', n: 2, mode: 'shown', expect: 'uv run python -m decisio.serve.vllm_engine --base qwen3.5-4b', why: 'it needs Linux with one NVIDIA card, which this check does not have' },

	{ page: '/docs/releases/', n: 2, mode: 'verbatim', expect: 'uv run python -m decisio.serve.vllm_engine --base qwen3.6-35b-a3b', needs: 'an NVIDIA card, and for the container the NVIDIA Container Toolkit' },

	// Monitoring: use the already-running CPU stand-in for both read-only endpoints.
	{ page: '/docs/monitoring/', n: 1, mode: 'shown', expect: 'python -m decisio.serve.vllm_engine --metrics on', why: 'the default model requires an NVIDIA card; the CPU stand-in exercises the endpoints below' },
	{ page: '/docs/monitoring/', n: 2, mode: 'run', expect: 'curl -fsS http://127.0.0.1:8000/metrics', assert(stdout) { if (!/^decisio_engine_alive 1(?:\.0)?$/m.test(stdout)) throw new Error('engine alive metric missing'); } },
	{ page: '/docs/monitoring/', n: 3, mode: 'run', expect: 'curl -fsS http://127.0.0.1:8000/v1/metrics/summary', assert(stdout) { if (json(stdout).engine_alive !== true) throw new Error('summary engine not alive'); } },
	{ page: '/docs/monitoring/', n: 4, mode: 'example', expect: 'scrape_configs:' },
	{ page: '/docs/monitoring/', n: 5, mode: 'example', expect: '{' },
	{ page: '/docs/monitoring/', n: 6, mode: 'example', expect: '{"endpoint":' },

	// Shapes and recorded output.
	{ page: '/docs/api/', n: 2, mode: 'example', expect: '{"model": "decisio-gemma-4-31b-it-letters",' },
	// Move from System One: decisio's docs/migrating.md blocks, TypeSafe's SDK against the stand-in, then the two reads.
	{ page: '/docs/migrating/', n: 1, mode: 'run', expect: 'export TYPESAFE_BASE_URL=', note: 'sets the variables the SDK reads' },
	{
		page: '/docs/migrating/', n: 2, mode: 'python', expect: 'from typesafe_sdk import TypeSafeClient',
		with: ['typesafe-sdk==0.7.2'], note: "with TypeSafe's Python SDK 0.7.2, the version the page names", show: asPrinted,
		assert(stdout) {
			if (!/^(billing|access|bug) [\d.]+$/m.test(stdout)) throw new Error('the SDK script did not print a label and its confidence');
		},
	},
	{
		page: '/docs/migrating/', n: 3, mode: 'run', expect: 'curl -s http://127.0.0.1:8000/v1/models', show: (stdout) => JSON.stringify(json(stdout), null, 1),
		assert(stdout) {
			if (typeof json(stdout).models?.[0]?.name !== 'string') throw new Error('/v1/models did not list the served name');
		},
	},
	{ page: '/docs/migrating/', n: 4, mode: 'same-as', expect: 'curl -s http://127.0.0.1:8000/health', of: ['/docs/', 6] },

	// The home page's Get started: each tab's block is the Quickstart's own, and the request and its answer are Get started's.
	{ page: '/', n: 1, mode: 'same-as', expect: 'python3.12 -m venv .venv', of: ['/docs/', 2] },
	{ page: '/', n: 2, mode: 'same-as', expect: 'pip install "decisio[mlx-images]', of: ['/docs/', 3] },
	{ page: '/', n: 3, mode: 'same-as', expect: 'ollama pull aminroudaki/decisio-v3', of: ['/docs/', 4] },
	{ page: '/', n: 4, mode: 'same-as', expect: 'curl http://localhost:11434/v1/systemone', of: ['/docs/', 7] },
	{ page: '/', n: 5, mode: 'same-as', expect: 'curl --fail-with-body', of: ['/docs/', 1] },
];
