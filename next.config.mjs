/** @type {import('next').NextConfig} */
const nextConfig = {
  // keep links to the old pages working
  async redirects() {
    return [
      { source: "/projects", destination: "/#work", permanent: true },
      { source: "/print", destination: "/Aayush_Yadav_Resume.pdf", permanent: false },
    ]
  },
}

export default nextConfig
