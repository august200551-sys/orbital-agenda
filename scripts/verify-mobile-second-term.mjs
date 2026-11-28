import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, mkdirSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const DIST = resolve(ROOT, "dist");
if (!existsSync(join(DIST, "index.html"))) throw new Error("Run npm run build first");
const SHOTS = join(ROOT, "verification-shots");
mkdirSync(SHOTS, { recursive: true });
const SAVE_KEY = "game.orbital-mandate-save-v3";
const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".gz": "application/gzip",
  ".wasm": "application/wasm", ".webmanifest": "application/manifest+json",
};

const server = createServer(async (req, res) => {
  try {
    const raw = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    let pathname;
    try { pathname = decodeURIComponent(raw); } catch { pathname = raw; }
    const file = resolve(DIST, "." + pathname);
    if (file !== DIST && !file.startsWith(DIST + sep)) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
const base = `http://127.0.0.1:${server.address().port}/`;

function watch(page, label) {
  const errors = [];
  const failedRequests = [];
  const requests = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("request", (request) => requests.push(request.url()));
  page.on("response", (response) => {
    if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`);
  });
  return { label, errors, failedRequests, requests };
}

const state = (page) => page.evaluate(() => window.__gameDebug?.().state);
const performanceState = (page) => page.evaluate(() => window.__gameDebug?.().performance);

async function openGame(page) {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__GAME_READY__ === true, null, { timeout: 15000 });
}

async function continueSaved(page) {
  await page.getByRole("button", { name: "继续上次任期", exact: true }).click();
  await page.waitForFunction(() => window.__gameDebug?.().state.phase === "playing");
}

async function touchDrag(context, page, start, end) {
  const session = await context.newCDPSession(page);
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: start.x, y: start.y, id: 1 }] });
  for (let step = 1; step <= 10; step++) {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: start.x + (end.x - start.x) * step / 10, y: start.y + (end.y - start.y) * step / 10, id: 1 }],
    });
  }
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await session.detach();
}

async function touchPinch(context, page, center) {
  const session = await context.newCDPSession(page);
  const points = (distance) => [
    { x: center.x - distance / 2, y: center.y, id: 1 },
    { x: center.x + distance / 2, y: center.y, id: 2 },
  ];
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(60) });
  for (let step = 1; step <= 10; step++) {
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(60 + step * 10) });
  }
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await session.detach();
}

async function testMobile(browser) {
  const context = await browser.newContext({
    viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  });
  const page = await context.newPage();
  const observed = watch(page, "mobile");
  await openGame(page);
  assert.equal(await page.evaluate(() => matchMedia("(pointer: coarse)").matches), true, "coarse pointer not enabled");

  const gesturePoint = await page.evaluate(() => {
    const canvas = document.querySelector("#game-canvas");
    for (let y = 250; y <= 650; y += 50) {
      for (let x = 110; x <= 300; x += 38) {
        const points = [[x, y], [x + 70, y], [x - 80, y], [x + 80, y]];
        if (points.every(([px, py]) => document.elementFromPoint(px, py) === canvas)) return { x, y };
      }
    }
    return null;
  });
  assert.ok(gesturePoint, "no uncovered canvas area for touch gestures");
  const beforeDrag = await performanceState(page);
  await touchDrag(context, page, gesturePoint, { x: gesturePoint.x + 70, y: gesturePoint.y + 12 });
  await page.waitForTimeout(500);
  const afterDrag = await performanceState(page);
  assert.ok(
    Math.abs(afterDrag.cameraAzimuth - beforeDrag.cameraAzimuth) > 0.005
      || Math.abs(afterDrag.cameraPolar - beforeDrag.cameraPolar) > 0.005,
    "one-finger drag did not rotate the camera",
  );
  const beforePinch = afterDrag.cameraOrbitDistance;
  await touchPinch(context, page, gesturePoint);
  await page.waitForTimeout(500);
  const afterPinch = (await performanceState(page)).cameraOrbitDistance;
  assert.ok(Math.abs(afterPinch - beforePinch) > 0.05, `pinch did not zoom: ${beforePinch} -> ${afterPinch}`);

  await page.getByRole("button", { name: /开始新一届任期/ }).tap();
  await page.locator(".bloc-choice").filter({ hasText: "中国" }).tap();
  await page.waitForFunction(() => window.__gameDebug?.().state.controlledBloc === "china");
  await page.waitForFunction(() => window.__gameDebug?.().performance.countryVectorReady === true);
  const closePanel = page.getByRole("button", { name: "关闭集团数据", exact: true });
  if (await closePanel.isVisible()) await closePanel.tap();
  await page.getByRole("button", { name: "暂停", exact: true }).tap();
  await page.waitForFunction(() => window.__gameDebug?.().state.phase === "paused");
  await page.getByRole("button", { name: /继续任期/ }).tap();
  await page.waitForFunction(() => window.__gameDebug?.().state.phase === "playing");
  await page.locator(".left-panel .project-item").filter({ hasText: "海洋探索" }).tap();
  assert.equal((await state(page)).selectedProject, "ocean");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, "horizontal overflow");
  await page.screenshot({ path: join(SHOTS, "mobile-touch.png") });

  const requiredMobileAssets = [
    "/textures/earth-nasa-sentinel-2026-natural-mobile-4k.jpg",
    "/textures/earth-land-mask-4k.png",
    "/textures/milky-way-j2000.jpg",
  ];
  for (const asset of requiredMobileAssets) {
    assert.ok(observed.requests.some((url) => new URL(url).pathname === asset), `missing mobile asset: ${asset}`);
  }
  const forbiddenDesktopAssets = [
    "/textures/earth-nasa-sentinel-2026-natural-8k.jpg",
    "/textures/earth-land-mask.png",
    "/textures/milky-way-j2000-8k.jpg",
  ];
  for (const asset of forbiddenDesktopAssets) {
    assert.equal(observed.requests.some((url) => new URL(url).pathname === asset), false, `desktop asset loaded on mobile: ${asset}`);
  }
  assert.deepEqual(observed.errors, [], "mobile console errors");
  assert.deepEqual(observed.failedRequests, [], "mobile failed requests");
  await context.close();
  return { drag: { before: beforeDrag.cameraAzimuth, after: afterDrag.cameraAzimuth }, pinch: { before: beforePinch, after: afterPinch } };
}

async function seedFirstTermVictory(page) {
  await page.getByRole("button", { name: /开始新一届任期/ }).click();
  await page.locator(".bloc-choice").filter({ hasText: "中国" }).click();
  await page.waitForFunction(() => window.__gameDebug?.().state.controlledBloc === "china");
  await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key));
    const projects = { ai: 3, ocean: 3, spacex: 3, lagrange: 3, farside: 3, crew: 3 };
    const inherited = {
      projects, turn: 8, currentEvent: "ai_ethics", treasury: 500, research: 300,
      approval: 90, debt: 40, actions: 2, maxActions: 2, phase: "playing",
    };
    Object.assign(saved, inherited);
    Object.assign(saved.blocs.china, inherited);
    localStorage.setItem(key, JSON.stringify(saved));
  }, SAVE_KEY);
  await page.reload({ waitUntil: "networkidle" });
  await continueSaved(page);
  await page.locator(".event-modal .event-choices button").first().click();
  await page.waitForFunction(() => window.__gameDebug?.().state.phase === "victory");
  await page.getByRole("button", { name: /开启第二任期/ }).click();
  await page.waitForFunction(() => window.__gameDebug?.().state.term === 2 && window.__gameDebug?.().state.phase === "playing");
  const current = await state(page);
  assert.equal(current.second.year, 2019);
  assert.equal(current.controlledBloc, "china");
  assert.equal(current.actions, 3);
  assert.equal(current.maxActions, 3);
  assert.equal(current.switchUsed, true);
  assert.equal((await performanceState(page)).detailedEarthEnabled, true);
}

async function advance(page) {
  const before = (await state(page)).second.settlements;
  await page.locator(".advance-button").evaluate((button) => button.click());
  await page.waitForFunction(
    (value) => window.__gameDebug?.().state.second.settlements === value + 1,
    before,
    { polling: 10, timeout: 15000 },
  );
  const current = await state(page);
  if (current.second.settlements % 10 === 0) console.log("YEAR REACHED", current.second.year, current.second.settlements);
}

async function advanceTo(page, year) {
  console.log("ADVANCE TO", year);
  while ((await state(page)).second.year < year) {
    assert.equal((await state(page)).phase, "playing", `game ended before ${year}`);
    await advance(page);
  }
  assert.equal((await state(page)).second.year, year);
}

async function resolvePending(page) {
  while ((await state(page)).second.pendingEvents.length) {
    const before = await state(page);
    const id = before.second.pendingEvents[0];
    if (id === "nvidia_dispute_2027") {
      await page.locator(".second-event-modal .event-choices button").filter({ hasText: "不接受代价" }).click();
    } else {
      await page.locator(".second-event-modal .event-choices button").first().click();
    }
    await page.waitForFunction((eventId) => window.__gameDebug?.().state.second.resolvedEvents.includes(eventId), id);
    const after = await state(page);
    if (id === "trust_jensen") {
      assert.equal(after.treasury, before.treasury - 10);
      assert.equal(after.research, before.research + 30);
      assert.equal(after.approval, before.approval + 10);
    } else if (id.startsWith("algorithm_")) {
      assert.equal(after.research, before.research + 10);
      assert.equal(after.approval, before.approval + 5);
      assert.ok(after.second.algorithmEvents.includes(id));
    } else if (id.startsWith("quantum_mechanics_")) {
      assert.equal(after.actions, before.actions, "quantum mechanics consumed administrative power");
      assert.ok(after.second.quantumMechanics.includes(id));
    } else if (id === "nvidia_dispute_2027") {
      assert.equal(after.debt, before.debt + 50);
      assert.equal(after.treasury, before.treasury);
      assert.equal(after.research, before.research);
    } else {
      assert.fail(`unexpected second-term event: ${id}`);
    }
  }
}

async function openAndCheckTsmc(page, expectedImage) {
  await page.locator(".chip-actions .secondary-button").click();
  await page.waitForSelector(".tsmc-modal");
  const image = page.locator(".tsmc-photo img");
  await image.waitFor({ state: "visible" });
  await page.waitForFunction(() => {
    const element = document.querySelector(".tsmc-photo img");
    return element instanceof HTMLImageElement && element.complete && element.naturalWidth > 0;
  });
  assert.ok((await image.getAttribute("src")).endsWith(expectedImage));
  await page.getByRole("button", { name: "关闭台积电", exact: true }).click();
  await page.waitForFunction(() => window.__gameDebug?.().state.second.tsmcOpen === false);
}

async function annualActions(page, year) {
  console.log("ANNUAL ACTIONS", year);
  const click = (locator) => locator.evaluate((button) => button.click());
  await click(page.locator(".second-project-list .project-item").filter({ hasText: "AI 发展" }));
  await click(page.getByRole("button", { name: "量子力学与量子计算机", exact: true }));
  await click(page.getByRole("button", { name: "量子计算机", exact: true }));
  await click(page.locator(".year-selector button").filter({ hasText: String(year) }));
  const actionsBefore = (await state(page)).actions;
  await click(page.locator(".quantum-panel .invest-button"));
  await page.waitForFunction(
    (value) => window.__gameDebug?.().state.second.quantumComputers.includes(value),
    year,
    { polling: 10, timeout: 15000 },
  );
  assert.equal((await state(page)).actions, actionsBefore - 1);
  assert.equal(await page.locator(".quantum-panel .invest-button").isDisabled(), true);

  await click(page.getByRole("button", { name: "芯片科技", exact: true }));
  await page.waitForFunction(() => window.__gameDebug?.().state.second.taiwanPanel === "chip", null, { polling: 10 });
  await click(page.locator(".chip-panel .chip-purchase .invest-button"));
  await page.waitForFunction(
    (value) => window.__gameDebug?.().state.second.chipPurchases.includes(value),
    year,
    { polling: 10, timeout: 15000 },
  );
  const current = await state(page);
  assert.equal(current.actions, actionsBefore - 2);
  assert.equal(await page.locator(".chip-panel .chip-purchase .invest-button").isDisabled(), true);
  if (year === 2019) {
    await page.waitForFunction(() => {
      const performance = window.__gameDebug?.()?.performance;
      return performance?.factoryModelReady && performance?.factoryVisible && performance?.taiwanFillOpacity > 0;
    }, null, { timeout: 10000 });
    await openAndCheckTsmc(page, "jensen-huang.png");
  }
  console.log("ANNUAL OK", year);
}

async function testTaiwanPanelAndSave(page) {
  await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key));
    saved.second.taiwanFocused = true;
    saved.second.taiwanPanel = "taiwan";
    saved.second.tsmcOpen = false;
    localStorage.setItem(key, JSON.stringify(saved));
  }, SAVE_KEY);
  await page.reload({ waitUntil: "networkidle" });
  await continueSaved(page);
  await page.waitForFunction(() => window.__gameDebug?.().state.second.taiwanPanel === "taiwan");
  const current = await state(page);
  assert.equal(current.second.year, 2019);
  assert.ok(current.second.quantumComputers.includes(2019));
  assert.ok(current.second.chipPurchases.includes(2019));
  await page.locator(".taiwan-facilities button").nth(1).click();
  await page.waitForSelector(".taiwan-panel .science-note");
  assert.ok((await page.locator(".taiwan-panel .science-note").textContent()).includes("EUV 极紫外光刻机"));
  await page.locator(".taiwan-facilities button").first().click();
  await page.waitForSelector(".tsmc-modal");
  await page.getByRole("button", { name: "关闭台积电", exact: true }).click();
  await page.getByRole("button", { name: "离开台湾", exact: true }).click();
  await page.waitForFunction(() => window.__gameDebug?.().state.second.taiwanPanel === null);
  await page.screenshot({ path: join(SHOTS, "second-term-2019.png") });
}

async function testSecondTerm(browser) {
  const context = await browser.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const observed = watch(page, "second-term");
  await openGame(page);
  await seedFirstTermVictory(page);
  console.log("SECOND TERM ENTERED");
  await annualActions(page, 2019);
  await testTaiwanPanelAndSave(page);
  console.log("TAIWAN AND SAVE OK");

  for (let year = 2020; year <= 2026; year++) {
    await advanceTo(page, year);
    await resolvePending(page);
    await annualActions(page, year);
    if (year === 2020) assert.ok((await state(page)).approval > 100, "approval was capped at 100");
  }
  const progress = await state(page);
  assert.equal(progress.second.quantumComputers.length, 8);
  assert.equal(progress.second.chipPurchases.length, 8);
  assert.equal(progress.second.quantumMechanics.length, 2);
  assert.equal(progress.second.algorithmEvents.length, 3);
  assert.ok((await page.locator(".second-project-list .panel-heading b").textContent()).includes("21/21"));
  await page.getByRole("button", { name: "量子力学与量子计算机", exact: true }).evaluate((button) => button.click());
  assert.ok((await page.locator(".computer-usage").textContent()).includes("8/8"));
  assert.equal(await page.locator(".computer-usage div i").count(), 8);
  await page.getByRole("button", { name: "芯片科技", exact: true }).evaluate((button) => button.click());

  await advanceTo(page, 2027);
  await resolvePending(page);
  assert.ok((await state(page)).second.resolvedEvents.includes("nvidia_dispute_2027"));
  await openAndCheckTsmc(page, "nvidia.png");
  assert.ok((await page.locator(".chip-panel").textContent()).includes("2019—2026 年的芯片采购／预订周期已结束"));
  await page.screenshot({ path: join(SHOTS, "second-term-2027.png") });

  for (let guard = 0; guard < 170 && (await state(page)).phase === "playing"; guard++) await advance(page);
  const final = await state(page);
  assert.equal(final.phase, "victory");
  assert.equal(final.second.year, 2036);
  assert.equal(final.second.settlements, 170);
  assert.ok(final.approval > 100);
  assert.ok(final.debt < 280);
  await page.screenshot({ path: join(SHOTS, "second-term-victory.png") });
  assert.deepEqual(observed.errors, [], "second-term console errors");
  assert.deepEqual(observed.failedRequests, [], "second-term failed requests");
  await context.close();
  return { year: final.second.year, settlements: final.second.settlements, approval: final.approval, debt: final.debt, progress: 21 };
}

let browser;
try {
  browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  if (process.env.SECOND_ONLY !== "1") {
    const mobile = await testMobile(browser);
    console.log("MOBILE OK", JSON.stringify(mobile));
  }
  const secondTerm = await testSecondTerm(browser);
  console.log("SECOND TERM OK", JSON.stringify(secondTerm));
  console.log("EXTENDED VERIFY OK: mobile touch assets/gestures/UI and complete second-term regression passed");
} finally {
  await browser?.close();
  server.close();
}
