import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const mock = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^react-native$/, replacement: mock('./tests/mocks/react-native.ts') },
      { find: /^expo-secure-store$/, replacement: mock('./tests/mocks/expo.ts') },
      { find: /^expo-crypto$/, replacement: mock('./tests/mocks/expo.ts') },
    ],
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globals: true,
  },
});
