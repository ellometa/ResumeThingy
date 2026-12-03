import data from "@/data/resume.json"
import CatPixels from "./CatPixels"
import FitTitle from "./FitTitle"
import FlowClip from "./FlowClip"
import ScrollShot from "./ScrollShot"
import SectionNav from "./SectionNav"

const external = { target: "_blank", rel: "noopener noreferrer" }
type Project = (typeof data.projects)[number]

const now = data.experience[0]
const sorted = [...data.projects].sort((a, b) => Number("featured" in b) - Number("featured" in a))
const live = data.projects.filter((p) => p.links.some((l) => l.label === "Live")).length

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

function Projects() {
  return (
    <ul className="work">
      {sorted.map((p, i) => (
        <li key={p.name} className={"featured" in p ? "panel proj featured" : "panel proj"} style={{ "--i": i } as React.CSSProperties}>
          <p className="ph-h"><span className="led" aria-hidden="true" />{p.context}</p>
          <div className="proj-body">
            <div className="proj-text">
              <h3>{p.name}</h3>
              <p className="proj-summary">{p.summary}</p>
              <ul className="points">
                {p.points.map((t) => <li key={t}>{t}</li>)}
              </ul>
              <p className="chips">
                {p.stack.map((s) => <span key={s}>{s}</span>)}
              </p>
              {p.links.length > 0 && (
                <p className="proj-links">
                  {p.links.map((l) => (
                    <a key={l.href} href={l.href} {...external}>
                      {l.label}<span className="sr"> for {p.name}</span>
                    </a>
                  ))}
                </p>
              )}
            </div>
            <div className="proj-shot"><Shot p={p} /></div>
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function Site() {
  return (
    <div>
      <a className="skip" href="#work">Skip to projects</a>
      <header className="top">
        <div className="wrap bar">
          <a href="#top" className="mark">Aayush Yadav</a>
          <SectionNav
            items={[
              { href: "#work", label: "Work" },
              { href: "#experience", label: "Experience" },
              { href: "#skills", label: "Skills" },
              { href: "#contact", label: "Contact" },
              { href: data.resume, label: "Resume", external: true },
            ]}
          />
          <a className="btn" href={`mailto:${data.email}`}>Email me</a>
        </div>
      </header>
      <div className="strip">
        <div className="wrap">
          <span><b>base</b> {data.location}</span>
          <span><b>study</b> B.Tech Computer Engineering, KJSSE, 2028</span>
          <span className="r">
            {data.links.map((l) => <a key={l.href} href={l.href} {...external}>{l.label} ↗</a>)}
          </span>
        </div>
      </div>

      <main id="top">
        <section className="hero">
          <div className="hero-l">
            <div className="hero-t">
              <FitTitle max={116}>Aayush<br />Kumar<br />Yadav</FitTitle>
              <p className="tagline rise">{data.tagline}</p>
            </div>
            <div className="hero-b">
              <p className="status rise"><i aria-hidden="true" />now: {now.title}, {now.org}</p>
              <p className="lede rise">{data.intro}</p>
              <p className="cta rise">
                <a className="btn primary" href="#work">See selected work</a>
                <a className="textlink" href={`mailto:${data.email}`}>Email me <span aria-hidden="true">›</span></a>
              </p>
            </div>
          </div>
          <CatPixels src="/cats/rainbow.jpg" alt="A cat lit by rainbow stage lights" className="hero-cat" focus={[0.45, 0.45]} gamma={0.9} native vignette={[0.62, 0.86]} cutout />
        </section>

        <div className="wrap">
          <section id="work" className="section">
            <div className="section-h">
              <div>
                <h2 className="dot">Selected work</h2>
                <p>Hackathons, club work and solo builds. Frontend first, with the backend where the project needed one.</p>
              </div>
              <dl className="stats">
                <div><dt>projects</dt><dd>{data.projects.length}</dd></div>
                <div><dt>live sites</dt><dd>{live}</dd></div>
              </dl>
            </div>
            <Projects />
          </section>

          <section className="section">
            <div className="section-h"><h2 className="dot">Standings</h2></div>
            <ul className="standings">
              {data.achievements.map((a) => (
                <li key={a.tag} className="panel">
                  <b className="dot">{a.tag}</b>
                  <span>{a.text}</span>
                </li>
              ))}
            </ul>
          </section>

          <section id="experience" className="section">
            <div className="section-h"><h2 className="dot">Experience</h2></div>
            <div className="panel rows">
              {data.experience.map((e) => (
                <article key={e.org} className="row">
                  <p className="when">{e.period}</p>
                  <div>
                    <h3>{e.title}</h3>
                    <p className="org">{e.org}</p>
                    {e.stack && <p className="org">{e.stack}</p>}
                    {e.points.length > 0 && <ul className="points">{e.points.map((t) => <li key={t}>{t}</li>)}</ul>}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section id="skills" className="section">
            <div className="section-h"><h2 className="dot">Skills</h2></div>
            <dl className="panel rows skills">
              {Object.entries(data.skills).map(([k, v]) => (
                <div key={k} className="row">
                  <dt className="when">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="section">
            <div className="section-h"><h2 className="dot">Education</h2></div>
            <div className="panel rows">
              {data.education.map((e) => (
                <article key={e.what} className="row">
                  <p className="when">{e.result}</p>
                  <div>
                    <h3>{e.what}</h3>
                    <p className="org">{e.where}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        <footer id="contact" className="end">
          <div className="wrap end-grid">
            <div>
              <h2 className="dot">Say hello</h2>
              <p className="lede">{data.affiliation}</p>
              <p className="cta">
                <a className="btn primary" href={`mailto:${data.email}`}>Email me</a>
                {data.links.map((l) => <a key={l.href} className="textlink" href={l.href} {...external}>{l.label} <span aria-hidden="true">↗</span></a>)}
              </p>
              <p className="credits">Cat photos by AdinaVoicu and Aquinassixthway (CC0). Get close to a cat.</p>
            </div>
            <CatPixels src="/cats/siamese.jpg" alt="A blue-eyed Siamese cat in front of bookshelves" className="end-cat" focus={[0.5, 0.12]} zoom={1.3} gamma={0.8} />
          </div>
        </footer>
      </main>
    </div>
  )
}
