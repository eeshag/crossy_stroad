import {
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  OrthographicCamera,
  PCFShadowMap,
  PointLight,
  Scene,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three'
import { createPlayerMesh, createVehicleMesh } from './models.js'
import { buildGeometry, voxelMaterial } from './voxel.js'

const PITCH = (52 * Math.PI) / 180
const YAW = (14 * Math.PI) / 180
const DISTANCE = 40
const CAMERA_OFFSET = {
  x: Math.sin(YAW) * Math.cos(PITCH) * DISTANCE,
  y: Math.sin(PITCH) * DISTANCE,
  z: Math.cos(YAW) * Math.cos(PITCH) * DISTANCE,
}
const SUN_OFFSET = { x: -9, y: 20, z: 7 }
const PARTICLES = 36
const particleGeometry = new Map()

function geometryForParticle(color) {
  if (!particleGeometry.has(color)) particleGeometry.set(color, buildGeometry([[0, -0.5, 0, 1, 1, 1, color]]))
  return particleGeometry.get(color)
}

/**
 * Direction on screen of a ground vector, in degrees clockwise from up.
 * dx is east and dy is north (away from the camera).
 */
export function screenAngle(dx, dy) {
  const right = dx * Math.cos(YAW) + dy * Math.sin(YAW)
  const up = (dy * Math.cos(YAW) - dx * Math.sin(YAW)) * Math.sin(PITCH)
  return (Math.atan2(right, up) * 180) / Math.PI
}

/** A name to float over someone's head. */
function createNameTag(name, color) {
  const canvas = document.createElement('canvas')
  const pen = canvas.getContext('2d')
  const font = '32px "Press Start 2P", monospace'
  pen.font = font
  canvas.width = Math.ceil(pen.measureText(name).width) + 32
  canvas.height = 60
  pen.font = font
  pen.fillStyle = '#000'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.fillStyle = color
  pen.textBaseline = 'middle'
  pen.fillText(name, 16, 33)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const tag = new Sprite(new SpriteMaterial({ map, depthTest: false, depthWrite: false }))
  tag.scale.set((canvas.width / canvas.height) * 0.4, 0.4, 1)
  tag.position.y = 1.35
  tag.renderOrder = 10
  return tag
}

/** Put a pedestrian where their hopper is. z is the world position of its row. */
function pose(person, mesh, hopper, z, nudgeZ, ground, dt) {
  person.position.set(hopper.x + hopper.nudge.x, ground + hopper.lift, z + nudgeZ)
  let turn = hopper.facing - mesh.rotation.y
  turn = Math.atan2(Math.sin(turn), Math.cos(turn))
  mesh.rotation.y += turn * Math.min(1, dt * 22)
  const ease = Math.min(1, dt * 20)
  if (hopper.dead === 'hit') {
    mesh.scale.y += (0.1 - mesh.scale.y) * ease
    mesh.scale.x += (1.5 - mesh.scale.x) * ease
    mesh.scale.z = mesh.scale.x
  } else {
    const wide = 1 / Math.sqrt(hopper.stretch)
    mesh.scale.set(wide, hopper.stretch, wide)
  }
  const fallen = hopper.dead === 'fall' ? -Math.PI / 2 : 0
  mesh.rotation.x += (fallen - mesh.rotation.x) * (hopper.dead ? Math.min(1, dt * 9) : 1)
}

/**
 * Shared 3D view: renderer, tilted camera, sun, player model, and effects.
 * At `night`, the only good light is the one you carry.
 */
export function createStage(canvas, { minHeight = 12, minWidth = 9.5, maxWidth = 25, night = false, shirt } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap

  const scene = new Scene()
  scene.background = new Color(night ? '#0E1420' : '#648F49')
  scene.add(night ? new HemisphereLight('#7F9BD6', '#2A3148', 0.32) : new HemisphereLight('#EAF4FF', '#9A8F78', 1.9))
  const sun = new DirectionalLight(night ? '#8FA8E0' : '#FFF1D6', night ? 0.18 : 2.3)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 60 })
  sun.shadow.normalBias = 0.03
  scene.add(sun, sun.target)

  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 90)
  const player = new Group()
  const playerMesh = createPlayerMesh(shirt)
  playerMesh.rotation.order = 'YXZ'
  player.add(playerMesh)
  player.scale.setScalar(1.12)
  if (night) {
    const lantern = new PointLight('#FFD98A', 26, 7, 1.4)
    lantern.position.y = 2.6
    player.add(lantern)
  }
  scene.add(player)

  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const focus = { x: 0, z: 0 }
  const view = { rows: 14 }
  const sized = { width: 0, height: 0 }
  const particles = []
  let nextParticle = 0
  let shake = 0

  for (let i = 0; i < PARTICLES; i += 1) {
    const mesh = new Mesh(geometryForParticle('#FFFFFF'), voxelMaterial)
    mesh.visible = false
    scene.add(mesh)
    particles.push({ mesh, life: 0, vx: 0, vy: 0, vz: 0, size: 0 })
  }

  function resize() {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    Object.assign(sized, { width, height })
    const aspect = width / height
    let viewHeight = Math.max(minHeight, minWidth / aspect)
    if (viewHeight * aspect > maxWidth) viewHeight = maxWidth / aspect
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height, false)
    camera.top = viewHeight / 2
    camera.bottom = -viewHeight / 2
    camera.right = (viewHeight * aspect) / 2
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    // Ground rows that fit on screen, allowing for the camera tilt.
    view.rows = viewHeight / Math.sin(PITCH)
  }

  function aim(jx = 0, jz = 0) {
    camera.position.set(focus.x + CAMERA_OFFSET.x + jx, CAMERA_OFFSET.y, focus.z + CAMERA_OFFSET.z + jz)
    camera.lookAt(focus.x + jx, 0, focus.z + jz)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  return {
    scene,
    view,
    focus,

    addTraffic(lane, z, parent = scene) {
      lane.vehicles.forEach((vehicle) => {
        vehicle.mesh = createVehicleMesh(vehicle)
        vehicle.mesh.position.set(vehicle.x, -0.1, z)
        parent.add(vehicle.mesh)
      })
    },

    syncTraffic(lane) {
      lane.vehicles.forEach((vehicle) => {
        vehicle.mesh.position.x = vehicle.x
      })
    },

    /** Turning vehicles move in two directions, so they set their own pose. */
    syncFlow(flow) {
      flow.vehicles.forEach(({ mesh, x, y, heading }) => {
        mesh.position.set(x, -0.1, -y)
        mesh.rotation.y = heading
      })
    },

    shake(amount) {
      if (!calm) shake = amount
    },

    burst(x, y, z, color, { count = 6, speed = 1.6, size = 0.12 } = {}) {
      if (calm) return
      for (let i = 0; i < count; i += 1) {
        const particle = particles[nextParticle]
        nextParticle = (nextParticle + 1) % PARTICLES
        const angle = Math.random() * Math.PI * 2
        particle.mesh.geometry = geometryForParticle(color)
        particle.mesh.position.set(x, y + 0.08, z)
        particle.mesh.visible = true
        particle.life = 1
        particle.size = size * (0.7 + Math.random() * 0.6)
        particle.vx = Math.cos(angle) * speed * (0.5 + Math.random() * 0.5)
        particle.vz = Math.sin(angle) * speed * (0.5 + Math.random() * 0.5)
        particle.vy = speed * (0.7 + Math.random() * 0.7)
      }
    },

    /** Where a world position lands on the canvas, in CSS pixels. */
    project(x, y, z) {
      // The observer may not have caught up with a new size yet.
      if (canvas.clientWidth !== sized.width || canvas.clientHeight !== sized.height) resize()
      aim()
      camera.updateMatrixWorld()
      const point = new Vector3(x, y, z).project(camera)
      return [((point.x + 1) / 2) * canvas.clientWidth, ((1 - point.y) / 2) * canvas.clientHeight]
    },

    /** Pose the player from a hopper. z is the world position of its row. */
    posePlayer(hopper, z, nudgeZ, ground, dt) {
      pose(player, playerMesh, hopper, z, nudgeZ, ground, dt)
    },

    /** Another pedestrian, with their name overhead. */
    addPerson({ name, color }) {
      const person = new Group()
      const mesh = createPlayerMesh(color)
      mesh.rotation.order = 'YXZ'
      const tag = createNameTag(name, color)
      person.add(mesh, tag)
      person.scale.setScalar(1.12)
      scene.add(person)
      return {
        pose: (...where) => pose(person, mesh, ...where),
        showName(shown) {
          tag.visible = shown
        },
        remove() {
          scene.remove(person)
          mesh.geometry.dispose()
          tag.material.map.dispose()
          tag.material.dispose()
        },
      }
    },

    render(dt) {
      particles.forEach((particle) => {
        if (particle.life <= 0) return
        particle.life -= dt * 2.2
        if (particle.life <= 0) {
          particle.mesh.visible = false
          return
        }
        particle.vy -= dt * 9
        particle.mesh.position.x += particle.vx * dt
        particle.mesh.position.y = Math.max(0, particle.mesh.position.y + particle.vy * dt)
        particle.mesh.position.z += particle.vz * dt
        particle.mesh.scale.setScalar(particle.size * Math.min(1, particle.life * 2))
      })
      shake = Math.max(0, shake - dt * 1.4)
      const jx = (Math.random() - 0.5) * shake
      const jz = (Math.random() - 0.5) * shake
      aim(jx, jz)
      // Move the sun in whole tiles so shadow edges do not crawl as we scroll.
      const sx = Math.round(focus.x)
      const sz = Math.round(focus.z)
      sun.position.set(sx + SUN_OFFSET.x, SUN_OFFSET.y, sz + SUN_OFFSET.z)
      sun.target.position.set(sx, 0, sz)
      renderer.render(scene, camera)
    },

    destroy() {
      observer.disconnect()
      playerMesh.geometry.dispose()
      sun.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

/** Run step(dt) every animation frame; returns a stop function. */
export function runLoop(step) {
  let last = performance.now()
  let raf = requestAnimationFrame(function frame(now) {
    const dt = Math.min(0.04, Math.max(0, (now - last) / 1000))
    last = now
    raf = requestAnimationFrame(frame)
    step(dt)
  })
  return () => cancelAnimationFrame(raf)
}
