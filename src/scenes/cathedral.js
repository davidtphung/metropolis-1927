import * as THREE from 'three'

const { PI, sin, cos } = Math
const TAU = 2 * PI
const sides = [-1, 1]

// One batch per moving primitive, even when several figures are in motion.
// The first pose establishes the instance counts and the fixed palette.
function puppets(w, pose) {
  const shapes = [
    new THREE.SphereGeometry(1, 12, 9),
    new THREE.CylinderGeometry(1, 1, 1, 10),
    new THREE.BoxGeometry(),
  ]
  const material = new THREE.MeshStandardMaterial({ roughness: 0.72, flatShading: true })
  const batches = []
  const counts = [0, 0, 0]
  const part = new THREE.Object3D()
  const up = new THREE.Vector3(0, 1, 0)
  const dir = new THREE.Vector3()
  const color = new THREE.Color()
  function put(type, shade) {
    const index = counts[type]++
    const batch = batches[type]
    if (!batch) return
    part.updateMatrix()
    batch.setMatrixAt(index, part.matrix)
    if (!batch.instanceColor || batch.instanceColor.version === 0) {
      batch.setColorAt(index, color.setHex(shade * 0x010101))
    }
  }
  function ball(x, y, z, a, b, c, shade, angle = 0) {
    part.position.set(x, y, z)
    part.scale.set(a, b, c)
    part.rotation.set(0, 0, angle)
    put(0, shade)
  }
  function rod(a, b, r, shade) {
    dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    part.position.set(...a).addScaledVector(dir, 0.5)
    part.scale.set(r, dir.length(), r)
    part.quaternion.setFromUnitVectors(up, dir.normalize())
    put(1, shade)
  }
  function box(x, y, z, a, b, c, shade, angle = 0, turn = 0) {
    part.position.set(x, y, z)
    part.scale.set(a, b, c)
    part.rotation.set(0, turn, angle)
    put(2, shade)
  }
  const rig = { ball, rod, box }
  pose(rig, 0)
  shapes.forEach((geometry, i) => {
    if (!counts[i]) return
    const batch = new THREE.InstancedMesh(geometry, material, counts[i])
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    batch.frustumCulled = false
    batches[i] = batch
    w.scene.add(batch)
  })
  function update(t) {
    counts.fill(0)
    pose(rig, t)
    batches.forEach((batch) => {
      batch.instanceMatrix.needsUpdate = true
      if (!batch.instanceColor.version) batch.instanceColor.needsUpdate = true
    })
  }
  update(0)
  w.tick(update)
}

