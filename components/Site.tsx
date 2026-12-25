import data from "@/data/resume.json"
import CatPixels from "./CatPixels"
import KineticName from "./KineticName"
import FlowClip from "./FlowClip"
import NightSky from "./sky/NightSky"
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
        <li key={p.name} className="proj">
          <div className="proj-text">
            <p className="proj-meta"><span>{String(i + 1).padStart(2, "0")}</span><span>{p.context}</span></p>
            <h3>{p.name}</h3>
            <p className="proj-summary">{p.summary}</p>
            <ul className="points">
              {p.points.map((t) => <li key={t}>{t}</li>)}
            </ul>
            <dl className="facts">
              <div><dt>Stack</dt><dd>{p.stack.join(", ")}</dd></div>
              {p.links.length > 0 && (
                <div>
                  <dt>Links</dt>
                  <dd>
                    {p.links.map((l) => (
                      <a key={l.href} href={l.href} {...external}>
                        {l.label}<span className="sr"> for {p.name}</span>
                      </a>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          </div>
          <div className="proj-shot"><Shot p={p} /></div>
        </li>
      ))}
    </ul>
  )
}

/** Text with the parts that match `mark` (one capture group) set brighter. */
function Marked({ text, mark }: { text: string; mark: RegExp }) {
  return text.split(mark).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))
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
          <NightSky className="hero-sky" label="A night sky with an aurora and the constellations Leo, Lynx, Orion, Cassiopeia, Cygnus and the Big Dipper, and cats made of starlight running through it" />
          <div className="hero-l">
            <div className="hero-t">
              <KineticName lines={["Aayush", "Yadav"]} max={130} />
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
        </section>

        <div className="wrap">
          <section id="work" className="section">
            <div className="section-h">
              <div>
                <h2 className="dot">Selected work</h2>
                <p>Hackathons, club work and solo builds, frontend first. The solo ones lean toward markets: structure detectors that read order flow, a simulator that runs strategies through prop-firm drawdown rules, and the data plumbing under both.</p>
              </div>
              <p className="now"><b>now</b><span>{data.focus}</span></p>
            </div>
            <Projects />
          </section>

          <section id="experience" className="section">
            <div className="section-h"><h2 className="dot">Experience</h2></div>
            <div className="roles">
              {data.experience.map((e) => (
                <article key={e.org} className="role">
                  <div>
                    <p className="proj-meta"><Marked text={e.period} mark={/(Present)/} /></p>
                    <h3>{e.title}</h3>
                    <p className="org">{e.org}</p>
                  </div>
                  <ul className="did">
                    {e.points.map((t) => <li key={t}><Marked text={t} mark={/(\d+k?\+?)/} /></li>)}
                    {e.stack && <li>{e.stack}</li>}
                  </ul>
                </article>
              ))}
            </div>
          </section>

          <section id="skills" className="section">
            <div className="section-h"><h2 className="dot">I enjoy working with <span className="ell">...</span></h2></div>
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
            <CatPixels src="/cats/rainbow.jpg" alt="A cat lit by rainbow stage lights" className="end-cat" focus={[0.5, 0.45]} gamma={0.9} native vignette={[0.62, 0.86]} cutout introMs={500} />
          </div>
        </footer>
      </main>
    </div>
  )
}
