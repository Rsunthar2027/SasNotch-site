# SasNotch website

The one-page site for [SasNotch](https://github.com/Rsunthar2027/SasNotch), live at https://sasnotch.vercel.app.

Plain HTML, CSS and JavaScript. No framework, no dependencies, no cookies. One small script generates the update notes. Visits are counted with [Vercel Web Analytics](https://vercel.com/docs/analytics), which is cookie-free and doesn't store personal data. The numbers are in the Vercel dashboard under the project's Analytics tab.

## Editing

Everything the site serves is in `public/`:

| File | What it holds |
|---|---|
| `index.html` | The page text and the inline SVG art |
| `css/site.css` | Colours (the tokens at the top), type and layout |
| `css/island.css` | The island, drawn from SasNotch 1.2.0. The hero demo, the videos and the share image all use it |
| `js/main.js` | Mac detection, Copy link, menu, video chapters and tour modal, the island demo and its dock, the file drop, the menu bar clock |
| `js/motion.js` | The motion layer: the scrolling feature tour, the glass and wallpaper switches, the headline, pointer depth, dock magnification, the statement light-up and the tool ticker. Everything rests under reduced motion |
| `img/` | Pine ridges, paper grain, the three help illustrations |
| `videos/` | The tour, what's-new, install and getting-around videos with their posters |
| `fonts/` | Caprasimo, Instrument Sans and Nunito (Nunito is used only by the video scenes and share image), self-hosted |
| `updates/index.html`, `updates.xml` | The update notes page and Atom feed. Both are generated; see below |

To preview, run this from the repo folder and open http://localhost:4173:

```sh
python3 -m http.server 4173 --directory public
```

To see what iPhone, Windows or Android visitors get, add `?device=iphone` (or `ipad`, `android`, `windows`, `linux`, `chromebook`) to the URL. `?device=mac` forces the Mac view.

The three pictures in the "can't verify the app?" box, `public/img/help-1.svg` to `help-3.svg`, are placeholders. Swap in real screenshots whenever you like. Keep the 320×200 shape, or change the `width` and `height` on their `<img>` tags.

The videos live in `public/videos/` next to their poster images. Three of them (`promo`, `whats-new`, `getting-around`) are rendered from HTML: `tools/video/studio.html` clones the island straight out of `public/index.html`, so the videos always show the same island as the page. To change one, edit its timeline in `tools/video/studio.js`, then render it:

```sh
cd tools/video && npm install          # once: puppeteer-core, which drives your installed Chrome
npx http-server@14.1.1 ../.. -p 8090 -c-1 &   # serve the repo root
node render.mjs promo --stills 5,12,20 --out /tmp/stills          # check a few frames first
node render.mjs promo --out /tmp/out --audio soundtrack.m4a       # then the whole thing
```

`render.mjs` writes 1920×1080 H.264 at 30 fps. Copy the result into `public/videos/` and make a poster with `swift tools/videos.swift poster public/videos/promo.mp4 5 public/videos/promo.jpg`. The install video was made outside this repo; re-encode a replacement with `swift tools/videos.swift encode IN.mp4 public/videos/install.mp4 9.5`.

Chapter buttons are plain `<button class="chapter" data-video="install" data-t="17">` tags in `index.html`, and any link written as `#install-0:17` (or `#promo-…`, `#new-…`, `#learn-…`) jumps to that moment and plays. If a video's length or content changes, update its "In this video" text and the `VideoObject` entries at the top of `index.html` too.

The share image (`og.png`) and the PNG icons come from `tools/og.html` and `tools/icons.html`. After changing either, run `./tools/make-images.sh` (it needs Google Chrome).

The site's address appears in `index.html` (canonical and social tags), `robots.txt`, `sitemap.xml`, `js/main.js` and `tools/build-site.mjs`. Update all five if the domain changes.

## Update notes

Edit `data/releases.json`, newest first, then run `node tools/build-site.mjs` and commit the result. It writes `public/updates/index.html`, `public/updates.xml` and the "Latest update" card between the markers in `public/index.html`, and it copies the header and footer on `/updates` from `index.html`. Vercel runs the same command on every deploy.

The script also reads the published GitHub releases. A release missing from the JSON gets added from its `### Added/Changed/Fixed/Removed` notes, and an entry with `"date": null` takes its date from GitHub once it's out. These additions aren't saved to the JSON, so add new versions there too: if GitHub can't be reached, the script builds from the JSON alone and still exits 0.

## Deploying

Pushes to `main` go live once the Vercel project is connected to this repo (Vercel → sasnotch → Settings → Git). Until then, deploy by creating a production deployment of `main` from Vercel. `vercel.json` serves `public/` as a static site and sets the security and cache headers.

## License

GPL-3.0-or-later, the same as SasNotch, whose sasquatch artwork the site reuses. The fonts are under the SIL Open Font License; their license files are in `public/fonts`.
