import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { PI, sin, cos } = Math
const TAU = 2 * PI
const sides = [-1, 1]

function randomSequence(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

function cable(w, a, b, drop, thickness) {
  let last = a
  for (let i = 1; i <= 16; i++) {
    const u = i / 16
    const next = a.map((n, k) => n + (b[k] - n) * u)
    next[1] -= drop * 4 * u * (1 - u)
    w.rod(last, next, thickness, 32)
    last = next
  }
}

// Shared, intermittently restruck discharge paths. Endpoints stay on the electrodes.
function discharge(w, paths, center) {
  const random = randomSequence(117)
  const steps = 32
  const geometry = new THREE.BufferGeometry()
  const points = new THREE.BufferAttribute(new Float32Array(paths.length * steps * 6), 3)
  geometry.setAttribute('position', points)
  const arc = new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({
      color: new THREE.Color(6, 6, 6),
      transparent: true,
      blending: THREE.AdditiveBlending,
    }),
  )
  arc.frustumCulled = false
  const light = new THREE.PointLight(0xffffff, 30, 11)
  light.position.set(...center)
  w.scene.add(arc, light)
  let last = -1
  w.tick((t) => {
    const frame = Math.floor(t * 19)
    if (frame === last) return
    last = frame
    arc.visible = sin(t * 5) + random() > -0.1
    light.intensity = arc.visible ? 32 + random() * 46 : 4
    if (!arc.visible) return
    let index = 0
    for (const [a, b] of paths) {
      let previous = a
      for (let i = 1; i <= steps; i++) {
        const u = i / steps
        const next = a.map(
          (v, k) =>
            v + u * (b[k] - v) + sin(u * PI) * (0.26 * sin(12 * u + k + frame) + (random() - 0.5) * 0.48),
        )
        points.setXYZ(index++, ...previous)
        points.setXYZ(index++, ...next)
        previous = next
      }
    }
    points.needsUpdate = true
  })
}

function city(w, random) {
  // Three tiers of setbacks and ribbon windows frame a narrow street canyon.
  function tower(x, z, width, h) {
    w.box(x, h / 2, z, width, h, 8, 61)
    for (let j = 0; j < 3; j++) {
      w.box(x, h + 1 + j * 2, z, width * (0.88 - j * 0.2), 2, 7 - j, 89)
      w.box(x, h + j * 2, z, width * (1.04 - j * 0.2), 0.22, 8.3 - j, 154)
    }
    w.cyl(x, h + 8, z, 0.04, 0.22, 6, 136, 8)
    const bays = Math.round(width / 1.4)
    for (let i = 0; i <= bays; i++) {
      const xp = x + width * (i / bays - 0.5)
      w.box(xp, h / 2, z + 4, 0.26, h, 0.65, 148)
      if (!i) continue
      const mid = xp - width / (2 * bays)
      w.box(mid, h / 2, z + 4.02, 1, h, 0.06, 27)
      for (let y = 2; y < h; y += 1.5) {
        const r = random()
        w.box(mid, y, z + 4.1, 0.79, 0.85, 0.1, r < 0.19 ? 284 : r < 0.55 ? 163 : 74)
      }
    }
    for (const s of sides) {
      for (let j = -3; j <= 3; j += 1.5) {
        w.box(x + (s * width) / 2, h / 2, z + j, 0.45, h, 0.28, 142)
      }
    }
  }
  for (let i = -3; i <= 3; i++) tower(i * 10, -29 + random() * 4, 9.7, 18 + random() * 19)
  for (const s of sides) {
    tower(s * 10, -14, 8.6, s === 1 ? 21 : 29)
    tower(s * 17, -5, 9, 25)
    tower(s * 21, 6, 9, 36)
    for (let j = 0; j < 3; j++) {
      cable(w, [s * 17, 14 + j, 4], [s * 3.4, 10.6, -3], 3 + j * 0.3, 0.035)
    }
  }
}

