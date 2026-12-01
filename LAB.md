# Design lab

Three versions of the portfolio, compared over one week from 1 December 2026. The live site (`main`) is unchanged until a version is chosen.

## Versions

| Path | Hero | Projects | Headings |
|---|---|---|---|
| `/contest` | Name, round cat photo, standings tiles | Problemset table | Rounded |
| `/terminal` | Name, working terminal, small cat photo | Problemset table | Rounded |
| `/showcase` (also `/`) | Name, round cat photo | Stacking cards with screenshots | Rounded |

Shared by all three: a dark blue night sky, a sleeping cat, project screenshots, the liquid cursor and cats rebuilt from thousands of dots (`components/CatPixels.tsx`). Near the pointer, patches of dots fly together into outlined pixel cats (sprites in `components/catSprites.ts`).

## Style tester

The button at the bottom left switches headline style (dot matrix, editorial, futuristic, grotesk), pixel cat behaviour (in place, scatter, drift) and colour (coats, ice blue, real), with sliders for pixels per cat (`cluster`, 20 to 40 per side) and cursor reach (`reach`, in px). Choices are remembered per device; a link such as `?type=serif&cats=drift&colour=real` shares one.

Screenshots live in `public/work/`. Students' names are blurred in the TLEvision image; the Nether image is a drawing of the pipeline's own output.

## Notes

Rate each from 1 to 5.

| Date | Who | Version | First impression | Readability | Phone | Comments |
|---|---|---|---|---|---|---|
| | | | | | | |

## To finish

- Pick a winner: set it in `app/page.tsx`, delete the other versions and the switcher.
- Check smoothness on a real laptop and phone.

## Credits

Photos by AdinaVoicu (`tabby.jpg`) and Aquinassixthway (`siamese.jpg`), both CC0 from Wikimedia Commons.

## Rainbow cat
The hero photo is a cat lit by rainbow stage lights (`public/cats/rainbow.jpg`, supplied by the site owner). It keeps its own colours at rest (`native` prop on `CatPixels`); the pixel-cat colour switch still applies to the cats that form near the cursor. The navy and ice-blue palette was left as is, since the photo's blues and violets already sit in it.

## Pixel cats
Sprites are from the CC0 "Pet Cats Pack" by LuizMelo (https://luizmelo.itch.io/pet-cat-pack), stored in `public/cats/pets/` with its licence file. `components/catSprites.ts` crops one frame per cat and pose, adds a 1px outline and pads them onto a shared 24 x 24 grid.
