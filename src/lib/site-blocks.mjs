import { skillsBlock } from './skills-package.mjs';
// Code blocks the site writes itself, where decisio's docs have none, each
// shown on a docs page through ::site-block{name="..."} and, if the home page
// shows it too, from here. Every one is checked like any other block
// (verification/plan.mjs).

// The README's example request, sent to Ollama's decision route with a
// listing's model, one key per line so that no line is long; decisio's docs give the pulls only. Fixed text, not derived
// from the README: the Ollama listings are published apart from decisio's
// releases, and scripts/verify-ollama.mjs ran each against its listing.
const ollamaRequest = (model) => `curl http://localhost:11434/v1/systemone \\
  -H 'Content-Type: application/json' \\
  -d '{
  "model": "${model}",
  "state": "Hi, since this morning none of our 40 staff can log in to the dashboard. We get \\"session expired\\" right after entering the password. Payroll is due today.",
  "questions": {
    "urgent": {
      "type": "noul",
      "instructions": "Does this ticket need a response within the hour?"
    },
    "category": {
      "type": "choice",
      "instructions": "Which team should handle this ticket?",
      "criteria": {
        "billing": "Invoices, payments, refunds",
        "access": "Login, passwords, permissions",
        "bug": "The product behaves wrongly",
        "other": null
      }
    },
    "impact": {
      "type": "score",
      "instructions": "Rate the business impact using only the reported facts.",
      "criteria": [
        "No function impaired",
        "One user impaired, with a workaround",
        "Many users blocked from a core function",
        "Data loss or legal exposure"
      ]
    }
  }
}'`;

import { questionExample } from './question-examples.mjs';
import { recordedRequest, recordedResponse } from './docs-figures.mjs';
import { pin, readUpstream } from './upstream.mjs';
import { taskRegistration, learningRegistration, fastPathRegistration, fastPathRequest } from './task-clients.mjs';
import { recipeIds, routeScript, teachBody } from './use-cases.mjs';
import { certificate, health } from './recorded.mjs';

// The recorded decision of the docs' first pages (the launch facts (launch_facts.public.json), figures.recorded_decisions), as a request
// to a server on this machine. The body is indented JSON between single quotes, so no value may hold a single quote.
const curl = (body) => {
	const json = JSON.stringify(body, null, 2);
	if (json.includes("'")) throw new Error('site-blocks: a recorded request holds a single quote, which a shell block cannot carry');
	return `curl http://127.0.0.1:8000/v1/systemone \\\n  -H 'Content-Type: application/json' \\\n  -d '${json}'`;
};
const firstRequest = () => recordedRequest();
// The download and the command use the same JSON so a copied request cannot drift.
const questionCommand = (type) => {
	const body = questionExample(type);
	return curl(body).replace('curl http://', 'curl --fail-with-body -sS --max-time 60 http://');
};
const standInStart = () => `git clone --branch ${pin.tag} https://github.com/${pin.repository}
cd decisio
uv sync --extra dev --frozen
uv run python -m decisio.serve.vllm_engine --backend hf --model Qwen/Qwen3-0.6B-Base`;

