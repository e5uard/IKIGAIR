import fs from 'node:fs'
const records = JSON.parse(fs.readFileSync('records.json', 'utf8'))
const image = 'data:image/jpeg;base64,' + fs.readFileSync('studio/book.jpg').toString('base64')
const pin = (id, name, text, x, y) => ({ id, name, text, x, y, author: 'Studio' })
const book = {
  id: 'shell',
  type: 'image',
  src: 'book',
  name: 'img_2094.jpg',
  author: 'Studio · generated from your reference',
  notes: [
    pin('alloy', 'shell material', 'aluminum was picked as the outer shell material because…', 27, 32),
    pin('finish', 'surface finish', 'How would the red finish wear along the edge?', 87, 12),
    pin('grain', 'wood grain', 'What should the hand feel where wood meets metal?', 52, 76),
  ],
}
const ch = (id, name, items) => ({ id, name, items })
const txt = (id, name, text) => ({ id, type: 'text', name, text, notes: [], author: 'Studio' })
const project = (id, title, sections) => ({ id, title, sections })
const tone = Buffer.alloc(44 + 2 * 24000)
tone.write('RIFF')
tone.writeUInt32LE(tone.length - 8, 4)
tone.write('WAVEfmt ', 8)
tone.writeUInt32LE(16, 16)
tone.writeUInt16LE(1, 20)
tone.writeUInt16LE(1, 22)
tone.writeUInt32LE(16000, 24)
tone.writeUInt32LE(32000, 28)
tone.writeUInt16LE(2, 32)
tone.writeUInt16LE(16, 34)
tone.write('data', 36)
tone.writeUInt32LE(tone.length - 44, 40)
for (let i = 0; i < 24000; i++) {
  const t = i / 16000
  tone.writeInt16LE(
    Math.round(
      10000 *
        (1 - Math.exp(-t * 600)) *
        [350, 866, 1394, 2290].reduce(
          (a, f, j) => a + (Math.exp(-(4 + j) * t) * Math.sin(2 * Math.PI * f * t)) / (1 + j),
          0,
        ),
    ),
    44 + i * 2,
  )
}
const resonance = ch('resonance', 'Resonance', [
  {
    id: 'tone',
    type: 'audio',
    name: 'resonance.wav',
    author: 'Studio · synthesized sound study',
    src: 'tone',
    notes: [
      {
        id: 'decay',
        name: 'decay',
        text: 'A synthesized sketch of a short metallic ring. How quickly should the sound disappear?',
        time: 0.18,
        author: 'Studio',
      },
    ],
  },
])
const section = ch('material', 'Material', [book])
const make = (id, parent, label, sections) => ({
  id,
  parent,
  label,
  branch: 'main',
  author: 'Studio',
  project: project('book', 'book computer', sections),
})
const old = records.map((r) => ({
  ...txt(r.id, r.title, r.text + '\n\n' + r.why),
  author: r.author,
  from: r.parent ? { item: r.parent } : undefined,
}))
const env = project('environment', 'continuity', [
  ch('vision', 'Origin', old.slice(0, 2)),
  ch('study', 'A way in', [
    {
      id: 'fold',
      type: 'image',
      src: 'paper',
      name: 'study_01.png',
      author: 'Studio',
      notes: [
        pin('intent', 'intention', 'Keep the journey with the work.', 18, 50),
        pin('form', 'form', 'A detail can be the entrance to a story.', 50, 50),
      ],
    },
    ...old.slice(2, 6),
  ]),
  ch('shared', 'The shared edition', old.slice(6)),
  ch('hands', 'Material studies', [
    txt(
      'v2',
      'The undertaking is the interface',
      '“where I can place, arrange, annotate and continue from anything???”',
    ),
    { ...book, id: 'reference', from: { item: 'v2' } },
  ]),
])
export const seed = {
  local: false,
  at: 'b3',
  assets: {
    book: image,
    tone: 'data:audio/wav;base64,' + tone.toString('base64'),
    paper: 'data:image/png;base64,' + fs.readFileSync('studio/study.png').toString('base64'),
  },
  history: [
    make('b1', '', 'Resonance', [resonance]),
    make('b2', 'b1', 'Place the shell', [
      resonance,
      ch('material', 'Material', [{ ...book, notes: [] }]),
    ]),
    make('b3', 'b2', 'Three points on the material', [resonance, section]),
    {
      id: 'e1',
      parent: '',
      branch: 'main',
      label: 'Making the environment',
      author: 'Studio',
      project: env,
    },
  ],
}

// An illustrative network. Older checkpoints retain their original contents.
function example(id, kind, title, purpose, rules = '') {
  return {
    id,
    parent: '',
    branch: 'main',
    author: 'Studio',
    label: 'Example identity',
    project: { ...project(id, title, [ch('material', 'Material', [])]), kind, purpose, rules },
  }
}
const link = (to, role) => ({ id: to, to, role, version: to })
const record = (id, kind, name, text, point) => ({
  ...txt(id, name, text),
  kind,
  from: { item: 'shell', note: point, version: 'b3' },
})
const assembly = make('b4', 'b3', 'Connect the design to its purpose', [
  resonance,
  section,
  ch('record', 'Journal', [
    record(
      'metal',
      'Decision',
      'Use an aluminium shell',
      'A thin rigid cover could protect the pages without adding a frame. Revisit this choice if the edges dent in a drop test.',
      'alloy',
    ),
    record(
      'wear',
      'Test',
      'Check the finish at the corners',
      'Rub a coated sample against canvas and inspect the edges in daylight. Compare it with bare aluminium.',
      'finish',
    ),
    record(
      'seam',
      'Question',
      'Can the seam guide the hand?',
      'Could someone find the opening by touch alone, without a latch or a printed instruction?',
      'grain',
    ),
  ]),
])
Object.assign(assembly.project, {
  title: 'Book computer',
  kind: 'Undertaking',
  status: 'In progress',
  purpose:
    'A quiet computer that opens like a book. An exploration of touch, material and the rituals of reading.',
  rules: 'Readers and makers review a physical sample together before committing to a finish.',
  links: [
    link('common', 'Part of'),
    link('atelier', 'Made at'),
    link('mira', 'Industrial design'),
    link('noa', 'Materials'),
    link('eli', 'Reader'),
  ],
})
const ikigair = {
  ...seed.history.at(-1),
  id: 'e2',
  parent: 'e1',
  label: 'Define the undertaking',
  project: {
    ...env,
    title: 'IKIGAIR',
    purpose: 'Keep the reasons behind creative work within reach of the people who will continue it.',
    links: [link('common', 'Part of')],
    rules: 'Try a change on a branch. Keep the objection and the resulting test beside the proposal.',
  },
}
seed.history.push(
  example(
    'common',
    'Organism',
    'Common Practice',
    'A shared practice for people making tools for thought.',
    'Each undertaking chooses its own process. Bring changes to shared resources to an open review.',
  ),
  example(
    'atelier',
    'Place',
    'Porto workshop',
    'A shared space for studying finishes, building models and testing how they feel in the hand.',
  ),
  example('mira', 'Person', 'Mira Costa', 'I design objects that people use every day.'),
  example('noa', 'Person', 'Noa Ellis', 'I work with wood, metal and surface treatments.'),
  example('eli', 'Person', 'Eli Park', 'I read on the train and test prototypes on the way home.'),
  assembly,
  ikigair,
)
seed.at = 'b4'
