import { readFile, writeFile } from 'node:fs/promises'

const license = (name) => readFile(`node_modules/${name}/LICENSE`, 'utf8')
const parts = []
for (const name of ['three', 'lucide', '@fontsource/cinzel', '@fontsource/cormorant-garamond']) {
  parts.push(name, await license(name))
}
const notices = await readFile('node_modules/ktx2-encoder/THIRD_PARTY_NOTICES.md', 'utf8')
parts.push(
  'Draco decoder — Copyright The Draco Authors',
  notices.split('```')[1],
  (await license('playwright')).split('APPENDIX:')[0],
)
await writeFile(
  'public/NOTICE.txt',
  parts
    .join('\n\n')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .trimEnd() + '\n',
)
