import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

// https://vite.dev/config/
export default defineConfig({
    plugins: [react()],
    build: {
        // three.js is about 540 kB on its own. It is already split into a
        // file of its own that loads only when the 3D pack is shown.
        chunkSizeWarningLimit: 600
    }
})
