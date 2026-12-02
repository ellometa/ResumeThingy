import data from "@/data/resume.json"
import CatPixels from "./CatPixels"
import FlowClip from "./FlowClip"
import ScrollShot from "./ScrollShot"
import SectionNav from "./SectionNav"

const external = { target: "_blank", rel: "noopener noreferrer" }
type Project = (typeof data.projects)[number]

function Shot({ p }: { p: Project }) {
  if (p.name === "Brownian") return <FlowClip />
  const long = "long" in p ? p.long : undefined
  if (long) return <ScrollShot src={long.src} width={long.width} height={long.height} alt={p.image.alt} />
  return (
    <figure className={p.image.height > p.image.width ? "shot tall" : "shot"}>
      <img src={p.image.src} width={p.image.width} height={p.image.height} alt={p.image.alt} loading="lazy" />
    </figure>
  )
}

function SleepingCat() {
  return (
    <svg className="sleeper" viewBox="0 0 120 66" aria-hidden="true">
      <path className="fur" d="M14 60C6 44 18 22 46 22c10 0 18 3 24 8l4-18 12 11c4-1 8-1 12 0l12-11 2 22c5 7 6 17 0 26z" />
      <path className="line" d="M78 42q5 5 10 0M98 42q5 5 10 0M91 50q3 3 6 0" />
      <path className="tail" d="M20 58c14 8 40 4 46-6" />
      <text x="40" y="16">z</text>
      <text x="52" y="8">z</text>
    </svg>
  )
}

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
              {l.label}<span className="sr"> for {p.name}</span>
            </a>
          ))}
        </p>
      )}
    </>
  )
}

function Cards() {
  return (
    <ul className="cards">
      {[...data.projects].sort((a, b) => Number("featured" in b) - Number("featured" in a)).map((p, i) => (
        <li key={p.name} className={"featured" in p ? "card featured" : "card"} style={{ "--i": i } as React.CSSProperties}>
          <div>
            <p className="where">{p.context}</p>
            <h3>{p.name}</h3>
            <p className="card-summary">{p.summary}</p>
            <Details p={p} />
          </div>
          <Shot p={p} />
        </li>
      ))}
    </ul>
  )
}

function Contact({ closing = false }: { closing?: boolean }) {
  return (
    <>
      <p className="actions">
        {closing ? (
          <a className="primary" href={`mailto:${data.email}`}>Email me</a>
        ) : (
          <>
            <a className="primary" href="#work">See selected work</a>
            <a className="secondary" href={`mailto:${data.email}`}>Email me</a>
          </>
        )}
      </p>
      <p className="contact">
        {data.links.map((l) => (
          <a key={l.href} href={l.href} {...external}>{l.label}</a>
        ))}
      </p>
    </>
  )
}

export default function Site() {
  return (
    <div>
      <a className="skip" href="#work">Skip to projects</a>
      <header className="bar">
        <a href="#top" className="prompt">aayush@portfolio</a>
        <SectionNav
          items={[
            { href: "#work", label: "work" },
            { href: "#experience", label: "experience" },
            { href: "#skills", label: "skills" },
            { href: data.resume, label: "resume", external: true },
          ]}
        />
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-text">
            <h1 className="name">{data.name}</h1>
            <p className="tagline">{data.tagline}</p>
            <p>{data.intro}</p>
            <p className="where">{data.affiliation}</p>
            <Contact />
          </div>
          <CatPixels src="/cats/rainbow.jpg" alt="A cat lit by rainbow stage lights" className="hero-cat" focus={[0.45, 0.45]} gamma={0.9} native />
        </section>

        <section id="work">
          <SleepingCat />
          <h2>Selected work</h2>
          <Cards />
        </section>

        <section>
          <h2>Standings</h2>
          <ul className="standings">
            {data.achievements.map((a) => (
              <li key={a.text}>
                <b className="dot">{a.tag}</b>
                <span>{a.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="experience">
          <h2>Experience</h2>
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
          <h2>Skills</h2>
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
          <h2>Education</h2>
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
          <CatPixels src="/cats/siamese.jpg" alt="A blue-eyed Siamese cat in front of bookshelves" className="end-cat" focus={[0.5, 0.12]} zoom={1.3} gamma={0.8} />
          <div>
            <h2>Say hello</h2>
            <Contact closing />
            <p className="credits">Cat photos by AdinaVoicu and Aquinassixthway (CC0). Get close to a cat.</p>
          </div>
        </footer>
      </main>

      <div className="sky" aria-hidden="true" />
    </div>
  )
}
