import * as T from 'three'
import {
  createIcons,
  LayoutGrid,
  VolumeX,
  Volume2,
  SlidersHorizontal,
  Maximize,
  ChevronLeft,
  ChevronRight,
  Orbit,
  Footprints,
  Clapperboard,
  CircleHelp,
  ScanEye,
  X,
} from 'lucide'
import { city, workers } from './scenes/city'
import { gardens, machine } from './scenes/contrasts'
import { house, automaton } from './scenes/laboratory'
import { cathedral, finale } from './scenes/cathedral'
import { build, loadAssets } from './world'
import { film } from './film'
import { navigation, minimap } from './navigation'
import { score } from './score'

const chapters = [
  [city, 'Upper City', 'The New Tower of Babel', 'Die Oberstadt'],
  [gardens, 'Eternal Gardens', 'The Club of the Sons', 'Die ewigen Gärten'],
  [machine, 'Machine Hall', 'The Mouth of Moloch', 'Die Maschinenhalle'],
  [workers, 'Workers’ City', 'Beneath the Streets', 'Die Arbeiterstadt'],
  [cathedral, 'Catacombs', 'Maria’s Sermon & the Cathedral', 'Die Katakomben'],
  [house, 'Rotwang’s House', 'The Inventor’s Laboratory', 'Das Haus des Erfinders'],
  [automaton, 'Machine Human', 'The Other Maria', 'Der Maschinenmensch'],
  [finale, 'Finale', 'The Flood & the Mediator', 'Der Mittler'],
]
const $ = (selector) => document.querySelector(selector)
const icons = () =>
  createIcons({
    icons: {
      LayoutGrid,
      VolumeX,
      Volume2,
      SlidersHorizontal,
      Maximize,
      ChevronLeft,
      ChevronRight,
      Orbit,
      Footprints,
      Clapperboard,
      CircleHelp,
      ScanEye,
      X,
    },
  })
const panel = $('#panel'),
  body = $('#content'),
  canvas = $('#view'),
  loader = $('#loading')
const num = (i) => String(i + 1).padStart(2, '0')
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const opts = {
  sepia: false,
  grain: true,
  focus: true,
  spots: true,
  motion: !reduced,
  wire: false,
  material: 'Original',
  quality: matchMedia('(pointer:coarse)').matches ? 'low' : 'medium',
}
let world,
  renderer,
  assets,
  print,
  nav,
  index = -1,
  plan,
  time = 0,
  last = 0,
  busy = false,
  xr = false,
  dirty = true
const previousView = new T.Matrix4()
const camera = new T.PerspectiveCamera(48, 1, 0.08, 500),
  music = score()
