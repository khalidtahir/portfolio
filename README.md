# Khalid Tahir — Portfolio

Personal portfolio of Khalid Tahir, software engineer.

**Live site:** https://khalidtahir.com

## Stack

- Next.js 15 (App Router), React 19, TypeScript
- three.js for the live 3D scene, with a lightweight renderer for devices that cannot run it
- Deployed on Vercel

## Project structure

```text
app/
├── (world)/        # The water scene and its addresses (/, /chotime, /wats-next, ...)
├── (pages)/        # Experience, projects and case studies, about, résumé, contact, shore
├── layout.tsx      # Shell and site metadata
└── sitemap.ts, robots.ts
components/         # Scene page elements, shared page layout, demonstrations
lib/
├── controller.ts   # The one timeline every move runs on
├── scene.ts        # Places, camera, structures and the renderer contract
├── enhanced.ts     # Live 3D renderer
├── light.ts        # Lightweight renderer (pre-rendered pictures and loops)
└── content.ts      # Words, from content/site.json
content/site.json   # Text shown on the site
public/             # Fonts (SIL OFL 1.1, licences beside the files), photos, screens, scene pictures
```

`?render=light` forces the lightweight renderer.

## Updating content

- Edit `content/site.json` for experience, education, projects and page titles. Section headings on the scene are in `lib/content.ts`.
- To update the résumé, replace `public/Khalid_Tahir_Resume.pdf` (keep the filename so links keep working).

## Scripts

```bash
npm run dev        # local dev server
npm run typecheck  # tsc --noEmit
npm run lint
npm run build      # production build
```
