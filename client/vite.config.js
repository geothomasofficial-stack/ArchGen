import fs from 'node:fs';
import os from 'node:os';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Vite's Windows `net use` parser splits on spaces, corrupting mapped network drives whose UNC paths contain spaces.
if (os.platform() === 'win32') {
  const cwdReal = fs.realpathSync('.');
  const cwdNative = fs.realpathSync.native('.');
  if (cwdReal !== cwdNative && cwdReal[1] === ':') {
    fs.realpathSync.native = fs.realpathSync;
    const drivePrefix = cwdReal.slice(0, 2);
    const uncPrefix = cwdNative.slice(0, cwdNative.length - (cwdReal.length - 2));
    if (uncPrefix && cwdNative.toLowerCase().endsWith(cwdReal.slice(2).toLowerCase())) {
      const origAsyncRealpath = fs.promises.realpath.bind(fs.promises);
      fs.promises.realpath = async (p, options) => {
        const resolved = await origAsyncRealpath(p, options);
        if (typeof resolved === 'string' && resolved.toLowerCase().startsWith(uncPrefix.toLowerCase())) {
          return drivePrefix + resolved.slice(uncPrefix.length);
        }
        return resolved;
      };
    }
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/testSetup.js',
    testTimeout: 15000,
  },
});
