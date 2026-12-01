import Link from "next/link"
import data from "@/data/resume.json"
import Cat from "./Cat"
import Halftone from "./Halftone"
import Terminal from "./Terminal"

export const variants = ["contest", "terminal", "showcase"] as const
export type Variant = (typeof variants)[number]

const letter = (i: number) => String.fromCharCode(65 + i)
const external = { target: "_blank", rel: "noopener noreferrer" }
type Project = (typeof data.projects)[number]

function Details({ p }: { p: Project }) {
  return (
    <>
      <ul>
        {p.points.map((t) => <li key={t}>{t}</li>)}
      </ul>
      <p className="tags">
        {p.stack.map((s) => <span key={s}>{s}</span>)}
      </p>
      {p.links.length > 0 && (
        <p className="links">
          {p.links.map((l) => (
            <a key={l.href} href={l.href} {...external}>
              {l.label}<span className="sr"> for {p.name}</span> ↗
            </a>
          ))}
        </p>
      )}
    </>
  )
}

function Table() {
  return (
    <div className="table">
      <div className="row head" aria-hidden="true">
        <span>#</span><span>Project</span><span>Stack</span><span>Where</span>
      </div>
      {data.projects.map((p, i) => (
        <details key={p.name} open={i === 0}>
          <summary className="row">
            <span className="id">{letter(i)}</span>
            <span>
              <strong>{p.name}</strong>
              <small>{p.summary}</small>
            </span>
            <span className="stack">{p.stack.slice(0, 3).join(", ")}</span>
            <span className="where">{p.context}</span>
          </summary>
          <div className="body">
            <Details p={p} />
          </div>
        </details>
      ))}
    </div>
  )
}

function Cards() {
  return (
    <ol className="cards">
      {data.projects.map((p, i) => (
        <li key={p.name} className="card" style={{ "--i": i } as React.CSSProperties}>
          <div>
            <p className="card-no dot" aria-hidden="true">{String(i + 1).padStart(2, "0")}</p>
            <p className="where">{p.context}</p>
            <h3>{p.name}</h3>
            <p className="card-summary">{p.summary}</p>
          </div>
          <div>
            <Details p={p} />
          </div>
        </li>
      ))}
    </ol>
  )
}

function Contact() {
  return (
    <p className="contact">
      <span>{data.location}</span>
      <a href={`mailto:${data.email}`}>{data.email}</a>
      {data.links.map((l) => (
        <a key={l.href} href={l.href} {...external}>{l.label}</a>
      ))}
    </p>
  )
}

export default function Site({ variant }: { variant: Variant }) {
  const dots = variant !== "contest"
  const heading = dots ? "dot" : undefined

  return (
    <div className={`v-${variant}`}>
      <header className="bar">
        <a href="#top" className="prompt">aayush@portfolio</a>
        <nav aria-label="Sections">
          <a href="#work">work</a>
          <a href="#experience">experience</a>
          <a href="#skills">skills</a>
          <a href={data.resume} {...external}>resume</a>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <Halftone src="/cats/tabby.jpg" className="hero-photo" focus={[0.48, 0.5]} />
          <div className="hero-text">
            <h1 className={dots ? "dot name" : "name"}>{data.name}</h1>
            <p className="tagline">{data.tagline}</p>
            {variant !== "terminal" && <p>{data.intro}</p>}
            <Contact />
          </div>
          {variant === "terminal" ? <Terminal /> : <Cat mode="sit" className="hero-cat" />}
          {variant !== "showcase" && (
            <ul className="standings">
              {data.achievements.map((a) => (
                <li key={a.text}>
                  <b>{a.tag}</b>
                  <span>{a.text}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {variant === "terminal" && <Cat mode="sit" className="side-cat" />}

        <section id="work">
          <h2 className={heading}>{variant === "showcase" ? "Selected work" : "Problemset"}</h2>
          {variant === "showcase" ? (
            <Cards />
          ) : (
            <>
              <p className="hint">{data.projects.length} projects. Open a row for details.</p>
              <Table />
            </>
          )}
        </section>

        {variant === "showcase" && (
          <section>
            <h2 className="dot">Standings</h2>
            <ul className="standings">
              {data.achievements.map((a) => (
                <li key={a.text}>
                  <b className="dot">{a.tag}</b>
                  <span>{a.text}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section id="experience">
          <h2 className={heading}>Experience</h2>
          {data.experience.map((e) => (
            <article key={e.org} className="entry">
              <p className="when">{e.period}</p>
              <div>
                <h3>{e.title}</h3>
                <p className="org">{e.org}</p>
                {e.stack && <p className="org">{e.stack}</p>}
                {e.points.length > 0 && <ul>{e.points.map((t) => <li key={t}>{t}</li>)}</ul>}
              </div>
            </article>
          ))}
        </section>

        <section id="skills">
          <h2 className={heading}>Skills</h2>
          <dl>
            {Object.entries(data.skills).map(([k, v]) => (
              <div key={k} className="entry">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h2 className={heading}>Education</h2>
          {data.education.map((e) => (
            <article key={e.what} className="entry">
              <p className="when">{e.result}</p>
              <div>
                <h3>{e.what}</h3>
                <p className="org">{e.where}</p>
              </div>
            </article>
          ))}
        </section>

        <footer className="end">
          <Halftone src="/cats/siamese.jpg" className="end-photo" focus={[0.55, 0.38]} />
          <div>
            <h2 className={heading}>Say hello</h2>
            <Contact />
            <p className="credits">Cat model by Quaternius; photos by AdinaVoicu and Aquinassixthway (all CC0).</p>
          </div>
        </footer>
      </main>

      <Cat key={variant} mode="walk" className="walker" />

      <nav className="switch" aria-label="Design version">
        {variants.map((v) => (
          <Link key={v} href={`/${v}`} aria-current={v === variant ? "page" : undefined}>{v}</Link>
        ))}
      </nav>
    </div>
  )
}