// The deploy guides: decisio's commands at the pinned release, from a clone or a package of that release.
const version = () => pin.tag.replace(/^v/, '');
const clone = () => `git clone --branch ${pin.tag} https://github.com/${pin.repository}\ncd decisio`;
// The code blocks of one section of a decisio file, in order, so a guide can show a line or a file decisio's docs give.
const sectionBlocks = (file, heading) => {
	const text = readUpstream(file);
	const start = text.indexOf(`\n## ${heading}\n`);
	if (start < 0) throw new Error(`site-blocks: ${file} has no section "${heading}"`);
	const end = text.indexOf('\n## ', start + 1);
	const body = text.slice(start, end < 0 ? undefined : end);
	return [...body.matchAll(/^```[a-z]*\n([\s\S]*?)^```$/gm)].map((m) => m[1].replace(/\n$/, ''));
};
// One line of a block, found by what it contains; the build fails when decisio's block no longer has it.
const lineOf = (block, has) => {
	const line = block.split('\n').find((l) => l.includes(has));
	if (!line) throw new Error(`site-blocks: no line with "${has}" in decisio's block`);
	return line;
};
const macStart = (has) => `${lineOf(sectionBlocks('docs/running.md', 'Mac with MLX')[0], has).replace(/\s+#.*$/, '')} --images on`;
const gpuPip = () => `python3.12 -m venv .venv && . .venv/bin/activate
pip install "decisio[serve]==${version()}"
python -m decisio.serve.vllm_engine --images on   # serves Gemma 4 31B; the first start downloads about 31 GB
curl -s http://127.0.0.1:8000/health         # answers once it is ready`;
const dockerRun = () => `docker run -d --gpus all --shm-size 8g --restart unless-stopped \\
  -p 127.0.0.1:8000:8000 -v decisio-data:/data \\
  ${pin.image} --images on
curl -s http://127.0.0.1:8000/health   # answers once the first start has fetched the weights`;
// The fast-table image, <version>-table, by the digest the release notes give it (upstream.json, checked in CI).
const tableImage = () => {
	if (!pin.tableImage) throw new Error(`site-blocks: upstream.json pins no fast-table image for ${pin.tag}`);
	return pin.tableImage;
};
const dockerRunTable = () => `docker run -d --gpus all --shm-size 8g --restart unless-stopped \\
  -p 127.0.0.1:8000:8000 -v decisio-data:/data \\
  ${tableImage()} --images on
curl -s http://127.0.0.1:8000/health   # answers once the first start has fetched the weights`;
// The fast-table image with the encoder built in, as docs/running.md gives the build, on the release image.
const dockerBuildTableEncoder = () => `${clone()}
docker build -f docker/Dockerfile.table \\
  --build-arg BASE=${pin.image} \\
  --build-arg WITH_ENCODER=1 .`;
// decisio's compose file, run from the release image instead of a local build.
const dockerCompose = () => {
	const file = sectionBlocks('docs/operating.md', 'Docker Compose')[0];
	const built = /    build:\n(?:      .*\n)+    image: decisio:local\n/;
	if (!built.test(file)) throw new Error("site-blocks: docs/operating.md's compose file no longer builds the image it names decisio:local");
	return file.replace(built, `    image: ${pin.image}\n    command: ["--images", "on"]\n`);
};
// decisio's Kubernetes Deployment, with the release image in place of its placeholder.
const kubernetes = () => {
	const file = sectionBlocks('docs/operating.md', 'Kubernetes')[0];
	const placeholder = 'ghcr.io/aminry/decisio@sha256:<the digest in the release notes>';
	if (!file.includes(placeholder)) throw new Error("site-blocks: docs/operating.md's Deployment no longer has the image placeholder");
	const withImage = file.replace(placeholder, pin.image);
	const line = `          image: ${pin.image}\n`;
	if (!withImage.includes(line)) throw new Error("site-blocks: docs/operating.md's Deployment no longer has the container's image line");
	return withImage.replace(line, `${line}          args: ["--images", "on"]\n`);
};

// Serve your own adapter: decisio's adapter file with choice bands (docs/running.md, "LoRA adapters"), written and checked
// by decisio's own tool; the start, a question with the adapter, the /health fields and the fit, as that section gives them.
const ADAPTER = 'my-adapter';
const adapterBlocks = () => sectionBlocks('docs/running.md', 'LoRA adapters');
const adapterFile = () => {
	const file = adapterBlocks().find((b) => b.includes('"choice_bands"')) ?? (() => { throw new Error("site-blocks: docs/running.md's LoRA adapters section has no adapter file with choice_bands"); })();
	JSON.parse(file);
	return file;
};
const adapterCheck = () => `cat > decisio_adapter.json <<'EOF'\n${adapterFile()}\nEOF\nuv run python -m decisio.serve.adapter_temperatures check decisio_adapter.json`;
const adapterStart = () => `pip install "decisio[serve]==${version()}"\npython -m decisio.serve.vllm_engine --adapter ${ADAPTER}=/models/${ADAPTER} \\\n  --adapter-temperatures ${ADAPTER}=decisio_adapter.json --images on`;
const adapterAsk = () => `curl -s http://127.0.0.1:8000/v1/systemone -H 'Content-Type: application/json' -d '{
  "state": "I was charged twice for the same order.",
  "adapter": "${ADAPTER}",
  "questions": {"refund": {"type": "noul", "instructions": "Does the customer want a refund?"}}
}' -D - -o answer.json | grep -i '^x-decisio-adapter'`;
const adapterHealth = () => `curl -s http://127.0.0.1:8000/health \\\n  | python3 -c 'import json, sys; h = json.load(sys.stdin); print(json.dumps({k: h.get(k) for k in ("adapter_temperatures", "adapter_identity")}, indent=1))'`;
// decisio's fit line, broken before its flags so it fits the page.
const adapterFit = () => lineOf(adapterBlocks().find((b) => b.includes(' fit --reads')) ?? '', ' fit --reads').replace(/ (--out|--data) /g, ' \\\n  $1 ');

