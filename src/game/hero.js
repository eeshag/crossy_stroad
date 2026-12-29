import { Mesh, MeshBasicMaterial } from 'three'
import { pickHeadline } from '../data/headlines.js'
import { sfx } from '../lib/audio.js'
import { createHopper } from './hopper.js'
import { CAR_COLORS, createRowMesh, groundHeight } from './models.js'
import { PALETTE as P } from './palette.js'
import { createStage, runLoop } from './stage.js'
import { createLane, laneDirection, laneHits, laneLines, updateLane } from './traffic.js'
import { buildGeometry, GLYPHS, voxelMaterial } from './voxel.js'

const COLS = 12
const LANES = 4
const FAR_WALK = LANES + 1
const DOOR_ROW = FAR_WALK + 1
// Every store is three tiles wide with its door in the middle.
const STORE = 3
const FRONT = -(DOOR_ROW - 0.5)
const ROOF = 3.2
const PENTHOUSE = 4.7
const DIRECTIONS = {
  arrowup: 'forward',
  arrowdown: 'backward',
  arrowleft: 'left',
  arrowright: 'right',
  w: 'forward',
  s: 'backward',
  a: 'left',
  d: 'right',
}

export const doorCol = (store) => store * STORE + 1

function groundRow(row) {
  const lane = row - 1
  if (lane >= 0 && lane < LANES) return { surface: 'road', lines: laneLines(lane, LANES) }
  if (row === 0 || row === FAR_WALK) return { surface: 'sidewalk' }
  // The mall sits in a lot far bigger than it needs, as required by law.
  if (row > FAR_WALK && row < 17) return { surface: 'parking', props: ['parked'], density: row < 10 ? 0.7 : 0.25 }
  return { surface: 'grass', props: ['tree', 'house', 'tree', 'bush'], density: 0.6 }
}

function addGround(stage, add) {
  for (let row = -16; row < 28; row += 1) {
    const { surface, lines, props, density } = groundRow(row)
    const cells = Array.from({ length: COLS }, (_, col) => {
      if (surface !== 'grass') return { surface }
      return { surface, prop: (col * 5 + row * 3 + 80) % 7 < 3 ? (col % 3 ? 'tree' : 'house') : undefined }
    })
    add(createRowMesh({ index: row + 16, z: -row, cells, side: { surface, props, density }, lines }))
  }
}

/** Four shops in one long building. The signs are HTML, laid over the walls. */
function stripMall(colors) {
  const part = []
  colors.forEach((color, i) => {
    const x = doorCol(i)
    part.push(
      [x, 0, FRONT - 2, STORE, ROOF, 4, color],
      [x, ROOF, FRONT - 0.1, STORE, 0.14, 0.3, P.offwhite],
      [x, 0.05, FRONT + 0.01, 0.8, 1.02, 0.04, '#20242E'],
      [x - 1, 0.25, FRONT + 0.01, 0.8, 0.75, 0.04, P.glass],
      [x + 1, 0.25, FRONT + 0.01, 0.8, 0.75, 0.04, P.glass],
      [x + 1.49, 0, FRONT + 0.03, 0.08, ROOF, 0.08, P.offwhite],
    )
  })
  const centre = (COLS - 1) / 2
  part.push(
    [centre, ROOF, FRONT - 3, COLS - 0.6, PENTHOUSE - ROOF, 1.6, '#BFAF90'],
    [centre - 5, ROOF, FRONT - 1.4, 0.9, 0.5, 0.8, '#A5A29D'],
  )
  return part
}

// Letter fronts are lit from inside, like any respectable store sign.
const glow = new MeshBasicMaterial({ vertexColors: true })

