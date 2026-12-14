import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Document, NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { draco } from '@gltf-transform/functions'
import codec from 'draco3dgltf'
import { encodeToKTX2 } from 'ktx2-encoder'
import { mkdir, copyFile, writeFile } from 'node:fs/promises'

const dir = 'public/codecs'
await mkdir(dir, { recursive: true })
for (const name of [
  'basis/basis_transcoder.js',
  'basis/basis_transcoder.wasm',
  'draco/gltf/draco_decoder.wasm',
  'draco/gltf/draco_wasm_wrapper.js',
]) {
  await copyFile(`node_modules/three/examples/jsm/libs/${name}`, dir + '/' + name.split('/').pop())
}
// The fuselage points down +X. Bake the skylight and underside shading into COLOR_0.
const pieces = []
function part(g, x, y, z, c = 0.2, rz = 0) {
  g.rotateZ(rz).translate(x, y, z)
  const normal = g.attributes.normal,
    colors = []
  for (let j = 0; j < normal.count; j++) {
    const light = c * (0.37 + 0.5 * Math.max(0, normal.getY(j)) + 0.13 * normal.getZ(j))
    colors.push(light, light, light)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  pieces.push(g)
}
const ell = (x, y, z, a, b, c, k) => part(new T.SphereGeometry(1, 20, 10).scale(a, b, c), x, y, z, k)
const bar = (x, y, z, a, b, c, k, r) => part(new T.BoxGeometry(a, b, c), x, y, z, k, r)
part(new T.CylinderGeometry(0.39, 0.082, 3.5, 24), -0.45, 0, 0, 0.23, -Math.PI / 2)
ell(1.29, 0, 0, 0.45, 0.39, 0.39, 0.09)
ell(-0.08, 0.25, 0, 0.42, 0.21, 0.24, 0.04)
ell(-1.95, 0.2, 0, 0.48, 0.59, 0.044, 0.13)
ell(-1.94, 0, 0, 0.49, 0.055, 1.04)
for (const side of [-1, 1]) {
  for (let y of [-0.29, 0.77]) {
    bar(0.32 + y * 0.28, y, 0, 1.02, 0.078, 6.7, 0.12)
    ell(0.32 + y * 0.28, y, side * 3.34, 0.51, 0.04, 0.29, 0.12)
    bar(0.32 + y * 0.28, y + 0.005, side * 2.89, 1.022, 0.082, 0.19, 0.63)
  }
  for (let z of [0.47, 2.52]) for (let x of [0, 0.7]) bar(x, 0.23, side * z, 0.054, 1.12, 0.045, 0.06, -0.25)
  bar(0.43, -0.55, side * 0.4, 0.071, 0.89, 0.07, 0.07, -0.5)
  part(new T.CylinderGeometry(0.201, 0.201, 0.12, 16).rotateX(Math.PI / 2), 0.28, -0.91, side * 0.49, 0.035)
}
bar(1.74, 0, 0, 0.052, 2, 0.099, 0.055, 0.2)
const plane = mergeGeometries(pieces),
  doc = new Document(),
  buf = doc.createBuffer()
function acc(type, array) {
  return doc.createAccessor().setBuffer(buf).setType(type).setArray(array)
}
const prim = doc.createPrimitive().setIndices(acc('SCALAR', plane.index.array))
for (const [name, attr] of [
  ['POSITION', 'position'],
  ['COLOR_0', 'color'],
  ['NORMAL', 'normal'],
])
  prim.setAttribute(name, acc('VEC3', plane.attributes[attr].array))
doc
  .createScene()
  .addChild(doc.createNode('Zephyr').setMesh(doc.createMesh('Postal biplane').addPrimitive(prim)))
const io = new NodeIO()
  .registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({ 'draco3d.encoder': await codec.createEncoderModule() })
await doc.transform(draco())
await io.write('public/zephyr.glb', doc)

// Bake 12 x 32 window bays with spandrels, inset shadows and a scattered night shift.
let seed = 1927
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const width = 384,
  height = 1024,
  data = new Uint8Array(width * height * 4)
const windows = Array.from({ length: 384 }, () => (rnd() < 0.19 ? 150 + rnd() * 105 : 18 + rnd() * 50))
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const u = x % 32,
      v = y % 32
    let g = windows[(y >> 5) * 12 + (x >> 5)]
    if (u < 7 || u > 25 || v < 6 || v > 26) g = 170 + u * 0.7 - v * 0.34
    else if (u === 16 || v === 13) g *= 0.5
    if (u === 5 || v === 27) g = 235
    if (u === 6 || v === 5 || u === 26) g = 72
    g = Math.min(255, g + rnd() * 16)
    data.set([g, g, g, 255], (x + y * width) * 4)
  }
await writeFile(
  'public/faience.ktx2',
  await encodeToKTX2(data, {
    imageDecoder: async () => ({ data, width, height }),
    isUASTC: false,
    generateMipmap: true,
    enableDebug: false,
  }),
)
