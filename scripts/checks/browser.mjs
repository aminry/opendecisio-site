// Loads every page of dist/ over HTTPS, served with the headers of
// dist/_headers, in Chromium, WebKit (Safari's engine) and Firefox, at phone,
// tablet and desktop widths in light and dark, and checks:
// - WCAG 2.2 AA (axe);
// - no Content-Security-Policy violation, no failed request, no console error,
//   and the page in the site's own font (its styles and fonts loaded);
// - no layout shift while the page loads and is scrolled through (Chromium's
//   layout-shift measure; in WebKit and Firefox, which lack it, the positions
//   of what is on screen at first paint against the same after load);
// - every focusable element reachable with the keyboard (desktop, light);
// - every image loaded, every clip a sized video with a lazily loaded, sized poster;
// - every line in a figure painted (no gradient stroke on a line with an empty bounding box);
// - inline code never broken after its leading hyphens, short inline code on one line;
// - the page no wider than the screen; and, once per engine, that search works and that the home page's Teach it
//   tiles never state a count ahead of their share (stepped through on Playwright's clock).
// It saves a full-page screenshot of every page and variant to .browser/<engine>/, and its problems, one to a line, to
// .browser/problems.txt (empty when it passes), which the nightly report reads (scripts/nightly-report.mjs).
//   ENGINES=chromium,webkit,firefox node scripts/checks/browser.mjs
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import AxeBuilder from '@axe-core/playwright';

// axe findings accepted on one element each, with the reason; every other element is still held to the rule.
// - label-content-name-mismatch on Starlight's search button: its label is "Search", and the "Ctrl K" (or "⌘ K") beside
//   it is a keyboard-shortcut hint, symbolic text that WCAG's Understanding 2.5.3 says is not part of the visible label;
//   the shortcut is exposed through aria-keyshortcuts. axe 4.14 made the rule non-experimental and counts the hint;
//   Starlight declined a change (withastro/starlight#4260), since aria-hidden does not clear it and naming the shortcut
//   would announce it twice. Revisit when axe or the ACT rule for 2.5.3 settles.
const AXE_ACCEPTED = [{ rule: 'label-content-name-mismatch', target: 'button[data-open-modal' }];
const axeAccepted = (rule, node) => AXE_ACCEPTED.some((a) => a.rule === rule && node.target.length === 1 && String(node.target[0]).startsWith(a.target));
import { chromium, firefox, webkit } from 'playwright';

const engines = { chromium, webkit, firefox };
const chosen = (process.env.ENGINES ?? 'chromium,webkit,firefox').split(',');
const port = Number(process.env.BROWSER_PORT ?? 4390);
const base = `https://127.0.0.1:${port}`;
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : e.name === 'index.html' ? [join(dir, e.name)] : []));
// Every page, and the 404 (dist/404.html, which the server answers for any unknown path, as /404/).
const routes = [...walk('dist').map((f) => '/' + relative('dist', f).replace(/index\.html$/, '')), ...(existsSync('dist/404.html') ? ['/404/'] : [])].sort().filter((r) => !process.env.ROUTES || process.env.ROUTES.split(',').includes(r))
	// SHARD="2/3": the second of three equal parts of the pages (every third page from the second), so a job stays short as the docs grow.
	.filter((_, i) => { const [k, n] = (process.env.SHARD ?? '1/1').split('/').map(Number); return i % n === k - 1; });
// 1024 and 1280 are the narrowest widths at which tables are not stacked.
const widths = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, laptop: { width: 1024, height: 768 }, wide: { width: 1280, height: 800 }, desktop: { width: 1440, height: 900 } };
const variants = Object.entries(widths).flatMap(([w, viewport]) => ['light', 'dark'].map((theme) => ({ name: `${w}-${theme}`, viewport, theme, keyboard: w === 'desktop' && theme === 'light' })));
const SHIFT_LIMIT = 0.01;

const server = spawn('node', ['scripts/serve.mjs', String(port)], { stdio: 'ignore' });
const problems = [];
const report = (engine, route, variant, message) => problems.push(`${engine} ${route} (${variant}): ${message}`);