function converter(w) {
  const x = 7.9,
    z = 1.35
  const tips = []
  w.cyl(x, 0.24, z, 3.28, 3.5, 0.48, 59, 16)
  for (const s of sides) {
    const cx = x + s * 2.42
    w.cyl(cx, 0.83, z, 0.56, 0.76, 0.8, 134)
    w.cyl(cx, 3.1, z, 0.29, 0.36, 4.1, 38)
    for (let i = 0; i < 15; i++) {
      w.cyl(cx, 1.28 + i * 0.24, z, 0.5, 0.44, 0.12, i % 4 ? 175 : 242, 20)
    }
    w.ball(cx, 5, z, 0.58, 0.29, 0.58, 216)
    tips.push([cx, 5.13, z])
    w.glow(cx, 5.13, z + 0.4, 1.8, 0.5)
    cable(w, [cx, 1, z], [3.75, 4.85, -0.1], 1.45, 0.09)
  }
  w.cyl(x, 1.32, z, 0.46, 1.1, 1.8, 95)
  w.cyl(x, 3.24, z, 0.045, 0.1, 2.5, 324, 12)
  w.ball(x, 4.5, z, 0.16, 0.16, 0.16, 390)
  for (let i = 0; i < 7; i++) {
    const r = 1.23 - Math.abs(i - 3) * 0.19
    w.ring(x, 1.52 + i * 0.38, z, r, 0.07, 176, PI / 2)
    w.ring(x, 1.62 + i * 0.38, z, r, 0.023, 365, PI / 2)
  }
  discharge(w, [[tips[0], tips[1]], ...tips.map((p) => [p, [x, 4.5, z]])], [x, 4.8, z])
  w.glow(x, 4.4, z, 4.6, 0.36)
}

