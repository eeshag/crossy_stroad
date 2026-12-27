import { sfx } from '../lib/audio.js'
import {
  drawCrosswalk,
  drawDirt,
  drawGrass,
  drawHouse,
  drawParkedCar,
  drawParking,
  drawPlayer,
  drawRoad,
  drawShop,
  drawSidewalk,
  drawSign,
  drawTree,
  drawVehicle,
  px,
} from './draw.js'
import { PALETTE as P } from './palette.js'

const COLS = 11
const HOP_MS = 130
const CAR_COLORS = ['#E85D5D', '#F5CB55', '#4A90D9', '#F4F1E9', '#9333EA', '#78A65A']

function rand(min, max) {
  return min + Math.random() * (max - min)
}

function irand(min, max) {
  return Math.floor(rand(min, max + 1))
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)]
}

function blockedSet(count, keepClear = [5]) {
  const blocked = new Set()
  let guard = 0
  while (blocked.size < count && guard < 40) {
    const col = irand(0, COLS - 1)
    if (!keepClear.includes(col)) blocked.add(col)
    guard += 1
  }
  return blocked
}

function spawnVehicles(row, lanes, speed, kinds) {
  const vehicles = []
  const dir = Math.random() < 0.5 ? 1 : -1
  const count = Math.max(2, Math.min(5, lanes + irand(0, 1)))
  for (let i = 0; i < count; i += 1) {
    const kind = pick(kinds)
    const w = kind === 'bus' ? 2.6 : kind === 'truck' ? 2.1 : 1.45
    vehicles.push({
      x: (i * (COLS + 3)) / count + rand(-0.4, 0.4),
      y: row + 0.18,
      w,
      h: 0.64,
      speed: speed * rand(0.88, 1.12),
      dir,
      kind,
      color: pick(CAR_COLORS),
    })
  }
  return vehicles
}

