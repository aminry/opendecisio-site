# Site map

The documentation sidebar, breadcrumbs and text indexes share `src/config/docs-groups.mjs`.
Every documentation source page must be in that navigation exactly once; `scripts/checks/docs-navigation.mjs` checks for missing, duplicate and moved pages.
The current release is read from `upstream.json`.
`scripts/checks/discovery.mjs` checks this inventory and navigation against the built canonical sitemap and robots.txt.

## Documentation pages

| Route | Purpose |
| --- | --- |
| `/docs/` | Quickstart |
| `/docs/ai-skills/` | Use AI skills |
| `/docs/api/` | HTTP API |
| `/docs/bases/` | Choosing a model |
| `/docs/build-request/` | Build a request |
| `/docs/calculator/` | Exact arithmetic |
| `/docs/concepts/choice/` | Choose an option |
| `/docs/concepts/noul/` | Ask yes or no |
| `/docs/concepts/probabilities/` | Use the probabilities |
| `/docs/concepts/questions/` | Choose a question type |
| `/docs/concepts/score/` | Rate on a scale |
| `/docs/concurrency/` | Batch concurrent requests |
| `/docs/deploy/adapter/` | Serve your own adapter |
| `/docs/deploy/cloud-gpu/` | On a cloud GPU |
| `/docs/deploy/decisio-mini/` | Serve Decisio-mini-4b-v1 |
| `/docs/deploy/development/` | For development (CPU) |
| `/docs/deploy/docker/` | With Docker |
| `/docs/deploy/mac/` | On a Mac or a laptop |
| `/docs/deploy/tuned-12b/` | Serve Decisio v3 |
| `/docs/deploy/tuned-31b/` | Serve Decisio 31B |
| `/docs/evaluation-card/` | Evaluate your task |
| `/docs/flags/` | Server flags |
| `/docs/glossary/` | Glossary |
| `/docs/how-it-works/` | How it works |
| `/docs/images/` | Ask about images |
| `/docs/introduction/` | What is decisio? |
| `/docs/layout/` | Choose the prompt layout |
| `/docs/limits/` | Requirements and limits |
| `/docs/measured/` | What was measured on what |
| `/docs/migrating/` | Move from System One |
| `/docs/operating/` | Operate |
| `/docs/monitoring/` | Monitoring |
| `/docs/production/` | Set up for production |
| `/docs/releases/` | Release notes |
| `/docs/scale/` | Scale |
| `/docs/tasks/` | Teach a task |
| `/docs/tasks/certify/` | Certify answers |
| `/docs/tasks/context/` | Send a fixed text once |
| `/docs/tasks/drift/` | Watch for drift |
| `/docs/tasks/dynamic/` | Teach a task whose options change |
| `/docs/tasks/fast-requests/` | Make task requests fast |
| `/docs/tasks/fast-table/` | Add a decision fast path |
| `/docs/tasks/residual-head/` | Correct a task with the residual head |
| `/docs/think/` | Think when unsure |
| `/docs/troubleshooting/` | Troubleshoot |
| `/docs/upgrading/` | Upgrade |
| `/docs/use-cases/` | Use cases |
| `/docs/use-cases/document-classification/` | Document classification |
| `/docs/use-cases/gatekeeper/` | Coding-agent gatekeeper |
| `/docs/use-cases/guardrails/` | Guardrails |
| `/docs/use-cases/issue-triage/` | Issue triage |
| `/docs/use-cases/rag-gate/` | "RAG: answer or abstain" |
| `/docs/use-cases/support-routing/` | Support routing |
| `/docs/use-from/` | Call it from your code |
| `/docs/use-from/frameworks/` | Call it from a framework |

## Other pages

| Route | Purpose |
| --- | --- |
| `/` | What you can build, how to start, and links to documentation |
| `/benchmarks/` | Dated measurements and their sources |
| `/demos/` | Recorded examples and links to application recipes |
| `/demos/teach-and-certify/` | Interactive teaching, certification and drift demonstration |
| `/articles/` | Links to historical articles at their original canonical publications |
| `/news/` and `/news/<slug>/` | Dated releases, results and announcements |
| `/about/` | The company behind Decisio and how to reach it |
| `/privacy/` | Operator, analytics and browser storage |
| `/404/` | Navigation back from a missing page |

`src/config/redirects.mjs` holds the permanent redirects; `scripts/checks/redirects.mjs` verifies their targets and prevents chains.
Old fragment identifiers remain in rewritten pages so published deep links still resolve.

## Discovery and feeds

- `llms.txt`, `llms-full.txt` and each documentation page's `index.md` are generated from the built pages in sidebar order.
- `sitemap-index.xml`, its sitemap and `robots.txt` describe canonical routes.
- `articles/rss.xml` and `news/rss.xml` publish the two feeds.
- Historical articles keep their original canonical destinations.
