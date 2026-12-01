// Chunky pixel cats, 16 x 16 each, drawn to look happy (:3).
// k outline · b coat · s stripe · l pale fur · i inner ear · e eye · y eye shine
// m nose and mouth · c blush · . empty

const FACE = [
  "................",
  "..kk........kk..",
  "..kik......kik..",
  "..kiikkkkkkiik..",
  "..kbbbbbbbbbbk..",
  "..kbyebbbbyebk..",
  "..kbeebbbbeebk..",
  "..kcbbbmmbbbck..",
  "..kbbbmbbmbbbk..",
  "..kkbbbmmbbkk...",
  "....kkllllkk....",
  "...kbbllllbbk.kk",
  "...kbbllllbbkkbk",
  "...kbbbbbbbbkkbk",
  "...kbbbbbbbbbksk",
  "...kllkkkkllk...",
]

const SLEEPER = [
  "................",
  "................",
  "................",
  "................",
  "................",
  "...kk....kk.....",
  "..kiik..kiik....",
  "..kibkkkkbik....",
  ".kbbbbbbbbbbk...",
  ".kbbsbbbbsbbk...",
  ".kbeebbbbeebk...",
  ".kbcbbmmbbcbk...",
  "kbbbbbbbbbbbbbbk",
  "kbbllbbbbbbbbbsk",
  "klllllbbbbbbbsbk",
  ".kkkkkkkkkkkkkk.",
]

export const POSES = [FACE, SLEEPER]

/** One entry per coat: black, white, grey tabby, ginger, smoke. */
export const COATS = [
  { b: "#35333c", s: "#47444f", l: "#575361", i: "#f2a7b4" },
  { b: "#fbfbfd", s: "#dde1ea", l: "#ffffff", i: "#f6aebc" },
  { b: "#aaa39d", s: "#7b746f", l: "#f0ebe3", i: "#f2a7b4" },
  { b: "#cf7b39", s: "#a55822", l: "#f5cb9e", i: "#f6aebc" },
  { b: "#8c8c90", s: "#55555b", l: "#eeeede", i: "#d9d9d2" },
].map((coat) => ({ ...coat, k: "#0b0910", e: "#1d1626", y: "#ffffff", m: "#ee8aa3", c: "#ff9db4" }))