/** One rooftop letter: dark blocks behind a glowing front. */
function letterMesh(letter, face, side) {
  const w = 0.5
  const h = 0.62
  const blocks = []
  const front = []
  GLYPHS[letter].forEach((line, r) => {
    line.split('').forEach((bit, c) => {
      if (bit !== '1') return
      const x = (c - 1) * w
      const y = (4 - r) * h
      blocks.push([x, y, 0, w, h, 0.36, side])
      front.push([x, y, 0.19, w, h, 0.02, face])
    })
  })
  const mesh = new Mesh(buildGeometry(blocks), voxelMaterial)
  mesh.castShadow = true
  mesh.add(new Mesh(buildGeometry(front), glow))
  return mesh
}

function rooftopLetters(calm) {
  const lines = [
    { text: 'CROSSY', y: PENTHOUSE, z: FRONT - 2.6, face: '#FFFDF5', side: '#8E2430' },
    { text: 'STROAD', y: ROOF, z: FRONT - 0.5, face: '#FFD23F', side: '#4B1A80' },
  ]
  return lines.flatMap(({ text, y, z, face, side }, row) =>
    text.split('').map((letter, i) => {
      const mesh = letterMesh(letter, face, side)
      mesh.position.set((COLS - 1) / 2 + (i - 2.5) * 2, y, z)
      // Maintenance has been notified about this one.
      const tilt = text === 'STROAD' && letter === 'A' ? -0.13 : 0
      return { mesh, y, tilt, wait: calm ? 0 : 0.25 + (row * 6 + i) * 0.06, height: calm ? 0 : 9, speed: 0, landed: calm }
    }),
  )
}

/**
 * The home page: a stroad you have to cross to reach the menu. Each store in
 * the strip mall is a game mode.
 *
 * stores: wall colours, one per store. onLayout receives where each sign goes
 * on screen; onEnter(i) fires on walking into a store; onHit(headline) and
 * onReady() report a crash and the respawn after it.
 */
