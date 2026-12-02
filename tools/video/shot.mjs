// Screenshot a page with the installed Chrome: node shot.mjs URL OUT [width] [height] [scale] [js-to-run-first]
import puppeteer from "puppeteer-core";
const [url, out, w = "1440", h = "900", scale = "2", script = ""] = process.argv.slice(2);
const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--hide-scrollbars", "--force-color-profile=srgb"],
});
const page = await browser.newPage();
page.on("console", (m) => { if (m.type() === "error") console.error("console:", m.text()); });
page.on("pageerror", (e) => console.error("pageerror:", e.message));
await page.setViewport({ width: +w, height: +h, deviceScaleFactor: +scale });
await page.goto(url, { waitUntil: "networkidle0" });
if (script) await page.evaluate(script);
await new Promise((r) => setTimeout(r, 900));
await page.screenshot({ path: out, fullPage: !!process.env.FULL });
await browser.close();
