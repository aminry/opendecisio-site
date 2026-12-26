// Inline code never breaks after its leading hyphens, and a short name never breaks at all. A browser may break a line
// after any hyphen, so `--backend mlx` could end one line with "-" and start the next with "-backend mlx", which reads as
// a different flag (issue #163). Each piece of inline code is marked:
// - code of up to SHORT characters (a flag with its value, a model name, a field) gets the class `nowrap`: one line,
//   whole;
// - in longer code, each word of up to SHORT characters is kept whole in a `nowrap` span; it may still break at its
//   spaces, and a longer word (a repository id, a metric name) where its text allows, so no page runs wider than a phone;
// - in every word, the hyphens that lead it and the first part after them (`--gpu` of `--gpu-memory-utilization`) are
//   kept together in a `lead` span.
// The stylesheets (src/styles/site.css, src/styles/docs.css) make `nowrap` and `lead` white-space: nowrap; in a docs
// table narrower than 36rem only `lead` holds, so a two-column table on a phone still fits its frame and a flag in it
// breaks at an inner hyphen (`--gpu-memory-|utilization`), never after a leading one. Markdown gets the marks from
// src/lib/rehype-inline-code.mjs, HTML built in code from markCode() and inlineCode() below, and the browser checks hold
// every page to them at every width (scripts/checks/browser.mjs).

export const SHORT = 24;
const LEAD = /^-+[^-\s/._:&]+/;
const SPACE = /^\s+$/;
// A hast node's text (no import, so the client script that reads SHORT bundles nothing more).
const toString = (node) => (node.type === 'text' ? node.value : (node.children ?? []).map(toString).join(''));

/** A word's parts: its lead (or null) and the rest. */
const parts = (word) => {
	const lead = LEAD.exec(word)?.[0] ?? null;
	return { lead, rest: lead ? word.slice(lead.length) : word };
};

const text = (value) => ({ type: 'text', value });
const span = (className, children) => ({ type: 'element', tagName: 'span', properties: { className: [className] }, children });

/** The hast nodes of one word of code; `whole` keeps the word itself on one line. */
function wordNodes(word, whole) {
	const { lead, rest } = parts(word);
	const inner = lead ? [span('lead', [text(lead)]), ...(rest ? [text(rest)] : [])] : [text(word)];
	return whole ? [span('nowrap', inner)] : inner;
}

/** Marks one hast <code> element (not one in a <pre>) in place. */
export function markCode(node) {
	const short = toString(node).length <= SHORT;
	if (short) node.properties = { ...node.properties, className: [...(node.properties?.className ?? []), 'nowrap'] };
	node.children = node.children.flatMap((child) =>
		child.type !== 'text'
			? [child]
			: child.value.split(/(\s+)/).filter(Boolean).flatMap((w) => (SPACE.test(w) ? [text(w)] : wordNodes(w, !short && w.length <= SHORT))),
	);
}

// Text already HTML-escaped: an entity counts as one character.
const length = (escaped) => escaped.replace(/&(?:[a-z]+|#\d+|#x[0-9a-f]+);/gi, 'x').length;

/** Inline code as HTML, from text that is already HTML-escaped and holds no tags, marked as markCode() would. */
export function inlineCode(escaped) {
	if (/</.test(escaped)) throw new Error(`inlineCode: tags in "${escaped}"`);
	const short = length(escaped) <= SHORT;
	const words = escaped.split(/(\s+)/).filter(Boolean).map((w) => {
		if (SPACE.test(w)) return w;
		const { lead, rest } = parts(w);
		const inner = lead ? `<span class="lead">${lead}</span>${rest}` : w;
		return !short && length(w) <= SHORT ? `<span class="nowrap">${inner}</span>` : inner;
	});
	return `<code${short ? ' class="nowrap"' : ''}>${words.join('')}</code>`;
}

/** Inline code as HTML from plain text (escaped here), for Astro templates: `<Fragment set:html={codeHtml(name)} />`. */
export const codeHtml = (plain) => inlineCode(String(plain).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
