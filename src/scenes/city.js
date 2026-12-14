import * as T from 'three'

const TAU = 2 * Math.PI
function searchlight(w, x, y, z, angle, length = 76) {
  const geometry = new T.CylinderGeometry(5, 0.14, length, 32, 1, true).translate(0, length / 2, 0)
  const beam = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `varying float edge,height;void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      edge=dot(normalMatrix*normal,normalize(-p.xyz));
      height=uv.y;
      gl_Position=projectionMatrix*p;
    }`,
      fragmentShader: `varying float edge,height;void main(){
      float body=smoothstep(.0,.78,abs(edge));
      gl_FragColor=vec4(1.,1.,1.,.18*body*pow(1.-height,1.8));
    }`,
    }),
  )
  beam.position.set(x, y, z)
  w.scene.add(beam)
  w.glow(x, y, z, 4)
  w.tick((t) => {
    beam.rotation.z = angle + 0.21 * Math.sin(t * 0.27 + x)
    beam.rotation.x = -0.16
  })
}

function expressway(w, a, b, width, rail = false) {
  const v = new T.Vector3(...a),
    end = new T.Vector3(...b)
  const d = end.clone().sub(v),
    length = d.length(),
    dir = d.normalize(),
    side = new T.Vector3(-dir.z, 0, dir.x)
  const point = (u, h = 0, s = 0) =>
    v
      .clone()
      .lerp(end, u)
      .addScaledVector(side, s)
      .add(new T.Vector3(0, h, 0))
      .toArray()
  const yaw = Math.atan2(-dir.z, dir.x)
  const deck = (h, s, b, c, shade) => w.box(...point(0.5, h, s), length, b, c, shade, 0, yaw)
  deck(0, 0, 0.36, width, 83)
  deck(-1.13, 0, 0.16, width * 0.88, 75)
  const n = Math.ceil(length / 1.55)
  for (const k of [-1, 1]) {
    const edge = k * width * 0.48
    deck(0.24, edge, 0.27, 0.13, 183)
    deck(-0.31, edge, 0.1, 0.1, 229)
    deck(0.46, edge, 0.035, 0.065, 258)
    if (rail) deck(0.31, edge * 0.44, 0.26, 0.18, 135)
    for (let i = 0; i < n; i++) {
      w.rod(point(i / n, -0.14, edge), point((i + 0.5) / n, -1.12, edge), 0.081, 94)
      w.rod(point((i + 0.5) / n, -1.12, edge), point((i + 1) / n, -0.14, edge), 0.081, 94)
      w.rod(point(i / n, 0.17, edge), point(i / n, 0.47, edge), 0.042, 85)
    }
  }
  for (let i = 0; i < 10; i++) {
    const u = i / 10
    w.box(...point(u, -1 - a[1] / 2), 1.1, Math.max(1, a[1] + 4), width * 0.76, 97, 0, yaw)
    for (const k of [-1, 1]) {
      w.rod(point(u, -4), point(u + (k * 3) / length, -0.9), 0.24, 102)
      w.rod(point(u, 0.25, width * 0.45 * k), point(u, 1.7, width * 0.45 * k), 0.036, 83)
      w.ball(...point(u, 1.76, width * 0.45 * k), 0.1, 0.13, 0.1, 340)
    }
  }
  const count = rail ? 5 : 26,
    color = new T.Color(),
    dummy = new T.Object3D()
  const traffic = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), count * 3)
  for (let i = 0; i < count; i++) {
    traffic.setColorAt(3 * i, color.setScalar(rail ? 0.54 : i % 3 ? 0.032 : 0.37))
    traffic.setColorAt(3 * i + 1, color.setScalar(0.012))
    traffic.setColorAt(3 * i + 2, color.setScalar(1.4))
  }
  traffic.frustumCulled = false
  w.scene.add(traffic)
  w.tick((t) => {
    for (let i = 0; i < count; i++) {
      const sign = rail ? 1 : i % 2 ? -1 : 1,
        u = T.MathUtils.euclideanModulo(
          (rail ? 0.53 - (i * 4.25) / length : i * 0.382) +
            (sign * t * (rail ? 4.3 : 2.8 + (i % 3) * 0.4)) / length,
          1,
        )
      const part = (j, h, l, b, c, offset = 0) => {
        dummy.position.set(...point(u + (offset * sign) / length, h, rail ? 0 : sign * width * 0.23))
        dummy.rotation.y = yaw
        dummy.scale.set(l, b, c)
        dummy.updateMatrix()
        traffic.setMatrixAt(i * 3 + j, dummy.matrix)
      }
      if (rail) {
        part(0, 0.98, 4, 1.06, 1.2)
        part(1, 1.11, 3.82, 0.36, 1.21)
        part(2, 0.82, 3.92, 0.043, 1.23)
      } else {
        part(0, 0.39, 0.87, 0.29, 0.39)
        part(1, 0.61, 0.48, 0.18, 0.34)
        part(2, 0.43, 0.05, 0.05, 0.3, 0.443)
      }
    }
    traffic.instanceMatrix.needsUpdate = true
  })
}

