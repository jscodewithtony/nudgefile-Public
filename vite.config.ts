import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {
        ignored: [
          '**/*.json',
          '**/*.json.tmp',
          '**/nudgefile_workflow_rules.json',
          '**/nudgefile_workflow_activity.json',
          '**/nudgefile_workflow_rules.json.tmp',
          '**/nudgefile_workflow_activity.json.tmp',
          '**/workflow_rules.json',
          '**/workflow_activity.json',
          '**/workflow_rules.json.tmp',
          '**/workflow_activity.json.tmp'
        ]
      },
    },
    build: {
      chunkSizeWarningLimit: 1000,
      sourcemap: false,
    },
    esbuild: {
      pure: ["console.log", "console.info"],
    },
  };
});
