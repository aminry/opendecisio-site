import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toHtml } from 'hast-util-to-html';
import { codeHtml, inlineCode, markCode, SHORT } from '../../src/lib/inline-code.mjs';

const hast = (value) => {
	const node = { type: 'element', tagName: 'code', properties: {}, children: [{ type: 'text', value }] };
	markCode(node);
	return toHtml(node);
};

test('short code stays whole, its leading hyphens kept with their word', () => {
	assert.equal(hast('--backend mlx'), '<code class="nowrap"><span class="lead">--backend</span> mlx</code>');
	assert.equal(hast('--gpu-memory-utilization'), '<code class="nowrap"><span class="lead">--gpu</span>-memory-utilization</code>');
	assert.equal(hast('gemma-4-12b'), '<code class="nowrap">gemma-4-12b</code>');
	assert.match(hast('a'.repeat(SHORT)), /^<code class="nowrap">/);
	assert.match(hast('a'.repeat(SHORT + 1)), /^<code>/);
});

test('long code breaks at its spaces and inside long words, never after leading hyphens', () => {
	assert.equal(hast('--base gemma-4-12b-fp8 --images on'), '<code><span class="nowrap"><span class="lead">--base</span></span> <span class="nowrap">gemma-4-12b-fp8</span> <span class="nowrap"><span class="lead">--images</span></span> <span class="nowrap">on</span></code>');
	assert.equal(hast('tachara-ai/Decisio-12b-tuned-v3-fp8-calibrated'), '<code>tachara-ai/Decisio-12b-tuned-v3-fp8-calibrated</code>');
	assert.equal(hast('--a-flag-name-longer-than-the-limit'), '<code><span class="lead">--a</span>-flag-name-longer-than-the-limit</code>');
});

test('the HTML-string form marks code as the Markdown form does, and escapes plain text', () => {
	for (const s of ['--backend mlx', '--gpu-memory-utilization', '--base gemma-4-12b-fp8 --images on', 'tachara-ai/Decisio-12b-tuned-v3-fp8-calibrated', '-mlx8-commit']) assert.equal(inlineCode(s), hast(s));
	assert.equal(codeHtml('a < b'), '<code class="nowrap">a &lt; b</code>');
	assert.equal(inlineCode('&lt;'.repeat(SHORT)), `<code class="nowrap">${'&lt;'.repeat(SHORT)}</code>`);
	assert.throws(() => inlineCode('<b>x</b>'));
});
