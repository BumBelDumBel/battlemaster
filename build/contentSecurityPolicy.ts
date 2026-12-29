import type { Plugin } from 'vite';

interface Servers {
    host: string;
    port: string;
    secure: boolean;
}

/**
 * Adds the Content Security Policy to the built page. The development server is left out, because
 * hot reloading relies on inline scripts.
 *
 * `blob:` is needed for media and skin files that come out of a .battle file.
 */
export function contentSecurityPolicy({ host, port, secure }: Servers): Plugin {
    // For finding places in the Creator.
    const placeSearch = 'https://nominatim.openstreetmap.org';
    const suffix = secure ? 's' : '';
    const policy = [
        `default-src 'none'`,
        `script-src 'self'`,
        `style-src 'self' 'unsafe-inline'`,
        `img-src 'self' blob: data:`,
        `media-src 'self' blob: data:`,
        `font-src 'self' blob: data:`,
        `connect-src 'self' http${suffix}://${host}:${port} ws${suffix}://${host}:${port} ${placeSearch}`,
        `base-uri 'none'`,
        `form-action 'none'`,
    ].join('; ');

    return {
        name: 'battlemaster-csp',
        apply: 'build',
        transformIndexHtml: () => [
            {
                tag: 'meta',
                attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
                injectTo: 'head-prepend',
            },
        ],
    };
}