// Soft, tapering shafts. Fade both longitudinally and across the beam so the
// oblique views from the aisles never reveal a hard edge.
function shafts(w, beams) {
  const points = [],
    coords = [],
    indices = []
  for (const [[x, y, z], [u, v, d], top, bottom] of beams) {
    const i = points.length / 3
    points.push(x - top, y, z, x + top, y, z, u - bottom, v, d, u + bottom, v, d)
    coords.push(-1, 0, 1, 0, -1, 1, 1, 1)
    indices.push(i, i + 2, i + 1, i + 2, i + 3, i + 1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2))
  geometry.setIndex(indices)
  const material = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 p;
      void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      varying vec2 p;
      void main(){
        float falloff = smoothstep(0.,.09,p.y) * pow(1.-p.y,1.35);
        float edge = 1.-smoothstep(.2,1.,abs(p.x));
        gl_FragColor=vec4(vec3(1.), .22*edge*falloff);
      }`,
  })
  material.forceSinglePass = true
  w.scene.add(new THREE.Mesh(geometry, material))
}

function light(w, x, y, z, power, reach) {
  const lamp = new THREE.PointLight(0xffffff, power, reach)
  lamp.position.set(x, y, z)
  w.scene.add(lamp)
  return lamp
}

function arch(w, x, y, z, half, rise, r, shade) {
  for (const s of sides) {
    let last = [x + s * half, y, z]
    for (let i = 1; i <= 9; i++) {
      const a = (i * PI) / 27
      const next = [x + s * half * (2 * cos(a) - 1), y + (rise * sin(a)) / sin(PI / 3), z]
      w.rod(last, next, r, shade)
      last = next
    }
  }
}

function rose(w, x, y, z) {
  w.cyl(x, y, z, 5.3, 5.3, 0.2, 282, 64, 0, PI / 2)
  for (const [r, tube, tone] of [
    [5.6, 0.28, 82],
    [5.32, 0.09, 166],
    [5.12, 0.18, 32],
    [4.85, 0.075, 50],
    [3.24, 0.12, 34],
    [3.06, 0.04, 55],
    [1.25, 0.15, 40],
    [0.97, 0.06, 54],
  ]) {
    w.ring(x, y, z + 0.24, r, tube, tone)
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16
    const radial = (r, b = 0) => [x + r * cos(a + b), y + r * sin(a + b), z + 0.22]
    w.rod(radial(1.15), radial(5), 0.095, 42)
    w.ring(...radial(4.05, PI / 16), 0.72, 0.087, 38)
    w.ring(...radial(2.52, PI / 16), 0.43, 0.067, 32)
    for (const s of sides) {
      w.rod(radial(3.3, PI / 16), radial(4.1, ((1 + s) * PI) / 16), 0.066, 34)
      w.rod(radial(1.3, PI / 16), radial(2.5, ((1 + s) * PI) / 16), 0.057, 38)
    }
    w.ball(...radial(4.05, PI / 16), 0.19, 0.19, 0.11, 55)
    w.box(...radial(5.62), 0.85, 0.34, 0.65, 120, a)
  }
  w.glow(x, y, z + 0.5, 16, 0.33)
}

function nave(w) {
  w.box(0, -0.3, 2, 36, 0.55, 50, 33)
  for (let i = -7; i <= 7; i++) {
    for (let j = -4; j < 10; j++) {
      w.box(i * 2, -0.06, j * 2, 1.975, 0.12, 1.975, (i + j) % 2 ? 53 : 80)
    }
  }
  w.box(0, 10, -10.6, 36, 22, 1, 42)
  w.box(0, 21, 2, 36, 0.8, 44, 28)
  for (const s of sides) {
    w.box(s * 16.4, 10, 3, 1, 22, 42, 38)
    for (let j = 0; j < 5; j++) {
      const z = -9 + j * 7
      const x = s * 13.8
      w.cyl(x, 5.4, z, 0.78, 0.84, 10.8, 65, 12)
      for (let k = 0; k < 8; k++) {
        const a = (k * PI) / 4
        w.cyl(x + 0.74 * cos(a), 5.3, z + 0.74 * sin(a), 0.19, 0.23, 10.6, 122, 8)
      }
      for (const y of [0.3, 0.72, 1, 9.9, 10.25, 10.63]) {
        w.cyl(x, y, z, 1.15, 1.27, 0.28, 108, 12)
      }
      for (const dz of [-2.45, 0, 2.45]) {
        w.rod([x, 10.6, z], [s * 9, 15.5, z + dz * 0.5], 0.26, 102)
        w.rod([s * 9, 15.5, z + dz * 0.5], [0, 20, z + dz], 0.23, 94)
      }
      for (let k = 0; k < 3; k++) {
        w.box(s * 15.82, 6.55, z + 2.35 + k * 1.1, 0.13, 8.7, 0.67, 268)
      }
    }
    for (const x of [1.4, 1.64, 5.8]) w.box(s * x, 0.012, 8, 0.072, 0.02, 24, 157)
  }
  rose(w, -2.35, 9, -9.8)
  for (const x of [-10.6, 5.75, 11.4]) {
    for (let i = -1; i <= 1; i++) {
      w.box(x + i * 1.1, 8.6, -10, 0.82, 9.8 - 2 * Math.abs(i), 0.18, 206)
      for (let k = 0; k < 8; k++) w.box(x + i * 1.1, 5 + k, -9.83, 0.82, 0.09, 0.16, 38)
    }
    arch(w, x, 11, -9.6, 2.15, 4.6, 0.29, 118)
  }
  shafts(w, [
    [[-6, 13, -9], [4, 0, 8], 0.5, 2.3],
    [[-4.8, 13, -9], [5.5, 0, 8], 0.2, 0.82],
    [[-2, 14, -9], [9, 0, 6], 0.85, 2.1],
    [[-14, 11, 0], [-3, 0, 7], 0.6, 2.6],
    [[-15, 11, 1], [-4.5, 0, 8], 0.16, 0.84],
    [[5.85, 13, -9], [13, 0, 4], 0.74, 2],
  ])
}

function timekeeper(w) {
  const x = -2.35,
    z = -4.6
  for (let i = 0; i < 5; i++)
    w.cyl(x, 0.22 + i * 0.43, z, 2.55 - i * 0.23, 2.6 - i * 0.23, 0.43, 94 + i * 12, 12)
  // Hollow cowl around an ivory skull, backed by a thin dial.
  w.ring(x, 8.12, z - 0.55, 1.74, 0.09, 58)
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24
    w.box(x + cos(a) * 1.68, 8.12 + sin(a) * 1.68, z - 0.55, i % 2 ? 0.2 : 0.43, 0.08, 0.14, 64, a)
  }
  w.cyl(x, 4.45, z, 0.84, 1.55, 4.65, 44, 14)
  w.cyl(x, 6.27, z, 1.38, 0.69, 1.74, 56, 12)
  w.ball(x, 7.92, z, 1.15, 1.5, 0.95, 58)
  w.ball(x, 7.95, z + 0.42, 1, 1.22, 0.72, 10)
  w.ball(x, 8.11, z + 0.95, 0.65, 0.73, 0.51, 219)
  w.box(x, 7.56, z + 1.1, 0.86, 0.43, 0.56, 182)
  w.box(x, 7.53, z + 1.41, 0.74, 0.22, 0.08, 20)
  w.ball(x, 7.83, z + 1.42, 0.103, 0.16, 0.055, 13)
  for (let i = -3; i <= 3; i++) w.box(x + i * 0.098, 7.53, z + 1.466, 0.076, 0.16, 0.04, 203)
  for (const s of sides) {
    w.ball(x + s * 0.28, 8.13, z + 1.4, 0.215, 0.23, 0.101, 12)
    w.box(x + s * 0.32, 8.37, z + 1.34, 0.5, 0.125, 0.135, 205, s * 0.24)
    w.rod([x + s * 0.87, 8.43, z + 0.67], [x + s * 1.43, 6.65, z + 0.8], 0.22, 76)
    for (let k = 0; k < 7; k++) {
      w.rod(
        [x, 5.12 + 0.26 * k, z + 0.86],
        [x + s * (0.62 + k * 0.067), 5.31 + 0.26 * k, z + 0.52],
        0.08,
        181,
      )
    }
    for (let i = 0; i < 7; i++) {
      const a = (i * PI) / 7
      w.rod(
        [x + s * 0.7 * sin(a), 5.15, z + 0.73 * cos(a)],
        [x + s * 1.42 * sin(a), 2.2, z + 1.42 * cos(a)],
        0.135,
        i % 2 ? 87 : 61,
      )
    }
    const elbow = [x + 1.77 * s, 5.22, z + 0.53]
    const hand = [x + 1.11 * s, 5.89, z + 1.77]
    w.rod([x + s, 6.8, z], elbow, 0.51, 61)
    w.rod(elbow, hand, 0.18, 191)
    w.ball(...hand, 0.25, 0.23, 0.25, 196)
    for (let k = 0; k < 4; k++) {
      w.rod([hand[0], 5.78 + 0.093 * k, hand[2]], [x + s * 0.64, 5.72 + 0.119 * k, z + 1.96], 0.043, 223)
    }
    w.rod([x + s * 0.72, 4.42, z + 1.78], [x + s * 0.72, 6.75, z + 1.78], 0.052, 188)
    w.cyl(x, 5.58 + s * 1.15, z + 1.78, 0.82, 0.82, 0.12, 113, 16)
  }
  w.cyl(x, 6.12, z + 1.78, 0.56, 0.04, 1.03, 231, 12)
  w.cyl(x, 5.05, z + 1.78, 0.04, 0.56, 1.03, 174, 12)
}

function gallery(w) {
  // Each effigy has its own silhouette: crown, purse, rose, mirror, cup,
  // clenched fists and a head resting on the folded arms.
  const positions = [-12.35, -9.2, -6.05, 1.42, 4.65, 7.88, 11.11]
  positions.forEach((x, i) => {
    const z = -6.3 + 0.035 * x * x
    const y = 2.72 + 0.11 * Math.abs(x)
    w.box(x, y / 2, z, 2.4, y, 2, 75)
    w.box(x, y / 2, z + 1, 1.83, y - 0.66, 0.1, 48)
    for (const h of [0.18, y - 0.36, y - 0.1]) w.box(x, h, z, 2.7, 0.2, 2.3, 146)
    for (const s of sides) {
      w.cyl(x + s * 1.32, y + 1.35, z - 0.62, 0.12, 0.17, 2.7, 135, 8)
      w.cyl(x + s * 1.32, y + 3.34, z - 0.62, 0.01, 0.25, 1.36, 164, 8)
    }
    arch(w, x, y + 2.64, z - 0.62, 1.32, 2.28, 0.145, 162)
    arch(w, x, y + 2.64, z - 0.62, 1.11, 1.9, 0.065, 89)
    w.ring(x, y + 3.74, z - 0.64, 0.29, 0.065, 142)
    const head = y + (i === 6 ? 2.15 : 2.67)
    w.cyl(x, y + 0.8, z, 0.39, 0.77, 1.6, 145, 9)
    w.cyl(x, y + 1.89, z, 0.64, 0.38, 0.91, 178, 9)
    for (let j = -2; j <= 2; j++)
      w.rod([x + j * 0.12, y + 1.5, z + 0.3], [x + j * 0.26, y + 0.04, z + 0.58 - j * j * 0.05], 0.084, 193)
    w.ball(x, head, z, 0.39, 0.49, 0.4, 116)
    w.ball(x, head - 0.07, z + 0.15, 0.3, 0.4, 0.29, 201)
    w.box(x, head - 0.09, z + 0.43, 0.08, 0.18, 0.12, 192)
    for (const s of sides) {
      w.box(x + s * 0.133, head, z + 0.42, 0.144, 0.044, 0.045, 60, s * 0.2)
      const elbow = [x + s * 0.73, y + (i === 5 ? 2.48 : 1.6), z + 0.29]
      const hand = [
        x + s * (i === 5 ? 0.91 : 0.29),
        y + [2.42, 1.46, 2.12, 2.31, 1.95, 3.06, 1.9][i],
        z + 0.73,
      ]
      w.rod([x + s * 0.46, y + 2.15, z], elbow, 0.216, 164)
      w.rod(elbow, hand, 0.138, 190)
      w.ball(...hand, 0.16, 0.2, 0.14, 197)
    }
    if (i === 0)
      for (let j = -2; j <= 2; j++)
        w.cyl(x + j * 0.17, head + 0.5, z + 0.15, 0, 0.138, 0.6 - Math.abs(j) * 0.1, 214, 5)
    if (i === 1) w.ball(x, y + 1.28, z + 0.72, 0.45, 0.47, 0.36, 111)
    if (i === 2)
      for (let j = 0; j < 6; j++)
        w.ball(
          x + 0.17 * cos((j * PI) / 3),
          y + 2.15 + 0.17 * sin((j * PI) / 3),
          z + 0.82,
          0.14,
          0.14,
          0.12,
          68,
        )
    if (i === 3) w.ring(x + 0.5, head + 0.04, z + 0.68, 0.36, 0.072, 211)
    if (i === 4) w.cyl(x, y + 2.08, z + 0.82, 0.43, 0.13, 0.43, 99, 10)
  })
}

function candles(w) {
  const flames = []
  function candle(x, y, z) {
    const h = 0.22 + 0.14 * (1 + sin(flames.length * 73))
    w.cyl(x, y + h / 2, z, 0.054, 0.062, h, 214, 8)
    w.ball(x, y + h + 0.092, z, 0.048, 0.125, 0.048, 360)
    flames.push(new THREE.Matrix4().makeTranslation(x, y + h + 0.1, z))
  }
  for (const s of sides) {
    for (let i = 0; i < 26; i++) {
      const z = -1 + i * 0.57
      candle(s * 6.68, 0.44, z)
      candle(s * 7.03, 0.44, z + 0.16)
    }
    w.box(s * 6.88, 0.22, 6.2, 1, 0.44, 15.7, 69)
    for (const x of [s * 6.89, s * 10.6]) {
      for (const z of [1.2, 8.9, 15.6]) {
        w.cyl(x, 1.6, z, 0.07, 0.15, 3.2, 164, 12)
        for (let i = -3; i <= 3; i++) {
          const y = 3.29 - Math.abs(i) * 0.23
          w.rod([x, 1.7, z], [x + i * 0.37, y - 0.33, z], 0.055, 151)
          w.cyl(x + i * 0.37, y - 0.19, z, 0.047, 0.054, 0.38, 166, 10)
          w.cyl(x + i * 0.37, y, z, 0.14, 0.09, 0.09, 188, 10)
          candle(x + i * 0.37, y, z)
        }
      }
    }
    for (let j = 0; j < 7; j++) {
      w.box(s * 10.25, 0.62, 3.4 + j * 2.25, 5.8, 1.22, 0.19, 58)
      w.box(s * 10.25, 0.53, 3.05 + j * 2.25, 5.8, 0.18, 0.74, 85)
    }
  }
  for (let i = 0; i < 35; i++) candle(3.3 + 2.47 * cos((i * TAU) / 35), 0.68, 6 + 2.47 * sin((i * TAU) / 35))

  // Camera-facing aureoles in a single draw, each with its own flicker phase.
  const time = { value: 0 }
  const material = new THREE.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      uniform float time;
      varying vec2 p;
      varying float intensity;
      void main(){
        p=uv-.5;
        vec4 origin=instanceMatrix[3];
        float phase=dot(origin.xyz,vec3(19.,63.,8.));
        intensity=.48+.12*sin(time*10.+phase)+.08*sin(time*17.-phase);
        vec4 center=modelViewMatrix*origin;
        center.xy+=position.xy*(.62+intensity);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      varying vec2 p;
      varying float intensity;
      void main(){
        gl_FragColor=vec4(vec3(1.),intensity*exp(-8.*length(p)));
      }`,
  })
  const halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, flames.length)
  flames.forEach((matrix, i) => halos.setMatrixAt(i, matrix))
  w.scene.add(halos)
  w.tick((t) => {
    time.value = t
  })
}