export function house(w) {
  const random = randomSequence(1927)
  city(w, random)
  w.box(0, -0.3, 0, 90, 0.5, 90, 47)
  for (let j = -6; j < 28; j++) {
    for (let i = -11; i <= 11; i++) {
      w.box((i + (j % 2) / 2) * 1.6, -0.065, j * 0.82, 1.56, 0.13, 0.78, 55 + 12 * Math.floor(4 * random()))
    }
  }

  // An overhanging half-timbered storey, with the ridge pitched off-axis.
  w.box(0, 3, -4, 9.4, 6, 8, 88)
  for (let i = 0; i < 13; i++) {
    for (let j = 0; j < 10; j++) {
      const x = (j - 4.5) * 0.95 + (i % 2 ? 0.17 : -0.17)
      w.box(x, i * 0.45 + 0.24, 0, 0.93, 0.43, 0.19, 95 + 15 * Math.floor(random() * 5))
    }
  }
  const peak = [0.82, 13.1]
  for (let i = 0; i < 36; i++) {
    const u = i / 36
    w.box(peak[0] * u, 5.85 + (peak[1] - 5.85) * u, -3.74, (1 - u) * 10.12, 0.22, 8.5, 164)
  }
  for (const s of sides) {
    const edge = s * 5.53
    const pitch = Math.atan2(peak[1] - 5.4, peak[0] - edge)
    const span = Math.hypot(peak[0] - edge, peak[1] - 5.4)
    const roof = (u, depth, lift = 0) => [
      edge + u * (peak[0] - edge) + s * lift * sin(pitch),
      5.4 + u * (peak[1] - 5.4) - s * lift * cos(pitch),
      depth,
    ]
    w.box(...roof(0.5, -3.8), span, 0.32, 9.6, 42, pitch)
    for (let i = 0; i < 23; i++) {
      w.box(
        ...roof((i + 0.5) / 23, -3.8, 0.22),
        span / 23,
        0.14,
        9.55,
        48 + Math.floor(random() * 4) * 9,
        pitch + s * 0.12,
      )
    }
    for (let i = 0; i < 9; i++) w.rod(roof(0, -i, 0.3), roof(1, -i, 0.3), 0.044, 88)
    w.box(...roof(0.5, 1.03), span + 0.65, 0.39, 0.44, 39, pitch)
    w.box(...roof(0.5, 1.28, 0.075), span + 0.74, 0.076, 0.09, 184, pitch)
    w.box(s * 4.5, 3, 0.18, 0.37, 6, 0.49, 43)
    w.box(s * 2.29, 2.9, 0.14, 0.27, 5.8, 0.46, 57)
    w.rod([s * 4.45, 5.91, 0.65], [s * 1.38, 8.18, 0.65], 0.15, 49)
    w.rod([s * 1.94, 5.91, 0.62], [s * 0.9 + 0.5, 10.64, 0.62], 0.13, 46)
    for (let k = 0; k < 4; k++) {
      w.box(s * 4.72, 2.9, -1 - k * 2, 0.34, 5.8, 0.27, 47)
    }
    // Leaded lancets and projecting sills.
    const x = s * 3.38
    w.box(x, 3.25, 0.15, 1.44, 2.6, 0.32, 32)
    for (let i = -1; i <= 1; i++) {
      w.box(x + i * 0.38, 3.25, 0.33, 0.3, 2.28, 0.05, s === 1 ? 269 : 146)
    }
    for (let i = -2; i <= 2; i++) w.box(x, 3.25 + i * 0.43, 0.38, 1.26, 0.056, 0.09, 37)
    w.box(x, 1.9, 0.28, 1.81, 0.21, 0.69, 86)
    w.box(x, 4.63, 0.28, 1.68, 0.13, 0.59, 73)
  }
  w.box(0, 5.8, 0.38, 10.55, 0.45, 0.84, 48)
  w.box(0.28, 8.23, 0.59, 6.62, 0.21, 0.28, 46)
  w.rod([0.45, 10.7, 0.59], [...peak, 0.59], 0.11, 49)
  for (let i = -3; i <= 3; i++) {
    w.box(0.15 + i, 7, 0.6, 0.15, 2.35, 0.27, 51)
    if (i === 3) continue
    w.box(0.65 + i, 7.14, 0.53, 0.66, 1.42, 0.15, 39)
    w.box(0.65 + i, 7.14, 0.615, 0.47, 1.21, 0.04, i < 0 ? 139 : 278)
    w.box(0.65 + i, 7.32, 0.66, 0.53, 0.08, 0.07, 37)
  }
  w.ball(0.45, 9.68, 0.54, 1.14, 1.14, 0.09, 303)
  w.ring(0.45, 9.68, 0.66, 1.11, 0.16, 40)
  w.ring(0.45, 9.68, 0.69, 0.54, 0.06, 34)
  for (let j = 0; j < 6; j++) w.box(0.45, 9.68, 0.7, 0.075, 2.14, 0.08, 38, (j * PI) / 6)
  w.glow(0.45, 9.68, 0.85, 3.4, 0.24)
  for (const s of sides) {
    const x = s * 3.4,
      h = s > 0 ? 11 : 12.4
    w.box(x, h / 2, -3, 1.07, h, 1.24, 97)
    for (let j = 0; j < 3; j++) w.box(x, h - j * 0.4, -3, 1.32, 0.2, 1.52, 57)
    for (const d of sides) w.cyl(x + d * 0.29, h + 0.47, -3, 0.24, 0.21, 1, 130, 10)
  }

  // Recessed planked door under a voussoir arch.
  for (let i = 0; i < 4; i++) w.box(0, i * 0.13, 0.82, 4.85 - i * 0.35, 0.18, 3.25 - i * 0.53, 96)
  w.box(0, 1.84, 0.25, 3.32, 2.72, 0.29, 22)
  w.ball(0, 3.17, 0.23, 1.68, 1.68, 0.15, 22)
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.234
    const height = 2.68 + Math.sqrt(2.32 - x * x)
    w.box(x, 0.48 + height / 2, 0.39, 0.218, height, 0.07, i % 2 ? 42 : 48)
  }
  for (const s of sides) {
    for (let i = 0; i < 6; i++) w.box(s * 1.85, 0.705 + 0.45 * i, 0.36, 0.49, 0.421, 0.68, i % 2 ? 114 : 145)
    w.box(s * 1.85, 3.19, 0.39, 0.69, 0.19, 0.77, 89)
  }
  for (let i = 0; i < 17; i++) {
    const a = (PI * (i + 0.5)) / 17
    w.box(1.85 * cos(a), 3.17 + 1.85 * sin(a), 0.36, i === 8 ? 0.8 : 0.51, 0.302, 0.68, i % 2 ? 120 : 154, a)
  }
  w.ring(0, 2.92, 0.49, 1.27, 0.043, 190)
  const vertex = (i) => [1.17 * sin((i * TAU) / 5), 2.92 + 1.17 * cos((i * TAU) / 5), 0.54]
  for (let i = 0; i < 5; i++) w.rod(vertex(i), vertex(i + 2), 0.044, 322)
  for (let j = 0; j < 2; j++) w.box(0, 0.85 + j * 0.42, 0.51, 3, 0.12, 0.08, 115)
  w.ring(1.17, 1.62, 0.58, 0.15, 0.04, 193)
  w.glow(0, 2.9, 0.72, 4.35, 0.19)
  converter(w)
  w.hot([0, 3, 0.7], 'The seal', 'A five-pointed star bars the only door. The city has grown around it.')
  w.hot(
    [0.45, 9.7, 0.88],
    'Rotwang’s house',
    'Under the slates, the oldest window in the district burns all night.',
  )
  w.hot([7.9, 4.5, 1.5], 'The converter', 'Two coils draw a thread of lightning out of the city grid.')
  return {
    eye: [5, 3.5, 21.6],
    target: [-1, 5.7, -0.5],
    walk: [0, 1.7, 8],
    extent: 18,
    fog: 0.02,
    sky: false,
  }
}

