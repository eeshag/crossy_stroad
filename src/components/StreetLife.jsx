import { useEffect, useRef } from 'react'
import carSheet from '../assets/modes/cars.webp'
import walkerSheet from '../assets/modes/walker.webp'
import { createJunction, CURB, STOP, TILE } from '../game/junction.js'

// How much of the world each picture in the sheets covers, in tiles.
const CAR_FRAME = 3.2 * TILE
const LIGHTS = { red: '#ff4b3e', yellow: '#ffd23f', green: '#3ddc84' }
const ORDER = ['red', 'yellow', 'green']
// One stoplight on the curb beside each stop line: x, y, and the road it faces.
const SIGNALS = [
  [-STOP - 8, CURB + 14, 'x'],
  [STOP + 8, -CURB - 6, 'x'],
  [CURB + 16, STOP + 14, 'y'],
  [-CURB - 16, -STOP - 6, 'y'],
]

function load(src) {
  const image = new Image()
  image.src = src
  return image
}

/** Traffic, stoplights and one pedestrian, drawn over the roads of the page. */
export default function StreetLife() {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const street = canvas.parentElement
    const pen = canvas.getContext('2d')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const cars = load(carSheet)
    const person = load(walkerSheet)
    let layout
    let junction
    let raf
    let last

    function measure() {
      const width = street.clientWidth
      const height = street.clientHeight
      const box = street.getBoundingClientRect()
      // A page can lay out its own straight roads instead of an intersection.
      const strips = [...street.querySelectorAll('.road-strip')].map((strip) => strip.getBoundingClientRect())
      const stacked = strips.length > 0 || window.matchMedia('(max-width: 760px)').matches
      const next = { kind: stacked ? 'rows' : 'cross', width, height, view: [80 - box.top, window.innerHeight - box.top] }
      if (strips.length) {
        next.roads = strips.map(({ top, bottom }) => ({ curb: top - box.top - 3, y: (top + bottom) / 2 - box.top }))
      } else if (stacked) {
        const blocks = [...street.querySelectorAll('.corner')].map((block) => block.getBoundingClientRect())
        next.roads = blocks.map(({ bottom }, i) => ({
          curb: bottom - box.top - 3,
          y: (bottom + (blocks[i + 1]?.top ?? box.bottom)) / 2 - box.top,
        }))
      }
      return next
    }

    function drawSignal(x, y, axis) {
      const lit = junction.light(axis)
      pen.fillStyle = '#2b2f3a'
      pen.fillRect(x - 2, y - 14, 4, 14)
      pen.fillStyle = '#14161c'
      pen.fillRect(x - 8, y - 48, 16, 36)
      ORDER.forEach((name, i) => {
        pen.fillStyle = name === lit ? LIGHTS[name] : '#3a3f4c'
        pen.fillRect(x - 4, y - 45 + i * 11, 8, 8)
      })
    }

    function draw() {
      const { width, height } = layout
      const cross = layout.kind === 'cross'
      const scale = Math.min(window.devicePixelRatio || 1, 2)
      const [w, h] = [Math.round(width * scale), Math.round(height * scale)]
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h })
      pen.setTransform(scale, 0, 0, scale, 0, 0)
      pen.clearRect(0, 0, width, height)
      if (cross) pen.translate(width / 2, height / 2)

      if (cross) {
        pen.fillStyle = '#f4f1e9'
        pen.fillRect(-STOP - 1, 6, 5, CURB - 6)
        pen.fillRect(STOP - 4, -CURB, 5, CURB - 6)
        pen.fillRect(6, STOP - 4, CURB - 6, 5)
        pen.fillRect(-CURB, -STOP - 1, CURB - 6, 5)
      }

      const size = cross ? CAR_FRAME : CAR_FRAME * 0.8
      const items = junction.cars().map(({ x, y, facing, sprite, road }) => {
        const cx = cross ? x : width / 2 + x
        const cy = cross ? y : layout.roads[road].y + y
        const cell = cars.width / 4
        return [cy, () => pen.drawImage(cars, facing * cell, sprite * cell, cell, cell, cx - size / 2, cy - size / 2, size, size)]
      })
      if (cross) SIGNALS.forEach(([x, y, axis]) => items.push([y, () => drawSignal(x, y, axis)]))
      const { walker } = junction
      items.push([walker.y, () => {
        const tall = cross ? 74 : 62
        const cell = person.height
        pen.fillStyle = 'rgb(20 22 28 / 0.28)'
        pen.fillRect(walker.x - tall * 0.15, walker.y - tall * 0.09, tall * 0.37, tall * 0.16)
        pen.drawImage(person, walker.facing * cell, 0, cell, cell, walker.x - tall / 2, walker.y - tall * 0.69 - walker.lift, tall, tall)
      }])
      // Whatever is lower on the screen is closer, so it goes on top.
      items.sort((a, b) => a[0] - b[0]).forEach(([, paint]) => paint())
    }

    const ready = () => cars.complete && cars.width && person.complete && person.width

    function settle() {
      const next = measure()
      if (!junction || next.kind !== layout.kind) junction = createJunction(next)
      else junction.resize(next)
      layout = next
      if (ready()) draw()
    }

    function frame(now) {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - (last ?? now)) / 1000)
      last = now
      if (!ready()) return
      if (layout.kind === 'rows') {
        const { top } = street.getBoundingClientRect()
        layout.view = [80 - top, window.innerHeight - top]
      }
      junction.step(dt)
      draw()
    }

    const observer = new ResizeObserver(settle)
    observer.observe(street)
    settle()
    if (calm) {
      cars.onload = settle
      person.onload = settle
    } else {
      raf = requestAnimationFrame(frame)
    }

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
    }
  }, [])

  return <canvas className="street-life" ref={ref} aria-hidden="true" />
}