// Think when unsure: the start with thinking on, a request that asks for it, and the server's setting in /health.
const thinkStart = () => `pip install "decisio[serve]==${version()}"\npython -m decisio.serve.vllm_engine --think --images on`;
const thinkAsk = () => `curl -s http://127.0.0.1:8000/v1/systemone -H 'Content-Type: application/json' -d '{
  "state": "Our invoice shows two seats, but we removed the second user last month.",
  "think": true,
  "questions": {"queue": {"type": "choice", "instructions": "Which team should handle this ticket?",
    "criteria": {"billing": "Invoices and charges", "access": "Logins and seats", "bug": "The product misbehaves"}}}
}' | python3 -c 'import json, sys; r = json.load(sys.stdin); print(json.dumps({"thinking": r.get("thinking"), "thinking_tokens": r["usage"].get("thinking_tokens")}, indent=1))'`;
const thinkHealth = () => `curl -s http://127.0.0.1:8000/health \\\n  | python3 -c 'import json, sys; print(json.dumps(json.load(sys.stdin)["systemone"]["think"], indent=1))'`;

// Batch concurrent requests: the start in batched mode, and the server's mode in /health.
const concurrencyStart = () => `pip install "decisio[serve]==${version()}"\npython -m decisio.serve.vllm_engine --concurrency batched --images on`;
// Decisio v3's start commands, as decisio's README gives them, with the install pinned to the documented release.
const tunedStart = () => `python3.12 -m venv .venv && . .venv/bin/activate\npip install "decisio[serve]==${version()}"\npython -m decisio.serve.vllm_engine \\\n  --base tachara-ai/Decisio-12b-tuned-v3-calibrated --images on`;
const tunedFp8Start = () => `pip install "decisio[serve]==${version()}"\npython -m decisio.serve.vllm_engine \\\n  --base tachara-ai/Decisio-12b-tuned-v3-fp8-calibrated --images on`;
const tuned31bStart = () => `python3.12 -m venv .venv && . .venv/bin/activate\npip install "decisio[serve]==${version()}"\npython -m decisio.serve.vllm_engine \\\n  --base tachara-ai/Decisio-31b-tuned-v1-fp8-calibrated --images on`;
const tuned31bMlxStart = () => `pip install "decisio[mlx-images]==${version()}"\npython -m decisio.serve.vllm_engine --backend mlx \\\n  --base tachara-ai/Decisio-31b-tuned-v1-mlx-calibrated --images on`;
const tunedMlxStart = () => `pip install "decisio[mlx-images]==${version()}"\npython -m decisio.serve.vllm_engine --backend mlx \\\n  --base tachara-ai/Decisio-12b-tuned-v3-mlx8-calibrated --images on`;
const miniStart = () => `python3.12 -m venv .venv && . .venv/bin/activate\npip install "decisio[serve]==${version()}"\npython -m decisio.serve.vllm_engine \\\n  --base tachara-ai/Decisio-mini-4b-v1 --images on`;
const MINI_MLX = 'tachara-ai/Decisio-mini-4b-v1-mlx8-calibrated';
const miniMlxStart = () => `pip install "decisio[mlx-images]==${version()}"\npython -m decisio.serve.vllm_engine --backend mlx \\\n  --base ${MINI_MLX} --images on`;
const dynamicRegister = () => taskRegistration('dynamic');
const fastTableRegister = () => taskRegistration('table');
// Answer short tasks faster: a task that learns its table from its traffic, decisio's docs/tasks.md request laid out for a phone.
const fastTableLearn = () => learningRegistration();
// Answer short tasks faster: decisio's table-latency bench, as docs/tasks.md gives it.
const fastTableBench = () => `python -m decisio.bench.table_latency \\
  --url http://127.0.0.1:8000 \\
  --examples train.jsonl --probe probe.jsonl \\
  --out table_latency.json`;
