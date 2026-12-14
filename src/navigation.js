import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const vec = (a) => new T.Vector3(...a)
export function navigation(camera, canvas, stick, switchScene, active) {
  const orbit = new OrbitControls(camera, canvas)
  orbit.enablePan = false
  orbit.enableDamping = true
  orbit.dampingFactor = 0.12
  const keys = new Set(),
    joystick = new T.Vector2(),
    forward = new T.Vector3(),
    right = new T.Vector3()
  let config,
    mode,
    clock = 0,
    pointer,
    yaw = 0,
    pitch = 0,
    shoulder = false,
    base
  function set(next) {
    mode = next
    orbit.enabled = next === 'orbit'
    document.body.classList.toggle('walk', next === 'walk')
    document
      .querySelectorAll('[data-mode]')
      .forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.mode === next)))
    joystick.set(0, 0)
    stick.firstElementChild.style.transform = ''
    if (mode === 'walk') {
      camera.position.copy(vec(config.walk))
      camera.lookAt(vec(config.target))
      const a = new T.Euler().setFromQuaternion(camera.quaternion, 'YXZ')
      yaw = a.y
      pitch = Math.min(0.42, a.x)
    } else if (mode === 'cinematic') {
      clock = 0
    } else {
      reset()
    }
  }
  function reset() {
    camera.position.copy(vec(config.eye))
    orbit.target.copy(vec(config.target))
    base = camera.position.clone().sub(orbit.target)
    orbit.minDistance = base.length() * 0.19
    orbit.maxDistance = Math.min(180, base.length() * 1.85)
    orbit.maxPolarAngle = Math.acos(T.MathUtils.clamp((1 - orbit.target.y) / base.length(), -0.98, 0.99))
    orbit.minPolarAngle = 0.13
    orbit.update()
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.fov = 48 + Math.max(0, 1 - camera.aspect) * 26
    camera.updateProjectionMatrix()
  }
  function keydown(e) {
    if (!active() || e.altKey || e.ctrlKey || e.metaKey) return
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
      if (mode !== 'walk' && !e.key.startsWith('Shift')) set('walk')
      keys.add(e.code)
    }
    if (e.repeat) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      switchScene(e.key === 'ArrowLeft' ? -1 : 1)
    } else if (e.key.toLowerCase() === 'o') set('orbit')
    else if (e.key.toLowerCase() === 'c') set('cinematic')
    else if (e.key.toLowerCase() === 'h') document.body.classList.toggle('clean')
    else if (e.key === 'Escape') {
      document.body.classList.remove('clean')
      set('orbit')
    }
  }
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => keys.clear())
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'walk') return
    canvas.setPointerCapture(e.pointerId)
    pointer = e.pointerId
  })
  canvas.addEventListener('pointermove', (e) => {
    if (mode === 'walk' && pointer === e.pointerId) {
      yaw -= e.movementX * 0.004
      pitch -= e.movementY * 0.004
    }
  })
  canvas.addEventListener('lostpointercapture', () => (pointer = null))
  const moveStick = (e) => {
    if (!stick.hasPointerCapture(e.pointerId)) return
    const b = stick.getBoundingClientRect()
    joystick.set((e.clientX - b.left - 56) / 36, (e.clientY - b.top - 56) / 36).clampLength(0, 1)
    stick.firstElementChild.style.transform = `translate(${joystick.x * 35}px,${joystick.y * 35}px)`
  }
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    moveStick(e)
  }
  stick.onpointermove = moveStick
  stick.onlostpointercapture = () => {
    joystick.set(0, 0)
    stick.firstElementChild.style.transform = ''
  }
  function update(dt) {
    const pad = navigator.getGamepads?.()?.[0]
    const axis = (i) => (Math.abs(pad?.axes[i]) > 0.15 ? pad.axes[i] : 0)
    if (pad) {
      const step = Number(!!pad.buttons[5]?.pressed) - Number(!!pad.buttons[4]?.pressed)
      if (!shoulder && step) switchScene(step)
      shoulder = !!step
      if (mode !== 'walk' && (axis(0) || axis(1))) set('walk')
    }
    if (mode === 'orbit') {
      if (axis(2))
        camera.position
          .sub(orbit.target)
          .applyAxisAngle(camera.up, -axis(2) * dt)
          .add(orbit.target)
      orbit.update()
    }
    if (mode === 'cinematic') {
      clock += dt
      const a = clock * 0.122,
        s = Math.sin(a)
      camera.position
        .copy(base)
        .multiplyScalar(0.82 + 0.18 * Math.cos(a))
        .applyAxisAngle(camera.up, s * 0.47)
        .add(orbit.target)
      camera.position.y += base.length() * (1 - Math.cos(1.7 * a)) * 0.045
      camera.lookAt(orbit.target)
    }
    if (mode === 'walk') {
      yaw -= axis(2) * dt * 1.8
      pitch = T.MathUtils.clamp(pitch - axis(3) * dt * 1.5, -1.42, 1.42)
      camera.rotation.set(pitch, yaw, 0, 'YXZ')
      forward.set(-Math.sin(yaw), 0, -Math.cos(yaw))
      right.crossVectors(forward, camera.up)
      const delta = forward
        .multiplyScalar(keys.has('KeyW') - keys.has('KeyS') - joystick.y - axis(1))
        .addScaledVector(right, keys.has('KeyD') - keys.has('KeyA') + joystick.x + axis(0))
        .clampLength(0, 1)
      camera.position.addScaledVector(delta, dt * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 8 : 3.9))
      for (const k of ['x', 'z'])
        camera.position[k] = T.MathUtils.clamp(camera.position[k], -config.extent, config.extent)
    }
    camera.updateMatrixWorld()
  }
  resize()
  return {
    update,
    resize,
    set,
    get mode() {
      return mode
    },
    init(c) {
      config = c
      set('orbit')
    },
  }
}

