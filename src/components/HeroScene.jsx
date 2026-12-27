import { useEffect, useRef } from 'react'
import { drawGrass, drawHouse, drawPlayer, drawRoad, drawShop, drawSidewalk, drawTree, drawVehicle, px } from '../game/draw.js'
import { PALETTE as P } from '../game/palette.js'

export default function HeroScene() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    let raf = 0
    let t = 0
    const cars = [
      { x: 0.2, y: 3.2, w: 1.4, h: 0.62, color: P.red, kind: 'car' },
      { x: 3.4, y: 3.2, w: 1.4, h: 0.62, color: P.yellow, kind: 'car' },
      { x: 6.2, y: 4.2, w: 2.1, h: 0.66, color: '#4A90D9', kind: 'truck' },
      { x: 1.1, y: 5.2, w: 2.5, h: 0.7, color: P.purple, kind: 'bus' },
      { x: 5.4, y: 6.2, w: 1.4, h: 0.62, color: P.offwhite, kind: 'car' },
    ]

    let lastW = 0
    let lastH = 0
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const nextW = Math.floor(rect.width)
      const nextH = Math.floor(rect.height)
      if (nextW === lastW && nextH === lastH) return
      lastW = nextW
      lastH = nextH
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(nextW * dpr)
      canvas.height = Math.floor(nextH * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.imageSmoothingEnabled = false
    }

    const draw = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      const tile = Math.max(28, width / 12)
      px(ctx, 0, 0, width, height, '#1b2436')
      for (let row = 0; row < 10; row += 1) {
        for (let col = 0; col < 13; col += 1) {
          const x = col * tile - 8
          const y = row * tile
          if (row < 2 || row > 7) drawGrass(ctx, x, y, tile, row * 10 + col)
          else if (row === 2 || row === 7) drawSidewalk(ctx, x, y, tile)
          else drawRoad(ctx, x, y, tile)
          if ((row < 2 || row > 7) && (col === 1 || col === 10)) drawHouse(ctx, x, y, tile, col + row)
          if ((row < 2 || row > 7) && col === 4) drawTree(ctx, x, y, tile)
          if (row === 8 && col > 6 && col < 10) drawShop(ctx, x, y, tile, col === 8 ? 'MART' : '')
        }
      }
      cars.forEach((car, index) => {
        const moving = { ...car, x: ((car.x + t * (0.8 + index * 0.15) * (index % 2 ? -1 : 1)) % 12 + 12) % 12 }
        drawVehicle(ctx, moving, tile, 8, 0)
      })
      drawPlayer(ctx, { x: 5.2, y: 7.15 }, tile, 8, 0, Math.sin(t * 3) * 2)
      raf = requestAnimationFrame(draw)
      t += 0.016
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
    }
  }, [])

  return <canvas ref={canvasRef} className="hero-canvas" aria-hidden="true" />
}
