import * as T from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export async function loadAssets(renderer) {
  const draco = new DRACOLoader().setDecoderPath('./codecs/')
  const basis = new KTX2Loader().setTranscoderPath('./codecs/').detectSupport(renderer)
  const [plane, windows, clouds] = await Promise.all([
    new GLTFLoader().setDRACOLoader(draco).loadAsync('./zephyr.glb'),
    basis.loadAsync('./faience.ktx2'),
    new T.TextureLoader().loadAsync('./clouds.webp'),
  ])
  basis.dispose()
  draco.dispose()
  clouds.wrapS = windows.wrapS = windows.wrapT = T.RepeatWrapping
  windows.colorSpace = T.SRGBColorSpace
  const pmrem = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.025).texture
  room.dispose()
  pmrem.dispose()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d'),
    gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [t, a] of [
    [0, 1],
    [0.1, 0.63],
    [0.35, 0.21],
    [0.7, 0.043],
    [1, 0],
  ])
    gradient.addColorStop(t, `rgba(255,255,255,${a})`)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  return { plane: plane.scene, windows, clouds, environment, halo: new T.CanvasTexture(canvas) }
}

const vec = (a) => new T.Vector3(...a)
export const grey = (n) => new T.Color().setRGB(n / 255, n / 255, n / 255, T.SRGBColorSpace)
export function build(builder, assets, quality) {
  const scene = new T.Scene(),
    ticks = [],
    spots = [],
    batches = new Map(),
    memo = new Map()
  const key = new T.DirectionalLight(0xffffff, 3.4)
  key.position.set(-25, 32, 15)
  key.castShadow = quality !== 'low'
  scene.environment = assets.environment
  scene.environmentIntensity = 0.27
  scene.add(key, key.target, new T.HemisphereLight(0xffffff, 0x484848, 0.85))
  const get = (k, create) => {
    if (!memo.has(k)) memo.set(k, create())
    return memo.get(k)
  }
  const obj = new T.Object3D(),
    up = vec([0, 1, 0])
  function add(kind, geometry, x, y, z, a, b, c, shade = 128, rz = 0, ry = 0, rx = 0) {
    const id = kind + (shade > 255 ? 'lit' : '')
    if (!batches.has(id)) batches.set(id, { geometry, kind, lit: shade > 255, items: [] })
    obj.position.set(x, y, z)
    obj.scale.set(a, b, c)
    obj.rotation.set(rx, ry, rz, 'YXZ')
    obj.updateMatrix()
    batches.get(id).items.push([obj.matrix.clone(), grey(shade)])
  }
  const cube = new T.BoxGeometry(),
    sphere = new T.SphereGeometry(1, 16, 10)
  const w = {
    scene,
    assets,
    key,
    quality,
    tick: (fn) => ticks.push(fn),
    hot: (a, title, text) => spots.push({ point: vec(a), title, text }),
    box: (x, y, z, a, b, c, ...rest) => add('blocks', cube, x, y, z, a, b, c, ...rest),
    facade: (x, y, z, a, b, c, ...rest) => add('windows', cube, x, y, z, a, b, c, ...rest),
    ball: (x, y, z, a, b, c, shade) => add('orb', sphere, x, y, z, a, b, c, shade),
    cyl(x, y, z, top, base, h, shade, sides = 32, rz = 0, rx = 0) {
      const r = Math.max(top, base) || 1
      const id = `drum${sides}.${Math.round((top / r) * 32)}.${Math.round((base / r) * 32)}`
      add(
        id,
        get(id, () => new T.CylinderGeometry(top / r, base / r, 1, sides)),
        x,
        y,
        z,
        r,
        h,
        r,
        shade,
        rz,
        0,
        rx,
      )
    },
    rod(a, b, r, shade) {
      const line = vec(b).sub(vec(a)),
        mid = vec(a).lerp(vec(b), 0.5),
        len = line.length()
      const rot = new T.Euler().setFromQuaternion(
        new T.Quaternion().setFromUnitVectors(up, line.normalize()),
        'YXZ',
      )
      add(
        'struts',
        get('struts', () => new T.CylinderGeometry(1, 1, 1, 8)),
        ...mid.toArray(),
        r,
        len,
        r,
        shade,
        rot.z,
        rot.y,
        rot.x,
      )
    },
    ring(x, y, z, r, t, shade, rx = 0, ry = 0) {
      const id = 'torus' + Math.max(1, Math.round((t / r) * 200))
      add(
        id,
        get(id, () => new T.TorusGeometry(1, t / r, 8, 64)),
        x,
        y,
        z,
        r,
        r,
        r,
        shade,
        0,
        ry,
        rx,
      )
    },
    glow(x, y, z, size, opacity = 0.8) {
      const sprite = new T.Sprite(
        new T.SpriteMaterial({
          map: assets.halo,
          transparent: true,
          blending: T.AdditiveBlending,
          opacity,
          depthWrite: false,
          fog: false,
        }),
      )
      sprite.position.set(x, y, z)
      sprite.scale.setScalar(size)
      scene.add(sprite)
      return sprite
    },
  }
  const config = builder(w)
  for (const { kind, lit, geometry, items } of batches.values()) {
    let mat = lit ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial()
    if (kind === 'windows') {
      mat.map = assets.windows
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>
          vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          vMapUv=uv*max(vec2(1.),floor(vec2(mix(dims.x,dims.z,abs(normal.x))/6.,dims.y/17.)+.5));`,
        )
      }
    }
    const mesh = new T.InstancedMesh(geometry, mat, items.length)
    items.forEach(([m, color], i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, color)
    })
    mesh.castShadow = !lit
    mesh.receiveShadow = !lit
    mesh.name = kind
    scene.add(mesh)
  }
  if (config.sky) {
    const dome = new T.Mesh(
      new T.SphereGeometry(340, 48, 28),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { clouds: { value: assets.clouds } },
        vertexShader: `varying vec3 ray; void main(){ ray=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }`,
        fragmentShader: `varying vec3 ray;uniform sampler2D clouds;void main(){
        vec3 d=normalize(ray);
        vec2 uv=vec2(.5+atan(d.x,-d.z)/6.283185,.22+asin(d.y)*1.27);
        float cloud=texture2D(clouds,uv).r;
        float c=mix(.82,cloud,smoothstep(-.12,.19,d.y));
        gl_FragColor=vec4(vec3(c*c*1.18),1.);
      }`,
      }),
    )
    dome.name = 'sky'
    dome.frustumCulled = false
    dome.renderOrder = -100
    scene.add(dome)
  }
  const mist = config.mist ?? (config.sky ? 0xd6d6d6 : 0x383838)
  scene.background = new T.Color(mist)
  scene.fog = new T.FogExp2(mist, config.fog)
  const size = config.shadowSize ?? Math.min(48, config.extent)
  Object.assign(key.shadow.camera, {
    left: -size,
    right: size,
    top: size,
    bottom: -size,
    near: 0.2,
    far: 210,
  })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.setScalar(quality === 'high' ? 2048 : 1024)
  key.shadow.normalBias = 0.035
  key.shadow.bias = -0.0002
  key.target.position.copy(vec(config.target))
  key.position.multiplyScalar(2).add(key.target.position)
  key.shadow.autoUpdate = false
  key.shadow.needsUpdate = true
  const materials = new Set(),
    geometries = new Set(),
    maps = new Set()
  scene.traverse((o) => {
    if (o.geometry && !o.isSprite) geometries.add(o.geometry)
    if (o.material)
      for (const m of [o.material].flat()) {
        materials.add(m)
        if (m.map && !Object.values(assets).includes(m.map)) maps.add(m.map)
      }
  })
  return {
    scene,
    spots,
    config,
    key,
    materials,
    update(t, dt) {
      for (const fn of ticks) fn(t, dt)
    },
    dispose() {
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose()
      })
      key.shadow.dispose()
      for (const m of [...materials, ...geometries, ...maps]) m.dispose()
    },
  }
}