const viewPoint = new T.Vector3()
const later = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const active = () => !busy && !panel.open && index >= 0
function modal(title, html) {
  panel.classList.toggle('gallery', title === 'Scenes')
  $('#heading').textContent = title
  body.innerHTML = html
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
  $('#close').focus()
}
function describe(spot) {
  modal(spot.title, `<p>${spot.text}</p><button id="inspect">Model inspector <span>→</span></button>`)
  $('#inspect').onclick = settings
}
function materials() {
  const finishes = (world.finishes ??= new Map())
  world.scene.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return
    const m = (o.userData.surface ??= o.material)
    if (!m.isMeshStandardMaterial && !m.isMeshLambertMaterial && !m.isMeshPhongMaterial) return
    if (opts.material === 'Original') o.material = m
    else {
      const silver = opts.material === 'Silver'
      const id = opts.material + m.side + String(m.vertexColors)
      if (!finishes.has(id)) {
        const finish = new T.MeshStandardMaterial({
          side: m.side,
          vertexColors: m.vertexColors,
          metalness: silver ? 0.96 : 0,
          roughness: silver ? 0.19 : 0.95,
          envMap: assets.environment,
          envMapIntensity: 0.68,
        })
        finishes.set(id, finish)
        world.materials.add(finish)
      }
      o.material = finishes.get(id)
    }
    o.material.wireframe = opts.wire
  })
}
function resize() {
  nav.resize()
  print.size(innerWidth, innerHeight, opts.quality)
  dirty = true
}
function settings() {
  const toggle = (id, label) =>
    `<label>${label}<input type="checkbox" data-key="${id}" ${opts[id] ? 'checked' : ''}></label>`
  const select = (id, label, values) =>
    `<label>${label}<select data-key="${id}">${values.map((v) => `<option ${opts[id] === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`
  modal(
    'Settings',
    `${select('quality', 'Render quality', ['low', 'medium', 'high'])}
    ${toggle('sepia', 'Sepia print')}${toggle('grain', 'Film grain')}${toggle('focus', 'Depth of field')}
    ${toggle('motion', 'Scene animation')}${toggle('spots', 'Landmarks')}
    <h3>Model inspector</h3>${toggle('wire', 'Wireframe')}${select('material', 'Surface', ['Original', 'Plaster', 'Silver'])}
    <small>${world.materials.size} materials · ${world.scene.children.length} scene objects</small>
    <button id="hide">Hide interface <span>H</span></button>
    <button id="tips">Controls <span>?</span></button>
    ${xr ? '<button id="vr">Enter VR <span>↗</span></button>' : ''}`,
  )
  for (const el of body.querySelectorAll('[data-key]'))
    el.onchange = () => {
      dirty = true
      const k = el.dataset.key
      opts[k] = el.type === 'checkbox' ? el.checked : el.value
      if (k === 'quality') {
        renderer.shadowMap.enabled = opts.quality !== 'low'
        // Keep shader variants in sync when the depth sampler is removed.
        world.key.castShadow = renderer.shadowMap.enabled
        for (const material of world.materials) material.needsUpdate = true
        world.key.shadow.map?.dispose()
        world.key.shadow.map = null
        world.key.shadow.mapSize.setScalar(opts.quality === 'high' ? 2048 : 1024)
        world.key.shadow.needsUpdate = true
        resize()
      }
      if (k === 'wire' || k === 'material') materials()
    }
  $('#hide').onclick = () => {
    panel.close()
    document.body.classList.add('clean')
  }
  $('#tips').onclick = help
  if (xr)
    $('#vr').onclick = async () => {
      try {
        const session = await navigator.xr.requestSession('immersive-vr', {
          optionalFeatures: ['local-floor'],
        })
        panel.close()
        nav.set('walk')
        session.addEventListener(
          'end',
          () => {
            nav.set('orbit')
            resize()
          },
          { once: true },
        )
        await renderer.xr.setSession(session)
        const ref = renderer.xr.getReferenceSpace()
        const [x, , z] = world.config.walk
        renderer.xr.setReferenceSpace(ref.getOffsetReferenceSpace(new XRRigidTransform({ x: -x, z: -z })))
      } catch {
        modal('VR unavailable', '<p>Connect a headset and allow immersive sessions, then try again.</p>')
      }
    }
}
function help() {
  modal(
    'Controls',
    `<h3>Orbit</h3><p>Drag to turn. Scroll or pinch to zoom. Select a glowing + to read about a landmark.</p>
    <h3>Walk</h3><p>Use WASD or the left touch pad to move. Drag to look. Hold Shift to move faster. On a gamepad, use both sticks and the shoulder buttons.</p>
    <h3>Projection</h3><p>O resets the view. C starts a camera rail. H hides the interface. Use ← and → to change scenes.</p>
    <button id="about">About the film <span>→</span></button>`,
  )
  $('#about').onclick = () =>
    modal(
      'Metropolis',
      `<p>An original 3D interpretation of Fritz Lang’s 1927 film. Cinematography by Karl Freund and Günther Rittau. The models and synthesized score were created for this exhibition.</p><h3>Still galleries</h3><p><a href="https://stillslab.com/gallery/metropolis" target="_blank" rel="noopener">StillsLab</a> · <a href="https://www.moviestillsdb.com/movies/metropolis-i17136" target="_blank" rel="noopener">MovieStillsDB</a></p>`,
    )
}
function setupUI() {
  icons()
  $('#full').hidden = !document.fullscreenEnabled
  $('#full').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  $('#home').onclick = () => nav.set('orbit')
  $('#restore').onclick = () => document.body.classList.remove('clean')
  $('#close').onclick = () => panel.close()
  panel.onclick = (e) => {
    if (e.target === panel) {
      const b = panel.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
        panel.close()
    }
  }
  $('#map').onclick = () => {
    modal(
      'City plan',
      `<canvas width="360" height="360" aria-label="Plan of ${chapters[index][1]}"></canvas>` +
        world.spots.map((s, i) => `<button><span>${num(i)}</span>${s.title}</button>`).join(''),
    )
    plan(body.querySelector('canvas'), camera)
    body.querySelectorAll('button').forEach((btn, i) => (btn.onclick = () => describe(world.spots[i])))
  }
  $('#chapters').onclick = () => {
    modal(
      'Scenes',
      chapters
        .map(
          ([, name], i) =>
            `<button aria-current="${i === index}"><img src="./scene-${i + 1}.webp" alt=""><span>${num(i)}</span>${name}</button>`,
        )
        .join(''),
    )
    body.querySelectorAll('button').forEach(
      (btn, i) =>
        (btn.onclick = () => {
          panel.close()
          change(i)
        }),
    )
  }
  $('#settings').onclick = settings
  $('#help').onclick = help
  $('#sound').onclick = async () => {
    const on = await music.toggle()
    $('#sound').setAttribute('aria-pressed', String(on))
    $('#sound').title = on ? 'Mute score' : 'Play original score'
    $('#sound').innerHTML = `<i data-lucide="${on ? 'volume-2' : 'volume-x'}"></i>`
    icons()
  }
  $('#prev').onclick = () => change(index - 1)
  $('#next').onclick = () => change(index + 1)
  for (const btn of document.querySelectorAll('[data-mode]')) btn.onclick = () => nav.set(btn.dataset.mode)
  $('#track').innerHTML = chapters
    .map(([, name], i) => `<button aria-label="${num(i)} ${name}"><span>${name}</span></button>`)
    .join('')
  document.querySelectorAll('#track button').forEach((btn, i) => (btn.onclick = () => change(i)))
  window.addEventListener('resize', resize)
  window.addEventListener('popstate', () => change(fromUrl(), false))
  window.addEventListener('keydown', (e) => {
    if (e.key === '?' && active()) help()
  })
}
function mount(i) {
  const [builder, title, sub] = chapters[i]
  const next = build(builder, assets, opts.quality)
  world?.dispose()
  world = next
  index = i
  time = reduced && i === 6 ? 7 : 0
  dirty = true
  nav.init(world.config)
  plan = minimap(world)
  if (opts.wire || opts.material !== 'Original') materials()
  $('#spots').replaceChildren()
  for (const s of world.spots) {
    const el = document.createElement('button')
    el.className = 'pin'
    el.innerHTML = `<i></i><span>${s.title}</span>`
    el.setAttribute('aria-label', s.title)
    el.onclick = () => describe(s)
    $('#spots').append(el)
    s.el = el
  }
  document.title = `Metropolis · 1927 — ${title}`
  $('h1').textContent = title
  $('#number').textContent = num(i)
  $('#sub').textContent = sub
  $('#track').style.setProperty('--progress', `${(i / 7) * 100}%`)
  document.querySelectorAll('#track button').forEach((b, j) => {
    b.toggleAttribute('aria-current', i === j)
    if (i === j) b.setAttribute('aria-current', 'step')
    b.classList.toggle('past', j < i)
  })
}
function fromUrl() {
  const i = Number(location.hash.slice(1)) - 1
  return chapters[i] ? i : 0
}
async function iris(open) {
  const start = performance.now()
  return new Promise((resolve) => {
    function step(now) {
      const p = Math.min(1, (now - start) / 395),
        e = 0.5 - 0.5 * Math.cos(p * Math.PI)
      $('#iris').style.setProperty('--radius', `${(open ? e : 1 - e) * 90 - 6}vmax`)
      if (p < 1) requestAnimationFrame(step)
      else resolve()
    }
    requestAnimationFrame(step)
  })
}
async function change(i, push = true) {
  i = (i + 8) % 8
  if (busy || i === index) return
  busy = true
  const card = $('#intertitle'),
    animate = !reduced && opts.motion
  try {
    if (animate) {
      await iris(false)
      card.querySelector('p').textContent = `◆　 Akt ${num(i)}　◆`
      card.querySelector('h2').textContent = chapters[i][3]
      card.querySelector('span').textContent = chapters[i][2]
      card.classList.add('open')
      await later(210)
    }
    mount(i)
    if (push) history.pushState({}, '', `#${i + 1}`)
    if (animate) {
      await later(930)
      card.classList.remove('open')
      await iris(true)
    }
  } finally {
    busy = false
  }
}
function draw(now) {
  const dt = Math.min(0.065, Math.max(0, (now - last) / 1000))
  last = now
  if (opts.motion) time += dt
  if (opts.motion || dirty) world.update(time, opts.motion ? dt : 0)
  if (renderer.xr.isPresenting) {
    renderer.render(world.scene, camera)
    return
  }
  if (!panel.open) nav.update(dt)
  const focus = camera.position.distanceTo(viewPoint.fromArray(world.config.target))
  music.update(camera, world.spots[0].point, index)
  if (!dirty && !opts.motion && previousView.equals(camera.matrixWorld)) return
  previousView.copy(camera.matrixWorld)
  dirty = false
  print.draw(world.scene, camera, {
    time,
    grain: Number(opts.grain),
    sepia: Number(opts.sepia),
    focus,
    aperture: opts.focus ? 0.39 : 0,
    exposure: [0.95, 0.96, 1.18, 1.13, 1.27, 1.24, 1.08, 0.96][index],
  })
  for (const { el, point } of world.spots) {
    viewPoint.copy(point).project(camera)
    const x = (0.5 + 0.5 * viewPoint.x) * innerWidth,
      y = (0.5 - 0.5 * viewPoint.y) * innerHeight
    el.hidden =
      !opts.spots ||
      Math.abs(viewPoint.z) > 1 ||
      x < 25 ||
      x > innerWidth - 25 ||
      y < 82 ||
      y > innerHeight - 110 ||
      (y > innerHeight * 0.64 && x < innerWidth * 0.44 && nav.mode !== 'walk') ||
      (x > innerWidth - 220 && y > innerHeight - 330 && innerWidth > 740) ||
      (innerWidth <= 740 && x > innerWidth - 128 && y < 195)
    if (!el.hidden) el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
  }
  plan($('#map canvas'), camera)
}
async function start() {
  renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = opts.quality !== 'low'
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.xr.enabled = true
  navigator.xr
    ?.isSessionSupported('immersive-vr')
    .then((supported) => (xr = supported))
    .catch(() => {})
  print = film(renderer)
  nav = navigation(camera, canvas, $('#stick'), (d) => change(index + d), active)
  setupUI()
  resize()
  assets = await loadAssets(renderer)
  mount(fromUrl())
  draw(performance.now())
  loader.classList.add('done')
  renderer.setAnimationLoop(draw)
}
start().catch((e) => {
  console.error(e)
  $('#loading p').textContent = 'The projector stopped. Check WebGL2 and reload this page.'
  const retry = document.createElement('button')
  retry.textContent = 'Retry'
  retry.onclick = () => location.reload()
  loader.append(retry)
})
