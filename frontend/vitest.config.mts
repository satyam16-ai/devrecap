import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
    test: {
        environment: 'node',
        include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
        testTimeout: 60_000,
        hookTimeout: 60_000,
        fileParallelism: false,
    },
    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname),
            'server-only': path.resolve(import.meta.dirname, 'tests/empty.ts'),
        },
    },
});
