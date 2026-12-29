// The pedestrian mid-hop over a crosswalk, one unit per pixel: x, y, w, h, color.
const PIXELS = [
  [0, 0, 24, 24, '#6A7180'],
  // Crosswalk
  [1, 17, 4, 7, '#F4F1E9'],
  [7, 17, 4, 7, '#F4F1E9'],
  [13, 17, 4, 7, '#F4F1E9'],
  [19, 17, 4, 7, '#F4F1E9'],
  // Legs, one behind and one ahead
  [7, 14, 4, 2, '#151B2B'],
  [15, 13, 4, 2, '#151B2B'],
  // Backpack
  [5, 8, 4, 5, '#9333EA'],
  [5, 11, 4, 2, '#7424BC'],
  // Coat and arm
  [9, 8, 7, 6, '#F5CB55'],
  [9, 12, 7, 2, '#D9A832'],
  [12, 10, 5, 2, '#C08F22'],
  // Head and cap
  [8, 5, 2, 3, '#5A3A26'],
  [10, 5, 7, 3, '#F1C9A0'],
  [14, 5, 1, 2, '#151B2B'],
  [8, 1, 9, 4, '#FFD85E'],
  [8, 4, 12, 1, '#D9A832'],
]

export default function Logo() {
  return (
    <svg className="brand-mark" viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true">
      {PIXELS.map(([x, y, width, height, fill]) => (
        <rect key={`${x} ${y} ${width} ${height}`} {...{ x, y, width, height, fill }} />
      ))}
    </svg>
  )
}
