# The kit: one company, one file

```json
{
  "name": "Acme",
  "colors": { "ink": "#14162B", "paper": "#F6F5FF", "main": "#6C4DFF", "accent": "#C9F2E3" },
  "fonts": { "display": { "family": "Acme Sans", "weight": 700, "files": [ { "path": "AcmeSans-Bold.woff2", "weight": 700 }, { "path": "AcmeSans-Regular.woff2", "weight": 400 } ] } },
  "logo": { "onDark": "acme-white.svg", "onLight": "acme-ink.svg" },
  "mark": { "box": [0, 0, 100, 100], "paths": [ { "d": "M50 4L96 92H4Z", "tone": "lit" } ] },
  "motion": { "slant": 0.36 }
}
```

Paths are relative to the kit file, and the files must sit in its folder or below. Everything goes inside the page at build time.

| Field | What to put |
|---|---|
| `colors.ink` | the darkest brand neutral. Not pure black unless the brand says so |
| `colors.paper` | the lightest one |
| `colors.main` | the colour people recognise the company by. It is the highlight on the other pages |
| `colors.accent` | a quiet second background: sand, pale blue, mint |
| `fonts.display` | the headline font. `files` for a font you have, or `"google": "Manrope:wght@400;800"` for an open one (fetched from Google Fonts when you build). `fonts.text` is optional |
| `logo` | PNG or SVG with a transparent background, one for dark pages and one for light ones |
| `mark` | the symbol as SVG paths: the dots draw it at the end. Copy `d` and the `viewBox` from the official SVG. Leave it out and you get a star |
| `motion.slant` | how the cuts lean: 0 is vertical, positive leans one way, negative the other. Take it from an angle in the logo |

The colours of words, dots and floor on each page are worked out from the four roles, by contrast.

## Where to find the values

Go in this order and write in your notes where each value came from.

1. **The official kit**: brand guidelines (PDF), design system, Figma variables, a `tokens.json` or a theme file in the company's repository.
2. **The website**, if there is no kit: the CSS custom properties, the computed font of the main heading, the colour of the main button, the SVG of the logo in the header.
3. **A picture** (slide, brochure): pick the colours, and tell the person they are approximate.

Then run `stills` with the demo story and compare it with the company's site. If it could belong to anyone, `main` or the font is wrong.

## Rights

A logo and a brand font belong to the company. Keep real kits in a private folder: the `.gitignore` here already skips `kits/private/`. The three kits in this repository are invented.