// Orthographic plan generated from the same structural blocks as the 3D level.
export function minimap(world) {
  const base = document.createElement('canvas')
  base.width = base.height = 360
  const ctx = base.getContext('2d'),
    scale = 148 / Math.max(world.config.extent, Math.hypot(world.config.eye[0], world.config.eye[2]))
  ctx.translate(180, 180)
  function ring(r, color, line = 1) {
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.strokeStyle = color
    ctx.lineWidth = line
    ctx.stroke()
  }
  ring(175, '#dec592', 1.5)
  ring(162, '#dec592aa')
  ctx.fillStyle = '#0a0b09d9'
  ctx.fill()
  for (let i = 0; i < 72; i++) {
    ctx.fillStyle = '#e7cf9f'
    ctx.fillRect(-1, 165, 2, i % 6 ? 3 : 8)
    ctx.rotate(Math.PI / 36)
  }
  ctx.clip()
  ctx.save()
  ctx.scale(scale, scale)
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    v = new T.Vector3(),
    s = new T.Vector3()
  world.scene.traverse((o) => {
    if (!o.isInstancedMesh || !['blocks', 'windows'].includes(o.name)) return
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m)
      m.decompose(v, q, s)
      if (s.y < 0.15 || s.x * s.z < 0.6 || s.x > world.config.extent * 1.6) continue
      ctx.save()
      ctx.translate(v.x, v.z)
      ctx.rotate(-new T.Euler().setFromQuaternion(q, 'YXZ').y)
      ctx.fillStyle = '#55544c'
      ctx.strokeStyle = '#e9dabc99'
      ctx.lineWidth = 1.55 / scale
      ctx.fillRect(-s.x / 2, -s.z / 2, s.x, s.z)
      ctx.strokeRect(-s.x / 2, -s.z / 2, s.x, s.z)
      ctx.restore()
    }
  })
  ctx.restore()
  ring(102, '#ffffff29')
  ring(51, '#ffffff24')
  ctx.fillStyle = '#f4d59a'
  ctx.textAlign = 'center'
  ctx.font = '500 25px serif'
  ctx.fillText('N', 0, -128)
  for (const { point } of world.spots) {
    ctx.save()
    ctx.translate(point.x * scale, point.z * scale)
    ctx.rotate(Math.PI / 4)
    ctx.fillRect(-6, -6, 12, 12)
    ctx.restore()
  }
  const direction = new T.Vector3()
  return (canvas, camera) => {
    const c = canvas.getContext('2d')
    c.clearRect(0, 0, 360, 360)
    c.drawImage(base, 0, 0)
    c.save()
    c.translate(180, 180)
    const p = new T.Vector2(camera.position.x, camera.position.z).multiplyScalar(scale).clampLength(0, 143)
    c.translate(p.x, p.y)
    camera.getWorldDirection(direction)
    c.rotate(Math.atan2(direction.x, -direction.z))
    c.fillStyle = '#f3dfac44'
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(-43, -76)
    c.lineTo(43, -76)
    c.fill()
    c.fillStyle = '#ffedbe'
    c.beginPath()
    c.moveTo(0, -19)
    c.lineTo(13, 13)
    c.lineTo(0, 8)
    c.lineTo(-13, 13)
    c.fill()
    c.restore()
  }
}
