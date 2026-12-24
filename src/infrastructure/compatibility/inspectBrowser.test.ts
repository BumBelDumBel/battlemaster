import { expect, it } from 'vitest';
import { browserNameOf } from './inspectBrowser.ts';

it.each([
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:162.0) Gecko/20100101 Firefox/162.0', 'Firefox 162'],
    [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36',
        'Chrome 159',
    ],
    [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0',
        'Edge 159',
    ],
    [
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15',
        'Safari 26',
    ],
    ['something else', 'unknown'],
])('recognizes %s', (userAgent, name) => {
    expect(browserNameOf(userAgent)).toBe(name);
});
