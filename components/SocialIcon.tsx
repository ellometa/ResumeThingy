import { siGithub, siCodeforces } from "simple-icons"

// LinkedIn's mark is not in simple-icons any more, so its path is drawn here (Bootstrap Icons, MIT, 16px grid)
const LINKEDIN = "M0 1.146C0 .513.526 0 1.175 0h13.65C15.474 0 16 .513 16 1.146v13.708c0 .633-.526 1.146-1.175 1.146H1.175C.526 16 0 15.487 0 14.854zm4.943 12.248V6.169H2.542v7.225zm-1.2-8.212c.837 0 1.358-.554 1.358-1.248-.015-.709-.52-1.248-1.342-1.248S2.4 3.226 2.4 3.934c0 .694.521 1.248 1.327 1.248zm4.908 8.212V9.359c0-.216.016-.432.08-.586.173-.431.568-.878 1.232-.878.869 0 1.216.662 1.216 1.634v3.865h2.401V9.25c0-2.22-1.184-3.252-2.764-3.252-1.274 0-1.845.7-2.165 1.193v.025h-.016l.016-.025V6.169h-2.4c.03.678 0 7.225 0 7.225z"

const ICONS: Record<string, { path: string; box: number }> = {
  GitHub: { path: siGithub.path, box: 24 },
  Codeforces: { path: siCodeforces.path, box: 24 },
  LinkedIn: { path: LINKEDIN, box: 16 },
}

/** A one-colour brand mark that takes the text colour, so it stays quiet on the dark page. */
export default function SocialIcon({ name }: { name: string }) {
  const icon = ICONS[name]
  if (!icon) return null
  return (
    <svg className="social" viewBox={`0 0 ${icon.box} ${icon.box}`} aria-hidden="true">
      <path d={icon.path} fill="currentColor" />
    </svg>
  )
}