export function createEndlessGame(canvas, hooks = {}) {
  const ctx = canvas.getContext('2d')
  const challenge = hooks.challenge === 'lanes'
  let rows = []
  let player = { col: 5, row: 1, x: 5, y: 1 }
  let hop = null
  let queued = null
  let started = false
  let gameOver = false
  let won = false
  let score = 0
  let maxRow = 1
  let cameraRow = 0
  let shake = 0
  let last = performance.now()
  let raf = 0
  let cause = 'default'
  let stats = { sidewalkGaps: 0, trafficSections: 0, maxLanesCrossed: 0 }
  let seenGaps = new Set()
  let crossedHeavy = new Set()
  let timeLeft = hooks.timeLimit ?? null
  let width = 0
  let height = 0
  let tile = 48
  let dpr = 1

  function resize() {
    const rect = canvas.getBoundingClientRect()
    const nextW = Math.max(320, Math.floor(rect.width))
    const nextH = Math.max(420, Math.floor(rect.height))
    if (nextW === width && nextH === height) return
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = nextW
    height = nextH
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.imageSmoothingEnabled = false
    tile = width / COLS
  }

  function addRow(row) {
    rows[row.row] = row
  }

  function grassRow(index, env = 'residential') {
    addRow({
      row: index,
      kind: 'grass',
      env,
      blocked: blockedSet(irand(1, 3)),
      decor: irand(0, 2) === 0 ? 'house' : 'tree',
      sidewalk: false,
      lanes: 0,
      vehicles: [],
      cause: 'residential',
    })
  }

  function sidewalkRow(index, env = 'residential') {
    addRow({
      row: index,
      kind: 'sidewalk',
      env,
      blocked: new Set(),
      sidewalk: true,
      lanes: 0,
      vehicles: [],
      cause: 'default',
    })
  }

  function gapRow(index) {
    addRow({
      row: index,
      kind: 'gap',
      env: 'gap',
      blocked: blockedSet(irand(0, 2)),
      sidewalk: false,
      sidewalkGap: true,
      lanes: 0,
      vehicles: [],
      cause: 'gap',
    })
  }

  function roadRows(index, lanes, env, speed, kinds, causeName) {
    if (Math.random() < 0.45) sidewalkRow(index, env)
    else if (env !== 'residential') gapRow(index)
    else sidewalkRow(index, env)
    const start = rows.length
    for (let i = 0; i < lanes; i += 1) {
      const rowIndex = start + i
      addRow({
        row: rowIndex,
        kind: env === 'intersection' && i === Math.floor(lanes / 2) ? 'crosswalk' : 'road',
        env,
        blocked: new Set(),
        sidewalk: false,
        lanes,
        vehicles: spawnVehicles(rowIndex, lanes, speed, kinds),
        cause: causeName,
        trafficHeavy: lanes >= 4,
      })
    }
    return start + lanes
  }

  function parkingLot(index) {
    sidewalkRow(index, 'parking')
    let cursor = rows.length
    for (let i = 0; i < 4; i += 1) {
      const blocked = new Set()
      for (let col = 0; col < COLS; col += 1) {
        if (col !== 5 && Math.random() < 0.38) blocked.add(col)
      }
      addRow({
        row: cursor,
        kind: i % 2 === 0 ? 'parking' : 'road',
        env: 'parking',
        blocked,
        sidewalk: false,
        lanes: 1,
        vehicles: i % 2 === 1 ? spawnVehicles(cursor, 1, 1.6, ['car']) : [],
        cause: 'parking',
      })
      cursor += 1
    }
    addRow({
      row: cursor,
      kind: 'strip',
      env: 'strip',
      blocked: blockedSet(4, [4, 5, 6]),
      sidewalk: true,
      lanes: 0,
      vehicles: [],
      cause: 'parking',
    })
  }

  function generateUntil(target) {
    while (rows.length <= target) {
      const index = rows.length
      const progress = index
      if (challenge) {
        if (index < 3) {
          grassRow(index)
          continue
        }
        const wave = Math.min(10, 2 + Math.floor((index - 3) / 4) * 2)
        roadRows(index, wave, 'stroad', 2.2 + wave * 0.18, ['car', 'truck', 'bus'], wave >= 8 ? 'lanes' : 'stroad')
        if (rows.length > 3 && rows[rows.length - 1].kind === 'road') sidewalkRow(rows.length, 'stroad')
        continue
      }

      if (index < 3) {
        grassRow(index)
        continue
      }

      const roll = Math.random()
      const difficulty = Math.min(1, progress / 70)
      if (progress > 18 && roll < 0.12) {
        roadRows(index, irand(4, 6), 'highway', 3.4 + difficulty * 1.6, ['car', 'truck', 'bus'], 'highway')
      } else if (roll < 0.28) {
        parkingLot(index)
      } else if (roll < 0.46) {
        roadRows(index, irand(4, progress > 40 ? 6 : 5), 'stroad', 2.3 + difficulty * 1.5, ['car', 'truck', 'bus'], 'stroad')
      } else if (roll < 0.6) {
        roadRows(index, irand(3, 4), 'intersection', 2.1 + difficulty, ['car', 'truck'], 'intersection')
      } else if (roll < 0.78) {
        roadRows(index, 2, 'street', 1.6 + difficulty, ['car', 'truck'], 'default')
      } else if (roll < 0.9) {
        gapRow(index)
        grassRow(rows.length, 'residential')
      } else {
        grassRow(index)
        sidewalkRow(rows.length)
      }
    }
  }

  function reset() {
    rows = []
    player = { col: 5, row: 1, x: 5, y: 1 }
    hop = null
    queued = null
    started = false
    gameOver = false
    won = false
    score = 0
    maxRow = 1
    cameraRow = 0
    shake = 0
    cause = 'default'
    stats = { sidewalkGaps: 0, trafficSections: 0, maxLanesCrossed: 0 }
    seenGaps = new Set()
    crossedHeavy = new Set()
    timeLeft = hooks.timeLimit ?? null
    generateUntil(24)
    hooks.onHud?.(hud())
  }

  function hud() {
    return {
      score,
      distance: score * 20,
      started,
      gameOver,
      won,
      cause,
      timeLeft,
      stats: { ...stats },
    }
  }

  function tileAt(col, row) {
    return rows[row]
  }

  function canStand(col, row) {
    if (col < 0 || col >= COLS || row < 0) return false
    generateUntil(row + 16)
    const tileRow = tileAt(col, row)
    if (!tileRow) return false
    return !tileRow.blocked.has(col)
  }

  function finishHop() {
    player.col = hop.toCol
    player.row = hop.toRow
    player.x = player.col
    player.y = player.row
    hop = null
    if (player.row > maxRow) {
      maxRow = player.row
      score = Math.max(0, maxRow - 1)
    }
    const landed = rows[player.row]
    if (landed?.sidewalkGap && !seenGaps.has(player.row)) {
      seenGaps.add(player.row)
      stats.sidewalkGaps += 1
    }
    if (landed?.lanes) stats.maxLanesCrossed = Math.max(stats.maxLanesCrossed, landed.lanes)
    if (landed && !landed.lanes) {
      const prev = rows[player.row - 1]
      if (prev?.trafficHeavy && !crossedHeavy.has(player.row - 1)) {
        crossedHeavy.add(player.row - 1)
        stats.trafficSections += 1
      }
    }
    if (challenge && stats.maxLanesCrossed >= 10 && landed && !landed.lanes && player.row > 6) {
      won = true
      gameOver = true
      sfx.win()
      hooks.onWin?.(hud())
    }
    if (queued) {
      const next = queued
      queued = null
      move(next)
    }
  }

  function move(direction) {
    if (gameOver) return
    if (!started) {
      started = true
      sfx.start()
    }
    if (hop) {
      queued = direction
      return
    }
    const delta = {
      forward: [0, 1],
      backward: [0, -1],
      left: [-1, 0],
      right: [1, 0],
    }[direction]
    if (!delta) return
    const toCol = player.col + delta[0]
    const toRow = player.row + delta[1]
    if (!canStand(toCol, toRow)) {
      sfx.bump()
      return
    }
    hop = {
      fromCol: player.col,
      fromRow: player.row,
      toCol,
      toRow,
      t: 0,
    }
    sfx.hop()
  }

  function collide() {
    const px0 = player.x + 0.28
    const px1 = player.x + 0.72
    const py0 = player.y + 0.28
    const py1 = player.y + 0.78
    const nearby = [Math.floor(player.y), Math.ceil(player.y)]
    return nearby.some((index) => {
      const row = rows[index]
      if (!row?.vehicles?.length) return false
      return row.vehicles.some((vehicle) => {
        const vx0 = vehicle.x
        const vx1 = vehicle.x + vehicle.w
        const vy0 = vehicle.y
        const vy1 = vehicle.y + vehicle.h
        return px0 < vx1 && px1 > vx0 && py0 < vy1 && py1 > vy0
      })
    })
  }

  function die(reason) {
    if (gameOver) return
    gameOver = true
    cause = reason
    shake = 10
    sfx.crash()
    hooks.onGameOver?.(hud())
  }

  function update(dt) {
    if (gameOver) {
      shake = Math.max(0, shake - dt * 18)
      return
    }
    if (started && timeLeft != null) {
      timeLeft = Math.max(0, timeLeft - dt)
      if (timeLeft <= 0) die('lanes')
    }
    generateUntil(maxRow + 18)
    rows.forEach((row) => {
      row.vehicles.forEach((vehicle) => {
        vehicle.x += vehicle.dir * vehicle.speed * dt
        if (vehicle.dir > 0 && vehicle.x > COLS + 1) vehicle.x = -vehicle.w - 0.4
        if (vehicle.dir < 0 && vehicle.x < -vehicle.w - 1) vehicle.x = COLS + 0.4
      })
    })
    if (hop) {
      hop.t += (dt * 1000) / HOP_MS
      const t = Math.min(1, hop.t)
      player.x = hop.fromCol + (hop.toCol - hop.fromCol) * t
      player.y = hop.fromRow + (hop.toRow - hop.fromRow) * t
      if (t >= 1) finishHop()
    }
    const visible = height / tile
    const targetCam = Math.max(0, maxRow - visible + 4.2)
    cameraRow += (targetCam - cameraRow) * Math.min(1, dt * 4)
    if (started && player.row < cameraRow - 0.4) die('behind')
    if (started && collide()) {
      const row = rows[Math.round(player.y)]
      die(row?.cause || 'default')
    }
  }

  function screenY(worldRow, camRow) {
    return height - (worldRow - camRow) * tile - tile
  }

  function drawRow(row, camRow) {
    const y = screenY(row.row, camRow)
    if (y > height + tile || y < -tile) return
    for (let col = 0; col < COLS; col += 1) {
      const x = col * tile
      const seed = row.row * 17 + col
      if (row.kind === 'grass') drawGrass(ctx, x, y, tile, seed)
      else if (row.kind === 'sidewalk' || row.kind === 'strip') drawSidewalk(ctx, x, y, tile)
      else if (row.kind === 'gap') drawDirt(ctx, x, y, tile, seed)
      else if (row.kind === 'parking') drawParking(ctx, x, y, tile, seed)
      else if (row.kind === 'crosswalk') drawCrosswalk(ctx, x, y, tile)
      else drawRoad(ctx, x, y, tile, { dash: true, edge: row.kind === 'road' })

      if (row.blocked.has(col)) {
        if (row.kind === 'parking') drawParkedCar(ctx, x, y, tile, pickStable(seed))
        else if (row.kind === 'strip') drawShop(ctx, x, y, tile, 'MART')
        else if (row.decor === 'house' && col !== 5) drawHouse(ctx, x, y, tile, seed)
        else drawTree(ctx, x, y, tile)
      } else if (row.kind === 'grass' && (col === 0 || col === COLS - 1)) {
        drawHouse(ctx, x, y, tile, seed)
      }
    }
    if (row.kind === 'gap' && row.row % 2 === 0) drawSign(ctx, 0, y, tile, 'END')
    if (row.env === 'highway') {
      px(ctx, 0, y + tile - 4, width, 3, P.red)
    }
    row.vehicles.forEach((vehicle) => {
      drawVehicle(ctx, { ...vehicle, y: 0.18 }, tile, 0, -y)
    })
  }

  function pickStable(seed) {
    return CAR_COLORS[Math.abs(seed) % CAR_COLORS.length]
  }

  function draw() {
    ctx.clearRect(0, 0, width, height)
    px(ctx, 0, 0, width, height, P.bg)
    ctx.save()
    if (shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake)
    const first = Math.max(0, Math.floor(cameraRow) - 1)
    const lastRow = Math.min(rows.length - 1, Math.ceil(cameraRow + height / tile) + 1)
    for (let i = first; i <= lastRow; i += 1) {
      if (rows[i]) drawRow(rows[i], cameraRow)
    }
    const hopLift = hop ? Math.sin(Math.min(1, hop.t) * Math.PI) * tile * 0.22 : 0
    const playerScreen = {
      x: player.x,
      y: 0,
    }
    drawPlayer(ctx, playerScreen, tile, 0, -screenY(player.y, cameraRow), hopLift)
    ctx.restore()
  }

  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000)
    last = now
    update(dt)
    draw()
    raf = requestAnimationFrame(frame)
  }

  resize()
  reset()
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  raf = requestAnimationFrame(frame)

  return {
    move,
    reset,
    getHud: hud,
    destroy() {
      cancelAnimationFrame(raf)
      observer.disconnect()
    },
  }
}