// Elliptical cross sections [height, width radius, depth radius, forward, lateral].
// Displacing the centreline gives the plates their tapered, swept profiles.
function shell(rows, segments = 32) {
  const vertices = [],
    triangles = []
  rows.forEach(([y, width, depth, z = 0, x = 0], row) => {
    for (let i = 0; i < segments; i++) {
      const a = (i * TAU) / segments
      vertices.push(x + width * sin(a), y, z + depth * cos(a))
      if (!row) continue
      const v = (row - 1) * segments + i
      const next = (row - 1) * segments + ((i + 1) % segments)
      triangles.push(v, next, v + segments, next, next + segments, v + segments)
    }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(triangles)
  geometry.computeVertexNormals()
  return geometry
}

// Bake each rigid assembly once: the hundreds of individual pieces move as
// one mesh per joint, with a separate pass only for luminous inlays.
function metalwork(scene) {
  const chrome = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.22,
    metalness: 0.84,
    envMap: scene.environment ?? null,
    envMapIntensity: 0.52,
  })
  const light = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3) })
  const assemblies = new Map()
  function joint(parent, x, y, z) {
    const group = new THREE.Group()
    group.position.set(x, y, z)
    parent.add(group)
    assemblies.set(group, [[], []])
    return group
  }
  function add(group, geometry, shade) {
    geometry.deleteAttribute('uv')
    const emissive = shade > 255
    if (!emissive) {
      const color = new Float32Array(geometry.attributes.position.count * 3)
      const v = shade / 255
      color.fill(new THREE.Color().setRGB(v, v, v, THREE.SRGBColorSpace).r)
      geometry.setAttribute('color', new THREE.BufferAttribute(color, 3))
    }
    assemblies.get(group)[+emissive].push(geometry)
  }
  function oval(group, shade, x, y, z, a, b, c, tilt = 0) {
    add(group, new THREE.SphereGeometry(1, 20, 14).scale(a, b, c).rotateZ(tilt).translate(x, y, z), shade)
  }
  function hoop(group, shade, x, y, z, radius, tube, rx = 0, ry = 0) {
    add(group, new THREE.TorusGeometry(radius, tube, 7, 40).rotateX(rx).rotateY(ry).translate(x, y, z), shade)
  }
  function trim(group, shade, radius, path) {
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)))
    add(group, new THREE.TubeGeometry(curve, path.length * 3, radius, 6), shade)
  }
  function finish() {
    for (const [group, batches] of assemblies) {
      batches.forEach((pieces, index) => {
        if (!pieces.length) return
        group.add(new THREE.Mesh(mergeGeometries(pieces), index ? light : chrome))
      })
    }
    assemblies.clear()
  }
  return { root: joint(scene, 0, 4.53, 0), joint, add, oval, hoop, trim, finish }
}

function mask(m, head) {
  const { oval, hoop, trim, add, joint } = m
  const fans = []
  oval(head, 74, 0, 0.07, -0.08, 0.55, 0.66, 0.53)
  add(
    head,
    shell(
      [
        [-0.61, 0.012, 0.01, 0.29],
        [-0.59, 0.135, 0.13, 0.27],
        [-0.5, 0.225, 0.225, 0.21],
        [-0.3, 0.355, 0.335, 0.145],
        [-0.12, 0.46, 0.4, 0.094],
        [0.01, 0.455, 0.386, 0.092],
        [0.17, 0.475, 0.426, 0.081],
        [0.31, 0.465, 0.406, 0.065],
        [0.48, 0.31, 0.32, 0.061],
        [0.58, 0.014, 0.013, 0.056],
      ],
      48,
    ),
    247,
  )
  add(
    head,
    shell(
      [
        [-0.226, 0.01, 0.02, 0.476],
        [-0.193, 0.098, 0.069, 0.502],
        [-0.15, 0.068, 0.084, 0.534],
        [0.07, 0.048, 0.044, 0.483],
        [0.17, 0.075, 0.048, 0.452],
      ],
      8,
    ),
    235,
  )
  oval(head, 79, 0, -0.357, 0.459, 0.138, 0.039, 0.042)
  trim(head, 19, 0.011, [
    [-0.154, -0.31, 0.447],
    [0, -0.337, 0.503],
    [0.154, -0.31, 0.447],
  ])
  for (const s of sides) {
    const line = (shade, r, points) =>
      trim(
        head,
        shade,
        r,
        points.map(([x, y, z]) => [x * s, y, z]),
      )
    oval(head, 92, 0.065 * s, -0.31, 0.47, 0.086, 0.024, 0.031, s * 0.065)
    line(37, 0.041, [
      [0.09, 0.011, 0.466],
      [0.219, 0.036, 0.432],
      [0.35, 0.082, 0.35],
      [0.44, 0.16, 0.208],
    ])
    line(330, 0.012, [
      [0.114, 0.014, 0.503],
      [0.2, 0.028, 0.484],
      [0.33, 0.07, 0.4],
    ])
    line(120, 0.024, [
      [0.052, 0.093, 0.503],
      [0.22, 0.159, 0.467],
      [0.41, 0.19, 0.299],
    ])
    line(64, 0.013, [
      [0.42, 0.004, 0.257],
      [0.34, -0.189, 0.35],
      [0.29, -0.33, 0.316],
      [0.136, -0.56, 0.367],
    ])
    line(238, 0.037, [
      [0.013, 0.188, 0.518],
      [0.22, 0.307, 0.443],
      [0.47, 0.35, 0.24],
      [0.54, 0.13, -0.03],
    ])
    oval(head, 195, s * 0.508, -0.05, -0.055, 0.096, 0.23, 0.224)
    hoop(head, 245, s * 0.586, -0.05, -0.055, 0.144, 0.022, 0, PI / 2)
    oval(head, 30, s * 0.6, -0.05, -0.055, 0.036, 0.117, 0.117)
    const fan = joint(head, s * 0.47, 0, -0.16)
    fans.push({ fan, s })
    for (let i = 0; i < 5; i++) {
      const length = 0.94 - i * 0.106
      add(
        fan,
        shell(
          [
            [0, 0.055, 0.04],
            [length * 0.74, 0.081, 0.045],
            [length, 0.003, 0.003],
          ],
          6,
        )
          .rotateZ(-s * (0.04 + i * 0.195))
          .translate(0, 0, -0.031 * i),
        i % 2 ? 138 : 240,
      )
    }
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.093
    trim(head, i === 0 ? 245 : 167, i === 0 ? 0.059 : 0.032, [
      [x, 0.25 + Math.abs(x) * 0.6, 0.463 - x * x],
      [x, 0.57, 0.34 - x * x],
      [x, 0.749 - x * x, -0.06],
      [x, 0.54, -0.464],
      [x, 0, -0.587],
    ])
  }
  oval(head, 300, 0, 0.335, 0.508, 0.027, 0.064, 0.017)
  return fans
}

