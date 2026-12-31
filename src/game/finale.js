import { sfx } from '../lib/audio.js'
import { createDice } from '../lib/dice.js'
import { createRowMesh, createVehicleMesh, groundHeight, hash } from './models.js'
import { createStage, runLoop } from './stage.js'
import { createLane, laneDirection, laneLines, updateLane } from './traffic.js'

const COLS = 11
const SPACING = 1.4
// Everyone stands in a parking lot, with a road behind them.
const STAND = 0
const FIRST_ROW = -16
const LAST_ROW = 18
const SURFACES = { [-2]: 'sidewalk', [-1]: 'parking', 0: 'parking', 1: 'parking', 2: 'sidewalk', 3: 'road', 4: 'road', 5: 'sidewalk' }
const CAR_HEIGHT = 0.7
// The tallest a stack can get. Longer games squeeze the cars.
const TALLEST = 6
const OPENING = 1.1
const ENCORE = 0.9
const SLIDE = 0.4

/** Long games go faster, so the whole thing takes about ten seconds at most. */
const roundSeconds = (rounds) => Math.min(1.15, Math.max(0.12, 8 / rounds))

/**
 * The end of a set of races, played back round by round: each win slides a car
 * under whoever won it. `racers` is [{ id, name, color, wins }], and `history`
 * is a list of winners' ids for each round. onRound(n) says how many rounds
 * have been shown, and onDone() that the winner has been declared.
 */
export function createFinale(canvas, { racers, history, onRound, onDone }) {
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const upright = canvas.clientHeight > canvas.clientWidth
  const most = Math.max(...racers.map(({ wins }) => wins))
  const lift = Math.min(CAR_HEIGHT, TALLEST / most)
  const width = (racers.length - 1) * SPACING
  // Room beside the group for the scores, or below it on a phone.
  const stage = createStage(canvas, { minHeight: 11 + Math.max(0, most * lift - 2) * 0.7, minWidth: Math.max(7, width + 2.4) })
  const centre = (COLS - 1) / 2
  const lanes = []
  const step = roundSeconds(history.length)

  for (let index = FIRST_ROW; index <= LAST_ROW; index += 1) {
    const surface = SURFACES[index] ?? 'grass'
    const cells = Array.from({ length: COLS }, (_, col) => {
      const roll = hash(index * 13 + col + 700)
      const far = index > 5 || index < -3
      return { surface, prop: surface === 'grass' && far && roll < 0.5 ? (roll < 0.16 ? 'house' : 'tree') : undefined }
    })
    const side = surface === 'grass' ? { surface, props: ['tree', 'tree', 'house'], density: 0.6 } : { surface, props: surface === 'parking' ? ['parked'] : undefined, density: 0.5 }
    const mesh = createRowMesh({ index: index + 40, z: 0, cells, side, lines: surface === 'road' ? laneLines(index - 3, 2) : undefined })
    mesh.position.z = -index
    stage.scene.add(mesh)
    if (surface === 'road') {
      const lane = createLane({ cols: COLS, dice: createDice(), speed: 2.4, dir: laneDirection(index - 3, 2), gap: [3, 7], kinds: ['car', 'car', 'truck', 'pickup'], pickupSize: 1 })
      stage.addTraffic(lane, 0, mesh)
      lanes.push(lane)
    }
  }

  const ground = groundHeight('parking')
  const people = racers.map((racer, i) => {
    const person = stage.addPerson(racer)
    person.showName(false)
    return { ...racer, person, x: centre - width / 2 + i * SPACING, stack: [], height: 0, from: 0, hop: 1, big: racer.wins === most }
  })
  // The player this stage comes with is not in this scene.
  const nobody = { x: centre, nudge: { x: 0 }, lift: -60, facing: 0, stretch: 1, dead: null }

  let clock = 0
  let shown = 0
  let done = false

  function award(person, sliding) {
    const mesh = createVehicleMesh({ kind: 'car', color: person.color, dir: 1 })
    // Nose to the camera, so stacks fit side by side.
    mesh.rotation.y = -Math.PI / 2
    mesh.scale.y = lift / CAR_HEIGHT
    stage.scene.add(mesh)
    person.stack.push({ mesh, y: ground + person.stack.length * lift, t: sliding ? 0 : 1 })
    person.from = person.height
    person.height = person.stack.length * lift
    person.hop = sliding ? 0 : 1
  }

  function showRound(sliding) {
    people.filter(({ id }) => history[shown].includes(id)).forEach((person) => award(person, sliding))
    shown += 1
    onRound(shown)
    if (sliding) sfx.hop()
  }

  function declare() {
    done = true
    people.forEach(({ person, big }) => person.showName(big))
    if (!calm) sfx.honk()
    sfx.win()
    onDone()
  }

  function update(dt) {
    clock += dt
    lanes.forEach((lane) => {
      updateLane(lane, dt)
      stage.syncTraffic(lane)
    })
    if (calm) while (shown < history.length) showRound(false)
    else if (shown < history.length && clock >= OPENING + shown * step) showRound(true)
    if (!done && shown === history.length && (calm || clock >= OPENING + history.length * step + ENCORE)) declare()

    people.forEach((person, i) => {
      person.stack.forEach((car) => {
        car.t = Math.min(1, car.t + dt / SLIDE)
        const left = (1 - car.t) ** 2
        car.mesh.position.set(person.x, car.y - 0.1, -STAND + left * 7)
      })
      person.hop = Math.min(1, person.hop + dt / SLIDE)
      const party = done && person.big && !calm
      const beat = party ? Math.abs(Math.sin(clock * 5 + i)) : 0
      const up = Math.sin(person.hop * Math.PI) * 0.7 + beat * 0.45
      const height = person.from + (person.height - person.from) * Math.min(1, person.hop * 1.6)
      const pose = { x: person.x, nudge: { x: 0 }, lift: height + up, facing: Math.PI, stretch: 1 + beat * 0.1, dead: null }
      person.person.pose(pose, -STAND, 0, ground, dt)
      if (party && Math.random() < dt * 7) stage.burst(person.x + Math.random() - 0.5, height + 1.2, -STAND, ['#F5CB55', '#FFFFFF', person.color][Math.floor(Math.random() * 3)], { count: 3, speed: 2.6, size: 0.14 })
    })
    stage.posePlayer(nobody, 0, 0, 0, dt)

    // Follow the stacks up, leaving room for the scores.
    const top = Math.max(...people.map(({ height }) => height))
    const aimX = centre - (upright ? 0 : 3)
    const aimZ = -STAND - top * 0.42 + (upright ? stage.view.rows * 0.2 : 0)
    const ease = clock < dt * 2 || calm ? 1 : Math.min(1, dt * 2.5)
    stage.focus.x += (aimX - stage.focus.x) * ease
    stage.focus.z += (aimZ - stage.focus.z) * ease
    stage.render(dt)
  }

  const stop = runLoop(update)
  return {
    destroy() {
      stop()
      people.forEach(({ person }) => person.remove())
      stage.destroy()
    },
  }
}