function babel(w) {
  // Fluted buttresses fan into a stack of cantilevered observation decks.
  w.cyl(0, 19, 0, 7.6, 11.4, 40, 115, 48)
  for (let i = 0; i < 48; i++) {
    const a = (i * TAU) / 48,
      s = Math.sin(a),
      c = Math.cos(a),
      thick = i % 4 === 0
    const radial = (r, y, width, height, depth, col, tilt = 0) =>
      w.box(s * r, y, c * r, width, height, depth, col, 0, a, tilt)
    radial(9.2, 19, thick ? 1.85 : 0.86, 39, thick ? 3.7 : 1, thick ? 199 : 162, -0.099)
    radial(10.04, 18, 0.37, 38, thick ? 3.47 : 0.51, 48, -0.099)
    if (thick) {
      radial(12.1, 13, 2.25, 27.8, 2.7, 137, -0.18)
      radial(13.06, 13, 1.3, 27.9, 1.21, 53, -0.18)
    }
    for (let j = 0; j < 30; j++) {
      const height = 13 + j * 0.79
      if ((j + i) % 5 !== 0)
        radial(
          (thick ? 11.89 : 10.39) - (height - 18) * 0.099,
          height,
          0.19,
          0.45,
          0.065,
          (j * 7 + i) % 11 < 3 ? 253 : 117,
        )
    }
  }
  for (let j = 0; j < 9; j++) {
    const r = [9.9, 10.8, 11.55, 11.1, 9.6, 8.3, 6.9, 5.7, 4.4][j],
      y = 37.3 + j * 1.33
    w.cyl(0, y, 0, r, r, 1.35, 54, 80)
    w.cyl(0, y + 0.51, 0, r + 0.28, r + 0.28, 0.36, 212, 80)
    w.cyl(0, y - 0.53, 0, r + 0.15, r + 0.12, 0.09, 204, 80)
    const n = Math.floor(r * 7)
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n
      w.box(r * Math.sin(a), y - 0.12, r * Math.cos(a), 0.23, 0.84, 0.23, i % 4 ? 164 : 232, 0, a)
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24
    w.box(3.4 * Math.sin(a), 49, 3.4 * Math.cos(a), 0.57, 4.7 + (i % 3 === 0 ? 1.5 : 0), 0.63, 182, 0, a)
  }
  w.cyl(0, 49, 0, 3, 3.5, 5, 95)
  for (let i = 0; i < 5; i++) w.cyl(0, 51.4 + i * 0.6, 0, 3.02 - i * 0.54, 3.28 - i * 0.54, 0.6, 176)
  w.cyl(0, 55.7, 0, 0.063, 0.36, 6.1, 137)
  w.ball(0, 58.78, 0, 0.19, 0.19, 0.19, 370)
  w.glow(0, 58.8, 0, 3)
  for (const k of [-1, 1]) searchlight(w, k * 8.1, 43, 2, -k * 1.03)
}

