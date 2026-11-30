import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Base path for GitHub Pages when the repository name is `contour-map-generator`
// (the deploy workflow overrides it with the actual repository name)
export default defineConfig({
    base: '/contour-map-generator/',
    build: {
        rollupOptions: {
            // Two pages: the landing page (pick a map type) and the generator itself
            input: {
                main: resolve(import.meta.dirname, 'index.html'),
                map: resolve(import.meta.dirname, 'map.html'),
            },
        },
    },
});
