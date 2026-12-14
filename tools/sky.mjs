import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
await mkdir('public', { recursive: true })
await mkdir('proof', { recursive: true })
let seed = 1927
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const W = 4096,
  H = 1024,
  pixels = Buffer.alloc(W * H)
const noise = Float32Array.from({ length: 256 * 256 }, rand)
function at(x, y, n) {
  return noise[((x % n) & 255) + 256 * (y & 255)]
}
function mix(a, b, t) {
  return a + t * t * (3 - 2 * t) * (b - a)
}
function cloud(u, v) {
  let f = 0
  for (let i = 0, n = 16; i < 8; i++, n *= 2) {
    const x = u * n,
      y = v * n * 0.56,
      a = x | 0,
      b = y | 0
    f +=
      (mix(
        mix(at(a, b, n), at(a + 1, b, n), x - a),
        mix(at(a, b + 1, n), at(a + 1, b + 1, n), x - a),
        y - b,
      ) -
        0.5) *
      0.61 ** i
  }
  return f
}
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    const u = i / W,
      v = j / H
    const plume = cloud(u, v + 0.07 * cloud(u, v))
    const light = Math.exp(-(((u - 0.525) * 12) ** 2 + ((v - 0.735) * 3.1) ** 2))
    const value = 48 + 120 * v + 116 * light + plume * (52 + 165 * v) + (rand() - 0.5) * 8
    pixels[j * W + i] = Math.max(21, Math.min(252, value))
  }
const sky = sharp(pixels, { raw: { width: W, height: H, channels: 1 } }).greyscale()
await sky.clone().webp({ quality: 92 }).toFile('public/clouds.webp')

// Value study for blocking the camera and keeping the skyline legible behind the type.
let s = '<svg width="1280" height="720" xmlns="http://www.w3.org/2000/svg">'
function rect(x, y, w, h, c) {
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
}
function tower(x, y, w, c) {
  rect(x - w / 2, y, w, 730 - y, c)
  rect(x - w * 0.3, y - 24, w * 0.6, 30, c)
  for (let i = -0.4; i < 0.49; i += 0.1) rect(x + w * i, y, 2, 720 - y, '#ffffff32')
}
for (const c of ['#888', '#555', '#222'])
  for (let i = 0; i < 15; i++) tower(rand() * 1280, 150 + rand() * 330, 25 + rand() * 100, c)
for (let i = 0; i < 6; i++) tower(670, 115 + 52 * i, 68 + i * 32, '#282828')
for (const x of [30, 1220]) tower(x, 32, 168, '#181818')
s +=
  '<path d="M0 380L870 590L1280 356M0 680L1280 430" stroke="#111" stroke-width="28" fill="none"/><path d="M0 700H1280V430H0Z" fill="#0008"/>'
s +=
  '<g fill="#e9c995" font-family="sans-serif" style="letter-spacing:4px"><text x="54" y="58" font-size="23">METROPOLIS</text><text x="1000" y="58">SOUND　　SCENES</text><text x="55" y="488">CHAPTER 01</text><text x="50" y="563" font-family="serif" font-size="74" fill="#fff">UPPER CITY</text><text x="55" y="603" font-family="serif">The New Tower of Babel</text><path stroke="#e9c995" d="M55 663H660"/><text x="875" y="670">ORBIT　 WALK　 CINEMATIC</text></g></svg>'
const study = await sharp('public/clouds.webp')
  .extract({ left: 1408, top: 303, width: 1280, height: 720 })
  .png()
  .toBuffer()
await sharp(study)
  .composite([{ input: Buffer.from(s) }])
  .resize(1280)
  .png()
  .toFile('proof/study.png')
