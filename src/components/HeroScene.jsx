import { createHeroScene } from '../game/hero.js'
import GameCanvas from './GameCanvas.jsx'

export default function HeroScene() {
  return <GameCanvas create={createHeroScene} id="hero" className="hero-canvas" label="A pedestrian waiting beside a busy stroad" />
}
