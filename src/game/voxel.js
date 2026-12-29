import { BufferGeometry, Color, Float32BufferAttribute, MeshLambertMaterial } from 'three'

// A "part" is a list of boxes: [x, y, z, width, height, depth, color].
// x and z are the box centre, y is its underside. One unit is one tile.

export const voxelMaterial = new MeshLambertMaterial({ vertexColors: true })

// Undersides are never visible from the game camera, so they are left out.
const FACES = [
  { n: [0, 1, 0], v: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
  { n: [0, 0, 1], v: [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]] },
  { n: [0, 0, -1], v: [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]] },
  { n: [1, 0, 0], v: [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]] },
  { n: [-1, 0, 0], v: [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]] },
]
const TRIANGLES = [0, 1, 2, 0, 2, 3]
const colors = new Map()

function linearColor(hex) {
  if (!colors.has(hex)) colors.set(hex, new Color(hex))
  return colors.get(hex)
}

/** Merge a part into a single geometry, so each model costs one draw call. */
export function buildGeometry(part) {
  const position = []
  const normal = []
  const color = []
  part.forEach(([x, y, z, w, h, d, hex]) => {
    const c = linearColor(hex)
    FACES.forEach((face) => {
      TRIANGLES.forEach((index) => {
        const v = face.v[index]
        position.push(x + (v[0] * w) / 2, y + v[1] * h, z + (v[2] * d) / 2)
        normal.push(...face.n)
        color.push(c.r, c.g, c.b)
      })
    })
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3))
  return geometry
}

export function place(target, part, x, y, z) {
  part.forEach((box) => target.push([box[0] + x, box[1] + y, box[2] + z, box[3], box[4], box[5], box[6]]))
}

export const GLYPHS = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['111', '100', '100', '100', '111'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['111', '100', '101', '101', '111'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['10001', '11011', '10101', '10001', '10001'],
  N: ['110', '101', '101', '101', '101'],
  O: ['111', '101', '101', '101', '111'],
  P: ['110', '101', '110', '100', '100'],
  R: ['110', '101', '110', '101', '101'],
  S: ['111', '100', '111', '001', '111'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  W: ['10001', '10001', '10101', '11011', '10001'],
  Y: ['101', '101', '010', '010', '010'],
}

const glyphWidth = (letter) => GLYPHS[letter]?.[0].length ?? 3

/** Width of a line of lettering, in letter pixels. */
export function textWidth(text) {
  return [...text].reduce((sum, letter) => sum + glyphWidth(letter) + 1, -1)
}

/** Blocky lettering that faces the camera, centred on x with its top at y. */
export function lettering(text, x, y, z, size, color) {
  const part = []
  let left = x - (textWidth(text) * size) / 2
  ;[...text].forEach((letter) => {
    GLYPHS[letter]?.forEach((line, r) => {
      line.split('').forEach((bit, c) => {
        if (bit === '1') part.push([left + (c + 0.5) * size, y - (r + 1) * size, z, size, size, 0.02, color])
      })
    })
    left += (glyphWidth(letter) + 1) * size
  })
  return part
}
