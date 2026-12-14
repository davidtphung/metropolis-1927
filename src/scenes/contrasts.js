import * as THREE from 'three'

const { PI, sin, cos } = Math
const TAU = 2 * PI
const sides = [-1, 1]

// One draw per moving primitive family. The order and finishes stay fixed.
function kinetic(w, geometry, count, pose, material = new THREE.MeshStandardMaterial()) {
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.frustumCulled = false
  w.scene.add(mesh)
  const part = new THREE.Object3D()
  const tone = new THREE.Color()
  let index,
    first = true
  function put(x, y, z, width, height, depth, grey = 255, rz = 0, rx = 0, ry = 0) {
    part.position.set(x, y, z)
    part.rotation.set(rx, ry, rz, 'YXZ')
    part.scale.set(width, height, depth)
    part.updateMatrix()
    if (first) {
      const c = grey / 255
      mesh.setColorAt(index, tone.setRGB(c, c, c, THREE.SRGBColorSpace))
    }
    mesh.setMatrixAt(index++, part.matrix)
  }
  function update(t) {
    index = 0
    pose(t, put)
    mesh.count = index
    mesh.instanceMatrix.needsUpdate = true
    first = false
  }
  update(0)
  w.tick(update)
}

// Fold each leaf about a curved midrib. All the beds, palms and flowers
// share one double-sided mesh; torn edges give the palms a cut-paper outline.
function foliage(w) {
  const positions = [],
    colors = [],
    indices = []
  const color = new THREE.Color()
  function leaf(x, y, z, a, reach, lift, arch, width, grey, torn = false) {
    const steps = torn ? 38 : 10
    for (let i = 0; i <= steps; i++) {
      const u = i / steps
      const r = reach * u
      const spread = width * Math.pow(sin(PI * u), 0.65)
      const edge = torn && i % 2 ? 0.38 : 1
      const base = positions.length / 3
      for (const k of [-1, 0, 1]) {
        const dx = k * spread * edge
        const fold = Math.abs(dx) * (torn ? -0.72 : 0.5)
        positions.push(
          x + r * sin(a) + dx * cos(a),
          y + lift * u + 4 * arch * u * (1 - u) + fold,
          z + r * cos(a) - dx * sin(a),
        )
        const c = (grey / 255) * (0.62 + 0.38 * u) * (k ? 0.92 : 1.1)
        color.setRGB(c, c, c, THREE.SRGBColorSpace).toArray(colors, colors.length)
      }
      if (i) {
        for (let j = base; j < base + 2; j++) indices.push(j - 3, j, j + 1, j - 3, j + 1, j - 2)
      }
    }
  }
  function bloom(x, y, z, size) {
    for (let j = 0; j < 13; j++) {
      const outer = j < 8
      leaf(
        x,
        y,
        z,
        j * 2.39,
        size * (outer ? 1 : 0.5),
        size * (outer ? 0.3 : 0.72),
        -size * 0.09,
        size * 0.31,
        outer ? 210 : 252,
      )
    }
    w.ball(x, y + size * 0.3, z, size * 0.22, size * 0.35, size * 0.22, 150)
  }
  function palm(x, z, h, lean) {
    let prev = [x, 0, z]
    for (let i = 1; i <= 14; i++) {
      const next = [x + lean * sin((i * PI) / 28), (h * i) / 14, z]
      w.rod(prev, next, h * (0.035 - i * 0.0011), i % 2 ? 71 : 54)
      prev = next
    }
    for (let j = 0; j < 23; j++) {
      const a = j * 2.4 + h
      const f = j / 23
      leaf(
        ...prev,
        a,
        h * (0.23 + 0.25 * sin(f * PI)),
        h * (0.52 * f - 0.27),
        h * (0.13 + 0.04 * sin(a)),
        h * 0.072,
        45 + j * 4,
        true,
      )
    }
  }
  function bed(x, z, size, phase) {
    for (let j = 0; j < 19; j++) {
      const a = j * 2.4 + phase
      leaf(
        x,
        0.25,
        z,
        a,
        size * (0.82 + 0.32 * sin(a * 5)),
        size * (0.25 + j / 13),
        size * 0.36,
        size * 0.22,
        37 + ((j * 31) % 90),
      )
    }
    for (let j = 0; j < 3; j++) {
      const a = j * 2.1 + phase
      const p = [x + size * 0.6 * sin(a), size * (1.1 + 0.32 * j), z + size * 0.6 * cos(a)]
      w.rod([x, 0.2, z], p, 0.035, 98)
      bloom(...p, size * (0.33 + 0.08 * j))
    }
  }
  function finish() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const canopy = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        side: THREE.DoubleSide,
        vertexColors: true,
        roughness: 0.68,
      }),
    )
    canopy.castShadow = canopy.receiveShadow = true
    w.scene.add(canopy)
  }
  return { palm, bed, bloom, finish }
}

