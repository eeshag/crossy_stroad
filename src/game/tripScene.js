import { Mesh } from 'three'
import { createRowMesh, createVehicleMesh, groundHeight, PROPS } from './models.js'
import { PALETTE as P } from './palette.js'
import { createStage, runLoop } from './stage.js'
import { createLane, laneDirection, laneLines, updateLane } from './traffic.js'
import { buildGeometry, lettering, textWidth, voxelMaterial } from './voxel.js'

const COLS = 150
// Where you stand, with room to see down the road behind you.
const STOP_X = 20
const STOP_EVERY = 12
// Friends in a race stand on the other side of the pole, this far apart.
const FRIENDS_X = STOP_X + 1
const FRIENDS_GAP = 1.3
const BUS_SPEED = 4.4
const LANES = 4
const CURB = 1
const NEAR = 9
const FAR = -13
const KERB = -LANES

const repeat = (surface, props = []) => (col) => ({ surface, prop: props[col % Math.max(1, props.length)] })
const HOUSES = ['house', 'tree', null, 'house', 'bush', null, 'house', 'tree']
const WOODS = ['tree', null, 'tree', 'bush', null, 'tree', null]
const SHOPS = ['shop', 'shop', 'mart', 'shop', 'shop', 'shop', null]
const LOT = ['parked', 'parked', null, 'parked', null, 'parked', 'parked']

// What lines the road. Rows are listed outward from each curb.
const LOOKS = {
  home: {
    far: [repeat('sidewalk'), repeat('grass', HOUSES), repeat('grass'), repeat('grass', HOUSES)],
    near: [repeat('grass'), repeat('grass'), repeat('grass', HOUSES), repeat('grass'), repeat('grass', HOUSES)],
    noStop: true,
  },
  strip: {
    far: [repeat('grass'), repeat('parking', LOT), repeat('parking'), repeat('sidewalk', SHOPS)],
    near: [repeat('grass'), repeat('grass', ['fence']), repeat('grass', HOUSES), repeat('grass')],
  },
  highway: {
    far: [repeat('dirt'), repeat('grass', WOODS), repeat('grass', WOODS)],
    near: [repeat('dirt'), repeat('grass', ['fence']), repeat('grass', WOODS)],
  },
  lot: {
    far: [repeat('grass'), repeat('grass', WOODS)],
    near: [repeat('grass'), repeat('parking', LOT), repeat('parking'), repeat('parking', LOT), repeat('parking', LOT), repeat('parking')],
  },
  office: {
    far: [repeat('grass', ['fence']), repeat('parking', LOT), repeat('sidewalk'), repeat('sidewalk')],
    near: [repeat('dirt'), repeat('grass', ['fence']), repeat('grass', WOODS)],
  },
}

/** The place you are trying to get to, with its name on the roof. */
function officePart(sign) {
  const part = [
    [0, 0, 0, 10, 2.5, 1.8, '#C8D3D8'],
    [0, 2.5, 0, 10.2, 0.12, 2, '#7D8790'],
    [0, 0, 0.92, 1.1, 0.75, 0.04, P.navy],
    [0, 1.72, 0.95, textWidth(sign) * 0.12 + 0.8, 0.7, 0.06, P.navy],
    ...lettering(sign, 0, 2.35, 1, 0.12, P.yellow),
  ]
  ;[0.95, 0.2].forEach((y) => {
    for (let x = -4.4; x <= 4.4; x += 0.88) if (y > 0.5 || Math.abs(x) > 0.8) part.push([x, y, 0.91, 0.62, 0.5, 0.03, P.glass])
  })
  return part
}

/**
 * The road between walks. show({ look, act, sign }) sets the place and what the bus
 * is doing: "wait" (no bus), "parked", "leave", or "ride" to go along with it.
 * onPass(count) fires as a ridden bus goes by each stop. A `preview` has no
 * story over it, so the bus stays centered, and its ride starts over at the end.
 * In a race, friends() lists the people who are in the same place, and `shirt`
 * is your color.
 */
