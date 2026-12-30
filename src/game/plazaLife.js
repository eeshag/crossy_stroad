import { Mesh } from 'three'
import { REGULARS } from '../data/neighbors.js'
import { createBubbleMesh, createVehicleMesh, groundHeight } from './models.js'
import { PALETTE as P } from './palette.js'
import { buildGeometry, voxelMaterial } from './voxel.js'

const GROUND = groundHeight('plaza')
// Which way someone faces, as a turn from east.
const EAST = 0
const WEST = Math.PI
const CAMERA = -Math.PI / 2

// Everyone who stays put on the square, by map mark.
const STANDING = {
  N: { color: P.purple, facing: CAMERA, regular: 'musician', holds: [[0.18, 0.22, 0, 0.1, 0.24, 0.3, '#A8703F'], [0.2, 0.34, -0.28, 0.06, 0.07, 0.34, '#6B4A2B']] },
  U: { color: P.yellow, facing: EAST },
  E: { color: '#4A90D9', facing: WEST, regular: 'queue', holds: [[0.24, 0.26, 0, 0.22, 0.2, 0.3, '#C99A62']] },
  J: { color: '#5FB57A', facing: WEST, holds: [[0.22, 0.28, 0, 0.16, 0.14, 0.24, P.offwhite]] },
  I: { color: P.red, facing: EAST, size: 0.78, regular: 'kid' },
  V: { color: '#F2A7C3', facing: WEST, size: 0.78 },
}

const PIGEONS = 7
const SCARE = 1.7
// Patches of open paving where the pigeons come down: x, row.
const PATCHES = [[19, 9.9], [8, 9.8], [14.6, 10]]
const THROW_SECONDS = 1.3