function stadium(w) {
  // Open horseshoe of banked seats, with a loggia on the upper promenade.
  const angle = PI / 24
  for (let i = -16; i <= 16; i++) {
    const a = angle * i
    function block(r, y, h, d, grey) {
      w.box(r * sin(a), y, 4 - r * cos(a), r * angle + 0.14, h, d, grey, 0, -a)
    }
    block(27, 1.3, 2.6, 5.4, 147)
    block(24.34, 2.59, 0.22, 0.55, 227)
    for (let j = 0; j < 9; j++) {
      const r = 25 + j * 0.94
      block(r, 2.73 + j * 0.48, 0.54, 1, i % 6 === 0 ? 200 : 105 + j * 6)
    }
    block(33.4, 3.5, 7, 2.7, 111)
    block(33, 7.12, 0.35, 3.8, 224)
    block(33, 12.7, 0.42, 4.4, 81)
    block(33, 13, 0.25, 4.8, 225)
    const x = 32 * sin(a),
      z = 4 - 32 * cos(a)
    w.cyl(x, 9.86, z, 0.23, 0.36, 5.5, 211, 12)
    w.cyl(x, 12.28, z, 0.65, 0.32, 0.5, 179, 12)
    if (i % 2 === 0) {
      w.cyl(x, 15, z, 0.046, 0.068, 4.1, 91)
      w.ball(x, 17.1, z, 0.13, 0.13, 0.13, 222)
      for (let j = 0; j < 6; j++) {
        w.box(
          x + 0.2 + 0.37 * j,
          16.28 + 0.15 * sin(j + a),
          z + 0.15 * cos(j),
          0.44,
          1.26 - 0.16 * j,
          0.065,
          53,
          0.07 * sin(j),
        )
      }
    }
    // Slim silhouettes beyond the roof of the arena.
    const h = 13 + 11 * (0.5 + 0.5 * sin(i * 43))
    const tx = 51 * sin(a),
      tz = 4 - 51 * cos(a)
    w.box(tx, h / 2, tz, 5.6, h, 5, 137)
    w.box(tx, h, tz, 3.6, 4, 3.6, 167)
    w.cyl(tx, h + 3, tz, 0.08, 1.2, 3, 135, 4)
  }
  for (let i = 0; i < 5; i++) w.ring(0, 0.021, 4, 19 + i, 0.03, 207, PI / 2)
}

