import type { Plugin } from 'postcss';

/**
 * Puts all styles of the app into one cascade layer.
 *
 * Styles outside of a layer always win over styles inside of one, no matter how specific the
 * selectors are. Skins are inserted without a layer, so they reliably take precedence.
 */
export function cascadeLayer(name: string): Plugin {
    return {
        postcssPlugin: 'battlemaster-cascade-layer',
        Once(root, { AtRule }) {
            const layer = new AtRule({ name: 'layer', params: name, nodes: [] });
            for (const node of [...root.nodes]) {
                // Fonts are global anyway, and Vite has to find their files at the top level.
                if (node.type === 'atrule' && ['charset', 'import', 'font-face'].includes(node.name))
                    continue;
                layer.append(node.clone());
                node.remove();
            }
            if (layer.nodes?.length) root.append(layer);
        },
    };
}
