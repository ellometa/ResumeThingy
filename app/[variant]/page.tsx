import Site, { Variant, variants } from "@/components/Site"

export const dynamicParams = false
export const generateStaticParams = () => variants.map((variant) => ({ variant }))

export default async function Page({ params }: { params: Promise<{ variant: Variant }> }) {
  return <Site variant={(await params).variant} />
}