function arm(m, chest, s) {
  const { joint, add, oval, hoop, trim } = m
  const shoulder = joint(chest, s * 0.905, 1.35, 0)
  const elbow = joint(shoulder, 0, -1.27, 0)
  const hand = joint(elbow, 0, -1.19, 0)
  oval(shoulder, 55, 0, 0, 0, 0.29, 0.29, 0.29)
  hoop(shoulder, 237, 0, 0, 0.166, 0.222, 0.036)
  add(
    shoulder,
    shell([
      [-1.18, 0.123, 0.123],
      [-1.08, 0.153, 0.16],
      [-0.66, 0.182, 0.21],
      [-0.41, 0.22, 0.23],
      [-0.23, 0.199, 0.199],
      [-0.14, 0.111, 0.111],
    ]),
    218,
  )
  for (let i = 0; i < 3; i++) {
    hoop(shoulder, 86, 0, -0.36 - i * 0.078, 0, 0.221, 0.021, PI / 2)
  }
  oval(elbow, 56, 0, 0, 0, 0.179, 0.181, 0.18)
  for (const k of sides) hoop(elbow, 206, k * 0.139, 0, 0, 0.104, 0.027, 0, PI / 2)
  add(
    elbow,
    shell([
      [-1.11, 0.095, 0.093],
      [-0.95, 0.112, 0.121],
      [-0.49, 0.173, 0.202],
      [-0.26, 0.194, 0.216],
      [-0.12, 0.141, 0.148],
    ]),
    241,
  )
  trim(elbow, 63, 0.023, [
    [0, -1.08, 0.092],
    [0.04 * s, -0.63, 0.176],
    [0, -0.25, 0.215],
    [0, -0.13, 0.154],
  ])
  for (let i = 0; i < 3; i++) hoop(elbow, 155, 0, -1.09 + 0.061 * i, 0, 0.115, 0.019, PI / 2)
  oval(hand, 61, 0, 0, 0, 0.108, 0.115, 0.113)
  oval(hand, 226, 0, -0.207, 0, 0.168, 0.223, 0.091)
  const digits = joint(hand, 0, -0.344, 0)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.072 * s
    const l = [0.324, 0.365, 0.35, 0.279][i]
    oval(digits, 60, x, 0, 0, 0.04, 0.04, 0.044)
    oval(digits, 240, x * 1.15, -l * 0.26, 0, 0.03, l * 0.27, 0.034, x)
    oval(digits, 54, x * 1.32, -l * 0.51, 0, 0.032, 0.033, 0.034)
    oval(digits, 215, x * 1.45, -l * 0.76, 0.021, 0.027, l * 0.265, 0.028, x)
  }
  oval(hand, 204, -s * 0.156, -0.224, 0.041, 0.049, 0.144, 0.049, -s * 0.48)
  oval(hand, 231, -s * 0.234, -0.39, 0.066, 0.038, 0.098, 0.039, -s * 0.17)
  return { shoulder, elbow, hand, digits, s }
}

