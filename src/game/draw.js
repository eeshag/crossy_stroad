import { PALETTE as P } from './palette.js'

export function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453
  return x - Math.floor(x)
}

export function drawGrass(ctx, x, y, s, seed = 0) {
  px(ctx, x, y, s, s, P.grass)
  if (hash(seed) > 0.55) px(ctx, x + s * 0.2, y + s * 0.3, 3, 3, P.grassDark)
  if (hash(seed + 3) > 0.6) px(ctx, x + s * 0.65, y + s * 0.55, 3, 3, P.grassLight)
}

export function drawDirt(ctx, x, y, s, seed = 0) {
  px(ctx, x, y, s, s, P.dirt)
  if (hash(seed) > 0.4) px(ctx, x + 6, y + 10, 8, 3, P.dirtDark)
}

export function drawSidewalk(ctx, x, y, s) {
  px(ctx, x, y, s, s, P.sidewalk)
  px(ctx, x, y, s, 2, P.sidewalkDark)
  px(ctx, x, y + s - 2, s, 2, P.offwhite)
}

export function drawRoad(ctx, x, y, s, { dash = true, edge = false } = {}) {
  px(ctx, x, y, s, s, P.asphalt)
  px(ctx, x, y, s, 2, P.asphaltDark)
  if (dash) px(ctx, x + s * 0.28, y + s * 0.46, s * 0.44, 3, P.yellow)
  if (edge) px(ctx, x, y + s - 3, s, 3, P.offwhite)
}

export function drawCrosswalk(ctx, x, y, s) {
  px(ctx, x, y, s, s, P.asphalt)
  for (let i = 0; i < 4; i += 1) {
    px(ctx, x + 4, y + 4 + i * (s / 4), s - 8, 4, P.offwhite)
  }
}

export function drawParking(ctx, x, y, s, seed = 0) {
  px(ctx, x, y, s, s, P.asphaltLight)
  px(ctx, x, y, 2, s, P.offwhite)
  px(ctx, x, y, s, 2, P.offwhite)
  if (hash(seed) > 0.7) px(ctx, x + s * 0.4, y + s * 0.4, 6, 3, P.asphalt)
}

export function drawHouse(ctx, x, y, s, seed = 0) {
  const roof = hash(seed) > 0.66 ? P.roofAlt : hash(seed) > 0.33 ? P.roofAlt2 : P.roof
  const wall = hash(seed + 2) > 0.5 ? P.house : P.houseAlt
  px(ctx, x + 4, y + s * 0.38, s - 8, s * 0.52, wall)
  px(ctx, x + 2, y + s * 0.22, s - 4, s * 0.22, roof)
  px(ctx, x + s * 0.38, y + s * 0.58, s * 0.24, s * 0.32, P.navy)
  px(ctx, x + s * 0.18, y + s * 0.48, s * 0.16, s * 0.16, P.window)
  px(ctx, x + s * 0.66, y + s * 0.48, s * 0.16, s * 0.16, P.window)
}

export function drawShop(ctx, x, y, s, label = '') {
  px(ctx, x, y, s, s, '#D9CBB0')
  px(ctx, x, y, s, s * 0.28, P.purple)
  px(ctx, x + s * 0.18, y + s * 0.42, s * 0.64, s * 0.4, P.window)
  px(ctx, x + s * 0.4, y + s * 0.62, s * 0.2, s * 0.38, P.navy)
  if (label) {
    ctx.fillStyle = P.offwhite
    ctx.font = `${Math.max(7, s * 0.16)}px "Press Start 2P", monospace`
    ctx.textAlign = 'center'
    ctx.fillText(label.slice(0, 6), x + s / 2, y + s * 0.2)
  }
}

export function drawTree(ctx, x, y, s) {
  px(ctx, x + s * 0.42, y + s * 0.62, s * 0.16, s * 0.28, P.trunk)
  px(ctx, x + s * 0.18, y + s * 0.22, s * 0.64, s * 0.46, P.tree)
  px(ctx, x + s * 0.28, y + s * 0.12, s * 0.44, s * 0.28, P.treeDark)
}

