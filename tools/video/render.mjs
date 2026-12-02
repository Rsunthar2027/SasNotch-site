// Renders a video from studio.html, frame by frame, with the installed Chrome and ffmpeg.
//   Serve the repo root first:  npx http-server@14.1.1 . -p 8090 -c-1
//   node render.mjs promo|whats-new|learn [--stills 1,4.5,9] [--out DIR] [--audio FILE]
// Writes DIR/NAME.mp4 (H.264, 1920x1080, 30 fps, faststart) and DIR/NAME.jpg (poster),
// or just DIR/NAME-<t>.jpg stills with --stills.
import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";

const args = process.argv.slice(2);
const name = args[0];
const opt = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : null; };
const out = opt("--out") || ".";
const stills = opt("--stills");
const audio = opt("--audio");
const FPS = 30;
const BASE = process.env.STUDIO || "http://localhost:8090";

await mkdir(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--hide-scrollbars", "--force-color-profile=srgb", "--font-render-hinting=none"],
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.error("pageerror:", e.message));
page.on("console", (m) => { if (m.type() === "error") console.error("console:", m.text()); });
await page.setViewport({ width: 1372, height: 772, deviceScaleFactor: 1.4 });
await page.goto(`${BASE}/tools/video/studio.html?video=${name}`, { waitUntil: "networkidle0" });
await page.evaluate(() => window.ready);
const duration = await page.evaluate(() => window.duration);
const shoot = async (t, type = "jpeg") => {
  await page.evaluate((x) => window.render(x), t);
  return page.screenshot({ type, quality: type === "jpeg" ? 95 : undefined, clip: { x: 0, y: 0, width: 1372, height: 772 } });
};

const run = (cmd, argv, input) => new Promise((resolve, reject) => {
  const p = spawn(cmd, argv, { stdio: [input ? "pipe" : "ignore", "inherit", "inherit"] });
  p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`))));
  if (input) input(p.stdin);
});

if (stills) {
  for (const t of stills.split(",").map(Number)) {
    await run("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-i", "-", "-vf", "scale=1920:1080", `${out}/${name}-${t}.jpg`], async (stdin) => {
      stdin.end(await shoot(t));
    });
  }
  await browser.close();
  process.exit(0);
}

// Frames go straight into ffmpeg. The audio, if any, is trimmed to length and faded out.
const frames = Math.round(duration * FPS);
const ff = ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-"];
if (audio) ff.push("-i", audio);
ff.push("-vf", "scale=1920:1080:flags=lanczos,format=yuv420p",
  "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-profile:v", "high", "-tune", "animation",
  "-r", String(FPS), "-g", String(FPS * 2), "-movflags", "+faststart");
if (audio) {
  ff.push("-map", "0:v", "-map", "1:a", "-af", `atrim=0:${duration},afade=t=in:d=0.4,afade=t=out:st=${duration - 2.5}:d=2.5`,
    "-c:a", "aac", "-b:a", "96k", "-shortest");
}
ff.push(`${out}/${name}.mp4`);
const started = Date.now();
await run("ffmpeg", ff, async (stdin) => {
  for (let i = 0; i < frames; i++) {
    const buf = await shoot(i / FPS);
    if (!stdin.write(buf)) await new Promise((r) => stdin.once("drain", r));
    if (i % 150 === 0) console.log(`${name}: frame ${i}/${frames} (${((Date.now() - started) / 1000).toFixed(0)}s)`);
  }
  stdin.end();
});
await browser.close();
console.log(`${name}: done in ${((Date.now() - started) / 1000).toFixed(0)}s`);