function leg(m, root, s) {
  const { joint, add, oval, hoop, trim } = m
  const hip = joint(root, s * 0.365, 0, 0)
  const knee = joint(hip, 0, -1.77, 0)
  const foot = joint(knee, 0, -1.79, 0)
  oval(hip, 56, 0, 0, 0, 0.325, 0.329, 0.323)
  add(
    hip,
    shell([
      [-1.59, 0.193, 0.19],
      [-1.44, 0.221, 0.224],
      [-1.13, 0.266, 0.299],
      [-0.74, 0.323, 0.353],
      [-0.409, 0.34, 0.369],
      [-0.21, 0.298, 0.279],
      [-0.115, 0.201, 0.217],
    ]),
    226,
  )
  trim(hip, 73, 0.03, [
    [s * 0.077, -1.575, 0.182],
    [s * 0.19, -0.96, 0.251],
    [s * 0.15, -0.422, 0.337],
    [s * 0.05, -0.206, 0.283],
  ])
  for (let i = 0; i < 3; i++)
    hoop(hip, i % 2 ? 203 : 77, 0, -1.52 + i * 0.056, 0, 0.214 + i * 0.008, 0.021, PI / 2)
  oval(knee, 49, 0, 0, 0, 0.229, 0.236, 0.222)
  oval(knee, 234, 0, 0.024, 0.169, 0.192, 0.224, 0.091)
  hoop(knee, 193, s * 0.204, 0, 0, 0.116, 0.024, 0, PI / 2)
  add(
    knee,
    shell([
      [-1.73, 0.12, 0.131],
      [-1.52, 0.141, 0.155],
      [-1.05, 0.18, 0.215, -0.034],
      [-0.58, 0.252, 0.301, -0.069],
      [-0.31, 0.236, 0.254, -0.026],
      [-0.14, 0.165, 0.18],
    ]),
    205,
  )
  for (const k of sides) {
    trim(knee, 245, 0.025, [
      [0, -1.64, 0.142],
      [k * 0.091, -0.81, 0.193],
      [k * 0.17, -0.324, 0.161],
    ])
  }
  oval(foot, 70, 0, 0, 0, 0.144, 0.147, 0.144)
  add(
    foot,
    shell([
      [-0.34, 0.188, 0.398, 0.232],
      [-0.289, 0.202, 0.451, 0.244],
      [-0.207, 0.198, 0.418, 0.211],
      [-0.106, 0.151, 0.253, 0.052],
      [-0.061, 0.12, 0.124],
    ]),
    195,
  )
  return { hip, knee, foot, s }
}

