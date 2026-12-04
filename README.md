# Portfolio

My personal site: projects, experience, skills and a resume download. Live at https://aayush-yadav.vercel.app

Next.js 16, React 19, TypeScript and plain CSS. No UI framework.

## What is in it

- **Dot-matrix cats** (`components/CatPixels.tsx`): a WebGL point-sprite renderer. A photo becomes about 47,000 dots; near the pointer, patches of dots fly together into pixel cats (sprites in `components/catSprites.ts`) and scatter away. Per-dot motion runs on the GPU, the picture is cut out of its backdrop, and the render drops a quality step if frames run slow.
- **Project screens** (`components/ScrollShot.tsx`): long screenshots that drift as you scroll the page. The page always scrolls freely; hover a screen and click to unlock scrolling inside it.
- **Liquid cursor** (`components/Cursor.tsx`) on Canvas 2D, logo strips from inline SVG (`components/SkillStrips.tsx`), and smooth wheel scrolling with [Lenis](https://github.com/darkroomengineering/lenis).
- **Content as data**: every word on the page comes from `data/resume.json`.

## Run

```bash
pnpm install
pnpm dev      # http://localhost:3000, with a style tester at the bottom left
pnpm build && pnpm start
```

The style tester (`components/Tester.tsx`) only renders in development.

## Update

- Edit text in `data/resume.json`.
- Project screenshots live in `public/work/`; the resume download is `public/Aayush_Yadav_Resume.pdf`.

## Credits

- Pixel cats: [Pet Cats Pack](https://luizmelo.itch.io/pet-cat-pack) by LuizMelo, CC0 (`public/cats/pets/`).
- Brand icons: [Simple Icons](https://simpleicons.org), CC0. The LinkedIn mark is from [Bootstrap Icons](https://icons.getbootstrap.com), MIT.
- Fonts: Geist, Geist Mono and Doto, via `next/font`.