// Runs in the page before anything else: records CSP violations, Chromium's
// layout shifts, and what is on screen at first paint.
function observe(theme) {
	localStorage.setItem('starlight-theme', theme);
	window.__csp = [];
	// A report against a <select> that carries no style attribute is kept apart (selectQuirk, below decides).
	window.__cspSelect = [];
	document.addEventListener('securitypolicyviolation', (e) => {
		const line = `${e.violatedDirective} ${e.blockedURI || 'inline'} ${e.sample || ''}`;
		if (e.violatedDirective === 'style-src-attr' && !e.sample && e.target instanceof HTMLSelectElement && !e.target.hasAttribute('style')) window.__cspSelect.push(`${line}(a <select> with no style attribute)`);
		else window.__csp.push(line);
	});
	window.__cls = null;
	window.__shifts = [];
	try {
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries()) {
				if (entry.hadRecentInput) continue;
				window.__cls = (window.__cls ?? 0) + entry.value;
				const r = (x) => `${Math.round(x.x)},${Math.round(x.y)} ${Math.round(x.width)}x${Math.round(x.height)}`;
				window.__shifts.push(`${entry.value.toFixed(4)} at ${Math.round(entry.startTime)} ms: ${(entry.sources || []).slice(0, 3).map((s) => `${s.node?.nodeName ?? '?'}${typeof s.node?.className === 'string' && s.node.className ? '.' + s.node.className.split(' ')[0] : ''} ${r(s.previousRect)} -> ${r(s.currentRect)}`).join(', ')}`);
			}
		}).observe({ type: 'layout-shift', buffered: true });
		window.__cls = 0;
	} catch {
		// Not Chromium: positions at first paint stand in for it.
	}
	window.__snapshot = () =>
		// The docs sidebar is left out: Starlight restores its scroll position, which moves its items without a shift.
		[...document.querySelectorAll('h1, h2, h3, p, li, table, pre, figure, img, video, .flag, .panel, nav, header')]
			.filter((el) => !el.closest('.sidebar-pane, #starlight__sidebar'))
			.map((el, i) => {
				const r = el.getBoundingClientRect();
				return { i, tag: el.tagName.toLowerCase(), x: r.x, y: r.y + window.scrollY, w: r.width, h: r.height };
			})
			.filter((r) => r.y < window.innerHeight && r.w > 0 && r.h > 0);
	document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(() => requestAnimationFrame(() => (window.__first = window.__snapshot()))));
	// The window's width at the first frame: a shift that comes from the browser
	// settling on the viewport late is not the page's.
	requestAnimationFrame(() => (window.__w0 = window.innerWidth));
}

// A layout-shift score from two snapshots, as Chromium computes one: the share of
// the viewport the moved elements cover, times the largest move as a share of it.
function movedScore() {
	const first = window.__first ?? [];
	const now = new Map(window.__snapshot().map((r) => [r.i, r]));
	const vw = window.innerWidth;
	const vh = window.innerHeight;
	let area = 0;
	let distance = 0;
	const moved = [];
	const reflowed = [];
	for (const a of first) {
		const b = now.get(a.i);
		if (!b) continue;
		// A block that changed height reflowed its text (a web font arriving after the first frame is the usual cause):
		// it moved nothing itself, but everything under it did, so a failure names it.
		if (Math.abs(a.h - b.h) >= 1) reflowed.push(`${a.tag} ${Math.round(a.h)} to ${Math.round(b.h)} px high`);
		const d = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
		if (d < 1) continue;
		area += Math.min(a.w, vw) * Math.min(a.h, vh);
		distance = Math.max(distance, d);
		moved.push(`${a.tag} by ${Math.round(d)} px`);
	}
	return { score: Math.min(1, area / (vw * vh)) * (distance / Math.max(vw, vh)), moved: moved.slice(0, 5), reflowed: reflowed.slice(0, 3) };
}