function fountain(w, plants) {
  const z = -3
  w.cyl(0, 0.14, z, 6.8, 7.1, 0.28, 205, 96)
  w.cyl(0, 0.34, z, 6.66, 6.53, 0.3, 81, 96)
  w.ring(0, 0.54, z, 6.57, 0.18, 239, PI / 2)
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(6.51, 96),
    new THREE.MeshStandardMaterial({ color: 0x484848, metalness: 0.67, roughness: 0.15 }),
  )
  water.rotation.x = -PI / 2
  water.position.set(0, 0.51, z)
  w.scene.add(water)
  for (const [y, r, h] of [
    [0.51, 2.6, 1.8],
    [2.31, 1.54, 1.7],
    [4.01, 0.84, 1.04],
  ]) {
    w.cyl(0, y + h * 0.36, z, r * 0.21, r * 0.46, h * 0.72, 162)
    w.cyl(0, y + h * 0.81, z, r, r * 0.21, h * 0.38, 223, 48)
    w.ring(0, y + h, z, r, 0.094, 250, PI / 2)
    w.ring(0, y + h - 0.12, z, r * 0.9, 0.055, 52, PI / 2)
    for (let j = 0; j < 16; j++) {
      const a = (TAU * j) / 16
      w.rod(
        [0.2 * r * sin(a), y + 0.53 * h, z + 0.2 * r * cos(a)],
        [r * sin(a), y + h, z + r * cos(a)],
        0.057,
        232,
      )
    }
  }
  plants.bloom(0, 5.06, z, 1.03)
  // Nested belts of arcing water. The beads swell and separate into spray
  // as they approach the basin, while the crown pulses on a slower rhythm.
  const jets = [
    { n: 10, from: 0.1, to: 1.38, start: 5.24, end: 4.06, height: 3.55 },
    { n: 14, from: 1.53, to: 5.47, start: 4.07, end: 0.52, height: 3.37 },
    { n: 24, from: 5.98, to: 3.3, start: 0.54, end: 0.52, height: 1.92 },
  ]
  const beads = 48
  const streams = jets.reduce((sum, jet) => sum + jet.n, 0)
  kinetic(
    w,
    new THREE.SphereGeometry(1, 5, 4),
    beads * streams,
    (t, put) => {
      for (const jet of jets) {
        for (let j = 0; j < jet.n; j++) {
          const a = (j * TAU) / jet.n
          const h = jet.height * (1 + 0.14 * sin(t * 1.65 + a * 2))
          for (let i = 0; i < beads; i++) {
            const u = ((i + j * 0.61 + t * 32) % beads) / beads
            const dr = jet.to - jet.from
            const dy = jet.end - jet.start + 4 * h * (1 - 2 * u)
            const r = jet.from + u * dr + 0.075 * u ** 4 * sin(i * 38)
            const y = jet.start + (jet.end - jet.start) * u + 4 * h * u * (1 - u)
            const width = (0.033 + 0.014 * sin(i * 23)) * (1 + u ** 4)
            put(
              r * sin(a),
              y,
              z + r * cos(a),
              width,
              (Math.hypot(dy, dr) * (0.72 - 0.49 * u * u)) / beads,
              width,
              210 + ((i * 17) % 46),
              0,
              Math.atan2(dr, dy),
              a,
            )
          }
        }
      }
    },
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.55, 1.55, 1.55) }),
  )
  for (let j = 0; j < 14; j++) {
    const a = (TAU * j) / 14
    const x = 5.47 * sin(a),
      pz = z + 5.47 * cos(a)
    for (const r of [0.22, 0.46]) w.ring(x, 0.524, pz, r, 0.014, 203, PI / 2)
  }
}

