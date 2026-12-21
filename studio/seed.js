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