// The analytics beacon is the one request the checks must not make for real: it would count every run as a visit. Its
// script is answered with an empty one and any other request to its host with 204, so a page that loads it still loads
// cleanly (the CSP that allows it is checked by scripts/checks/analytics.mjs).
// The WebKit <select> exception (2026-10-17). WebKit 27.2, the WebKit in Playwright 1.64.0, reports every <select>
// under style-src-attr 'none' as an inline style, with a console line, though nothing sets a style on it: a bare
// <select> alone on a page with that policy does it, Chromium 156 does not, and the control renders as styled. No WebKit
// bug was filed for it as of 2026-10-17 (other projects set the same report aside, e.g. cloudamqp/lavinmq#2393).
// - In WebKit 27.x those reports, a <select> with no style attribute and no sample, and one console line for each, are
//   set aside; any other CSP report still fails, a style set on the select included.
// - In a WebKit newer than 27.x the same reports are set aside too, but the run fails with one line saying the exception
//   fired, so it is reviewed (is the bug still there? update the version here, or drop the exception) and not kept
//   silently. In an older WebKit, and in the other engines, they are CSP violations like any other.
const SELECT_QUIRK = { version: 27, seen: '2026-10-17' };
const SELECT_QUIRK_LINE = "Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' does not appear in the style-src directive of the Content Security Policy.";
// Where the exception fired in a WebKit newer than it was made for: version, and the pages.
const quirkNewer = new Map();
/** The CSP reports and console lines that are the page's: in WebKit 27 and newer, without the <select> reports and their lines. */
function ownProblems(engineName, browser, csp, select, errors, where) {
	const major = Number(browser.version().split('.')[0]);
	if (engineName !== 'webkit' || major < SELECT_QUIRK.version || !select.length) return { csp: [...csp, ...select], errors };
	if (major > SELECT_QUIRK.version) {
		const seen = quirkNewer.get(browser.version()) ?? new Set();
		quirkNewer.set(browser.version(), seen.add(where));
	}
	let skip = select.length;
	return { csp, errors: errors.filter((e) => !(e === SELECT_QUIRK_LINE && skip-- > 0)) };
}

async function stubBeacon(context) {
	await context.route(/https:\/\/(static\.)?cloudflareinsights\.com\//, (route) => (/beacon\.min\.js/.test(route.request().url()) ? route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* the analytics beacon is not run in the checks */' }) : route.fulfill({ status: 204, body: '' })));
}

// The homepage's current teaching story: verify recorded predictions and destinations,
// not an obsolete accuracy counter or the retired threshold calculator.
async function teachTiles(engineName, browser) {
 const context=await browser.newContext({viewport:widths.desktop,ignoreHTTPSErrors:true,reducedMotion:'no-preference'});
 await stubBeacon(context);await context.addInitScript(observe,'light');
 const page=await context.newPage();await page.clock.install();const errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>m.type()==='error'&&errors.push(m.text()));
 await page.goto(base+'/');const fail=message=>report(engineName,'/','teaching story',message);
 const scene=page.locator('[data-home-cert]');
 if(await scene.count()!==1){fail('combined Teach & Certify explanation is missing');await context.close();return;}
 await scene.scrollIntoViewIfNeeded();
 for(let i=0;i<80&&await scene.getAttribute('data-playback')!=='running';i++){await page.clock.runFor(50);await new Promise(r=>setTimeout(r,30));}
 if(await scene.getAttribute('data-playback')!=='running')fail('teaching story did not start onscreen');
 const records=JSON.parse(await scene.getAttribute('data-records'));
 for(let i=0;i<records.length;i++){
  await page.clock.runFor(i===0?10100:16000);
  const step=Number(await scene.getAttribute('data-step')),record=records[Math.floor(step/3)%records.length];
  if((await scene.locator('[data-cert-answer]').textContent())!==record.answerName)fail('prediction changed outside recorded cases');
  const route=scene.locator('[data-cert-route].dv-selected');
  if(step%3===2&&(await route.getAttribute('data-cert-route'))!==(record.eligible?'auto':'review'))fail('application destination disagrees with recorded eligibility');
  if(record.answer!==record.label&&!(await scene.locator('[data-cert-truth]').textContent()).includes('wrong'))fail('known certified mistake was hidden');
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 for(let i=0;i<40&&await scene.getAttribute('data-playback')!=='static';i++){await page.clock.runFor(25);await new Promise(r=>setTimeout(r,25));}
 if(await scene.getAttribute('data-playback')!=='static')fail('reduced motion ignored');
 const seen=await page.evaluate(()=>({csp:window.__csp,select:window.__cspSelect}));
 const own=ownProblems(engineName,browser,seen.csp,seen.select,errors,'/ (teaching story)');
 for(const c of own.csp)fail('CSP violation: '+c);for(const e of own.errors)fail('console error: '+e);
 await context.close();
}

// A layout shift seen once is measured again in a fresh window: a shift the
// page causes repeats; one from the browser settling late does not, and is
// reported as a warning with what moved.
async function shiftAgain(browser, route, v) {
	const context = await browser.newContext({ viewport: v.viewport, colorScheme: v.theme, reducedMotion: 'reduce', ignoreHTTPSErrors: true });
	await stubBeacon(context);
	await context.addInitScript(observe, v.theme);
	const page = await context.newPage();
	await page.goto(base + route, { waitUntil: 'load', timeout: 30000 });
	await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(200);
	const stable = await page.evaluate(movedScore);
	await page.evaluate(async () => {
		for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight * 0.8) {
			window.scrollTo(0, y);
			await new Promise((r) => setTimeout(r, 60));
		}
		window.scrollTo(0, 0);
	});
	await page.waitForTimeout(300);
	const cls = await page.evaluate(() => window.__cls);
	await context.close();
	return (cls ?? 0) <= SHIFT_LIMIT && stable.score <= SHIFT_LIMIT;
}