const layoutStart = () => `pip install "decisio[serve]==${version()}"\npython -m decisio.serve.vllm_engine --layout plain --images on`;
const layoutHealth = () => `curl -s http://127.0.0.1:8000/health \\\n  | python3 -c 'import json, sys; print(json.dumps(json.load(sys.stdin)["systemone"]["layout"], indent=1))'`;
const concurrencyHealth = () => `curl -s http://127.0.0.1:8000/health \\\n  | python3 -c 'import json, sys; print(json.dumps(json.load(sys.stdin)["concurrency"], indent=1))'`;

// Teach a task: where the server saves its tasks, from /health.
// Turn on the residual head (Teach a task): the engine setting exactly as decisio's docs/tasks.md gives it at the pin.
const residualEngine = () => {
	const m = readUpstream('docs/tasks.md').match(/The engine must be started with it: `(--engine '[^`]+')`/);
	if (!m) throw new Error("docs/tasks.md no longer gives the residual head's engine setting");
	return m[1];
};
const residualHeadStart = () => `pip install "decisio[serve]==${version()}"\npython -m decisio.serve.vllm_engine \\\n  --base tachara-ai/Decisio-12b-tuned-v3-calibrated --images on \\\n  ${residualEngine()}`;
const residualHeadMacStart = () => `pip install "decisio[mlx-images]==${version()}"\npython -m decisio.serve.vllm_engine --backend mlx \\\n  --base tachara-ai/Decisio-12b-tuned-v3-mlx-calibrated --images on`;
const residualHeadRead = () => `curl -s http://127.0.0.1:8000/v1/tasks/land-cover \\\n  | python3 -c 'import json, sys; h = json.load(sys.stdin)["head_v2"]; print(h["applied"], h["reason"], h.get("weight"))'`;
const residualHeadMetrics = () => `curl -s http://127.0.0.1:8000/metrics | grep decisio_teach_residual_head`;
const tasksHealth = () => `curl -s http://127.0.0.1:8000/health \\\n  | python3 -c 'import json, sys; print(json.dumps(json.load(sys.stdin)["systemone"]["task_store"], indent=1))'`;

// The recorded answers as the comment lines a client prints: one per question, its likeliest option and probability.
const printed = () => Object.entries(recordedResponse().answers).map(([name, a]) => {
	if (a.type === 'noul') return `${name} ${a.noul}`;
	const top = Object.entries(a.probabilities).sort((x, y) => y[1] - x[1])[0];
	return `${name} ${top[0]} ${top[1]}`;
});
const comments = (prefix) => printed().map((l) => `${prefix} ${l}`).join('\n');
const SERVED = 'decisio-gemma-4-31b-it-letters';

// docs/tasks.md's worked certificate, recorded on the pinned release on the 31B (src/lib/recorded.mjs): the registration's
// certificate, abridged to the fields decisio's own example shows (and its warnings), and two answers after it.
const certificateResponse = () => {
	const { certificate: c, status } = certificate();
	const r4 = (x) => Number(x.toFixed(4));
	const { method, holdout, fit_examples, certify_examples, disjoint } = c.split;
	return JSON.stringify({ certificate: { id: c.id, alpha: c.alpha, delta: c.delta, n: c.n, accuracy: c.accuracy, threshold: r4(c.threshold), certified: c.certified, certified_share: c.certified_share, certified_n: c.certified_n, errors_at_threshold: c.errors_at_threshold, split: { method, holdout, fit_examples, certify_examples, disjoint }, warnings: c.warnings, summary: c.summary }, status }, null, 1);
};
const certificateAnswers = () => JSON.stringify(certificate().samples.map((x) => {
	const a = x.answer;
	const r3 = (p) => Number(p.toFixed(3));
	return { ticket: x.ticket, choice: a.choice, probabilities: Object.fromEntries(Object.entries(a.probabilities).map(([k, p]) => [k, r3(p)])), certified: a.certified, certificate: a.certificate, ...(a.certified_reason ? { certified_reason: a.certified_reason } : {}) };
}), null, 1);

