// Blocky pixel cats. Every sprite is square.
// b coat · s stripe/shade · l light fur · e eye · p pupil · n nose · . empty

export const HEAD = [
  "............",
  "bb........bb",
  "bnb......bnb",
  "bbbbbbbbbbbb",
  "bsbbsbbsbbsb",
  "bbbbbbbbbbbb",
  "bepbbbbbbpeb",
  "bepbbbbbbpeb",
  "bbbllnnllbbb",
  "bbllllllllbb",
  ".bbbbbbbbbb.",
  "............",
]

const SITTING = [
  "................",
  "..bb........bb..",
  "..bnb......bnb..",
  "..bbbbbbbbbbbb..",
  "..bsbbsbbsbbsb..",
  "..bbbbbbbbbbbb..",
  "..bepbbbbbbpeb..",
  "..bbbllnnllbbb..",
  "..bbllllllllbb..",
  "....bllllllb....",
  "...bbbllllbbb...",
  "...bsbllllbsb.ss",
  "...bbbllllbbbbs.",
  "...bsbbllbbsbbb.",
  "...llbb..bbll...",
  "...ll......ll...",
]

const LOAF = [
  "................",
  "................",
  "................",
  ".bb...bb........",
  ".bnb.bnb........",
  ".bbbbbbb........",
  ".bepbpeb....ss..",
  ".bepbpebbbbbbbs.",
  ".bbblnlbbsbbsbbs",
  ".blllllbbsbbsbbs",
  "..bbbbbbbbbbbbbs",
  "..bbbbbbbbbbbbb.",
  "..llbbllbbbbll..",
  "................",
  "................",
  "................",
]

const WALKING = [
  "................",
  "................",
  "................",
  "...........b..b.",
  "ss........bbbbbb",
  ".s........bbbbbb",
  ".ss.......bepbpe",
  "..sbbbbbbbbbblnl",
  "..bsbbsbbsbbblll",
  "..bbbbbbbbbbbbb.",
  "..bbbllllllbbb..",
  "..bb.bb..bb.bb..",
  "..bb.bb..bb.bb..",
  "..ll.ll..ll.ll..",
  "................",
  "................",
]

export const POSES = [SITTING, LOAF, WALKING]

/** Coats for the "Minecraft" colour mode: coat, stripe, light fur, eye, nose. */
export const COATS = [
  { b: "#d98a3d", s: "#a85f22", l: "#f6dcb2", e: "#8ee35f", n: "#f29ab0" }, // ginger
  { b: "#4b5370", s: "#333a54", l: "#e9edf6", e: "#ffd23f", n: "#e98aa6" }, // tuxedo
  { b: "#e8d9c0", s: "#6a4f40", l: "#fbf4e6", e: "#5ab8ff", n: "#8a5a5a" }, // siamese
  { b: "#eef3fa", s: "#bcc8da", l: "#ffffff", e: "#46c6f5", n: "#f6a8bd" }, // white
  { b: "#8d97ab", s: "#59627a", l: "#d9dfea", e: "#a6e85f", n: "#eba0b4" }, // grey
]