function dancer(w) {
  const m = metalwork(w.scene)
  const { root, joint, add, oval, hoop, trim } = m
  const chest = joint(root, 0, 0.4, 0)
  const head = joint(chest, 0, 2.32, 0.015)
  add(
    root,
    shell([
      [-0.287, 0.22, 0.218],
      [-0.091, 0.572, 0.367],
      [0.13, 0.684, 0.418],
      [0.24, 0.645, 0.403],
      [0.41, 0.46, 0.332],
      [0.46, 0.38, 0.296],
    ]),
    191,
  )
  for (let i = 0; i < 6; i++) {
    const r = 0.384 + 0.011 * (i - 1) ** 2
    add(
      chest,
      new THREE.CylinderGeometry(r, r + 0.022, 0.108, 36).scale(1, 1, 0.79).translate(0, i * 0.098, 0),
      i % 2 ? 91 : 223,
    )
  }
  add(
    chest,
    shell(
      [
        [0.328, 0.393, 0.301],
        [0.5, 0.523, 0.337],
        [0.75, 0.633, 0.391],
        [0.985, 0.729, 0.441],
        [1.18, 0.779, 0.455],
        [1.343, 0.831, 0.364],
        [1.436, 0.752, 0.314],
        [1.563, 0.316, 0.246],
        [1.59, 0.217, 0.181],
      ],
      48,
    ),
    179,
  )
  for (const s of sides) {
    // Nested chevrons echo the crown and continue down to the hip plates.
    for (let i = 0; i < 5; i++) {
      trim(chest, i % 2 ? 100 : 244, 0.039, [
        [0, 0.448 + i * 0.154, 0.324 + i * 0.038],
        [s * 0.285, 0.657 + i * 0.125, 0.349 + i * 0.022],
        [s * 0.566, 0.872 + i * 0.11, 0.256 + i * 0.007],
        [s * (0.647 + i * 0.037), 1.103 + i * 0.081, 0.155],
      ])
    }
    for (let i = 0; i < 3; i++) {
      trim(root, i === 1 ? 52 : 239, 0.03, [
        [0, -0.199 + i * 0.13, 0.319 + i * 0.046],
        [s * 0.32, -0.029 + i * 0.116, 0.337 + i * 0.01],
        [s * 0.626, 0.119 + i * 0.08, 0.158],
      ])
    }
    trim(chest, 244, 0.066, [
      [0, 1.19, 0.458],
      [s * 0.411, 1.388, 0.313],
      [s * 0.821, 1.47, 0.101],
    ])
  }
  oval(chest, 37, 0, 1.147, 0.45, 0.2, 0.2, 0.05)
  hoop(chest, 239, 0, 1.147, 0.49, 0.18, 0.023)
  hoop(chest, 320, 0, 1.147, 0.508, 0.11, 0.012)
  oval(chest, 221, 0, 1.147, 0.519, 0.073, 0.073, 0.052)
  add(chest, new THREE.CylinderGeometry(0.181, 0.215, 0.59, 24).translate(0, 1.755, 0), 55)
  for (let i = 0; i < 7; i++)
    hoop(chest, 211, 0, 1.54 + i * 0.065, 0, 0.174 + 0.168 * Math.exp(-i), 0.027, PI / 2)
  const fans = mask(m, head)
  const arms = sides.map((s) => arm(m, chest, s))
  const legs = sides.map((s) => leg(m, root, s))
  m.finish()

  function dance(t) {
    const beat = (t * TAU) / 12
    const sway = sin(beat)
    const open = 0.5 + 0.5 * cos(2 * beat - 0.7)
    const turn = sin(2 * beat + 0.24)
    root.position.x = 0.24 * sway
    root.rotation.y = 0.208 * turn
    chest.rotation.set(0.066 * cos(2 * beat), -0.4 * turn, -0.136 * sway)
    head.rotation.set(0.18 - 0.298 * open, 0.511 * sin(beat + 0.24), 0.193 * cos(beat))
    for (const { fan, s } of fans) fan.rotation.z = -s * (0.04 + 0.56 * open)
    for (const { shoulder, elbow, hand, digits, s } of arms) {
      const reach = 0.5 + 0.5 * cos(beat + s * 1.04)
      const wave = sin(beat * 3 + s)
      shoulder.rotation.set(-0.19 + 0.3 * wave, -s * 0.27, s * (0.24 + 1.72 * reach + 0.31 * open), 'ZXY')
      elbow.rotation.set(-0.29 - 0.88 * (1 - open), 0, s * (0.56 + 0.62 * wave))
      hand.rotation.set(-0.25 * wave, s * 0.52 * cos(beat * 3), -s * (0.27 + 0.58 * sin(3 * beat - s)))
      digits.rotation.x = -0.46 + 0.4 * sin(beat * 3 - s)
    }
    for (const { hip, knee, foot, s } of legs) {
      const lift = Math.max(0, -s * sway) ** 2
      hip.rotation.set(-0.08 - 0.56 * lift, 0, 0.052 * s - 0.067 * sway)
      knee.rotation.x = 0.16 + 1.15 * lift
      foot.rotation.set(-0.08 - 0.44 * lift, 0.143 * s, -hip.rotation.z)
    }
  }
  dance(0)
  // A dormant, dark shell catches the upward wave before the twelve-second dance.
  const cast = new Set()
  m.root.traverse((child) => {
    if (child.material?.isMeshStandardMaterial) cast.add(child.material)
  })
  w.tick((t) => {
    const phase = t % 18
    const wake = THREE.MathUtils.smoothstep(phase, 0.4, 5.8) * (1 - THREE.MathUtils.smoothstep(phase, 17, 18))
    for (const material of cast) if (!material.userData.original) material.color.setScalar(0.1 + wake * 0.71)
    dance(Math.max(0, phase - 6))
  })
}

