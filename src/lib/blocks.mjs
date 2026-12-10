// Every code block the site publishes, page by page, as the build renders it:
// the docs and posts through the same upstream plugin, and the home page's blocks.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import remarkDirective from 'remark-directive';
import remarkFrontmatter from 'remark-frontmatter';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';
import remarkUpstream from './remark-upstream.mjs';
import { blockHash } from './checks.mjs';
import { homeBlockTexts } from './home-page.mjs';
import { siteRoot } from './upstream.mjs';

const contentRoot = join(siteRoot, 'src/content');
const collections = ['docs', 'articles', 'news'];
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : /\.mdx?$/.test(e.name) ? [join(dir, e.name)] : []));

export function collectBlocks() {
	const out = [];
	const paths = collections.flatMap((collection) => walk(join(contentRoot, collection)));
	for (const path of paths.sort()) {
		const page = '/' + relative(contentRoot, path).replace(/^docs\//, '').replace(/\.mdx?$/, '').replace(/(^|\/)index$/, '') + '/';
		const processor = unified().use(remarkParse).use(remarkFrontmatter).use(remarkGfm).use(remarkDirective).use(remarkUpstream, { annotate: false });
		const tree = processor.runSync(processor.parse(readFileSync(path, 'utf8')), { path });
		let n = 0;
		visit(tree, 'code', (node) => {
			n += 1;
			out.push({ page, n, hash: blockHash(node.value), lang: node.lang, text: node.value });
		});
	}
	homeBlockTexts().forEach((text, i) => out.push({ page: '/', n: i + 1, hash: blockHash(text), lang: 'sh', text }));
	return out;
}
