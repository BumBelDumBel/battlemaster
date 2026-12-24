import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { cascadeLayer } from './build/cascadeLayer.ts';
import { contentSecurityPolicy } from './build/contentSecurityPolicy.ts';
import packageJson from './package.json' with { type: 'json' };

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    return {
        // Relative paths, so that the app also works in a subfolder of a web server.
        base: './',
        plugins: [
            react(),
            contentSecurityPolicy({
                host: env.VITE_PEER_HOST ?? '0.peerjs.com',
                port: env.VITE_PEER_PORT ?? '443',
                secure: env.VITE_PEER_SECURE !== 'false',
            }),
        ],
        define: { __APP_VERSION__: JSON.stringify(packageJson.version) },
        resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
        // "localhost" can also be reached through IPv6. In this case, Firefox only looks for IPv6 connections to
        // other players, and finds none on computers without IPv6.
        server: { host: '127.0.0.1' },
        preview: { host: '127.0.0.1' },
        // Everything is needed right away, so splitting it up would not help.
        build: { chunkSizeWarningLimit: 1000 },
        css: { postcss: { plugins: [cascadeLayer('bm-app')] } },
        test: {
            environment: 'jsdom',
            include: ['src/**/*.test.{ts,tsx}'],
            setupFiles: ['src/testing/setup.ts'],
        },
    };
});