function preacher(w) {
  const x = 3.3,
    z = 6
  for (let i = 0; i < 5; i++)
    w.cyl(x, 0.115 + i * 0.23, z, 3.2 - i * 0.32, 3.2 - i * 0.32, 0.23, 85 + i * 18, 16)
  w.cyl(x, 2.42, z, 0.48, 1.02, 2.54, 24, 12)
  w.cyl(x, 3.6, z, 0.82, 0.48, 0.95, 31, 10)
  for (const s of sides) {
    w.box(x + s * 0.31, 3.13, z + 0.65, 0.18, 1.91, 0.09, 205, s * 0.088)
    w.box(x + s * 0.31, 2.34, z + 0.71, 0.2, 0.065, 0.065, 42)
    w.box(x + s * 0.39, 3.05, z + 1.05, 0.8, 0.075, 0.72, 228, s * 0.19, 0, 0.22)
  }
  w.cyl(x, 2.05, z + 1.01, 0.28, 0.52, 1.78, 61, 8)
  w.box(x, 2.92, z + 1.06, 1.8, 0.13, 0.92, 84, 0, 0, 0.22)
  w.cyl(x, 4.08, z, 0.34, 0.42, 0.24, 215, 12)
  const lamp = light(w, x - 1, 3.47, z + 1.63, 11, 5)
  light(w, -2.35, 6.54, -1.25, 10, 6)
  puppets(w, ({ ball, rod, box }, t) => {
    const y = 4.61 + 0.048 * sin(3 * t)
    const speak = 0.5 + 0.5 * sin(14 * t + sin(6 * t))
    ball(x, y, z, 0.396, 0.546, 0.414, 184)
    ball(x, y + 0.277, z - 0.055, 0.426, 0.352, 0.427, 49)
    box(x, y - 0.067, z + 0.413, 0.083, 0.197, 0.11, 184)
    ball(x, y - 0.26, z + 0.35, 0.125, 0.018 + 0.048 * speak, 0.04, 18)
    for (const s of sides) {
      box(x + s * 0.165, y + 0.05, z + 0.38, 0.19, 0.055, 0.074, 31, s * 0.23)
      const gesture = 0.5 + 0.5 * sin(1.75 * t + s)
      const elbow = [x + s * 1.06, 3.55 + gesture * 0.39, z + 0.19]
      const hand = [x + s * (1.57 - gesture * 0.13), 3.98 + gesture * 0.81, z + 0.53]
      rod([x + s * 0.57, 3.86, z], elbow, 0.306, 27)
      ball(...elbow, 0.3, 0.3, 0.31, 27)
      rod(elbow, hand, 0.234, 35)
      ball(...hand, 0.16, 0.238, 0.108, 196, -s * 0.38)
      for (let j = -2; j <= 1; j++) {
        rod(
          [hand[0] + j * 0.06, hand[1] + 0.1, hand[2]],
          [hand[0] + j * 0.077 + s * 0.113, hand[1] + 0.38 - j * j * 0.026, hand[2] - 0.032],
          0.036,
          194,
        )
      }
    }
    lamp.intensity = 10 + sin(t * 11) * 0.77 + sin(t * 17) * 0.67
  })
}

