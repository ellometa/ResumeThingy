import * as brands from "simple-icons"
import data from "@/data/resume.json"

// name on the resume -> simple-icons export; anything without a logo shows as a text tile
const LOGO: Record<string, keyof typeof brands> = {
  "Julia": "siJulia", "C++": "siCplusplus", "C": "siC", "Python": "siPython", "TypeScript": "siTypescript", "JavaScript": "siJavascript",
  "Go": "siGo", "Dart": "siDart", "Solidity": "siSolidity",
  "React": "siReact", "Next.js": "siNextdotjs", "React Native": "siReact", "Expo": "siExpo", "Flutter": "siFlutter", "Vite": "siVite",
  "React Router": "siReactrouter", "Tailwind CSS": "siTailwindcss", "shadcn/ui": "siShadcnui", "Radix UI": "siRadixui",
  "TanStack Query": "siReactquery", "D3.js": "siD3", "WebGL": "siWebgl", "Chrome Extensions": "siGooglechrome",
  "Node.js": "siNodedotjs", "Express.js": "siExpress", "Gin": "siGin", "FastAPI": "siFastapi", "Hono": "siHono", "Zod": "siZod",
  "Drizzle": "siDrizzle", "Prisma": "siPrisma", "PostgreSQL": "siPostgresql", "Supabase": "siSupabase", "SQLite": "siSqlite",
  "MongoDB": "siMongodb", "Neo4j": "siNeo4j",
  "Gemini API": "siGooglegemini", "Ollama": "siOllama", "sentence-transformers": "siHuggingface", "scikit-learn": "siScikitlearn",
  "OpenCV": "siOpencv", "MediaPipe": "siMediapipe", "NumPy": "siNumpy", "pandas": "siPandas",
  "OpenZeppelin": "siOpenzeppelin", "ethers.js": "siEthers", "wagmi": "siWagmi", "ENS": "siEns",
  "Git": "siGit", "Linux": "siLinux", "Docker": "siDocker", "GitHub Actions": "siGithubactions", "Vercel": "siVercel",
  "pytest": "siPytest", "Vitest": "siVitest", "OpenGL": "siOpengl",
}

const FIRST = ["Julia", "C++"]
const order = (names: string[]) => [...FIRST.filter((n) => names.includes(n)), ...names.filter((n) => !FIRST.includes(n))]

function Tile({ name, copy = false }: { name: string; copy?: boolean }) {
  const icon = LOGO[name] ? (brands[LOGO[name]] as { path: string; hex: string; title: string }) : null
  return (
    <li aria-hidden={copy || undefined} className={FIRST.includes(name) ? "tile first" : "tile"} style={icon ? ({ "--brand": `#${icon.hex}` } as React.CSSProperties) : undefined}>
      {icon ? (
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon.path} fill="currentColor" /></svg>
      ) : (
        <span className="glyph" aria-hidden="true">{name.slice(0, 2)}</span>
      )}
      <span>{name}</span>
    </li>
  )
}

// six resume groups folded into three strips
const STRIPS: { label: string; groups: (keyof typeof data.skills)[] }[] = [
  { label: "Languages", groups: ["Languages"] },
  { label: "Interfaces", groups: ["Frontend & Mobile", "Web3"] },
  { label: "Systems, data and AI", groups: ["Backend & Data", "AI & Scientific", "Tools"] },
]

/** Three drifting strips of logos; Julia and C++ lead the first. */
export default function SkillStrips() {
  return (
    <div className="strips">
      {STRIPS.map(({ label, groups }, g) => {
        const names = order([...new Set(groups.flatMap((k) => data.skills[k].split(", ")))])
        // short lists repeat so a strip always fills the width and the loop has no gap
        const reps = Math.max(1, Math.ceil(16 / names.length))
        const shown = Array.from({ length: reps }, (_, r) => names.map((n) => ({ n, copy: r > 0 }))).flat()
        return (
          <div key={label} className="strip-skill" style={{ "--dur": `${Math.round((shown.length * 128) / 55)}s`, "--dir": g % 2 ? "reverse" : "normal" } as React.CSSProperties}>
            <p className="strip-label">{label}</p>
            <div className="track-wrap">
              <ul className="track" aria-label={label}>
                {shown.map((t, i) => <Tile key={i} name={t.n} copy={t.copy} />)}
              </ul>
              <ul className="track" aria-hidden="true">
                {shown.map((t, i) => <Tile key={i} name={t.n} copy />)}
              </ul>
            </div>
          </div>
        )
      })}
    </div>
  )
}