export function gardens(w) {
  w.box(0, -0.23, 0, 84, 0.44, 84, 113)
  stadium(w)
  const plants = foliage(w)
  // Axial promenade with dark inlays and a pair of lantern courts.
  for (let i = -4; i <= 6; i++) {
    w.box(0, -0.04, i * 3.7, 9.5, 0.1, 3.66, i % 2 ? 191 : 203)
  }
  for (const s of sides) {
    w.box(s * 4.35, 0.015, 3, 0.17, 0.025, 37, 51)
    w.box(s * 8, -0.045, 0, 5.9, 0.1, 38, 171)
    for (const z of [-14, -7, 0, 7, 14]) {
      const x = s * (Math.abs(z) < 8 ? 10.5 : 8.5)
      w.cyl(x, 0.28, z, 0.68, 0.85, 0.56, 198, 8)
      w.cyl(x, 1.65, z, 0.12, 0.33, 2.35, 49, 8)
      w.cyl(x, 2.75, z, 0.55, 0.22, 0.42, 180, 12)
      w.ball(x, 3.39, z, 0.49, 0.49, 0.49, 310)
      w.glow(x, 3.4, z + 0.3, 2.2, 0.28)
    }
    for (let j = 0; j < 9; j++) {
      const a = 0.16 + 0.166 * j
      const x = s * 20 * sin(a),
        z = 4 - 20 * cos(a)
      const h = 5 + 3 * (j % 2)
      w.cyl(x, 0.75, z, 0.22, 0.29, 1.5, 79)
      w.ball(x, h / 2 + 1.1, z, 0.97, h / 2, 0.97, 46 + 6 * (j % 3))
      plants.bed(x, z, 1.8, j)
    }
    plants.palm(s * 12, -10, 10.2, -s * 1.36)
    plants.palm(s * 15.6, 1.5, 11.6, -s * 1.8)
    plants.palm(s * 9.2, 8.6, 8.4, -s * 0.95)
    for (const [x, z, size] of [
      [7, 6, 1.62],
      [6.6, 10, 2.2],
      [9, 8, 2.47],
      [12.5, 3, 2.8],
      [13, -3, 2.3],
      [6.8, -10, 1.53],
      [4, -12, 1.24],
      [6.2, 14, 1.55],
    ]) {
      w.cyl(s * x, 0.13, z, size, size * 1.03, 0.26, 68, 16)
      plants.bed(s * x, z, size, z * s)
    }
  }
  fountain(w, plants)
  plants.finish()
  w.hot(
    [1.3, 6.35, -2],
    'Eternal Gardens',
    'Water climbs three terraces to fall back into the same pool. Here, wasting power is a pleasure.',
  )
  w.hot(
    [11.4, 9.1, -24],
    'The stadium',
    'On the banked track the sons of the city race against one another, never against the clock.',
  )
  w.hot(
    [7.15, 2.6, 6],
    'Club of the Sons',
    'A private climate of palms and lilies, kept in perpetual summer above the roofs.',
  )
  return {
    eye: [1.85, 5.4, 22],
    target: [0, 4.25, -3],
    walk: [0, 1.7, 12],
    extent: 19,
    fog: 0.019,
    sky: true,
  }
}

function hall(w) {
  w.box(0, -0.36, 1, 49, 0.7, 60, 45)
  w.box(0, 13, -19, 48, 26, 0.8, 34)
  for (let i = -11; i <= 11; i++) {
    w.box(i * 1.97, 13.5, -18.4, 0.46, 22, 0.24, 93)
    w.box(i * 1.97, 17, -18.23, 0.17, 14, 0.15, 288)
    w.box(i * 1.97, 23.2, 2, 0.49, 0.5, 43, 49)
  }
  for (let i = -3; i <= 9; i++) {
    const z = i * 2.5
    w.box(0, -0.045, z, 7.8, 0.1, 2.45, 72)
    for (const s of sides) {
      w.box(6 * s, -0.04, z, 3.65, 0.1, 2.47, 123)
      for (let j = 0; j < 7; j++) {
        w.box(s * 9.35, 0.018, z + j * 0.35, 2.45, 0.06, 0.19, 88)
      }
      w.box(s * 3.89, 0.018, z, 0.087, 0.03, 2.16, 262)
    }
  }
  for (const s of sides) {
    for (let i = 0; i < 6; i++) {
      const z = -15 + 7.5 * i
      const x = s * 19
      w.box(x, 11, z, 1.5, 22, 2, 68)
      w.box(x, 21.9, z, 38, 1, 0.8, 42)
      w.box(s * 15.25, 18.3, z, 1, 10, 0.76, 86, (-s * PI) / 4)
      for (let j = 0; j < 4; j++) {
        const y = 2.75 + 5 * j
        w.box(x - s, y, z, 1.14, 0.5, 2.4, 112)
        w.box(x - s * 1.44, y + 1.56, z, 0.24, 2, 0.63, 271)
        w.rod([x, y, z], [x, y + 5, z + 7.5], 0.17, 149)
        w.rod([x, y + 5, z], [x, y, z + 7.5], 0.17, 149)
      }
    }
    for (let j = 0; j < 5; j++) {
      const x = s * (6.7 + j * 1.73)
      const h = 18.95 - j * 0.94
      w.cyl(x, h / 2, -10.2, 0.68, 0.68, h, 102 + j * 16)
      w.rod([x, h, -10.2], [x, h, -18.5], 0.68, 146)
      w.ball(x, h, -10.2, 0.68, 0.68, 0.68, 148)
      for (let y = 2; y < h; y += 3.3) w.cyl(x, y, -10.2, 0.78, 0.78, 0.22, 57)
    }
    // A narrow service bridge, set well behind the moving crankshafts.
    w.box(12 * s, 8, -8.5, 14, 0.43, 2, 59)
    for (let j = 0; j < 14; j++) w.box((5 + j) * s, 8.77, -7.6, 0.055, 1.44, 0.055, 202)
    for (const y of [8.98, 9.46]) w.box(12 * s, y, -7.6, 14, 0.052, 0.055, 205)
  }
}