// The same loop in each language: the likeliest option of each answer, and its probability.
const pythonBody = () => JSON.stringify(recordedRequest(), null, 4).replace(/\n/g, '\n');
const pythonUrllib = () => `import json
import urllib.request
import os

body = ${pythonBody()}

request = urllib.request.Request(
    os.environ.get("DECISIO_BASE_URL", "http://127.0.0.1:8000").rstrip("/") + "/v1/systemone",
    data=json.dumps(body).encode(),
    headers={"Content-Type": "application/json"},
)
with urllib.request.urlopen(request, timeout=60) as response:
    answers = json.load(response)["answers"]

for name, answer in answers.items():
    if answer["type"] == "noul":
        print(name, round(answer["noul"], 3))
    else:
        top = max(answer["probabilities"], key=answer["probabilities"].get)
        print(name, top, round(answer["probabilities"][top], 3))
${comments('#')}`;
const pythonSdk = () => `from typesafe_sdk import TypeSafeClient
import os

client = TypeSafeClient(
    base_url=os.environ.get("DECISIO_BASE_URL", "http://127.0.0.1:8000").rstrip("/"),
    timeout=60,
    api_key="unused",  # the SDK requires one; the server ignores it
    model="${SERVED}",  # the name GET /v1/models lists
)
body = ${pythonBody()}

response = client.system_one(state=body["state"], questions=body["questions"])

for name, answer in response.nouls.items():
    print(name, round(answer.noul, 3))
for name, answer in response.choices.items():
    print(name, answer.choice, round(answer.probabilities[answer.choice], 3))
for name, answer in response.scores.items():
    top = max(answer.probabilities, key=answer.probabilities.get)
    print(name, top, round(answer.probabilities[top], 3))
# The server's name for the model, and the tokens it counted:
print(response.model, response.usage.input_tokens)`;
const jsBody = () => JSON.stringify(recordedRequest(), null, 2);
const jsFetch = (ts) => `const body${ts ? ': { state: string; questions: Record<string, unknown> }' : ''} = ${jsBody()};

const baseUrl = (process.env.DECISIO_BASE_URL ?? "http://127.0.0.1:8000").replace(/\\/$/, "");
const response = await fetch(baseUrl + "/v1/systemone", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(60_000),
});
if (!response.ok) throw new Error(\`\${response.status} \${await response.text()}\`);
${ts
	? 'type Answer = { type: string; noul?: number; probabilities?: Record<string, number> };\nconst { answers } = (await response.json()) as { answers: Record<string, Answer> };'
	: 'const { answers } = await response.json();'}

for (const [name, answer] of Object.entries(answers)) {
  if (answer.type === "noul") {
    console.log(name, Number(answer.noul${ts ? '!' : ''}.toFixed(3)));
  } else {
    const [top, p] = Object.entries(answer.probabilities${ts ? '!' : ''}).sort((a, b) => b[1] - a[1])[0];
    console.log(name, top, Number(p.toFixed(3)));
  }
}
${comments('//')}`;