export function city(w) {
  let seed = 147
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  w.box(0, -1, 0, 480, 2, 480, 74)
  babel(w)
  // Light catches a layer of low, shifting cloud between the viaducts.
  for (let i = 0; i < 16; i++) {
    const plume = w.glow(0, 0, 0, 1, 0.135)
    const start = ((i * 31) % 90) - 45
    plume.scale.set(31 + (i % 4) * 6, 7 + (i % 5) * 2, 1)
    w.tick((t) =>
      plume.position.set(start + 4 * Math.sin(i + t * 0.16), 9 + (i % 4) * 2.4, 10 + ((i * 17) % 36)),
    )
  }
  function tower(x, z, h, width, c, detail) {
    const d = width * (0.7 + rand() * 0.47)
    w.facade(x, h / 2, z, width, h, d, c)
    w.box(x, h, z, width * 1.05, 0.37, d * 1.05, c * 0.78)
    const levels = (rand() * 4) | 0
    for (let j = 0; j < levels; j++) {
      const a = 0.79 - j * 0.195
      w.facade(x, h + 1.29 + j * 2.6, z, a * width, 2.6, a * d, c)
      w.box(x, h + 2.5 + j * 2.6, z, a * width + 0.24, 0.22, a * d + 0.24, c * 0.86)
    }
    if (rand() > 0.4) w.cyl(x, h + levels * 2.6 + 2, z, 0.05, 0.17, 4, 110, 8)
    if (!detail) return
    const fins = rand() > 0.34
    for (const k of [-1, 1])
      for (let j = -3; j <= 3; j++) {
        const q = j * 0.156
        if (fins || Math.abs(j) === 3) {
          w.box(x + width * q, h / 2, z + k * d * 0.505, width * 0.044, h + 0.6, 0.29, c * 0.82)
          w.box(x + width * k * 0.505, h / 2, z + d * q, 0.33, h + 0.6, d * 0.041, c * 0.78)
        }
      }
    if (!fins) for (let y = h - 0.8; y > 0; y -= 1.44) w.box(x, y, z, width + 0.36, 0.26, d + 0.36, c * 0.61)
    for (let i = 0; i < 8; i++)
      w.box(x + (rand() - 0.5) * width * 0.6, h + 0.7, z + (rand() - 0.5) * d * 0.6, 1, rand() * 3, 1, 94)
  }
  for (let j = 0; j < 10; j++)
    for (let i = -10; i <= 10; i++) {
      const x = i * 14 + rand() * 3,
        z = -25 - j * 14
      tower(x, z, 10 + rand() * 35, 7 + rand() * 6, 88 + rand() * 151, j < 3)
    }
  for (const k of [-1, 1]) {
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 8; j++) {
        const x = k * (23 + i * 14 + rand() * 3),
          z = -10 + j * 14
        tower(x, z, 9 + rand() * (i === 0 ? 17 : 39), 6 + rand() * 6, 108 + rand() * 121, i < 3)
      }
    tower(k * 25, 6, k < 0 ? 39 : 43, 8.8, 195, true)
    tower(k * 19, 29, k < 0 ? 33 : 27, 6.2, 157, true)
    tower(k * 21 - 4, 49, k < 0 ? 44 : 38, 7.5, 148, true)
    tower(k * 12 - 3, 56, 27, 6, 122, true)
    searchlight(w, k * 18, 32.8, 28, k * 0.73)
    searchlight(w, k * 32, 22, -10, -k * 0.48)
    expressway(w, [k * 7, 11, -60], [k * 7, 11, 85], 3.4)
  }
  expressway(w, [-58, 19, 6], [42, 19, 57], 3.5)
  expressway(w, [-46, 22, 63], [42, 22, -5], 2.4, true)
  expressway(w, [-46, 15, 49], [46, 15, 49], 3.8)
  expressway(w, [-78, 27, -24], [78, 27, -20], 2.1, true)
  for (let i = 0; i < 5; i++) {
    const plane = w.assets.plane.clone()
    plane.traverse((o) => {
      if (o.isMesh) {
        o.geometry = o.geometry.clone()
        o.material = o.material.clone()
      }
    })
    const lod = new T.LOD()
    lod.addLevel(plane, 0)
    const distant = new T.Mesh(new T.BoxGeometry(2, 0.18, 4), new T.MeshBasicMaterial({ color: 0x383838 }))
    lod.addLevel(distant, 100)
    lod.scale.setScalar(i === 0 ? 0.85 : 0.52)
    w.scene.add(lod)
    w.tick((t) => {
      const a = t * (0.084 + 0.018 * i) + [0, 0.95, 2.4, 3.9, 5.2][i]
      lod.position.set(44 * Math.sin(a - 0.28), 38 + i * 2 + 2 * Math.sin(a * 3), 37 * Math.cos(a) - i * 8)
      lod.rotation.set(0.18 + 0.26 * Math.cos(a), a - 0.12, 0.1 * Math.sin(a * 2), 'YXZ')
    })
  }
  w.hot(
    [0, 42, 11],
    'New Tower of Babel',
    'High above the streets, an observation ring commands the entire city. Its terraces grow wider as they rise, reversing the weight of the foundations.',
  )
  w.hot(
    [-22, 30, 28],
    'The skyways',
    'The upper city has no single street level. Aircraft, electric trains and motorcars follow separate lines through the same canyon.',
  )
  w.hot(
    [13, 20, 41],
    'The viaduct',
    'Steel triangles carry the traffic over a second city. Below the bright roadways, shifts of workers keep the lights burning.',
  )
  return { eye: [-4, 30, 74], target: [-4, 32, 0], walk: [-2, 1.7, 36], extent: 83, fog: 0.0082, sky: true }
}