function orchestra(w) {
  w.box(0, -0.31, 0, 50, 0.6, 50, 38)
  w.box(0, 8.5, -9, 50, 18, 0.6, 24)
  for (let i = 0; i < 3; i++) {
    const r = 3.18 - i * 0.35
    w.cyl(0, 0.105 + i * 0.21, 0, r, r, 0.21, i === 2 ? 57 : 95, 64)
    w.ring(0, 0.156 + i * 0.21, 0, r, 0.021, i === 1 ? 280 : 195, PI / 2)
  }
  for (const r of [1.4, 1.64, 2.25]) w.ring(0, 0.644, 0, r, 0.013, r === 1.64 ? 300 : 143, PI / 2)
  for (let j = 0; j < 64; j++) {
    const a = (j * TAU) / 64
    w.box(2.015 * sin(a), 0.644, 2.015 * cos(a), 0.045, 0.025, j % 4 ? 0.22 : 0.4, 159, 0, a)
    w.box(9.3 * sin(a), 0, 9.3 * cos(a), 0.027, 0.027, 12, 98, 0, a)
  }

  // Monumental clockwork iris. Leave the centre dark behind the chrome.
  const y = 5.55
  for (const [r, tube, shade] of [
    [3.65, 0.05, 94],
    [3.82, 0.021, 286],
    [4.1, 0.17, 78],
    [4.56, 0.087, 166],
    [4.77, 0.042, 239],
    [5.26, 0.16, 65],
    [5.49, 0.045, 190],
  ]) {
    w.ring(0, y, -4.6, r, tube, shade)
  }
  for (let j = 0; j < 96; j++) {
    const a = (j * TAU) / 96
    const long = j % 4 === 0
    w.box(
      4.331 * sin(a),
      y + 4.331 * cos(a),
      -4.49,
      long ? 0.091 : 0.042,
      long ? 0.698 : 0.262,
      0.131,
      long ? 217 : 107,
      -a,
    )
    w.box(5.048 * sin(a), y + 5.048 * cos(a), -4.87, 0.209, 0.515, 0.43, 82, -a + 0.27)
    if (long) {
      w.box(6.82 * sin(a), y + 6.82 * cos(a), -5.06, 0.13, 3.22, 0.24, 108, -a)
      w.ball(5.26 * sin(a), y + 5.26 * cos(a), -4.462, 0.084, 0.084, 0.084, 190)
    }
  }
  for (const s of sides) {
    for (let i = 0; i < 12; i++) {
      const x = s * (5.65 + i * 0.541),
        z = -5.9 + i * 0.52
      const h = 7.6 + (i % 4) * 1.52
      w.cyl(x, h / 2, z, 0.28, 0.28, h, i % 2 ? 157 : 89, 16)
      w.cyl(x, h / 2, z + 0.281, 0.022, 0.022, h - 1, i % 4 ? 186 : 300, 8)
      for (const dy of [0.34, 0.55, h - 0.25]) w.cyl(x, dy, z, 0.346, 0.346, 0.13, 167, 16)
      cable(w, [x, h, z], [s * 2, 16, -5], 1.35, 0.039)
    }
    w.glow(5.56 * s, 5.38, -4.82, 5.65, 0.35)
    const rim = new THREE.PointLight(0xffffff, 95, 11)
    rim.position.set(3.4 * s, 6.8, -1.5)
    w.scene.add(rim)
  }
}

function induction(w) {
  const geometry = mergeGeometries([
    new THREE.TorusGeometry(1, 0.008, 6, 96),
    new THREE.TorusGeometry(1.018, 0.003, 5, 96).translate(0, 0, 0.042),
  ])
  const count = 5
  const rings = new THREE.InstancedMesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(3, 3, 3),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    count,
  )
  rings.frustumCulled = false
  rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const frame = new THREE.Object3D()
  const color = new THREE.Color()
  const spark = new THREE.PointLight(0xffffff, 16, 5)
  w.scene.add(rings, spark)
  function rise(t) {
    for (let i = 0; i < count; i++) {
      const u = (t / 6 + i / count) % 1
      const r = 1.38 + 1.13 * sin(u * PI) + 0.12 * cos(4 * t + i)
      frame.scale.setScalar(r)
      frame.position.set(0, 0.67 + 8.86 * u, 0)
      frame.rotation.set(PI / 2 + 0.111 * sin(2 * t + i), 0, 0.116 * cos(t + i), 'ZXY')
      frame.updateMatrix()
      rings.setMatrixAt(i, frame.matrix)
      rings.setColorAt(i, color.setScalar(Math.min(1, u * 11, (1 - u) * 7)))
    }
    rings.instanceMatrix.needsUpdate = rings.instanceColor.needsUpdate = true
    spark.position.set(1.45 * sin(t), 4.4 + 3.6 * sin(1.04 * t), 1.64)
  }
  rise(0)
  w.tick(rise)
}

export function automaton(w) {
  orchestra(w)
  dancer(w)
  induction(w)
  w.hot(
    [0.7, 7.43, 0.4],
    'The diadem',
    'Five silver vanes on each temple open and close with the dancer’s breath.',
  )
  w.hot([-2.44, 4.76, 0.32], 'Induction', 'A rising field passes through the joints, waking them one by one.')
  w.hot([3.34, 2.71, -4.24], 'The escapement', 'The clock behind the stage counts out a twelve-second dance.')
  return {
    eye: [1.32, 4.14, 11.84],
    target: [-0.62, 4.39, 0],
    walk: [0, 1.7, 6],
    extent: 8,
    fog: 0.02,
    sky: false,
  }
}
