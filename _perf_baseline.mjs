import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "msedge", headless: process.env.HEADFUL !== "1", args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const errors = [];
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("pageerror", (error) => errors.push(error.message));
await page.goto("http://127.0.0.1:4173/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => window.__GAME_READY__ === true, null, { timeout: 60000 });
await page.getByRole("button", { name: /开始新一届任期/ }).click();
await page.getByRole("button", { name: /^中国 CHINA/ }).click();
await page.waitForTimeout(15000);
const read = () => page.evaluate(() => {
  const performance = window.__gameDebug?.()?.performance;
  const canvas = document.querySelector("canvas");
  return {
    fps: performance?.fps,
    calls: performance?.calls,
    updateMs: performance?.updateMs,
    weatherMs: performance?.weatherMs,
    renderMs: performance?.renderMs,
    triangles: performance?.triangles,
    quality: performance?.quality,
    gpu: performance?.gpu,
    canvas: canvas ? { width: canvas.width, height: canvas.height, cssWidth: canvas.clientWidth, cssHeight: canvas.clientHeight } : null,
    countryVectorReady: performance?.countryVectorReady,
    countryTriangles: performance?.countryTriangles,
    activeWindParticles: performance?.detailedAtmosphere?.activeWindParticles,
  };
});
const before = await read();
await page.waitForTimeout(8000);
const after = await read();
console.log(JSON.stringify({ before, after, errors }, null, 2));
await browser.close();