export function workers(w) {
  w.box(0, -0.2, 0, 180, 0.4, 180, 129)
  for (let i = -20; i <= 20; i++) {
    w.box(i * 2, 0.01, 0, 0.023, 0.02, 98, 43)
    w.box(0, 0.01, i * 2, 98, 0.02, 0.023, 43)
  }
  for (let i = -3; i <= 3; i++)
    for (const k of [-1, 1]) {
      const x = k * 20,
        z = i * 12
      w.box(x, 11, z, 9, 22, 11.7, 111)
      for (let j = 0; j < 8; j++) {
        w.box(x, 2.58 * j + 2.62, z, 9.4, 0.24, 12, 150)
        for (let l = -3; l <= 3; l++) {
          w.box(k * 15.45, j * 2.58 + 1.46, z + l * 1.48, 0.18, 1.62, 0.93, 31)
          w.box(k * 15.34, j * 2.58 + 1.46, z + l * 1.48, 0.11, 1.3, 0.77, (l * 7 + j + i) % 5 ? 74 : 284)
        }
      }
      w.box(k * 15, 11, z + 5.5, 1.6, 23, 1.4, 82)
      w.box(k * 14.85, 1.7, z, 1.6, 3.4, 3, 37)
      w.rod([x, 21, z], [k * 7, 30, z], 0.63, 98)
      w.rod([x, 21, z], [0, 29, z + 6], 0.38, 81)
      w.rod([0, 29, z], [k * 4, 24, z], 0.07, 109)
      w.cyl(k * 4, 24, z, 0.23, 0.81, 0.52, 75)
      w.ball(k * 4, 23.8, z, 0.62, 0.19, 0.62, 375)
      w.glow(k * 4, 23.5, z, 8)
      searchlight(w, k * 4, 23.6, z, Math.PI + 0.12 * k, 26)
    }
  for (let i = -2; i <= 2; i++) {
    const x = i * 6
    w.box(x, 15, -24, 6, 30, 2, 91)
    for (const k of [-1, 1]) w.box(x + k * 2.54, 16, -22, 0.5, 32, 2, 148)
    const car = new T.Group()
    for (let j = 0; j < 12; j++) {
      const gate = new T.Mesh(
        new T.BoxGeometry(j ? 0.12 : 4.8, 4.65, j ? 0.23 : 3),
        new T.MeshLambertMaterial({ color: j ? 0x191919 : 0xcccccc }),
      )
      gate.position.set(j ? (j - 6) * 0.42 : 0, 0, j ? 1.53 : 0)
      car.add(gate)
    }
    w.scene.add(car)
    w.tick((t) => car.position.set(x, 13 + 10.62 * Math.cos(t * 0.72 + i * 1.6), -20))
  }
  for (let i = 0; i < 5; i++) w.cyl(0, 0.21 + i * 0.41, 0, 5 - i * 0.62, 5 - i * 0.62, 0.42, 171 - i * 18, 8)
  w.box(0, 6, 0, 2, 10, 2, 98)
  for (let j = 0; j < 4; j++) {
    w.cyl(0, 11 + j * 0.55, 0, 2.4 - j * 0.26, 2.36 - j * 0.26, 0.45, 147, 8)
  }
  w.cyl(0, 9, 1.11, 1.64, 1.64, 0.27, 245, 48, 0, Math.PI / 2)
  for (let j = 0; j < 10; j++) {
    const a = (TAU * j) / 10
    w.box(1.3 * Math.sin(a), 9 + 1.3 * Math.cos(a), 1.3, 0.09, 0.32, 0.06, 28, -a)
  }
  w.rod([0, 9, 1.4], [0.62, 10.12, 1.4], 0.054, 25)
  w.rod([0, 9, 1.4], [-0.72, 9.32, 1.4], 0.072, 23)
  const crowd = new T.InstancedMesh(
    new T.SphereGeometry(1, 9, 7),
    new T.MeshLambertMaterial({ color: 0x232323 }),
    144 * 4,
  )
  const dummy = new T.Object3D()
  crowd.frustumCulled = false
  w.scene.add(crowd)
  w.tick((t) => {
    for (let i = 0; i < 144; i++) {
      const k = i < 72 ? -1 : 1,
        x = k * (6.4 + (i % 4) * 1.22),
        z = k * (((Math.floor((i % 72) / 4) * 2 + t * 1.34) % 36) - 18)
      function part(j, y, a, b, c, d, r) {
        dummy.position.set(x, y, z + d * k)
        dummy.scale.set(a, b, c)
        dummy.rotation.x = k * r
        dummy.updateMatrix()
        crowd.setMatrixAt(i * 4 + j, dummy.matrix)
      }
      part(0, 1.13, 0.34, 0.55, 0.24, 0.07, 0.14)
      part(1, 1.72, 0.18, 0.23, 0.19, 0.21, 0.38)
      const step = Math.sin(t * 4.1) * 0.44
      part(2, 0.45, 0.13, 0.49, 0.13, step * 0.5, -step)
      part(3, 0.45, 0.13, 0.49, 0.13, -step * 0.5, step)
    }
    crowd.instanceMatrix.needsUpdate = true
  })
  w.hot(
    [0, 9, 1.5],
    'Ten hours',
    'This clock measures a shift in ten divisions. The plaza is both a meeting place and a machine for keeping time.',
  )
  w.hot(
    [12, 13, -18],
    'The lifts',
    'The cages move in opposite directions. One shift descends to sleep as the other leaves to work.',
  )
  w.hot(
    [-14.4, 10, 6],
    'Tenement rows',
    'Identical windows line both sides of the square. A few lit rooms break the repetition.',
  )
  return {
    eye: [0, 7, 31],
    target: [0, 7, 0],
    walk: [0, 1.7, 16],
    extent: 32,
    sky: false,
    fog: 0.025,
    mist: 0x686868,
  }
}
