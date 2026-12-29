// Builds the No Sidewalks neighborhood. Each block is a maze of streets that
// split off from the road below it. Exactly one of them goes through.
// Same tiles as scenarios.js.

const NODE_COLS = 5
const NODE_ROWS = 3
// Streets run along every fourth tile, and what is between never opens up.
const STEP = 4
const COLS = NODE_COLS * STEP + 1
const HEIGHT = NODE_ROWS * STEP + 1
const BLOCKS = 3
const DRIVEWAYS = 7
const NEIGHBORS = [[0, 1], [1, 0], [-1, 0], [0, -1]]

const id = (c, r) => r * NODE_COLS + c
const spot = (node) => ({ x: (node % NODE_COLS) * STEP + 2, y: Math.floor(node / NODE_COLS) * STEP + 2 })

/** Streets for one block, as links between nodes. Row 0 is the nearest. */
function layStreets(dice) {
  const entries = []
  while (entries.length < 2) {
    const c = Math.floor(dice.rand(0, NODE_COLS))
    if (entries.every((other) => Math.abs(other - c) > 1)) entries.push(c)
  }
  // Each street system grows from its entrance until the land runs out.
  const parent = new Map(entries.map((c) => [c, null]))
  const root = new Map(entries.map((c) => [c, c]))
  while (parent.size < NODE_COLS * NODE_ROWS) {
    const options = []
    parent.forEach((_, node) => {
      const c = node % NODE_COLS
      const r = Math.floor(node / NODE_COLS)
      NEIGHBORS.forEach(([dc, dr]) => {
        const inside = c + dc >= 0 && c + dc < NODE_COLS && r + dr >= 0 && r + dr < NODE_ROWS
        if (inside && !parent.has(id(c + dc, r + dr))) options.push([node, id(c + dc, r + dr)])
      })
    })
    const [from, to] = dice.pick(options)
    parent.set(to, from)
    root.set(to, root.get(from))
  }
  const depth = (node) => (parent.get(node) == null ? 0 : 1 + depth(parent.get(node)))
  // The way out is the far end of the longest way around.
  const top = Array.from({ length: NODE_COLS }, (_, c) => id(c, NODE_ROWS - 1))
  const exit = top.reduce((best, node) => (depth(node) > depth(best) ? node : best))
  return { entries, parent, root, exit }
}

const upTo = (parent, node) => {
  const line = [node]
  while (parent.get(line.at(-1)) != null) line.push(parent.get(line.at(-1)))
  return line
}

/** The nodes from one end of a street system to another. */
function route(parent, a, b) {
  const up = upTo(parent, a)
  const down = upTo(parent, b)
  const meet = up.find((node) => down.includes(node))
  return [...up.slice(0, up.indexOf(meet) + 1), ...down.slice(0, down.indexOf(meet)).reverse()]
}

function tilesAlong(nodes) {
  const tiles = [spot(nodes[0])]
  nodes.slice(1).forEach((node) => {
    const to = spot(node)
    while (tiles.at(-1).x !== to.x || tiles.at(-1).y !== to.y) {
      const { x, y } = tiles.at(-1)
      tiles.push({ x: x + Math.sign(to.x - x), y: y + Math.sign(to.y - y) })
    }
  })
  return tiles
}

function buildBlock(dice) {
  const { entries, parent, root, exit } = layStreets(dice)
  const street = new Set()
  const pave = (x, y) => street.add(`${x},${y}`)
  const paved = (x, y) => street.has(`${x},${y}`)
  const links = new Map([...parent.keys()].map((node) => [node, 0]))
  const count = (node) => links.set(node, links.get(node) + 1)
  parent.forEach((from, node) => {
    const { x, y } = spot(node)
    pave(x, y)
    if (from == null) return
    count(from)
    count(node)
    tilesAlong([from, node]).forEach((tile) => pave(tile.x, tile.y))
  })
  entries.forEach((node) => {
    count(node)
    pave(spot(node).x, 0)
    pave(spot(node).x, 1)
  })
  count(exit)
  pave(spot(exit).x, HEIGHT - 1)
  pave(spot(exit).x, HEIGHT - 2)
  // Every dead end gets a big round place to turn a car around.
  const ends = [...links.keys()].filter((node) => links.get(node) === 1)
  ends.forEach((node) => {
    const { x, y } = spot(node)
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) pave(x + dx, y + dy)
  })

  const grid = Array.from({ length: HEIGHT }, (_, y) =>
    Array.from({ length: COLS }, (__, x) => {
      if (paved(x, y)) return 'R'
      if (x % STEP === 0 || y % STEP === 0) return dice.pick(['H', 'H', 'F', 'T'])
      return NEIGHBORS.some(([dx, dy]) => paved(x + dx, y + dy)) && dice.random() < 0.55 ? 'G' : dice.pick(['H', 'T'])
    }),
  )
  const garages = []
  grid.forEach((line, y) => {
    line.forEach((cell, x) => {
      if (cell === 'R' || x % STEP === 0 || y % STEP === 0) return
      ;[[0, 1, '^'], [0, -1, 'v'], [1, 0, '>'], [-1, 0, '<']].forEach(([dx, dy, mark]) => {
        if (paved(x + dx, y + dy)) garages.push({ x, y, mark })
      })
    })
  })
  for (let i = 0; i < DRIVEWAYS && garages.length; i += 1) {
    const [{ x, y, mark }] = garages.splice(Math.floor(dice.rand(0, garages.length)), 1)
    grid[y][x] = mark
  }

  // The only sign in the neighborhood.
  grid[HEIGHT - 1][spot(exit).x + 1] = 'O'

  // Neighbors who drive from one cul-de-sac to the next one over.
  const trips = entries.map((entry) => {
    const own = [...root.keys()].filter((node) => root.get(node) === entry)
    const stops = own.filter((node) => ends.includes(node) || node === entry)
    let best = [entry]
    stops.forEach((a) => stops.forEach((b) => {
      const path = route(parent, a, b)
      if (path.length > best.length) best = path
    }))
    return tilesAlong(best)
  })
  return {
    lines: grid.map((line) => line.join('')).reverse(),
    trips: trips.filter((path) => path.length > 2),
    deadEnds: ends.length,
    exit: spot(exit).x,
  }
}

const across = (tile) => tile.repeat(COLS)

export function buildSuburb(dice) {
  const map = [
    across('#'),
    'TTHTT##########THTTHT',
    'GGGGGGGGGGYGGGGGGGGGG',
    ...Array(4).fill(across('R')),
    across('D'),
  ]
  const drivers = []
  let deadEnds = 0
  // Just past the end of the street that goes through, block by block.
  const exits = []
  for (let i = 0; i < BLOCKS; i += 1) {
    const block = buildBlock(dice)
    const bottom = map.length + HEIGHT - 1
    drivers.push(...block.trips.map((path) => ({ path: path.map(({ x, y }) => ({ x, y: y - bottom })) })))
    deadEnds += block.deadEnds
    exits.push({ col: block.exit, row: map.length - 1 })
    map.push(...block.lines, across('D'), across('R'), across('R'), across('D'))
  }
  map.push('HTHHTHHGGGXGGGHHTHHTH', across('H'))
  return { map, drivers, deadEnds, exits, store: { id: 'pharmacy', col: 10, row: 1 } }
}