// The server is up when it answers TLS, even with a certificate Node does not trust.
for (let i = 0; i < 50; i++) {
	const up = await fetch(base, { signal: AbortSignal.timeout(500) }).then(
		() => true,
		(e) => /certificate|self[- ]signed/i.test(`${e?.cause?.code} ${e?.cause?.message}`),
	);
	if (up) break;
	await new Promise((r) => setTimeout(r, 100));
}

try {
	for (const engineName of chosen) {
		let browser;
		const shots = join('.browser', engineName);
		mkdirSync(shots, { recursive: true });
		for (const route of routes) {
			// A fresh browser per page: one browser through more than a hundred contexts
			// stops firing Firefox's load event, which no reader's browser goes through.
			await browser?.close();
			browser = await engines[engineName].launch();
			for (const v of variants) {
				// A page that does not settle gets one more try in a fresh context; a real hang fails twice.
				let context;
				let page;
				let response;
				const errors = [];
				const failed = [];
				for (let attempt = 1; attempt <= 2 && !response; attempt++) {
					context = await browser.newContext({ viewport: v.viewport, colorScheme: v.theme, reducedMotion: 'reduce', ignoreHTTPSErrors: true });
					await stubBeacon(context);
					await context.addInitScript(observe, v.theme);
					page = await context.newPage();
					errors.length = 0;
					failed.length = 0;
					const pending = new Map();
					page.on('request', (r) => pending.set(r, r.url()));
					page.on('requestfinished', (r) => pending.delete(r));
					page.on('requestfailed', (r) => pending.delete(r));
					page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
					page.on('pageerror', (e) => errors.push(e.message));
					// A clip loads only near the screen, and a closed context aborts it: not a failure.
					page.on('requestfailed', (r) => !/\.mp4$/.test(r.url()) && failed.push(`${r.url()} ${r.failure()?.errorText}`));
					try {
						// The load event, then quiet: Firefox does not always report network idle.
						response = await page.goto(base + route, { waitUntil: 'load', timeout: 30000 });
						await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
						if (attempt > 1) console.warn(`\nbrowser: warning: ${engineName} ${route} (${v.name}) settled only on the second try`);
					} catch {
						const ready = await page.evaluate(() => document.readyState).catch(() => 'unknown');
						const loading = `document ${ready}; requests still loading: ${[...pending.values()].slice(0, 5).join(', ') || 'none'}`;
						await context.close();
						if (attempt === 2) report(engineName, route, v.name, `did not settle in 30 s, twice; still loading: ${loading}`);
					}
				}
				if (!response) continue;
				if (response?.status() !== 200 && route !== '/404/') report(engineName, route, v.name, `answered ${response?.status()}`);
				await page.evaluate(() => document.fonts.ready);
				await page.waitForTimeout(200);
				const stable = await page.evaluate(movedScore);

				await page.evaluate(async () => {
					for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight * 0.8) {
						window.scrollTo(0, y);
						await new Promise((r) => setTimeout(r, 60));
					}
					window.scrollTo(0, 0);
				});
				await page.waitForTimeout(300);

				const state = await page.evaluate(() => ({
					csp: window.__csp,
					cspSelect: window.__cspSelect,
					cls: window.__cls,
					shifts: window.__shifts,
					firstWidth: window.__w0,
					brokenImages: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src),
					unsizedClips: [...document.querySelectorAll('.clip')].filter((c) => {
						const vid = c.querySelector('video');
						const poster = c.querySelector('img.clip__poster');
						return !vid?.getAttribute('width') || !vid?.getAttribute('height') || !poster?.getAttribute('width') || poster?.getAttribute('loading') !== 'lazy';
					}).length,
					overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
					// An in-page link's target lands below the sticky header, not under it, at every width.
					anchorsUnderHeader: (() => {
						const header = Math.max(0, ...[...document.querySelectorAll('header, [class*="header"]')]
							.filter((h) => ['sticky', 'fixed'].includes(getComputedStyle(h).position) && h.getBoundingClientRect().top <= 0)
							.map((h) => h.getBoundingClientRect().bottom));
						const linked = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href').slice(1)).filter(Boolean);
						const inMain = [...document.querySelectorAll('main h1[id], main h2[id], main h3[id], main section[id]')].map((e) => e.id);
						const under = [];
						const y = window.scrollY;
						// A box that sticks moves as the page scrolls, so scrolling to a heading inside it says nothing about where a reader lands; it counts only when a link points at it.
						const sticks = (el) => { for (let e = el; e; e = e.parentElement) if (getComputedStyle(e).position === 'sticky') return true; return false; };
						for (const id of new Set([...linked, ...inMain])) {
							const el = document.getElementById(decodeURIComponent(id));
							if (!el || !el.getBoundingClientRect().height || el.closest('details:not([open])')) continue;
							if (sticks(el) && !linked.includes(id)) continue;
							el.scrollIntoView({ block: 'start', behavior: 'instant' });
							// The target's eyebrow, when one sits just above it, is part of what the link lands on.
							const above = el.previousElementSibling?.classList.contains('kicker') ? el.previousElementSibling : el;
							const top = above.getBoundingClientRect().top;
							if (top < header - 0.5) under.push(`#${id}: ${Math.round(top)}px, the header ends at ${Math.round(header)}px`);
						}
						window.scrollTo({ top: y, behavior: 'instant' });
						return under;
					})(),
					// No table is clipped and the page never scrolls sideways, at any width: a docs table of three columns or more may scroll
					// inside its own focusable frame (so may every framed site table), no cell is wider than itself, and no table turns into stacked cards.
					wideTables: [...document.querySelectorAll('main table')]
						.flatMap((t) => {
							const box = t.closest('.table-scroll, .table-wrap') ?? t.parentElement;
							const name = t.querySelector('caption')?.textContent?.trim() || t.closest('[aria-label]')?.getAttribute('aria-label') || t.closest('section')?.querySelector('h2')?.textContent?.trim() || 'a table';
							const out = [];
							const framed = (t.classList.contains('docs-table') && t.querySelector('tr > :nth-child(3)')) || (t.classList.contains('data-table--framed') && !!t.closest('.table-scroll'));
							if (!framed && box.scrollWidth > box.clientWidth + 1) out.push(`${name} scrolls: ${box.scrollWidth}px in a ${box.clientWidth}px box`);
							if (framed && box.scrollWidth > box.clientWidth + 1 && box.getAttribute('tabindex') !== '0') out.push(`${name} scrolls inside its frame but the frame is not keyboard-focusable`);
							if (!framed && t.getBoundingClientRect().right > box.getBoundingClientRect().right + 1) out.push(`${name} runs ${Math.round(t.getBoundingClientRect().right - box.getBoundingClientRect().right)}px past its box`);
							const clipped = [...t.querySelectorAll('th, td')].filter((c) => c.scrollWidth > c.clientWidth + 1);
							if (clipped.length) out.push(`${name} has ${clipped.length} clipped cells, the first: "${clipped[0].textContent.trim().slice(0, 40)}"`);
							// A table keeps its table form at every width: its header row is never hidden to stack the rows into cards.
							const head = t.querySelector('thead');
							if (head && t.getBoundingClientRect().height > 1 && head.getBoundingClientRect().height <= 1) out.push(`${name} hides its header row (stacked cards)`);
							if (t.classList.contains('data-table--framed') && !t.closest('.table-scroll[role="region"]')) out.push(`${name} is a framed table outside a focusable frame`);
							return out;
						}),
					// A code block scrolls its long lines sideways and never breaks one inside a word or a path: its text keeps
					// its white space (`pre`; overflow-wrap has no effect on it) on every page at every width. (That a scrolling block is reachable by keyboard is axe's
					// scrollable-region-focusable rule, below.)
					codeThatWraps: [...document.querySelectorAll('main pre')]
						.filter((pre) => getComputedStyle(pre.querySelector('code') ?? pre).whiteSpace !== 'pre')
						.map((pre) => `${pre.getAttribute('aria-label') ?? pre.textContent.trim().slice(0, 30)} wraps its lines`),
					// Inline code never breaks after a word's leading hyphens (`--backend` read as `-backend`), and short code (a flag,
					// a model name) never breaks at all (src/lib/inline-code.mjs): every inline code of up to 24 characters is marked
					// to stay whole and sits on one line, except in a one- or two-column docs table narrower than 36rem, which may not
					// scroll, where it may break at an inner hyphen; every leading-hyphen part sits on one line everywhere.
					inlineCodeBreaks: (() => {
						// The width a container query measures: the content box.
						const contentWidth = (el) => el.clientWidth - parseFloat(getComputedStyle(el).paddingLeft) - parseFloat(getComputedStyle(el).paddingRight);
						const lines = (el) => new Set([...el.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size;
						return [...document.querySelectorAll('main code')].filter((c) => !c.closest('pre') && c.getClientRects().length).flatMap((c) => {
							const text = c.textContent;
							const out = [];
							if ([...c.querySelectorAll('.lead')].some((l) => lines(l) > 1)) out.push(`"${text.slice(0, 40)}" ends a line on its leading hyphen`);
							if (text.length > 24) return out;
							if (!c.classList.contains('nowrap')) out.push(`"${text}" is short inline code not marked to stay on one line (src/lib/inline-code.mjs)`);
							const narrowTable = c.closest('.table-wrap:not([role="region"])');
							if (lines(c) > 1 && !(narrowTable && contentWidth(narrowTable) <= 36 * 16)) out.push(`"${text}" is short inline code split over two lines`);
							return out;
						});
					})(),
					// A line in a figure is drawn: a stroke painted with a gradient in its bounding box's units (the default) is not
					// painted at all on a straight horizontal or vertical line, whose box has no height or width.
					unpaintedStrokes: [...document.querySelectorAll('svg path, svg line, svg polyline')]
						.filter((el) => {
							const id = /url\("?#([^")]+)"?\)/.exec(getComputedStyle(el).stroke)?.[1];
							const grad = id && document.getElementById(id);
							if (!grad || !/Gradient$/.test(grad.tagName) || grad.getAttribute('gradientUnits') === 'userSpaceOnUse') return false;
							const box = el.getBBox();
							return box.width < 0.5 || box.height < 0.5;
						})
						.map((el) => `${el.id ? '#' + el.id : el.tagName} in ${el.closest('svg').getAttribute('aria-label')?.slice(0, 40) ?? 'a figure'}`),
					// The site's font, at every width and in both themes: the body's first family is Geist (Astro's face, named
					// "Geist-<hash>", or the site's own "Geist Site" fallback), and code's first family is Geist Mono.
					styled: /^["']?Geist(-| Site)/.test(getComputedStyle(document.body).fontFamily),
					monoStyled: [...document.querySelectorAll('main code')].slice(0, 1).every((c) => /^["']?Geist Mono/.test(getComputedStyle(c).fontFamily)),
				}));
				const own = ownProblems(engineName, browser, state.csp, state.cspSelect, errors, route);
				for (const c of own.csp) report(engineName, route, v.name, `CSP violation: ${c}`);
				for (const f of failed) report(engineName, route, v.name, `request failed: ${f}`);
				// The 404 answers with its own status, which the browser logs; that one line is the page working.
				for (const e of own.errors) if (!(route === '/404/' && /status of 404/.test(e))) report(engineName, route, v.name, `console error: ${e}`);
				if (!state.styled || !state.monoStyled) {
					// What the page had loaded when it was measured, so a failure says why: the font variables as computed on
					// :root and on the body, and each inline <style> (Astro's fonts define --font-geist in one of them).
					const why = await page.evaluate(() => ({
						readyState: document.readyState,
						fonts: document.fonts.status,
						bodyFont: getComputedStyle(document.body).fontFamily,
						codeFont: document.querySelector('main code') ? getComputedStyle(document.querySelector('main code')).fontFamily : null,
						vars: Object.fromEntries(['--font-geist', '--font-geist-mono', '--d-font-body', '--d-font-mono', '--sl-font'].flatMap((v) => [
							[`${v} on :root`, getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '(none)'],
							[`${v} on body`, getComputedStyle(document.body).getPropertyValue(v).trim() || '(none)'],
						])),
						inlineStyles: [...document.querySelectorAll('head style')].map((st) => `${st.textContent.slice(0, 40)}: ${st.sheet ? `${st.sheet.cssRules.length} rules` : 'NO SHEET'}`),
						sheets: [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => `${l.getAttribute('href')} ${l.sheet ? 'applied' : 'NOT APPLIED'}`),
						css: performance.getEntriesByType('resource').filter((e) => /\.css/.test(e.name)).map((e) => `${e.name.split('/').pop()} ${Math.round(e.duration)} ms, status ${e.responseStatus ?? '?'}`),
					}));
					report(engineName, route, v.name, `the page is not in the site's font${state.styled ? ' (its code is not in Geist Mono)' : ''}: ${JSON.stringify(why)}`);
				}
				const shifted = [];
				if (state.cls !== null && state.cls > SHIFT_LIMIT) shifted.push(`layout shift ${state.cls.toFixed(4)} (limit ${SHIFT_LIMIT}): ${state.shifts.join('; ')}`);
				if (stable.score > SHIFT_LIMIT) shifted.push(`what was on screen at first paint moved after load: ${stable.score.toFixed(4)} (limit ${SHIFT_LIMIT}): ${stable.moved.join(', ')}${stable.reflowed.length ? `; text reflowed after load: ${stable.reflowed.join(', ')}` : ''}`);
				if (shifted.length) {
					const detail = `${shifted.join('; ')}; window ${state.firstWidth}px wide at the first frame, ${v.viewport.width}px set`;
					if (await shiftAgain(browser, route, v)) console.warn(`\nbrowser: warning: ${engineName} ${route} (${v.name}) shifted once and not again: ${detail}`);
					else report(engineName, route, v.name, detail);
				}
				for (const src of state.brokenImages) report(engineName, route, v.name, `image did not load: ${src}`);
				if (state.unsizedClips) report(engineName, route, v.name, `${state.unsizedClips} clips without a sized video and a lazily loaded, sized poster`);
				if (state.overflow) report(engineName, route, v.name, 'the page is wider than the screen');
				for (const t of state.wideTables) report(engineName, route, v.name, t);
				for (const a of state.anchorsUnderHeader) report(engineName, route, v.name, `an in-page link lands under the sticky header: ${a}`);
				for (const c of state.codeThatWraps) report(engineName, route, v.name, `code block wraps: ${c}`);
				for (const c of state.inlineCodeBreaks) report(engineName, route, v.name, `inline code: ${c}`);
				for (const s of state.unpaintedStrokes) report(engineName, route, v.name, `a line is not drawn (its gradient needs gradientUnits="userSpaceOnUse"): ${s}`);

				const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
				for (const violation of axe.violations) {
					const nodes = violation.nodes.filter((n) => !axeAccepted(violation.id, n));
					if (!nodes.length) continue;
					report(engineName, route, v.name, `axe ${violation.id} (${violation.impact}): ${violation.help}; ${nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`);
				}

				// Keyboard reach: from the top, the keyboard must reach every focusable element.
				if (v.keyboard) {
					const total = await page.evaluate(() => {
						const focusable = [...document.querySelectorAll('a[href], button:not([disabled]), select, input, textarea, [tabindex="0"]')].filter((el) => {
							const s = getComputedStyle(el);
							const r = el.getBoundingClientRect();
							// A tab that is not the selected one is reached with the arrow keys from the selected one (the ARIA tabs pattern), not with Tab.
								const rovingTab = el.matches('[role="tab"][tabindex="-1"]') && el.closest('[role="tablist"]')?.querySelector('[role="tab"][tabindex="0"]');
								return !rovingTab && s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0 && !el.closest('[inert], [aria-hidden="true"], dialog:not([open])') && !(el.closest('details:not([open])') && !el.closest('summary'));
						});
						focusable.forEach((el, i) => el.setAttribute('data-kb', String(i)));
						return focusable.length;
					});
					const reached = new Set();
					// WebKit, like Safari, moves to links with Alt+Tab; the other engines with Tab.
					const key = engineName === 'webkit' ? 'Alt+Tab' : 'Tab';
					for (let i = 0; i < total + 15 && reached.size < total; i++) {
						await page.keyboard.press(key);
						const at = await page.evaluate(() => document.activeElement?.getAttribute('data-kb'));
						if (at !== null && at !== undefined) reached.add(at);
					}
					if (reached.size < total) {
						const missing = await page.evaluate((seen) => [...document.querySelectorAll('[data-kb]')].filter((el) => !seen.includes(el.getAttribute('data-kb'))).slice(0, 4).map((el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}"`), [...reached]);
						report(engineName, route, v.name, `the keyboard reaches ${reached.size} of ${total} focusable elements; not: ${missing.join(', ')}`);
					}
				}

				// The first screen as the reader sees it, and the whole page (where WebKit draws
				// fixed headers part-way down, an artefact of the capture, not of the page).
				const shot = `${route.replace(/^\/|\/$/g, '').replace(/\//g, '_') || 'home'}-${v.name}`;
				await page.screenshot({ path: join(shots, `${shot}-top.png`) });
				// A page taller than 30,000 pixels (Release notes, the evaluation card on a phone) is captured in parts of
				// 15,000, up to six: WebKit and Firefox cannot capture more than 32,767 pixels in one image, and Chromium's
				// headless shell, which resizes the page to its whole height before it crops, timed out on every variant of
				// an 80,000-pixel page (2026-10-25).
				const height = await page.evaluate(() => document.documentElement.scrollHeight);
				const width = v.viewport.width;
				// A capture can stall on a busy runner (Chromium's headless shell once took over 30 s on one page,
				// 2026-10-22): it is tried again with more time, and one that still cannot be made is reported by name
				// rather than ending the run and losing every other result.
				const capture = async (opts, what) => {
					try {
						await page.screenshot(opts);
					} catch (first) {
						try {
							await page.screenshot({ ...opts, timeout: 90000 });
						} catch (second) {
							report(engineName, route, v.name, `${what} failed twice: ${String(second.message).split('\n')[0]}`);
						}
					}
				};
				if (height <= 30000) await capture({ path: join(shots, `${shot}.png`), fullPage: true }, 'the full-page screenshot');
				else {
					const PART = 15000;
					for (let y = 0, part = 1; y < height && part <= 6; y += PART, part += 1) {
						await page.setViewportSize({ width, height: Math.min(PART, height - y) });
						await page.evaluate((top) => window.scrollTo(0, top), y);
						await capture({ path: join(shots, `${shot}-part${part}.png`) }, `part ${part} of the screenshot`);
					}
				}
				await context.close();
			}
			process.stdout.write('.');
		}

		// The Teach it tiles, in the shard that has the home page.
		if (routes.includes('/')) await teachTiles(engineName, browser);

		// Search runs under the CSP (Pagefind is WebAssembly).
		await browser.close();
		browser = await engines[engineName].launch();
		const context = await browser.newContext({ viewport: widths.desktop, ignoreHTTPSErrors: true });
		await stubBeacon(context);
		await context.addInitScript(observe, 'light');
		const page = await context.newPage();
		await page.goto(`${base}/docs/`, { waitUntil: 'load' });
		await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
		await page.getByRole('button', { name: /search/i }).first().click();
		await page.keyboard.type('temperature');
		const found = await page.locator('.pagefind-ui__result').first().waitFor({ timeout: 15000 }).then(() => true, () => false);
		if (!found) report(engineName, '/docs/', 'search', 'searching "temperature" found nothing');
		const searched = await page.evaluate(() => ({ csp: window.__csp, select: window.__cspSelect }));
		for (const c of ownProblems(engineName, browser, searched.csp, searched.select, [], '/docs/ (search)').csp) report(engineName, '/docs/', 'search', `CSP violation: ${c}`);
		await context.close();
		await browser.close();
		console.log(` ${engineName}`);
	}
} finally {
	server.kill();
}

for (const [version, pages] of quirkNewer) problems.push(`webkit ${version}: the WebKit ${SELECT_QUIRK.version}.x <select> exception (${SELECT_QUIRK.seen}) fired on ${pages.size} pages (${[...pages].slice(0, 3).join(', ')}): check whether this WebKit still reports a bare <select>, then update SELECT_QUIRK in scripts/checks/browser.mjs or drop the exception`);

mkdirSync('.browser', { recursive: true });
writeFileSync(join('.browser', 'problems.txt'), problems.map((p) => `${p}\n`).join(''));

if (problems.length) {
	console.error(problems.map((p) => `browser: ${p}`).join('\n'));
	console.error(`browser: ${problems.length} problems`);
	process.exit(1);
}
console.log(`browser: ${routes.length} pages${process.env.SHARD ? ` (shard ${process.env.SHARD})` : ''} in ${variants.length} variants pass in ${chosen.join(', ')}, keyboard reach, search and the Teach it tiles included`);
