import Halftone from "./Halftone"

type Props = { src: string; alt: string; className: string; focus: [number, number] }

/** A colour photo in a soft frame that turns into halftone dots on hover. */
export default function PhotoCat({ src, alt, className, focus }: Props) {
  return (
    <figure className={`photo-cat ${className}`}>
      <img src={src} alt={alt} />
      <Halftone src={src} className="photo-dots" focus={focus} />
    </figure>
  )
}
