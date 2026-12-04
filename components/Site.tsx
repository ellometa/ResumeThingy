import data from "@/data/resume.json"
import CatPixels from "./CatPixels"
import FitTitle from "./FitTitle"
import FlowClip from "./FlowClip"
import GlitchRotate from "./GlitchRotate"
import LocalTime from "./LocalTime"
import ScrollShot from "./ScrollShot"
import SectionNav from "./SectionNav"
import SocialIcon from "./SocialIcon"
import SkillStrips from "./SkillStrips"

const external = { target: "_blank", rel: "noopener noreferrer" }
type Project = (typeof data.projects)[number]

const sorted = [...data.projects].sort((a, b) => Number("featured" in b) - Number("featured" in a))
// the address is shown spelled out, never as a link, so scrapers pass it by
const [local, domain] = data.email.split("@")
const mail = `${local} [at] ${domain.replaceAll(".", " [dot] ")}`
const live = data.projects.filter((p) => p.links.some((l) => l.label === "Live")).length

function Shot({ p }: { p: Project }) {
  if (p.name === "Brownian") return <FlowClip />
  const long = "long" in p ? p.long : undefined
  const overlay = "overlay" in p ? p.overlay : undefined
  if (long) return <ScrollShot src={long.src} width={long.width} height={long.height} alt={p.image.alt} overlay={overlay} />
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
        <li key={p.name} className="panel proj" style={{ "--i": i } as React.CSSProperties}>
          <p className="ph-h"><span className="led" aria-hidden="true" />{p.context}<span className="idx">{String(i + 1).padStart(2, "0")} / {String(sorted.length).padStart(2, "0")}</span></p>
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
          <a href="#top" className="mark">ellometa@aayushyadav</a>
          <SectionNav
            items={[
              { href: "#work", label: "Work" },
              { href: "#experience", label: "Experience" },
              { href: "#skills", label: "Skills" },
              { href: "#contact", label: "Contact" },
            ]}
          />
        </div>
      </header>
      <div className="strip">
        <div className="wrap">
          <span><b>base</b> Mumbai</span>
          <span><b>local time</b> <LocalTime /></span>
          <span className="r">
            {data.links.filter((l) => l.label !== "Codeforces").map((l) => <a key={l.href} href={l.href} {...external}><SocialIcon name={l.label} />{l.label} <span aria-hidden="true">↗</span></a>)}
          </span>
        </div>
      </div>

      <main id="top">
        <section className="hero">
          <div className="hero-l">
            <div className="hero-t">
              <FitTitle max={130}>Aayush<br />Yadav</FitTitle>
              <p className="tagline rise">{data.tagline}</p>
            </div>
            <div className="hero-b">
              <div className="status rise">
                <i aria-hidden="true" />
                <p>{data.status}</p>
                <small>{data.statusNote}</small>
              </div>
              <p className="cta rise">
                <a className="btn primary" href="#work">See selected work</a>
                <a className="textlink" href={data.resume} {...external}>Resume <span aria-hidden="true">↗</span></a>
              </p>
            </div>
          </div>
          <CatPixels src="/cats/rainbow.jpg" alt="A cat lit by rainbow stage lights" className="hero-cat" focus={[0.5, 0.45]} gamma={0.9} native vignette={[0.62, 0.86]} cutout />
        </section>

        <div className="wrap">
          <section id="work" className="section">
            <div className="section-h">
              <div>
                <h2 className="dot">Selected work</h2>
                <p>Hackathons, club work and solo builds, frontend first. The solo ones lean toward markets: structure detectors that read order flow, a simulator that runs strategies through prop-firm drawdown rules, and the data plumbing under both.</p>
              </div>
              <dl className="stats">
                <div><dt>projects</dt><dd>{data.projects.length}</dd></div>
                <div><dt>live sites</dt><dd>{live}</dd></div>
              </dl>
            </div>
            <Projects />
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
            <div className="section-h"><h2 className="dot">What I enjoy working with</h2></div>
            <SkillStrips />
          </section>
        </div>

        <footer id="contact" className="end">
          <div className="wrap end-grid">
            <div>
              <h2 className="dot">Say hello</h2>
              <GlitchRotate items={data.titles} />
              <p className="mail">{mail}</p>
              <p className="cta">
                {data.links.map((l) => <a key={l.href} className="textlink" href={l.href} {...external}><SocialIcon name={l.label} />{l.label} <span aria-hidden="true">↗</span></a>)}
              </p>
              <p className="credits">Get close to a cat.</p>
            </div>
            <CatPixels src="/cats/pink-rim.jpg" alt="A pink-lit ginger cat with a plaster across its nose" className="end-cat" focus={[0.5, 0.45]} gamma={0.9} native vignette={[0.62, 0.86]} cutout={14} introMs={500} />
          </div>
        </footer>
      </main>
    </div>
  )
}
