import { sfx } from '../lib/audio.js'
import {
  drawBusStop,
  drawCrosswalk,
  drawDirt,
  drawFence,
  drawGoal,
  drawGrass,
  drawHouse,
  drawParkedCar,
  drawParking,
  drawPlayer,
  drawRoad,
  drawShop,
  drawSidewalk,
  drawTree,
  drawVehicle,
  px,
} from './draw.js'
import { PALETTE as P } from './palette.js'

const HOP_MS = 130
const WALKABLE = new Set(['G', 'S', 'D', 'R', 'C', 'P', 'B', 'X', 'Y'])
const CAR_COLORS = ['#E85D5D', '#F5CB55', '#4A90D9', '#F4F1E9', '#9333EA']

function parseMap(lines) {
  const grid = lines.map((line) => line.split(''))
  let start = { col: 1, row: 1 }
  let goal = { col: 1, row: 1 }
  const buses = []
  grid.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (cell === 'X') start = { col: c, row: r }
      if (cell === 'Y') goal = { col: c, row: r }
      if (cell === 'B') buses.push({ col: c, row: r })
    })
  })
  return { grid, start, goal, buses, rows: grid.length, cols: grid[0].length }
}

function cellAt(grid, col, row) {
  return grid[row]?.[col] ?? 'F'
}

