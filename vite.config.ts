import { defineConfig, loadEnv } from 'vite';

// Mode: development | pages | production | android. Lihat .env.* dan docs/DEPLOY.md.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    base: env.VITE_BASE || './',
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 900,
      rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/](three|three-mesh-bvh)/ }, { name: 'post', test: /node_modules[\\/](postprocessing|n8ao)/ }] } } },
    },
    server: { host: true },
  };
});