export const siteBlocks = {
	get 'question-choice'() { return { lang: 'bash', text: questionCommand('choice') }; },
	get 'question-noul'() { return { lang: 'bash', text: questionCommand('noul') }; },
	get 'question-score'() { return { lang: 'bash', text: questionCommand('score') }; },
	get 'python-urllib'() { return { lang: 'python', text: pythonUrllib() }; },
	get 'python-sdk'() { return { lang: 'python', text: pythonSdk() }; },
	get 'js-fetch'() { return { lang: 'js', text: jsFetch(false) }; },
	get 'ts-fetch'() { return { lang: 'ts', text: jsFetch(true) }; },
	// The deploy guides.
	get 'gpu-pip'() { return { lang: 'bash', text: gpuPip() }; },
	get 'gpu-clone'() { return { lang: 'bash', text: `${clone()}\nuv sync --extra serve --frozen\nuv run python -m decisio.serve.vllm_engine --images on` }; },
	get 'docker-run'() { return { lang: 'bash', text: dockerRun() }; },
	get 'docker-run-table'() { return { lang: 'bash', text: dockerRunTable() }; },
	get 'docker-build-table-encoder'() { return { lang: 'bash', text: dockerBuildTableEncoder() }; },
	get 'docker-compose'() { return { lang: 'yaml', text: dockerCompose() }; },
	get 'docker-build'() { return { lang: 'bash', text: `${clone()}\nuv build --wheel\ndocker compose up --build` }; },
	get 'kubernetes'() { return { lang: 'yaml', text: kubernetes() }; },
	get 'adapter-check'() { return { lang: 'bash', text: adapterCheck() }; },
	get 'adapter-start'() { return { lang: 'bash', text: adapterStart() }; },
	get 'adapter-ask'() { return { lang: 'bash', text: adapterAsk() }; },
	get 'adapter-health'() { return { lang: 'bash', text: adapterHealth() }; },
	get 'adapter-fit'() { return { lang: 'bash', text: adapterFit() }; },
	get 'think-start'() { return { lang: 'bash', text: thinkStart() }; },
	get 'think-ask'() { return { lang: 'bash', text: thinkAsk() }; },
	get 'think-health'() { return { lang: 'bash', text: thinkHealth() }; },
	get 'concurrency-start'() { return { lang: 'bash', text: concurrencyStart() }; },
	get 'tuned-start'() { return { lang: 'bash', text: tunedStart() }; },
	get 'tuned-fp8-start'() { return { lang: 'bash', text: tunedFp8Start() }; },
	get 'tuned-mlx-start'() { return { lang: 'bash', text: tunedMlxStart() }; },
	get 'tuned-31b-start'() { return { lang: 'bash', text: tuned31bStart() }; },
	get 'tuned-31b-mlx-start'() { return { lang: 'bash', text: tuned31bMlxStart() }; },
	get 'mini-start'() { return { lang: 'bash', text: miniStart() }; },
	get 'mini-mlx-start'() { return { lang: 'bash', text: miniMlxStart() }; },
	get 'context-register'() { return { lang: 'python', text: taskRegistration('context') }; },
	get 'dynamic-register'() { return { lang: 'python', text: dynamicRegister() }; },
	get 'fast-path-register'() { return { lang: 'python', text: fastPathRegistration() }; },
	get 'fast-path-ask'() { return { lang: 'python', text: fastPathRequest() }; },
	get 'fast-table-register'() { return { lang: 'python', text: fastTableRegister() }; },
	get 'fast-table-learn'() { return { lang: 'python', text: fastTableLearn() }; },
	get 'fast-table-bench'() { return { lang: 'bash', text: fastTableBench() }; },
	get 'layout-start'() { return { lang: 'bash', text: layoutStart() }; },
	get 'layout-health'() { return { lang: 'bash', text: layoutHealth() }; },
	get 'concurrency-health'() { return { lang: 'bash', text: concurrencyHealth() }; },
	get 'tasks-health'() { return { lang: 'bash', text: tasksHealth() }; },
	get 'residual-head-start'() { return { lang: 'bash', text: residualHeadStart() }; },
	get 'residual-head-mac-start'() { return { lang: 'bash', text: residualHeadMacStart() }; },
	get 'residual-head-read'() { return { lang: 'bash', text: residualHeadRead() }; },
	get 'residual-head-metrics'() { return { lang: 'bash', text: residualHeadMetrics() }; },
	get 'images-start'() { return { lang: 'bash', text: `pip install "decisio[serve]==${version()}"\npython -m decisio.serve.vllm_engine --base gemma-4-12b --images on` }; },
	get 'images-mac-start'() { return { lang: 'bash', text: `uv sync --extra mlx-images\nuv run python -m decisio.serve.vllm_engine --backend mlx --base gemma-4-12b --model google/gemma-4-12B-it --images on` }; },
	get 'images-qwen-start'() { return { lang: 'bash', text: `python -m decisio.serve.vllm_engine --base qwen3.6-35b-a3b --image-model Qwen/Qwen3.6-35B-A3B-FP8` }; },
	get 'images-box-request'() { return { lang: 'json', text: `{"state": "The photo: PHOTO",\n "questions": {"mug": {"type": "box", "instructions": "the turquoise mug"}},\n "assets": {"PHOTO": {"type": "image", "format": "png", "data_base64": "..."}}}` }; },
	get 'images-box-answer'() { return { lang: 'json', text: `{"mug": {"type": "box", "box": {"top": 0.31, "bottom": 0.86, "left": 0.36, "right": 0.72}, "confidence": 0.93}}` }; },
	get 'mac-install'() { return { lang: 'bash', text: `${clone()}\nuv sync --extra mlx-images` }; },
	get 'mac-31b-6bit'() { return { lang: 'bash', text: macStart('gemma-4-31b-it-6bit') }; },
	get 'mac-31b-4bit'() { return { lang: 'bash', text: macStart('decisio-gemma-4-31b-mlx-4bit') }; },
	get 'mac-12b'() { return { lang: 'bash', text: macStart('gemma-4-12B-it-6bit') }; },
	// Get started: the CPU stand-in, from a clone of the pinned release.
	get 'stand-in-start'() { return { lang: 'bash', text: standInStart() }; },
	// The first pages: the recorded support ticket as a request, and its recorded answer, abridged and rounded.
	get 'first-decision-request'() { return { lang: 'sh', text: curl(firstRequest()) }; },
	get 'first-decision-response'() { return { lang: 'json', text: JSON.stringify(recordedResponse(), null, 2) }; },
	// Certify answers: the worked certificate on the pinned release, and two answers after it.
	get 'certificate-response'() { return { lang: 'json', text: certificateResponse() }; },
	// On a cloud GPU: the 31B's /health on the pinned release, trimmed to what a reader checks (src/lib/recorded.mjs).
	get 'health-31b'() { return { lang: 'json', text: JSON.stringify(health(), null, 1) }; },
	get 'certificate-answers'() { return { lang: 'json', text: certificateAnswers() }; },
	// The Qwen listing: the docs page, whose pull (at the pinned release) is this listing's alone.
	'ollama-request': { lang: 'sh', text: ollamaRequest('aminroudaki/decisio') },
	// The Gemma listing, the 16 GB laptop's: the home page's.
	'ollama-request-gemma': { lang: 'sh', text: ollamaRequest('aminroudaki/decisio-gemma') },
	'ollama-pull-tuned': { lang: 'sh', text: 'ollama pull aminroudaki/decisio-v3' },
	// The card's two pulls of Decisio v3 and decisio's docs/running.md's pull of the untrained 12B.
	'ollama-pull-v3': { lang: 'sh', text: 'ollama pull aminroudaki/decisio-v3            # Decisio v3, the 8-bit file\nollama pull aminroudaki/decisio-v3:q4_k_m     # Decisio v3, the 4-bit file\nollama pull aminroudaki/decisio-mini-4b-v1    # Decisio-mini-4b-v1, the 8-bit file\nollama pull aminroudaki/decisio-gemma         # the untrained Gemma 4 12B' },
	'ollama-request-tuned': { lang: 'sh', text: ollamaRequest('aminroudaki/decisio-v3') },
	// Decisio-mini-4b-v1's listing: its card's pull and the same request, run against the listing (verification/ollama.json).
	'ollama-pull-mini': { lang: 'sh', text: 'ollama pull aminroudaki/decisio-mini-4b-v1' },
	'ollama-request-mini': { lang: 'sh', text: ollamaRequest('aminroudaki/decisio-mini-4b-v1') },
};

/** A site-written block by name, or an error naming the unknown one. */
export function siteBlock(name) {
	if (name.startsWith('skills-')) return skillsBlock(name);
	const b = siteBlocks[name];
	if (!b) throw new Error(`site-blocks: no block named "${name}"`);
	return b;
}

// The use-case recipes: each one's routing script and its registration (src/lib/use-cases.mjs).
for (const id of recipeIds) {
	Object.defineProperty(siteBlocks, `route-${id}`, { get: () => ({ lang: 'python', text: routeScript(id) }), enumerable: true });
	Object.defineProperty(siteBlocks, `teach-${id}`, { get: () => ({ lang: 'python', text: teachBody(id) }), enumerable: true });
}
