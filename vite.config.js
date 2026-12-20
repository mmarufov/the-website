import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { watch: { ignored: ['**/.context/**'] } },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'geometry', test: /three\.core\.js/ },
            { name: 'renderer', test: /three\.module\.js/ },
          ],
        },
      },
    },
  },
})
