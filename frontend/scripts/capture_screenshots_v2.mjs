import { chromium } from "@playwright/test";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, "../../docs/screenshots");
const BASE = process.env.SCREENSHOT_BASE_URL || "http://127.0.0.1:3000";

async function run() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  // 1. Game Arena Gallery (4 games)
  await page.goto(`${BASE}/arena`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, "arena-gallery-v2.png"), fullPage: false });

  // 2. Othello 3D Board
  await page.goto(`${BASE}/othello`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2400);
  await page.screenshot({ path: path.join(OUT, "othello-3d.png"), fullPage: false });

  // 3. Othello 2D + MCTS Explain Agent
  await page.getByRole("button", { name: /^2D$/ }).click();
  const legal = page.locator('[role="gridcell"]:not([disabled])').first();
  await legal.waitFor({ state: "visible", timeout: 10000 });
  await legal.click();
  await page.waitForTimeout(2800);
  await page.screenshot({ path: path.join(OUT, "othello-mcts-explain.png"), fullPage: false });

  // 4. 2048 Studio + Expectimax Telemetry (step a few times to populate tiles!)
  await page.goto(`${BASE}/2048`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  for (let i = 0; i < 6; i++) {
    await page.getByRole("button", { name: /^Step$/i }).click();
    await page.waitForTimeout(650);
  }
  await page.screenshot({ path: path.join(OUT, "game2048-expectimax.png"), fullPage: false });

  // 5. Mobile Othello & Arena Gallery
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${BASE}/arena`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, "mobile-arena-v2.png"), fullPage: false });

  await browser.close();
  console.log("Captured 5 v2 screenshots to", OUT);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
