import data from "@/data/resume.json"

const letter = (i: number) => String.fromCharCode(65 + i)
const external = { target: "_blank", rel: "noopener noreferrer" }

export default function Home() {
  return (
    <>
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
          <h1>{data.name}</h1>
          <p className="tagline">{data.tagline}</p>
          <p>{data.intro}</p>
          <p className="contact">
            <span>{data.location}</span>
            <a href={`mailto:${data.email}`}>{data.email}</a>
            {data.links.map((l) => (
              <a key={l.href} href={l.href} {...external}>{l.label}</a>
            ))}
          </p>
          <ul className="standings">
            {data.achievements.map((a) => (
              <li key={a.text}>
                <b>{a.tag}</b>
                <span>{a.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="work">
          <h2>Problemset</h2>
          <p className="hint">{data.projects.length} projects. Open a row for details.</p>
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
                </div>
              </details>
            ))}
          </div>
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
      </main>
    </>
  )
}