export function createTripScene(canvas, { onPass = () => {}, dark = false, preview = false, friends = null, shirt }) {
  const stage = createStage(canvas, { minHeight: 11, minWidth: 9.5, maxWidth: 24, night: dark, shirt })
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const bus = createVehicleMesh({ kind: 'bus', color: '#4A90D9', dir: 1 })
  bus.scale.setScalar(1.25)
  stage.scene.add(bus)
  // Stands in for a hopper, which is what the stage knows how to pose.
  const person = { x: STOP_X - 1, nudge: { x: 0, y: 0 }, facing: 0, lift: 0, stretch: 1, dead: null }
  // Friends who have been here, by id. Each keeps the same spot.
  const crowd = new Map()
  let meshes = []
  let lanes = []
  let look = null
  let sign = null
  let act = 'wait'
  let clock = 0
  let busX = STOP_X
  let busSpeed = 0
  let passed = 0

  function clear() {
    meshes.forEach((mesh) => {
      stage.scene.remove(mesh)
      mesh.geometry.dispose()
    })
    lanes.forEach(({ lane }) => lane.vehicles.forEach((vehicle) => stage.scene.remove(vehicle.mesh)))
    meshes = []
    lanes = []
  }

  function addRow(z, cellAt, lines) {
    const cells = Array.from({ length: COLS }, (_, col) => {
      const cell = cellAt(col)
      return PROPS[cell.prop] ? cell : { surface: cell.surface }
    })
    const mesh = createRowMesh({ index: z + 40, z: 0, cells, side: { surface: cells[0].surface }, lines })
    mesh.position.z = z
    stage.scene.add(mesh)
    meshes.push(mesh)
  }

  function build(name, label) {
    clear()
    look = name
    sign = label
    const { far, near, noStop } = LOOKS[name]
    const filler = repeat('grass', WOODS)
    for (let i = 0; i < LANES; i += 1) {
      addRow(-i, () => ({ surface: 'road' }), laneLines(i, LANES))
      // The bus has the lane by the curb to itself.
      if (i === 0) continue
      const lane = createLane({ cols: COLS, speed: 2.6 + i * 0.3, dir: laneDirection(i, LANES), gap: [3, 9], kinds: ['car', 'car', 'pickup', 'truck'] })
      lanes.push({ lane, z: -i })
      stage.addTraffic(lane, -i)
    }
    for (let z = CURB; z <= NEAR; z += 1) {
      const row = near[z - CURB] ?? filler
      const isStop = (col) => !noStop && z === CURB && col % STOP_EVERY === STOP_X % STOP_EVERY
      addRow(z, (col) => (isStop(col) ? { surface: row(col).surface, prop: 'busStop' } : row(col)))
    }
    for (let z = KERB; z >= FAR; z -= 1) addRow(z, far[KERB - z] ?? filler)
    if (name === 'office') {
      const office = new Mesh(buildGeometry(officePart(label)), voxelMaterial)
      office.position.set(STOP_X, groundHeight('sidewalk'), KERB - 3)
      office.castShadow = true
      stage.scene.add(office)
      meshes.push(office)
    }
  }

  function show(scene) {
    const label = scene.sign ?? 'OFFICE'
    if (scene.look !== look || label !== sign) build(scene.look, label)
    act = scene.act
    passed = 0
    busX = STOP_X
    busSpeed = 0
    aim(1)
  }

  /** Keep the subject clear of the story, which covers the left or the bottom. */
  function aim(ease) {
    if (preview) {
      stage.focus.x += (busX - stage.focus.x) * ease
      stage.focus.z = -1.5
      return
    }
    const wide = canvas.clientWidth > 860
    const x = (act === 'ride' ? busX : STOP_X) - (wide ? 4.2 : 0)
    const z = (wide ? 0 : stage.view.rows * 0.2) - (look === 'office' ? 2.4 : 1)
    stage.focus.x += (x - stage.focus.x) * ease
    stage.focus.z += (z - stage.focus.z) * ease
  }

  function moveBus(dt) {
    const leaving = act === 'leave' || act === 'ride'
    // A long enough ride ends in traffic.
    const top = busX > COLS - 30 && act === 'ride' ? 0 : BUS_SPEED
    if (leaving) busSpeed += (top - busSpeed) * Math.min(1, dt * 1.2)
    busX += busSpeed * dt
    bus.visible = act !== 'wait' && !(act === 'leave' && busX > STOP_X + 40)
    bus.position.set(busX, -0.1 + (busSpeed > 1 && !calm ? Math.abs(Math.sin(clock * 9)) * 0.025 : 0), 0)
    if (act !== 'ride') return
    if (preview && busX > COLS - 32) {
      busX = STOP_X
      aim(1)
    }
    const count = Math.floor((busX - STOP_X) / STOP_EVERY)
    if (count > passed) {
      passed = count
      onPass(count)
    }
  }

  /** Friends stand around until the bus comes, each hopping in their own time. */
  function poseFriends(dt, ground) {
    const here = friends?.() ?? []
    const ids = new Set(here.map(({ id }) => id))
    crowd.forEach(({ person }, id) => {
      if (ids.has(id)) return
      person.remove()
      crowd.delete(id)
    })
    here.forEach((friend) => {
      if (!crowd.has(friend.id)) crowd.set(friend.id, { person: stage.addPerson(friend) })
      const beat = (clock + friend.spot * 0.9) % 3.2
      const lift = beat < 0.25 && !calm ? Math.sin((beat / 0.25) * Math.PI) * 0.25 : 0
      const pose = { ...person, x: FRIENDS_X + friend.spot * FRIENDS_GAP, lift }
      crowd.get(friend.id).person.pose(pose, CURB, 0, ground, dt)
    })
  }

  function step(dt) {
    clock += dt
    lanes.forEach(({ lane }) => {
      updateLane(lane, dt)
      stage.syncTraffic(lane)
    })
    moveBus(dt)
    // A small impatient hop every few seconds.
    const beat = clock % 3.2
    person.lift = beat < 0.25 && !calm ? Math.sin((beat / 0.25) * Math.PI) * 0.25 : 0
    person.facing = act === 'leave' ? -Math.PI / 2 : 0
    const surface = LOOKS[look].near[0](0).surface
    const ground = act === 'ride' ? -50 : groundHeight(surface)
    stage.posePlayer(person, CURB, 0, ground, dt)
    poseFriends(dt, ground)
    aim(Math.min(1, dt * 6))
    stage.render(dt)
  }

  const stop = { loop: null }

  return {
    show(scene) {
      show(scene)
      stop.loop ??= runLoop(step)
    },
    destroy() {
      stop.loop?.()
      crowd.forEach(({ person: friend }) => friend.remove())
      clear()
      stage.destroy()
    },
  }
}