function paceDial(w) {
  const y = 12.28,
    z = -6
  function disc(r, offset, depth, grey) {
    w.cyl(0, y, z + offset, r, r, depth, grey, 96, 0, PI / 2)
  }
  disc(6.34, -1.36, 2.6, 64)
  disc(5.85, 0, 0.15, 267)
  disc(3.44, 0.12, 0.14, 53)
  disc(3.18, 0.2, 0.1, 94)
  for (const [r, tube, grey] of [
    [6.17, 0.19, 154],
    [5.81, 0.12, 35],
    [5.18, 0.035, 26],
    [3.57, 0.048, 36],
    [2.98, 0.055, 178],
    [2.63, 0.07, 35],
    [1.8, 0.12, 57],
  ]) {
    w.ring(0, y, z + 0.27, r, tube, grey)
  }
  for (let i = 0; i < 100; i++) {
    const a = (TAU * i) / 100
    const major = i % 10 === 0
    w.box(5.45 * sin(a), y + 5.45 * cos(a), z + 0.13, major ? 0.2 : 0.064, major ? 0.58 : 0.31, 0.095, 19, -a)
    if (i % 2 === 0) {
      w.ball(6.03 * sin(a), y + 6.03 * cos(a), z + 0.18, 0.089, 0.089, 0.09, 215)
      w.box(2.22 * sin(a), y + 2.22 * cos(a), z + 0.28, 0.12, 0.42, 0.12, 151, -a)
    }
    if (i % 5 === 0) {
      w.box(6.37 * sin(a), y + 6.37 * cos(a), z - 1.07, 0.56, 1.22, 1.66, 81, -a)
    }
  }
  // Stroked enamel numerals stay sharp when approached on foot.
  const digits = [
    '012587630',
    '147',
    '012543678',
    '01254345876',
    '0345258',
    '210345876',
    '2103678543',
    '01247',
    '012587630345',
    '876785210345',
  ]
  for (let i = 1; i <= 10; i++) {
    const a = (TAU * i) / 10
    const label = String(i)
    for (let j = 0; j < label.length; j++) {
      const x = 4.34 * sin(a) + (j - (label.length - 1) / 2) * 0.59
      const path = digits[label[j]]
      let prev
      for (const n of path) {
        const p = [x + ((n % 3) - 1) * 0.216, y + 4.34 * cos(a) + (1 - Math.floor(n / 3)) * 0.435, z + 0.18]
        if (prev) w.rod(prev, p, 0.077, 17)
        prev = p
      }
    }
  }
  kinetic(w, new THREE.BoxGeometry(), 4, (t, put) => {
    const time = t * 1.25
    const step = Math.floor(time) + THREE.MathUtils.smoothstep(time % 1, 0.79, 1)
    for (const s of sides) {
      const a = s === 1 ? 0.69 + (step * TAU) / 50 : -0.91 - (step * TAU) / 100
      put(1.81 * sin(a), y + 1.81 * cos(a), z + 0.64 + s * 0.11, 0.27, 6.62, 0.13, 17, -a)
      put(1.39 * sin(a), y + 1.39 * cos(a), z + 0.73 + s * 0.11, 0.074, 4.13, 0.05, 244, -a)
    }
  })
  disc(0.77, 0.82, 0.49, 42)
  disc(0.46, 1.1, 0.15, 178)
  disc(0.18, 1.22, 0.15, 29)
}

