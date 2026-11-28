import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.25 });
const errors = [];
const badResponses = [];
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("pageerror", (error) => errors.push(error.message));
page.on("response", (response) => { if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`); });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => window.__GAME_READY__ === true, null, { timeout: 60000 });
await page.getByRole("button", { name: /开始新一届任期/ }).click();
await page.getByRole("button", { name: /^中国 CHINA/ }).click();
const closePanel = page.getByRole("button", { name: "关闭集团数据" });
if (await closePanel.isVisible()) await closePanel.click();
const samples = [];
for (let index = 0; index < 4; index++) {
  await page.waitForTimeout(index === 0 ? 3000 : 5000);
  const metrics = await page.evaluate(() => {
    const performance = window.__gameDebug?.()?.performance;
    return {
      spin: performance?.earthSpinAngle,
      fps: performance?.fps,
      cloudOpacity: performance?.detailedAtmosphere?.cloudOpacity,
      workerResults: performance?.detailedAtmosphere?.weatherData?.weatherWorkerResults,
      transportSeconds: performance?.detailedAtmosphere?.weatherData?.highResolutionTransport?.integratedSeconds,
      positionReset: performance?.detailedAtmosphere?.weatherData?.positionReset,
    };
  });
  samples.push(metrics);
  await page.screenshot({ path: path.join(root, `_rotation-${index}.png`) });
}
console.log(JSON.stringify({ samples, errors, badResponses }, null, 2));
await browser.close();
if (errors.length || badResponses.length || samples.some((sample) => !sample.spin || !sample.workerResults)) process.exitCode = 1;