export function drawFence(ctx, x, y, s) {
  px(ctx, x, y + s * 0.35, s, 4, '#C4B49A')
  px(ctx, x, y + s * 0.55, s, 4, '#C4B49A')
  px(ctx, x + 4, y + s * 0.28, 4, s * 0.42, '#A89070')
  px(ctx, x + s - 8, y + s * 0.28, 4, s * 0.42, '#A89070')
}

export function drawParkedCar(ctx, x, y, s, color = P.red) {
  px(ctx, x + s * 0.18, y + s * 0.28, s * 0.64, s * 0.44, color)
  px(ctx, x + s * 0.28, y + s * 0.18, s * 0.44, s * 0.18, P.window)
  px(ctx, x + s * 0.16, y + s * 0.64, s * 0.16, s * 0.12, P.navy)
  px(ctx, x + s * 0.68, y + s * 0.64, s * 0.16, s * 0.12, P.navy)
}

export function drawBusStop(ctx, x, y, s) {
  px(ctx, x + s * 0.42, y + s * 0.18, 4, s * 0.7, P.navy)
  px(ctx, x + s * 0.22, y + s * 0.16, s * 0.5, s * 0.28, P.yellow)
  ctx.fillStyle = P.navy
  ctx.font = `${Math.max(7, s * 0.16)}px "Press Start 2P", monospace`
  ctx.textAlign = 'center'
  ctx.fillText('BUS', x + s / 2, y + s * 0.36)
}

export function drawGoal(ctx, x, y, s) {
  px(ctx, x + s * 0.2, y + s * 0.15, 4, s * 0.7, P.navy)
  px(ctx, x + s * 0.24, y + s * 0.16, s * 0.5, s * 0.28, P.yellow)
}

export function drawVehicle(ctx, vehicle, tile, camX, camY) {
  const x = vehicle.x * tile - camX
  const y = vehicle.y * tile - camY
  const w = vehicle.w * tile
  const h = vehicle.h * tile
  const color = vehicle.color
  px(ctx, x, y + h * 0.18, w, h * 0.64, color)
  px(ctx, x + w * 0.12, y + h * 0.08, w * 0.28, h * 0.28, P.window)
  px(ctx, x + w * 0.58, y + h * 0.08, w * 0.26, h * 0.28, P.window)
  px(ctx, x + w * 0.08, y + h * 0.72, w * 0.16, h * 0.18, P.navy)
  px(ctx, x + w * 0.76, y + h * 0.72, w * 0.16, h * 0.18, P.navy)
  if (vehicle.kind === 'bus') {
    px(ctx, x + w * 0.1, y + h * 0.38, w * 0.8, h * 0.12, P.yellow)
  }
  if (vehicle.kind === 'truck') {
    px(ctx, x + w * 0.42, y + h * 0.22, w * 0.5, h * 0.5, P.asphaltDark)
  }
}

export function drawPlayer(ctx, player, tile, camX, camY, hopLift = 0) {
  const x = player.x * tile - camX
  const y = player.y * tile - camY - hopLift
  const s = tile
  px(ctx, x + s * 0.32, y + s * 0.18, s * 0.36, s * 0.22, P.offwhite)
  px(ctx, x + s * 0.28, y + s * 0.38, s * 0.44, s * 0.32, P.yellow)
  px(ctx, x + s * 0.3, y + s * 0.7, s * 0.14, s * 0.18, P.navy)
  px(ctx, x + s * 0.56, y + s * 0.7, s * 0.14, s * 0.18, P.navy)
  px(ctx, x + s * 0.38, y + s * 0.24, 3, 3, P.navy)
  px(ctx, x + s * 0.54, y + s * 0.24, 3, 3, P.navy)
}

export function drawSign(ctx, x, y, s, text) {
  px(ctx, x + s * 0.46, y + s * 0.4, 4, s * 0.5, P.navy)
  px(ctx, x + s * 0.12, y + s * 0.12, s * 0.76, s * 0.32, P.yellow)
  ctx.fillStyle = P.navy
  ctx.font = `${Math.max(6, s * 0.12)}px "Press Start 2P", monospace`
  ctx.textAlign = 'center'
  ctx.fillText(text, x + s / 2, y + s * 0.32)
}
