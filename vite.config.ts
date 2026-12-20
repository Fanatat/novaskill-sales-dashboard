import { defineConfig } from 'vitest/config';

// BASE_PATH задаёт адрес, под которым лежит сайт.
// На GitHub Pages это /novaskill-sales-dashboard/, на своём домене — "/".
export default defineConfig({
  base: process.env.BASE_PATH ?? '/novaskill-sales-dashboard/',
  test: { include: ['tests/**/*.test.ts'] },
});
