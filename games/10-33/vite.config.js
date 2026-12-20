import { defineConfig } from 'vite'

export default defineConfig({
  server: { watch: { ignored: ['**/public/models/**'] } },
  build: {
    // Keep local artwork out of the distributable even when present locally.
    copyPublicDir: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\/build\/three\.core/ },
            { name: 'three-renderer', test: /three\/build\/three\.module/ },
            { name: 'three-addons', test: /three\/examples|three-mesh-bvh/ },
          ],
        },
      },
    },
  },
})