function presses(w) {
  const banks = []
  for (const s of sides) {
    for (const [r, z, phase] of [
      [9.85, -3.4, 0],
      [15, -5.4, PI],
      [14.7, 5.5, PI / 2],
    ]) {
      const x = s * r
      banks.push({ x, z, phase, s })
      w.box(x, 2.6, z - 1.3, 4.9, 5.2, 2.35, 53)
      w.cyl(x, 3.1, z, 2.45, 2.45, 0.67, 58, 48, 0, PI / 2)
      w.ring(x, 3.1, z + 0.37, 2.12, 0.22, 163)
      w.ring(x, 3.1, z + 0.4, 1.8, 0.08, 25)
      for (const k of sides) {
        w.cyl(x + 1.85 * k, 10, z - 0.2, 0.21, 0.21, 11, 161)
        for (const y of [5.37, 11.86, 15.47]) w.box(x + 1.85 * k, y, z - 0.2, 0.82, 0.43, 0.8, 62)
      }
      w.cyl(x, 14.45, z, 1.32, 1.32, 5.05, 103)
      for (let i = 0; i < 10; i++) {
        w.cyl(x, 12 + i * 0.57, z, 1.53, 1.53, 0.18, i % 3 ? 53 : 191)
      }
      w.cyl(x, 18.9, z, 0.46, 0.46, 4, 116)
      w.rod([x, 20.9, z], [s * 19, 20.9, z], 0.46, 107)
      w.ball(x, 20.9, z, 0.46, 0.46, 0.46, 107)
    }
  }
  kinetic(
    w,
    new THREE.BoxGeometry(),
    banks.length * 8,
    (t, put) => {
      for (const { x, z, phase, s } of banks) {
        const a = s * (t * PI * 1.25 + phase)
        const dx = 1.37 * sin(a)
        const crank = 3.1 + 1.37 * cos(a)
        const y = crank + Math.sqrt(5.6 ** 2 - dx ** 2)
        for (let j = 0; j < 4; j++) put(x, 3.1, z + 0.42, 0.23, 4.03, 0.22, 113, -a + (j * PI) / 4)
        put(x + dx, crank, z + 0.8, 0.73, 0.73, 0.6, 81, -a)
        put(x + dx / 2, (crank + y) / 2, z + 0.85, 0.36, 5.6, 0.27, 204, Math.asin(dx / 5.6))
        put(x, y, z, 3.41, 0.75, 2.35, 93)
        put(x, y + 0.41, z, 3.23, 0.13, 2.2, 184)
      }
    },
    new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.31 }),
  )
  kinetic(
    w,
    new THREE.CylinderGeometry(1, 1, 1, 24),
    banks.length,
    (t, put) => {
      for (const { x, z, phase } of banks) {
        const a = t * PI * 1.25 + phase
        const y = 3.1 + 1.37 * cos(a) + Math.sqrt(5.6 ** 2 - (1.37 * sin(a)) ** 2)
        put(x, y + 2.55, z, 0.87, 5.1, 0.87, 231)
      }
    },
    new THREE.MeshStandardMaterial({ metalness: 0.73, roughness: 0.25 }),
  )
}

