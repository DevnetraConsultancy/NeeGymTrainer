import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()], build: {
    chunkSizeWarningLimit: 900,
    // Libraries in their own files: they change rarely, so phones keep them cached between app updates.
    rollupOptions: { output: { manualChunks(id) {
      if (!id.includes('node_modules')) return;
      if (/[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react';
      if (/[\\/](@neon|@supabase|@better-auth|better-auth|zod|jose|nanostores|@better-fetch)[\\/]/.test(id)) return 'auth';
    } } },
  } });