export function cathedral(w) {
  nave(w)
  gallery(w)
  timekeeper(w)
  candles(w)
  preacher(w)
  w.hot(
    [3.26, 5.55, 6],
    'The sermon',
    'A lone voice rises through the crypt. Each time the hands open, a hundred little flames answer.',
  )
  w.hot(
    [-2.35, 6, -2.5],
    'The keeper of time',
    'Death holds the two halves of an hourglass in balance. Neither half can keep what it receives.',
  )
  w.hot(
    [9.75, 7.4, -3.7],
    'Seven witnesses',
    'Pride, greed, lust, envy, gluttony, wrath and sloth stand in judgment. Look for the crown, the mirror and the cup.',
  )
  return { eye: [0, 3.9, 19.6], target: [0, 5.1, 0], walk: [0, 1.7, 13], extent: 14, fog: 0.022, sky: false }
}

// A rolling height field with broken vertical light tracks from the windows.
// Displace the surface on the GPU; the finer ripples only affect the normals.
function flood(w) {
  const time = { value: 0 }
  const geometry = new THREE.PlaneGeometry(80, 96, 176, 208)
  geometry.rotateX(-PI / 2)
  const waves = `
    uniform float time;
    varying vec3 world;
    float swell(vec2 p) {
      return .11*sin(1.36*p.y+.9*sin(p.x)-2.8*time)
          + .085*sin(1.9*p.x+.8*p.y+2.1*time)
          + .056*cos(2.8*p.y-1.5*p.x-3.6*time);
    }`
  const material = new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader:
      waves +
      `
      void main() {
        world=(modelMatrix*vec4(position,1.)).xyz;
        world.y+=swell(world.xz);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:
      waves +
      `
      float height(vec2 p) {
        return swell(p)+.018*sin(9.*p.x-14.*p.y+5.*time)
          + .013*sin(11.*p.y+5.*sin(p.x*2.3)-6.*time);
      }
      void main() {
        vec2 p=world.xz;
        vec2 e=vec2(.025,0.);
        vec3 n=normalize(vec3(height(p-e)-height(p+e),.05,height(p-e.yx)-height(p+e.yx)));
        vec3 ray=reflect(normalize(world-cameraPosition),n);
        float glint=pow(max(dot(ray,normalize(vec3(-.4,.52,-1.))),0.),32.);
        float street=p.x-.18*p.y+1.35*n.x;
        float stripe=pow(.5+.5*cos(2.5*street),6.);
        float light=.028+.25*smoothstep(-.06,.54,ray.y)+stripe*.46+glint*1.8;
        float foam=sin(4.*length(p-vec2(9.,.8))-6.*time+2.*n.x);
        light+=smoothstep(.45,.92,foam)*exp(-.5*distance(p,vec2(9.,.8)));
        float haze=1.-exp(-.00046*dot(cameraPosition-world,cameraPosition-world));
        gl_FragColor=vec4(vec3(mix(light,.68,haze)),1.);
      }`,
  })
  const water = new THREE.Mesh(geometry, material)
  water.position.set(0, -0.29, -17)
  w.scene.add(water)
  w.tick((t) => {
    time.value = t
  })
}

function tenements(w) {
  // Submerged ground storeys and fractured catwalks frame the flooded avenue.
  for (const s of sides) {
    for (let i = 0; i < 8; i++) {
      const x = s * (14.8 + 2 * sin(i * 17))
      const z = 9 - i * 8.5
      const h = 11 + 6 * (1 + cos(i * 9 + s))
      w.box(x, h / 2 - 2, z, 6, h + 4, 8.1, 67 + (i % 4) * 15)
      for (let k = 0; k < 3; k++) w.box(x, h + k * 1.42, z, 6.3 - k * 1.52, 1.54, 7.9 - k * 1.4, 82)
      for (let j = 0; j < 5; j++) {
        w.box(x - s * 3, h / 2, z + j * 1.8 - 3.6, 0.44, h + 1, 0.19, 125)
        w.box(x + j * 1.36 - 2.72, h / 2, z + 4, 0.21, h + 1, 0.39, 115)
      }
      for (let k = 0; k < h / 2; k++) {
        const y = k * 2 + 0.19
        for (let j = 0; j < 4; j++) {
          const shade = (i * 9 + j * 4 + k * 3) % 7 < 2 ? 268 : 27
          w.box(x - s * 3.03, y, z + j * 1.8 - 2.7, 0.12, 1.38, 1.18, shade)
          w.box(x + j * 1.36 - 2.04, y, z + 4.08, 0.84, 1.38, 0.1, shade)
        }
        w.box(x, y + 0.84, z, 6.37, 0.145, 8.25, 126)
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = s * (1.5 + i * 3.55)
      const h = 12 + 8 * sin(i * 4 + s)
      w.box(x, h / 2, -38, 3.4, h, 5, 91)
      w.box(x, h, -38, 2.7, 3, 4, 65)
      w.cyl(x, h + 3, -38, 0, 0.96, 4, 103, 6)
      for (let j = -1; j <= 1; j++) w.box(x + j * 0.93, h / 2, -35.44, 0.37, h * 0.84, 0.08, 175)
    }
  }
  for (const z of [-17, -27]) {
    w.box(0, 2.84, z, 25, 0.38, 2, 49)
    for (let i = -6; i <= 6; i++) {
      w.box(2 * i, 3.54, z + 0.87, 0.14, 1.09, 0.14, 69)
      w.rod([2 * i, 3.1, z + 0.87], [2 * i + 2, 4, z + 0.87], 0.055, 58)
    }
    w.box(0, 4.02, z + 0.87, 26, 0.12, 0.14, 59)
  }
  for (const s of sides) {
    w.box(s * 7.5, 0.48, -10, 0.28, 2.56, 0.28, 43)
    w.box(s * 7.5, 1.94, -10, 0.67, 0.63, 0.67, 282)
    w.glow(s * 7.5, 1.94, -9.6, 3, 0.66)
  }
}

function spillway(w) {
  w.box(9, 1.77, -3.06, 6, 5.3, 3.55, 75)
  for (let i = -1; i <= 1; i++) {
    w.ring(9 + 1.7 * i, 2.65, -1.18, 0.76, 0.13, 171)
    w.cyl(9 + 1.7 * i, 2.65, -1.26, 0.73, 0.73, 0.22, 18, 24, 0, PI / 2)
  }
  for (let i = 0; i < 8; i++) w.box(6.45 + i * 0.72, 4.99, -1.32, 0.074, 1.16, 0.074, 48)
  w.box(9, 5.57, -1.32, 5.46, 0.09, 0.09, 62)
  const flow = (i, f) => {
    const x = 9 + ((i % 3) - 1) * 1.7 + 0.53 * sin(i * 23)
    return [
      x + f * 0.31 * sin(i),
      2.52 + cos(i * 53) * 0.29 + 0.46 * f - 3.35 * f * f,
      -1.2 + f * (2.1 + 0.44 * cos(i)),
    ]
  }
  for (let i = 0; i < 30; i++) {
    for (let k = 0; k < 6; k++) w.rod(flow(i, k / 6), flow(i, (k + 1) / 6), 0.142, 119 + (i % 5) * 25)
  }
  return ({ ball }, t) => {
    for (let i = 0; i < 120; i++) {
      const f = (i * 0.618 + t * (1.1 + 0.29 * sin(i))) % 1
      const [x, y, z] = flow(i, f)
      ball(x, y + 0.13, z + 0.19, 0.087, 0.155, 0.092, 231)
      const r = 0.09 + 0.15 * (1 - f)
      ball(x + 0.72 * sin(i * 17) * f, 3.2 * f * (1 - f) - 0.18, 0.8 + f * (1.1 + cos(i)), r, r, r, 220)
    }
  }
}

function belfry(w) {
  const x = -5,
    z = -4
  for (const s of sides) {
    const u = x + s * 3.39
    w.box(u, 5.4, z, 1.05, 13.8, 2.2, 49)
    for (let k = -1; k <= 1; k++) w.box(u + k * 0.35, 6.8, z + 1.08, 0.18, 12.36, 0.29, 135)
    for (const y of [0.6, 2.04, 6.48, 10.06, 11.79, 12.97]) w.box(u, y, z, 1.6, 0.32, 2.64, 117)
    w.cyl(u, 14.71, z, 0, 0.84, 4.4, 86, 6)
    w.rod([u, 10.24, z + 0.2], [x + s * 9, 4.83, z - 3], 0.118, 62)
    w.rod([u, 10.24, z + 0.2], [x + s * 11, 2.23, z - 3], 0.061, 62)
  }
  arch(w, x, 10.15, z + 0.77, 3.23, 3.96, 0.35, 57)
  arch(w, x, 10.15, z + 0.77, 2.88, 3.52, 0.11, 167)
  w.box(x, 11.18, z, 7, 0.36, 0.83, 42)
  w.box(x, 11.39, z, 7, 0.085, 0.92, 138)
  w.ring(x, 12.27, z, 0.74, 0.095, 85)
  w.glow(x, 8.94, z - 1.7, 12, 0.49)
  const profile = [
    [0, -0.31],
    [0.64, -0.38],
    [0.87, -0.62],
    [0.93, -1.35],
    [1.08, -1.91],
    [1.41, -2.41],
    [1.68, -2.59],
    [1.68, -2.74],
    [1.43, -2.74],
    [1.17, -2.53],
    [0.75, -1.63],
    [0, -1.35],
  ]
  const bell = new THREE.Group()
  const bronze = new THREE.MeshStandardMaterial({
    color: 0xacacac,
    metalness: 0.61,
    roughness: 0.32,
    side: THREE.DoubleSide,
  })
  bell.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        profile.map((p) => new THREE.Vector2(...p)),
        48,
      ),
      bronze,
    ),
  )
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.325, 14, 10), bronze)
  clapper.position.y = -2.83
  bell.add(clapper)
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.75, 12), bronze)
  stem.position.y = -1.39
  bell.add(stem)
  bell.position.set(x, 11.1, z)
  w.scene.add(bell)
  w.tick((t) => {
    bell.rotation.z = 0.56 * sin(t * 2.96)
    clapper.position.x = -0.62 * cos(t * 2.96)
    stem.rotation.z = clapper.position.x * 0.35
    stem.position.x = clapper.position.x / 2
  })
  // A continuous stair orbit hides the descent around the back of the tower.
  const route = (a) => [x + 4.62 * sin(a), 4.05 + 2.14 * sin(a), z + 3.48 * cos(a)]
  for (let i = 0; i < 66; i++) {
    const a = (TAU * i) / 66
    const [u, y, d] = route(a)
    const [v, h, e] = route(a + TAU / 66)
    w.box(u, y - 0.155, d, 0.62, 0.3, 1.27, 117, 0, Math.atan2(3.48 * sin(a), 4.62 * cos(a)))
    w.rod([u, y - 0.48, d], [v, h - 0.48, e], 0.18, 45)
    if (i % 6 === 0) w.rod([u, y - 0.16, d], [x + 3.39 * Math.sign(u - x), 0.22, z], 0.124, 77)
  }
  return ({ ball, rod, box }, t) => {
    for (let i = 0; i < 2; i++) {
      const a = t * 0.79 + 0.52 - i * 0.92
      const [u, y, d] = route(a)
      const stride = t * 12.8 + i * 2
      const h = y + 0.82 + 0.088 * Math.abs(sin(stride))
      const tone = i ? 33 : 185
      const at = (f, dy, side = 0) => [u + f * cos(a) + side * sin(a), h + dy, d - f * sin(a) + side * cos(a)]
      rod(at(0, 0), at(0.23, 0.62), 0.217, tone)
      ball(...at(0.3, 0.88), 0.178, 0.236, 0.184, 137)
      ball(...at(0.28, 0.99), 0.2, 0.155, 0.206, 32)
      box(...at(0.31, 0.99), 0.47, 0.044, 0.48, 35)
      for (const s of sides) {
        const swing = s * sin(stride)
        const knee = at(0.08 + swing * 0.31, -0.32 + 0.12 * swing, s * 0.13)
        const foot = at(-0.13 + swing * 0.51, -0.79 + 0.25 * Math.max(0, s * cos(stride)), s * 0.14)
        rod(at(0, 0, s * 0.09), knee, 0.105, 37)
        rod(knee, foot, 0.084, 39)
        ball(...foot, 0.144, 0.074, 0.124, 21)
        const elbow = at(0.16 - 0.34 * swing, 0.33, s * 0.22)
        rod(at(0.2, 0.56, s * 0.17), elbow, 0.093, tone)
        rod(elbow, at(0.47 - 0.37 * swing, 0.51 - swing * 0.19, s * 0.24), 0.078, tone)
      }
      if (!i) {
        const end = at(-0.51, 0.57 + 0.15 * cos(stride))
        rod(at(0.22, 0.62), end, 0.083, 41)
        rod(end, at(-0.93, 0.58 - 0.12 * sin(stride)), 0.064, 41)
      }
    }
  }
}

function truce(w) {
  const x = 2.55,
    z = 7.35
  w.box(x, -0.53, 17, 4.6, 1.06, 15.5, 72)
  for (let i = 0; i < 3; i++)
    w.cyl(x, -0.04 + i * 0.22, z, 3.89 - 0.31 * i, 3.94 - 0.31 * i, 0.28, 91 + i * 21, 24)
  w.ring(x, 0.548, z, 2.97, 0.052, 194, PI / 2)
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24
    w.box(x + 2.74 * sin(a), 0.55, z + 2.74 * cos(a), 0.1, 0.025, 0.29, 192, 0, a)
  }
  for (const s of sides) {
    w.box(x + s * 2.19, 0.09, 17.22, 0.21, 0.24, 14.3, 153)
    for (let i = 0; i < 5; i++) w.box(x + s * 2.19, 0.62, 11.2 + 2.69 * i, 0.23, 1.22, 0.26, 52)
  }

  // The white mantle behind the clasp keeps the hands legible over the water.
  const back = z - 0.77
  w.cyl(x, 1.84, back, 0.48, 0.93, 2.58, 194, 14)
  w.cyl(x, 3.53, back, 0.745, 0.48, 1.07, 217, 12)
  w.cyl(x, 4.18, back, 0.23, 0.26, 0.44, 173, 12)
  for (const s of sides) {
    w.rod([x + s * 0.58, 4, back + 0.28], [x, 2.94, back + 0.53], 0.084, 45)
    w.rod([x + s * 0.48, 3.84, back + 0.49], [x + s * 0.65, 0.61, back + 0.54], 0.063, 147)
  }
  w.ball(x, 3, back + 0.59, 0.128, 0.15, 0.09, 55)
  for (const s of sides) {
    const u = x + s * 1.85
    const coat = s < 0 ? 38 : 93
    for (const k of sides) {
      const foot = [u + k * 0.32, 0.72, z - 0.12 * k]
      w.ball(...foot, 0.36, 0.155, 0.26, 24)
      w.rod(foot, [u + k * 0.22, 2.48, z], 0.207, coat)
    }
    w.cyl(u, 2.98, z, 0.62, 0.48, 1.39, coat, 10)
    w.cyl(u, 3.71, z, 0.196, 0.23, 0.46, 159, 10)
    w.ball(u, 3.47, z, 0.67, 0.26, 0.56, coat)
    if (s < 0) {
      w.cyl(u, 2.26, z, 0.46, 0.59, 0.61, 32, 10)
      for (const k of sides) {
        w.rod([u + k * 0.29, 3.61, z + 0.47], [u, 2.91, z + 0.57], 0.095, 155)
      }
      w.box(u, 3.4, z + 0.56, 0.125, 0.54, 0.08, 237)
    } else {
      w.box(u, 2.91, z + 0.49, 0.61, 0.78, 0.14, 38)
      for (const k of sides) {
        w.box(u + k * 0.305, 3.42, z + 0.47, 0.133, 0.6, 0.14, 46, -k * 0.13)
        w.ball(u + k * 0.26, 3.19, z + 0.59, 0.046, 0.046, 0.046, 215)
      }
      w.cyl(u, 2.42, z, 0.52, 0.52, 0.14, 27, 12)
    }
    const elbow = [u + s * 0.61, 2.76, z + 0.1]
    w.rod([u + s * 0.39, 3.43, z], elbow, 0.208, coat)
    w.rod(elbow, [u + s * 0.48, 2.08, z + 0.36], 0.17, coat)
    w.ball(u + s * 0.48, 2.02, z + 0.36, 0.147, 0.235, 0.146, 178)
  }
  light(w, x, 3.63, z + 2.41, 6, 5)
  const halo = w.glow(x, 2.77, z + 1.3, 2, 0.15)
  return ({ ball, rod, box }, t) => {
    const clasp = THREE.MathUtils.smoothstep(cos(t * 1.14), -0.87, -0.17)
    const y = 2.54 + clasp * (0.23 + 0.093 * sin(5.7 * t))
    halo.position.y = y
    halo.material.opacity = clasp * 0.16
    for (const s of [-1, 0, 1]) {
      const u = x + s * (1.85 - 0.085 * clasp)
      const h = (s ? 4.13 : 4.61) + 0.04 * cos(t * 2.28 + s)
      const d = s ? z : back
      const turn = -s * 1.04
      const face = (side, up, front) => [
        u + side * cos(turn) + front * sin(turn),
        h + up,
        d + front * cos(turn) - side * sin(turn),
      ]
      ball(u, h, d, 0.369, 0.503, 0.374, s === 1 ? 155 : 189, s * 0.116)
      ball(...face(0, 0.24, -0.052), 0.403, 0.312, 0.406, 34)
      box(...face(0, -0.043, 0.374), 0.086, 0.176, 0.112, 166, 0, turn)
      box(...face(0, -0.211, 0.334), 0.154, 0.026, 0.041, 49, 0, turn)
      for (const k of sides) {
        box(...face(0.153 * k, 0.062, 0.341), 0.151, 0.052, 0.048, 40, 0.17 * k, turn)
        ball(...face(0.347 * k, -0.047, -0.017), 0.084, 0.127, 0.092, 151)
      }
      if (s === 1) {
        ball(u, h + 0.304, d, 0.46, 0.281, 0.435, 52)
        box(...face(0, 0.19, 0.321), 0.77, 0.07, 0.57, 40, 0, turn)
      }
      if (!s) continue
      const coat = s < 0 ? 38 : 93
      const handX = x + s * (0.1 + (1 - clasp) * 0.49)
      const elbow = [u - s * 0.61, 2.73, z + 0.51]
      const wrist = [handX + s * 0.23, y, z + 0.89]
      const hand = [handX, y, z + 0.93]
      rod([u - s * 0.29, 3.46, z + 0.23], elbow, 0.236, coat)
      ball(...elbow, 0.212, 0.219, 0.21, coat)
      rod(elbow, wrist, 0.186, coat)
      rod(wrist, hand, 0.155, 221)
      ball(...hand, 0.253, 0.169, 0.173, 150 - s * 23, s * 0.23)
      ball(handX - s * 0.096, y + 0.111, z + 1, 0.125, 0.085, 0.106, 181, -s * 0.41)
      for (let j = 0; j < 4; j++) {
        ball(handX - s * 0.11, y - 0.101 + j * 0.054, z + 1.067, 0.132, 0.036, 0.046, 164 - s * 29, s * 0.16)
      }
      const guide = [handX + s * 0.241, y - 0.21, z + 0.74]
      const sleeve = [x + s * 0.86, 3.01, back + 0.49]
      rod([x + s * 0.49, 3.91, back], sleeve, 0.215, 211)
      rod(sleeve, guide, 0.172, 188)
      ball(...guide, 0.21, 0.121, 0.153, 171, s * 0.17)
    }
  }
}

export function finale(w) {
  flood(w)
  tenements(w)
  const spray = spillway(w)
  const runners = belfry(w)
  const handshake = truce(w)
  puppets(w, (rig, t) => {
    spray(rig, t)
    runners(rig, t)
    handshake(rig, t)
  })
  shafts(w, [
    [[-6, 14, -8], [3, 0, 5], 0.8, 2.4],
    [[-5, 14, -8], [5, 0, 5], 0.24, 0.91],
    [[-9, 14, -9], [0, 0, 7], 0.51, 1.61],
    [[1, 16, -9], [11, 0, 4], 1.6, 3.56],
  ])
  w.hot(
    [-5, 8.48, -2.3],
    'The alarm',
    'Two figures race up the spiral stair. Above them the great bell counts out the last minutes of the old city.',
  )
  w.hot(
    [9, 3.98, -0.57],
    'The deluge',
    'The sluices have given way. Streets become canals, and the lowest windows go out beneath the waves.',
  )
  w.hot(
    [2.55, 2.08, 8.22],
    'Common ground',
    'The mediator draws two hands together. For a moment the builder and the owner stand on the same small patch of dry stone.',
  )
  return { eye: [0, 5.4, 20], target: [0, 4.1, 0], walk: [2.55, 1.7, 13], extent: 14, fog: 0.02, sky: true }
}