export function createHeroScene(canvas, { stores, onLayout, onEnter, onHit, onReady }) {
  const stage = createStage(canvas, { minHeight: 15.6, minWidth: 13.6, maxWidth: 36 })
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const meshes = []
  const add = (mesh) => {
    stage.scene.add(mesh)
    meshes.push(mesh)
  }
  addGround(stage, add)

  const mall = new Mesh(buildGeometry(stripMall(stores)), voxelMaterial)
  mall.castShadow = true
  mall.receiveShadow = true
  add(mall)
  const letters = rooftopLetters(calm)
  letters.forEach(({ mesh }) => add(mesh))

  const lanes = Array.from({ length: LANES }, (_, lane) => {
    const traffic = createLane({
      cols: COLS,
      speed: 2 + lane * 0.35,
      dir: laneDirection(lane, LANES),
      gap: [2.4, 5.5],
      kinds: ['car', 'car', 'pickup', 'truck', 'bus'],
      pickupSize: 1,
    })
    stage.addTraffic(traffic, -(lane + 1))
    return traffic
  })

  stage.focus.x = (COLS - 1) / 2 + 0.35
  stage.focus.z = -6.6

  let started = false
  let entered = false
  let respawn = 0
  let fidget = 1

  const doorAt = (col) => stores.findIndex((_, i) => doorCol(i) === col)
  const hopper = createHopper({
    deltas: { left: [-1, 0], right: [1, 0], forward: [0, 1], backward: [0, -1] },
    canStand: (col, row) => {
      if (col < 0 || col >= COLS || row < 0) return false
      return row <= FAR_WALK || (row === DOOR_ROW && doorAt(col) >= 0)
    },
    onHop: () => started && sfx.hop(),
    onBump: () => started && sfx.bump(),
    onLand: () => {
      if (hopper.row !== DOOR_ROW || entered) return
      entered = true
      sfx.start()
      onEnter(doorAt(hopper.col))
    },
  })
  hopper.reset(5, 0)

  function move(direction, options) {
    if (hopper.dead || entered) return
    started = true
    hopper.move(direction, options)
  }

  function onKey(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const direction = DIRECTIONS[event.key.toLowerCase()]
    // Once the street is mostly scrolled away, the arrow keys scroll again.
    if (!direction || canvas.getBoundingClientRect().bottom < window.innerHeight * 0.45) return
    if (direction === 'backward' && hopper.row === 0) return
    event.preventDefault()
    move(direction, { repeat: event.repeat })
  }

  /** Click or tap: hop toward that spot. */
  function onClick(event) {
    const box = canvas.getBoundingClientRect()
    const [x, y] = stage.project(hopper.x, 0.4, -hopper.y)
    const dx = event.clientX - box.left - x
    const dy = event.clientY - box.top - y
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left')
    else move(dy > 0 ? 'backward' : 'forward')
  }

  window.addEventListener('keydown', onKey)
  canvas.addEventListener('click', onClick)

  let laidOut = ''
  function layout() {
    const size = `${canvas.clientWidth}x${canvas.clientHeight}`
    if (size === laidOut) return
    laidOut = size
    const at = (x, y) => stage.project(x, y, FRONT)
    onLayout(
      stores.map((_, i) => {
        const [left, top] = at(doorCol(i) - 1.38, ROOF - 0.12)
        const [right, lower] = at(doorCol(i) + 1.38, ROOF - 0.12)
        const [, bottom] = at(doorCol(i) - 1.38, 1.22)
        return { left, top, width: right - left, height: bottom - top, slope: (lower - top) / (right - left) }
      }),
    )
  }

  function dropLetters(dt) {
    letters.forEach((letter) => {
      letter.wait -= dt
      if (letter.wait <= 0 && !letter.landed) {
        letter.speed -= 42 * dt
        letter.height += letter.speed * dt
        if (letter.height <= 0) {
          letter.height = 0
          letter.speed *= -0.28
          letter.landed = Math.abs(letter.speed) < 1.2
        }
      }
      letter.mesh.visible = letter.wait <= 0
      letter.mesh.position.y = letter.y + letter.height
      if (letter.landed) letter.mesh.rotation.z += (letter.tilt - letter.mesh.rotation.z) * Math.min(1, dt * 7)
    })
  }

  function checkTraffic() {
    if (hopper.dead || entered) return
    const row = Math.round(hopper.y)
    const hit = lanes[row - 1] && laneHits(lanes[row - 1], hopper.x)
    if (!hit) return
    hopper.dead = 'hit'
    respawn = 1.9
    sfx.crash()
    stage.shake(0.3)
    stage.burst(hopper.x, 0.2, -hopper.y, CAR_COLORS[1], { count: 9, speed: 2.4 })
    onHit(pickHeadline({ cause: 'stroad', vehicle: hit.kind }))
  }

  const stop = runLoop((dt) => {
    lanes.forEach((lane) => {
      updateLane(lane, dt)
      stage.syncTraffic(lane)
    })
    if (hopper.dead) {
      respawn -= dt
      if (respawn <= 0) {
        hopper.reset(5, 0)
        onReady()
      }
    } else if (!started) {
      // Never brave enough to step off the curb alone.
      fidget -= dt
      if (fidget <= 0) {
        const step = Math.random() < 0.5 ? 'left' : 'right'
        if (hopper.col > 3 && hopper.col < 8) hopper.move(step)
        else hopper.move(hopper.col <= 3 ? 'right' : 'left')
        fidget = 0.7 + Math.random() * 1.4
      }
    }
    if (!hopper.dead) hopper.update(dt)
    checkTraffic()
    dropLetters(dt)
    const y = Math.round(hopper.y)
    const ground = groundHeight(y >= 1 && y <= LANES ? 'road' : 'sidewalk')
    stage.posePlayer(hopper, -hopper.y, -hopper.nudge.y, ground, dt)
    stage.render(dt)
    layout()
  })

  return {
    destroy() {
      stop()
      window.removeEventListener('keydown', onKey)
      canvas.removeEventListener('click', onClick)
      meshes.forEach((mesh) => mesh.traverse((part) => part.geometry.dispose()))
      stage.destroy()
    },
  }
}
