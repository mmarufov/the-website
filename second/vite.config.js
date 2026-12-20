import { defineConfig } from 'vite'
import { chapters, href } from './src/story.js'
export default defineConfig({
  appType: 'mpa',
  build: {
    rolldownOptions: {
      input: [
        ...chapters.map((_, i) => '.' + href(i) + 'index.html'),
        'logbook/index.html',
        'echo/index.html',
      ],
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