function furnace(w) {
  const open = (t) => THREE.MathUtils.smoothstep(cos(t * 0.49), -0.55, 0.58)
  w.box(0, 3.28, -8, 11.9, 6.56, 2.5, 32)
  w.box(0, 2.97, -6.65, 7.58, 5.29, 0.2, 448)
  for (let i = -9; i <= 9; i++) w.box(i * 0.41, 3, -6.35, 0.09, 5.2, 0.2, 131)
  for (const s of sides) {
    w.box(4.82 * s, 3.04, -5.63, 2.08, 6.08, 2.48, 62)
    w.box(5.88 * s, 4.44, -5.48, 1.42, 9.28, 1.84, 77, -s * 0.29)
    for (let j = 0; j < 4; j++) {
      w.box(s * (4.03 + j * 0.45), 3.2, -4.37, 0.17, 5.85, 0.24, 162, -s * 0.069)
      w.box(s * (5.05 + j * 0.43), 8.18, -5.07 - j * 0.22, 0.4, 5.1, 0.76, 115, -s * 0.73)
    }
    w.box(s * 4.62, 6.76, -4.12, 3.72, 1.11, 0.83, 34, s * 0.37)
    w.box(s * 4.62, 6.76, -3.67, 2.9, 0.42, 0.09, 391, s * 0.37)
    w.box(s * 4.62, 6.76, -3.59, 0.2, 0.51, 0.09, 22)
  }
  // At rest these are two corrugated blast doors. Their opposing travel
  // exposes interlocking teeth while the pressure shutters uncover the eyes.
  kinetic(w, new THREE.BoxGeometry(), 20, (t, put) => {
    const gap = open(t)
    for (const s of sides) {
      const height = 3 - 2.15 * gap
      const y = 3 + s * (3 - height / 2)
      put(0, y, -5.47, 7.64, height, 1.33, 47)
      put(0, y - s * (height / 2 - 0.11), -4.72, 7.7, 0.22, 0.32, 157)
      for (let i = -3; i <= 3; i++) put(i * 1.02, y, -4.72, 0.3, height - 0.27, 0.24, 83)
      put(s * 4.62, 6.76 + gap * 0.66, -3.45, 3.38, 0.69, 0.27, 72, s * 0.37)
    }
  })
  kinetic(w, new THREE.ConeGeometry(1, 1, 4), 18, (t, put) => {
    const gap = open(t)
    for (const s of sides) {
      for (let i = -4; i <= 4; i++) {
        const len = 0.67 + 0.57 * (i / 4) ** 2
        put(
          i * 0.79 + s * 0.19,
          3 + s * (2.15 - len / 2) * gap,
          -5.12,
          0.41,
          0.04 + len * gap,
          0.52,
          92,
          s === 1 ? PI : 0,
        )
      }
    }
  })
  const halo = w.glow(0, 3, -3.92, 14, 0.85)
  const fire = new THREE.PointLight(0xffffff, 98, 14)
  fire.position.set(0, 2.37, -3.45)
  w.scene.add(fire)
  w.tick((t) => {
    const flare = open(t) * (0.79 + 0.08 * sin(t * 19) + 0.13 * sin(t * 8.5))
    halo.material.opacity = 0.86 * flare
    fire.intensity = 138 * flare
  })
  kinetic(
    w,
    new THREE.BoxGeometry(),
    80,
    (t, put) => {
      const gap = open(t)
      for (let j = 0; j < 80; j++) {
        const u = (t * (0.53 + 0.21 * sin(j)) + j * 0.621) % 1
        const r = (1 - u) * 0.034 * gap
        put(
          sin(j * 13) * (2.7 + u),
          1 + u * (4.2 + 2.8 * cos(j)),
          -4.26 + u * 3,
          r,
          r * 7,
          r,
          255,
          sin(j) * 0.31,
        )
      }
    },
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3) }),
  )
}

function shift(w) {
  // Two columns disappear into the side passages. One cycle of the crank
  // drives two footfalls; every person keeps exactly the same cadence.
  for (const s of sides) {
    w.box(5.85 * s, 1.32, -3.74, 3.32, 2.64, 0.32, 9)
    w.box(5.85 * s, 2.87, -3.36, 3.92, 0.46, 1.17, 74)
    w.box(5.85 * s, 2.85, -2.76, 2.76, 0.085, 0.04, 298)
    for (const x of [4.08, 7.62]) w.box(x * s, 1.32, -3.36, 0.24, 2.64, 1.17, 81)
  }
  const rows = 16,
    lanes = 3
  const count = rows * lanes * 2
  function march(t, draw) {
    const beat = t * PI * 1.25
    const sway = 0.038 * sin(beat)
    const bob = 0.034 * cos(beat * 2)
    for (const s of sides) {
      for (let i = 0; i < rows; i++) {
        const z = 23 - ((i * 1.75 + t * 0.79) % (rows * 1.75))
        for (let j = 0; j < lanes; j++) draw(s * (4.77 + j * 1.08) + sway, bob, z, beat)
      }
    }
  }
  kinetic(w, new THREE.BoxGeometry(), count * 8, (t, put) => {
    march(t, (x, bob, z, beat) => {
      put(x, 1.17 + bob, z - 0.072, 0.49, 0.72, 0.34, 35, 0, -0.19)
      put(x, 0.88 + bob, z - 0.02, 0.51, 0.08, 0.37, 64)
      for (const s of sides) {
        const swing = s * 0.365 * sin(beat)
        const dx = x + s * 0.128
        const lift = Math.max(0, s * cos(beat)) * 0.11
        put(dx, 0.49 + (bob + lift) / 2, z - 0.39 * sin(swing), 0.19, 0.83, 0.211, 27, 0, swing)
        put(dx, 0.098 + lift, z - 0.78 * sin(swing) - 0.05, 0.2, 0.15, 0.345, 15)
        put(x + s * 0.312, 1.12 + bob, z - 0.13 + 0.29 * sin(swing), 0.146, 0.69, 0.19, 47, 0, -swing)
      }
    })
  })
  kinetic(w, new THREE.SphereGeometry(1, 10, 7), count * 5, (t, put) => {
    march(t, (x, bob, z) => {
      put(x, 0.021, z, 0.4, 0.009, 0.64, 43)
      put(x, 1.43 + bob, z - 0.14, 0.388, 0.161, 0.23, 46)
      put(x, 1.607 + bob, z - 0.263, 0.156, 0.203, 0.16, 98, 0, -0.43)
      put(x, 1.755 + bob, z - 0.244, 0.193, 0.109, 0.193, 26, 0, -0.42)
      put(x, 1.71 + bob, z - 0.303, 0.206, 0.032, 0.258, 19, 0, -0.42)
    })
  })
}

