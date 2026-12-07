// Pixel cats from "Pet Cats Pack" by LuizMelo (CC0, https://luizmelo.itch.io/pet-cat-pack).
// Frames live in public/cats/pets/. Each one is cropped, given a 1px outline and padded onto the
// same square grid, bottom-centred, so every pixel is the same size whichever pose a cat is in.

export type Sprite = { n: number; cells: (number[] | null)[]; outline: number[] }

const SIZE = 24
const POSES = ["sitting", "laying", "idle"]
const COUNT = 6

const load = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const image = new Image()
    image.onload = () => done(image)
    image.onerror = fail
    image.src = src
  })

function toSprite(image: HTMLImageElement): Sprite {
  // sheets hold several 50px frames side by side, the first is enough
  const frame = document.createElement("canvas")
  frame.width = frame.height = 50
  const ctx = frame.getContext("2d", { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0, 50, 50, 0, 0, 50, 50)
  const data = ctx.getImageData(0, 0, 50, 50).data
  const solid = (i: number, j: number) => i >= 0 && j >= 0 && i < 50 && j < 50 && data[(j * 50 + i) * 4 + 3] > 128
  let x0 = 50, x1 = -1, y0 = 50, y1 = -1
  for (let j = 0; j < 50; j++) for (let i = 0; i < 50; i++) if (solid(i, j)) (x0 = Math.min(x0, i)), (x1 = Math.max(x1, i)), (y0 = Math.min(y0, j)), (y1 = Math.max(y1, j))
  const w = x1 - x0 + 1
  const h = y1 - y0 + 1
  let light = 0, count = 0
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (solid(i, j)) (light += data[(j * 50 + i) * 4 + 1] / 255), count++
  // black cats would vanish into the night, so they get a pale outline
  const outline = light / count < 0.25 ? [0.36, 0.43, 0.66] : [0.06, 0.05, 0.1]
  const cells: (number[] | null)[] = Array(SIZE * SIZE).fill(null)
  const left = Math.floor((SIZE - w) / 2)
  const top = SIZE - 1 - h
  const at = (i: number, j: number) => (solid(x0 + i, y0 + j) && i >= 0 && j >= 0 && i < w && j < h ? [0, 1, 2].map((c) => data[((y0 + j) * 50 + x0 + i) * 4 + c] / 255) : null)
  for (let j = -1; j <= h; j++) {
    for (let i = -1; i <= w; i++) {
      const u = left + i
      const v = top + j
      if (u < 0 || v < 0 || u >= SIZE || v >= SIZE) continue
      const own = at(i, j)
      cells[v * SIZE + u] = own ?? (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1) ? outline : null)
    }
  }
  return { n: SIZE, cells, outline }
}

let cached: Promise<Sprite[][]> | null = null

/** One list per cat (six coats), each holding a sitting, a lying and a standing sprite. */
export function loadSprites(): Promise<Sprite[][]> {
  return (cached ??= Promise.all(
    Array.from({ length: COUNT }, (_, c) =>
      Promise.all(POSES.map((pose) => load(`/cats/pets/cat${c + 1}-${pose}.png`).then(toSprite))),
    ),
  ))
}