export function createSomewhereGame(canvas, hooks = {}) {
  const ctx = canvas.getContext('2d')
  const scenario = hooks.scenario
  const parsed = parseMap(scenario.map)
  let player = { col: parsed.start.col, row: parsed.start.row, x: parsed.start.col, y: parsed.start.row }
  let hop = null
  let queued = null
  let started = false
  let gameOver = false
  let won = false
  let usedBus = false
  let waitingBus = false
  let busTimer = scenario.busRoute?.interval ?? 12
  let timeLeft = scenario.timeLimit
  let steps = 0
  let shake = 0
  let last = performance.now()
  let raf = 0
  let vehicles = []
  let width = 0
  let height = 0
  let tile = 36
  let camX = 0
  let camY = 0
  let dpr = 1
  let cause = 'default'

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
    tile = Math.max(28, Math.min(width / 11, height / 13))
  }

  function spawnTraffic() {
    vehicles = []
    for (let r = 0; r < parsed.rows; r += 1) {
      const roadCols = []
      for (let c = 0; c < parsed.cols; c += 1) {
        if (parsed.grid[r][c] === 'R' || parsed.grid[r][c] === 'C') roadCols.push(c)
      }
      if (roadCols.length < 4) continue
      const dir = r % 2 === 0 ? 1 : -1
      const count = scenario.utopia ? 1 : 2 + (roadCols.length > 10 ? 1 : 0)
      for (let i = 0; i < count; i += 1) {
        vehicles.push({
          x: roadCols[0] + i * 3.2,
          y: r + 0.18,
          w: 1.4,
          h: 0.64,
          speed: scenario.utopia ? 1.1 : 1.8 + (r % 3) * 0.25,
          dir,
          kind: i === 0 && roadCols.length > 12 ? 'bus' : 'car',
          color: CAR_COLORS[(r + i) % CAR_COLORS.length],
          minX: roadCols[0] - 1.5,
          maxX: roadCols[roadCols.length - 1] + 1.2,
          axis: 'x',
          row: r,
        })
      }
    }

    if (scenario.parkingLevel) {
      for (let r = 2; r < parsed.rows - 2; r += 2) {
        vehicles.push({
          x: 1 + (r % 3),
          y: r + 0.18,
          w: 1.35,
          h: 0.62,
          speed: 1.35,
          dir: r % 4 === 0 ? 1 : -1,
          kind: 'car',
          color: CAR_COLORS[r % CAR_COLORS.length],
          minX: 0.2,
          maxX: parsed.cols - 1.6,
          axis: 'x',
          row: r,
        })
      }
    }
  }

  function hud() {
    const onBus = parsed.buses.some((stop) => stop.col === player.col && stop.row === player.row)
    return {
      score: Math.max(0, Math.round(timeLeft * 10 + (won ? 400 : 0))),
      timeLeft,
      started,
      gameOver,
      won,
      usedBus,
      onBus,
      waitingBus,
      busTimer,
      steps,
      cause,
      distance: steps * 18,
    }
  }

  function reset() {
    player = { col: parsed.start.col, row: parsed.start.row, x: parsed.start.col, y: parsed.start.row }
    hop = null
    queued = null
    started = false
    gameOver = false
    won = false
    usedBus = false
    waitingBus = false
    busTimer = scenario.busRoute?.interval ?? 12
    timeLeft = scenario.timeLimit
    steps = 0
    shake = 0
    cause = 'default'
    spawnTraffic()
  }

  function canStand(col, row) {
    if (col < 0 || row < 0 || col >= parsed.cols || row >= parsed.rows) return false
    return WALKABLE.has(cellAt(parsed.grid, col, row))
  }

  function finishHop() {
    player.col = hop.toCol
    player.row = hop.toRow
    player.x = player.col
    player.y = player.row
    hop = null
    steps += 1
    if (player.col === parsed.goal.col && player.row === parsed.goal.row) {
      if (scenario.requiresBus && !usedBus) {
        cause = 'residential'
      } else {
        won = true
        gameOver = true
        sfx.win()
        hooks.onWin?.(hud())
        return
      }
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
      forward: [0, -1],
      backward: [0, 1],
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
    hop = { fromCol: player.col, fromRow: player.row, toCol, toRow, t: 0 }
    sfx.hop()
  }

  function boardBus() {
    if (!scenario.requiresBus || gameOver) return
    const onStop = parsed.buses.some((stop) => stop.col === player.col && stop.row === player.row)
    if (!onStop) return
    waitingBus = true
  }

  function rideBus() {
    const dest = parsed.buses.find((stop) => stop.col !== player.col || stop.row !== player.row)
    if (!dest) return
    player.col = dest.col
    player.row = dest.row
    player.x = dest.col
    player.y = dest.row
    usedBus = true
    waitingBus = false
    busTimer = scenario.busRoute?.interval ?? 12
    sfx.bus()
  }

  function collide() {
    const cell = cellAt(parsed.grid, Math.round(player.x), Math.round(player.y))
    if (cell !== 'R' && cell !== 'P' && cell !== 'C') return false
    const px0 = player.x + 0.28
    const px1 = player.x + 0.72
    const py0 = player.y + 0.28
    const py1 = player.y + 0.78
    return vehicles.some((vehicle) => {
      if (Math.abs(vehicle.y - (player.y + 0.18)) > 0.7) return false
      return px0 < vehicle.x + vehicle.w && px1 > vehicle.x && py0 < vehicle.y + vehicle.h && py1 > vehicle.y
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
    if (started) {
      timeLeft = Math.max(0, timeLeft - dt)
      if (timeLeft <= 0) die(scenario.transit ? 'highway' : 'behind')
    }
    if (scenario.requiresBus) {
      busTimer -= dt
      if (waitingBus && busTimer <= 0) rideBus()
      if (busTimer <= 0) busTimer = scenario.busRoute?.interval ?? 12
    }
    vehicles.forEach((vehicle) => {
      vehicle.x += vehicle.dir * vehicle.speed * dt
      if (vehicle.dir > 0 && vehicle.x > vehicle.maxX) vehicle.x = vehicle.minX
      if (vehicle.dir < 0 && vehicle.x < vehicle.minX) vehicle.x = vehicle.maxX
    })
    if (hop) {
      hop.t += (dt * 1000) / HOP_MS
      const t = Math.min(1, hop.t)
      player.x = hop.fromCol + (hop.toCol - hop.fromCol) * t
      player.y = hop.fromRow + (hop.toRow - hop.fromRow) * t
      if (t >= 1) finishHop()
    }
    const targetX = player.x * tile - width / 2 + tile / 2
    const targetY = player.y * tile - height / 2 + tile / 2
    const maxCamX = Math.max(0, parsed.cols * tile - width)
    const maxCamY = Math.max(0, parsed.rows * tile - height)
    camX += (Math.max(0, Math.min(maxCamX, targetX)) - camX) * Math.min(1, dt * 6)
    camY += (Math.max(0, Math.min(maxCamY, targetY)) - camY) * Math.min(1, dt * 6)
    if (started && collide()) {
      const cell = cellAt(parsed.grid, Math.round(player.x), Math.round(player.y))
      die(cell === 'P' ? 'parking' : scenario.parkingLevel ? 'parking' : 'stroad')
    }
  }

  function drawCell(cell, col, row) {
    const x = col * tile - camX
    const y = row * tile - camY
    const seed = row * 19 + col
    if (cell === 'G' || cell === 'X') drawGrass(ctx, x, y, tile, seed)
    else if (cell === 'S' || cell === 'Y') drawSidewalk(ctx, x, y, tile)
    else if (cell === 'D') drawDirt(ctx, x, y, tile, seed)
    else if (cell === 'P') drawParking(ctx, x, y, tile, seed)
    else if (cell === 'C') drawCrosswalk(ctx, x, y, tile)
    else if (cell === 'R') drawRoad(ctx, x, y, tile)
    else if (cell === 'B') {
      drawSidewalk(ctx, x, y, tile)
      drawBusStop(ctx, x, y, tile)
    } else if (cell === 'H') {
      drawGrass(ctx, x, y, tile, seed)
      drawHouse(ctx, x, y, tile, seed)
    } else if (cell === 'M') drawShop(ctx, x, y, tile, '')
    else if (cell === 'T') {
      drawGrass(ctx, x, y, tile, seed)
      drawTree(ctx, x, y, tile)
    } else if (cell === 'F') {
      drawGrass(ctx, x, y, tile, seed)
      drawFence(ctx, x, y, tile)
    } else if (cell === 'K') {
      drawParking(ctx, x, y, tile, seed)
      drawParkedCar(ctx, x, y, tile, CAR_COLORS[seed % CAR_COLORS.length])
    } else drawGrass(ctx, x, y, tile, seed)

    if (cell === 'Y') drawGoal(ctx, x, y, tile)
    if (cell === 'X') {
      px(ctx, x + tile * 0.15, y + tile * 0.08, tile * 0.7, tile * 0.18, P.yellow)
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height)
    px(ctx, 0, 0, width, height, P.navy)
    ctx.save()
    if (shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake)
    for (let r = 0; r < parsed.rows; r += 1) {
      for (let c = 0; c < parsed.cols; c += 1) {
        drawCell(parsed.grid[r][c], c, r)
      }
    }
    vehicles.forEach((vehicle) => drawVehicle(ctx, vehicle, tile, camX, camY))
    const hopLift = hop ? Math.sin(Math.min(1, hop.t) * Math.PI) * tile * 0.22 : 0
    drawPlayer(ctx, player, tile, camX, camY, hopLift)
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
    action: boardBus,
    reset,
    getHud: hud,
    destroy() {
      cancelAnimationFrame(raf)
      observer.disconnect()
    },
  }
}