function steam(w) {
  // A single, mottled alpha stamp for every rotating puff of vapour.
  const size = 64
  const pixels = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) + 0.5) / size - 0.5
    const y = (Math.floor(i / size) + 0.5) / size - 0.5
    const noise = 0.78 + 0.15 * sin(33 * x + sin(23 * y)) + 0.07 * cos(51 * y + sin(37 * x))
    const falloff = Math.max(0, 1 - Math.hypot(x, y) * 2)
    pixels.set([255, 255, 255, 255 * noise * falloff ** 1.6], 4 * i)
  }
  const map = new THREE.DataTexture(pixels, size, size)
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.needsUpdate = true
  const vents = []
  for (const s of sides) {
    for (const [x, y, z] of [
      [8.3, 5.45, -2.4],
      [12.44, 0.45, 0],
      [9.45, 0.45, 8.1],
      [11.5, 12.18, -2.87],
    ]) {
      vents.push([s * x, y, z])
      w.cyl(s * x, y - 0.23, z, 0.27, 0.27, 0.59, 134, 12)
      w.cyl(s * x, y, z, 0.37, 0.37, 0.11, 75, 12)
    }
  }
  kinetic(
    w,
    new THREE.PlaneGeometry(),
    vents.length * 14,
    (t, put) => {
      for (const [x, y, z] of vents) {
        for (let i = 0; i < 14; i++) {
          const u = (t / 3.2 + i / 43 + Math.abs(x) * 0.26) % 1
          const size = (0.62 + u * 4.9) * (1 - u ** 5)
          const dx = Math.sign(x) * (u * 1.42 + 0.43 * sin(i + u * 5))
          put(x + dx, y + 5.3 * u, z + sin(i) * u, size, size, 1, 230, i + t * 0.32)
        }
      }
    },
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      opacity: 0.146,
    }),
  )
}

export function machine(w) {
  hall(w)
  paceDial(w)
  presses(w)
  furnace(w)
  shift(w)
  steam(w)
  w.hot(
    [2.5, 14.1, -4.7],
    'The pace machine',
    'Ten hours to a shift. The hands advance in jolts and the entire hall answers.',
  )
  w.hot(
    [-3.65, 5.04, -3.63],
    'The furnace',
    'Watch the shutters lift. For a few seconds the ironwork becomes a face, and the fire becomes a mouth.',
  )
  w.hot(
    [5.34, 1.97, 6],
    'Change of shift',
    'Two files pass under the presses. Every second footfall meets the bottom of a stroke.',
  )
  return {
    eye: [1.72, 5.65, 26.5],
    target: [0, 7.64, -5],
    walk: [0, 1.7, 10],
    extent: 17,
    fog: 0.015,
    sky: false,
  }
}
