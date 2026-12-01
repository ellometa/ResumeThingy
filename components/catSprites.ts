// Pixel cats with real bodies: a sitting cat, a loaf and a walking cat.
// k outline · b coat · s stripe · l pale fur · i inner ear · e eye · m nose and mouth · w whisker · . empty
// Every sprite is padded to a square, centred and sitting on the bottom row, which is what the dot grid expects.

const SITTING = [
  ".kk.......kk.........",
  ".kik.....kik.........",
  ".kiikkkkkiik.........",
  ".kbbbbbbbbbk.........",
  ".kbsbbbbbsbk.........",
  ".kbbebbbebbk.........",
  "wkbbbbbmbbbk.........",
  "wkbblmlmlbbk.........",
  ".kbbbllllbbk.........",
  "..kkbbbbbkk..........",
  "...kbbllbbkk.........",
  "...kbblllbbbkk.......",
  "...kbbllllbbbbk......",
  "...kbbllllbbbbbk.....",
  "...kbbllllbbbbbbk....",
  "...kbbbllbbbbbbsbk..kk",
  "...kbbbbbbbbbbbbbk.kbk",
  "...kbbbbbbbbbbbbbkkbk.",
  "...kbbbbbbbbbbbsbbkbk.",
  "...kbbbbbbbbbbbbbbkk..",
  "...kllbbbbbbbbbbllk...",
  "....kllkkkkkkkkllk....",
  "....kkkk......kkkk....",
]

const LOAF = [
  ".......................",
  ".......................",
  ".......................",
  "...kk.......kk.........",
  "..kiik.....kiik........",
  "..kibkkkkkkkbik........",
  "..kbbbbbbbbbbbk........",
  "..kbsbbbbbbbsbk........",
  "..kbbebbbbbebbk........",
  "wwkbbbbbmbbbbbkkkkkkkk.",
  "wwkbblmlmlbbbbbbbbbbbbk",
  "..kkbblllbbbbbbbbbbbbbk",
  "...kkbbbbbbbbbbbbbbbsbk",
  "...kbbbbbbbbbbbbbbbsbbk",
  "...kbbbbbbbbbbbbbbbbbk.",
  "..kllkbbbbbbbbbbbkllk..",
  "..kkkk.kkkkkkkkkkkkkk..",
]

const WALKING = [
  "...........................",
  "......kk.....kk............",
  ".....kiik...kiik...........",
  ".....kibkkkkkbik......kk...",
  "....kbbbbbbbbbbbk....kbk...",
  "....kbsbbbbbbsbbk...kbk....",
  "...wkbebbbbbbebbkkkkbk.....",
  "...wkbbbbbmbbbbbbbbbbk.....",
  "....kblmlmlbbbbbbbbbbbk....",
  ".....kkllllbbbbbbbbbbbk....",
  ".....kbbbbbbbbbbbbbbbsk....",
  ".....kbbbbbbbbbbbbbbsbk....",
  ".....kbbbbbbbbbbbbbbbbk....",
  ".....kbbkkbbbbbbbkbbkbk....",
  ".....kbk.kbk....kbk.kbk....",
  "....kllk.kllk..kllk.kllk...",
  "....kkkk.kkkk..kkkk.kkkk...",
]

const square = (rows: string[]) => {
  const size = Math.max(rows.length, ...rows.map((r) => r.length))
  const left = Math.floor((size - Math.max(...rows.map((r) => r.length))) / 2)
  const blank = ".".repeat(size)
  return [
    ...Array<string>(size - rows.length).fill(blank),
    ...rows.map((r) => (".".repeat(left) + r).padEnd(size, ".")),
  ]
}

export const POSES = [SITTING, LOAF, WALKING].map(square)

/** One entry per coat: black, white, grey tabby, ginger, smoke. */
export const COATS = [
  { b: "#35333c", s: "#47444f", l: "#575361", i: "#f2a7b4", e: "#ffd23f" },
  { b: "#fbfbfd", s: "#dde1ea", l: "#ffffff", i: "#f6aebc", e: "#4cc9f0" },
  { b: "#aaa39d", s: "#7b746f", l: "#f0ebe3", i: "#f2a7b4", e: "#ffd23f" },
  { b: "#cf7b39", s: "#a55822", l: "#f5cb9e", i: "#f6aebc", e: "#7bd88f" },
  { b: "#8c8c90", s: "#55555b", l: "#eeeede", i: "#d9d9d2", e: "#ffd23f" },
].map((coat) => ({ ...coat, k: "#0b0910", m: "#ee8aa3", w: "#c9d3e8" }))
