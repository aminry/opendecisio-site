// Markdown's inline code, marked so a short name never breaks inside (src/lib/inline-code.mjs).
import { visit } from 'unist-util-visit';
import { markCode } from './inline-code.mjs';

export default function rehypeInlineCode() {
	return (tree) => {
		visit(tree, 'element', (node, _index, parent) => {
			if (node.tagName === 'code' && parent?.tagName !== 'pre') markCode(node);
		});
	};
}
