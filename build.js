import fs from 'node:fs'
const read = (p) => fs.readFileSync(p, 'utf8')
const initial = { base: JSON.parse(read('records.json')), extra: [], at: 'studio', local: false }
const html = read('page.html')
  .replace('STUDY_ART', () => read('paper.svg'))
  .replace('STYLE_HERE', () => read('style.css'))
  .replace('SEED_HERE', () => JSON.stringify(initial))
  .replace('SCRIPT_HERE', () => read('app.js'))
import { seed } from './studio/seed.js'
const studio = read('studio/page.html')
  .replace('FONT_LICENSE', () => read('studio/Inter-LICENSE.txt'))
  .replace('CSS_HERE', () =>
    read('studio/style.css').replace(
      'INTER_DATA',
      fs.readFileSync('studio/inter.woff2').toString('base64'),
    ),
  )
  .replace('SEED_HERE', () => JSON.stringify(seed).replaceAll('<', '\\u003c'))
  .replace('JS_HERE', () =>
    ['senses', 'community', 'lens', 'identity', 'keys', 'main'].map((name) => read('studio/' + name + '.js')).join('\n'),
  )
fs.writeFileSync('IKIGAIR-04.html', studio.replace('"local":false', '"local":true'))
const js =
  'const studio=' +
  JSON.stringify(studio) +
  ';const starting=' +
  JSON.stringify(seed.history) +
  ';\n' +
  read('studio/api.js') +
  '\n' +
  read('studio/invitations.js') +
  '\n' +
  'const html=' +
  JSON.stringify(html) +
  ';\nconst initial=' +
  JSON.stringify(initial) +
  ';\n' +
  read('worker.js')
fs.mkdirSync('dist/server', { recursive: true })
fs.writeFileSync('dist/server/index.js', js)
fs.cpSync('.openai', 'dist/.openai', { recursive: true })
fs.cpSync('drizzle', 'dist/drizzle', { recursive: true })
fs.writeFileSync('Continuity-001.html', html.replace('"local":false', '"local":true'))