/** The people, pigeons and water that keep the square from being empty. */
export function createPlazaLife(stage, map) {
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const own = []
  let clock = 0
  let splash = 0
  let patch = 0

  function add(part, x, y, z) {
    const mesh = new Mesh(buildGeometry(part), voxelMaterial)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    stage.scene.add(mesh)
    own.push(mesh)
    return mesh
  }

  const find = (mark) => map.flatMap((line, row) => (line.includes(mark) ? [{ x: line.indexOf(mark), row }] : []))[0]

  const people = Object.entries(STANDING).map(([mark, { color, facing, size = 1, regular, holds }]) => {
    const { x, row } = find(mark)
    const mesh = createVehicleMesh({ kind: 'person', color, dir: 1 })
    mesh.position.set(x, GROUND, row)
    mesh.rotation.y = facing
    mesh.scale.setScalar(size)
    stage.scene.add(mesh)
    const person = { mark, x, row, mesh, phase: x * 1.7 }
    if (holds) {
      const held = add(holds, 0, 0, 0)
      mesh.add(held)
    }
    if (regular) {
      person.neighbor = REGULARS[regular]
      person.bubble = createBubbleMesh()
      // Keep the bubble facing the camera, whichever way its owner looks.
      person.bubble.rotation.y = -facing
      mesh.add(person.bubble)
    }
    return person
  })
  const [musician, thrower, catcher] = ['N', 'I', 'V'].map((mark) => people.find((person) => person.mark === mark))

  const notes = [P.offwhite, P.purple, P.yellow].map((color) =>
    add([[0, 0, 0, 0.13, 0.1, 0.08, color], [0.05, 0.1, 0, 0.04, 0.22, 0.05, color], [0.1, 0.27, 0, 0.12, 0.06, 0.05, color]], musician.x, 1, musician.row),
  )
  const ball = add([[0, -0.1, 0, 0.2, 0.2, 0.2, P.offwhite], [0, -0.04, 0, 0.21, 0.08, 0.21, P.red]], thrower.x, 0.4, thrower.row)
  let toss = 0

  function landing(i) {
    const [x, z] = PATCHES[patch]
    const angle = i * 2.4
    const reach = 0.25 + (i % 4) * 0.17
    return { x: x + Math.cos(angle) * reach * 1.3, z: z + Math.sin(angle) * reach * 0.8 }
  }

  const pigeons = Array.from({ length: PIGEONS }, (_, i) => {
    const grey = i % 3 ? '#8A909C' : '#D9DCE2'
    const mesh = add([
      [0, 0.05, 0, 0.24, 0.13, 0.15, grey],
      [0.11, 0.14, 0, 0.1, 0.12, 0.1, '#5F7F86'],
      [0.18, 0.17, 0, 0.06, 0.04, 0.04, '#E8862C'],
      [-0.15, 0.09, 0, 0.1, 0.04, 0.1, '#4A5060'],
    ], 0, GROUND, 0)
    const spot = landing(i)
    mesh.position.set(spot.x, GROUND, spot.z)
    mesh.rotation.y = i * 1.9
    return { mesh, spot, from: spot, air: 1, delay: i * 0.05 }
  })

  function updatePigeons(dt, walker) {
    const [px, pz] = PATCHES[patch]
    const settled = pigeons.every(({ air }) => air >= 1)
    if (settled && Math.hypot(walker.x - px, walker.y - pz) < SCARE) {
      // Off to whichever patch is furthest from you.
      const away = PATCHES.map(([x, z]) => Math.hypot(walker.x - x, walker.y - z))
      patch = away.indexOf(Math.max(...away))
      pigeons.forEach((pigeon, i) => {
        pigeon.from = pigeon.spot
        pigeon.spot = landing(i)
        pigeon.air = -pigeon.delay
        pigeon.mesh.rotation.y = Math.atan2(pigeon.from.z - pigeon.spot.z, pigeon.spot.x - pigeon.from.x)
      })
    }
    pigeons.forEach((pigeon, i) => {
      const { mesh, from, spot } = pigeon
      if (pigeon.air >= 1) {
        // Pecking, a few at a time.
        const peck = calm ? 0 : Math.max(0, Math.sin(clock * 5 + i * 2.1)) * Math.max(0, Math.sin(clock * 0.8 + i * 1.3))
        mesh.rotation.z = -peck * 0.6
        return
      }
      pigeon.air = Math.min(1, pigeon.air + dt / 1.9)
      const t = Math.max(0, pigeon.air)
      const ease = t * t * (3 - 2 * t)
      mesh.position.set(from.x + (spot.x - from.x) * ease, GROUND + Math.sin(t * Math.PI) * (2 + (i % 3) * 0.3), from.z + (spot.z - from.z) * ease)
      mesh.rotation.z = 0
      mesh.scale.z = t < 1 && t > 0 ? 1.7 + Math.sin(clock * 38 + i) * 0.9 : 1
    })
  }

  function updateGame(dt) {
    // The ball waits while one of them is talking to you.
    if (!thrower.held) toss += dt / THROW_SECONDS
    const t = toss % 1
    const back = Math.floor(toss) % 2
    const reach = catcher.x - thrower.x - 0.6
    ball.position.x = thrower.x + 0.3 + reach * (back ? 1 - t : t)
    ball.position.y = 0.4 + Math.sin(t * Math.PI) * 0.75
    ball.rotation.z = -toss * 4
    ;[thrower, catcher].forEach((kid, i) => {
      const throwing = i === back && t < 0.25
      kid.mesh.position.y = GROUND + (throwing ? Math.sin(t * 4 * Math.PI) * 0.14 : 0)
    })
  }

  return {
    /** Whoever is standing on this tile. */
    personAt: (col, row) => people.find((person) => person.x === col && person.row === row),

    update(dt, walker) {
      clock += dt
      updatePigeons(dt, walker)
      notes.forEach((note, i) => {
        const t = (clock * 0.45 + i / notes.length) % 1
        note.visible = !calm && !musician.held
        note.position.set(musician.x + 0.25 + Math.sin(t * 7 + i) * 0.18, 1.35 + t * 0.95, musician.row)
        note.scale.setScalar(Math.min(1, t * 5, (1 - t) * 4))
      })
      if (calm) return
      people.forEach(({ mark, mesh, phase, held }) => {
        if (mark === 'I' || mark === 'V') return
        const beat = mark === 'N' || mark === 'U' ? 6 : 1.8
        mesh.scale.y = held ? 1 : 1 + Math.sin(clock * beat + phase) * (beat > 2 ? 0.05 : 0.02)
      })
      updateGame(dt)
      splash += dt
      if (splash < 0.11) return
      splash = 0
      const { x, row } = find('o')
      stage.burst(x + [-0.5, 0, 0.5][Math.floor(Math.random() * 3)], 0.95, row - 0.5, '#D8F1FA', { count: 1, speed: 1.1, size: 0.13 })
    },

    dispose() {
      own.forEach((mesh) => {
        mesh.removeFromParent()
        mesh.geometry.dispose()
      })
      people.forEach(({ mesh }) => stage.scene.remove(mesh))
    },
  }
}
