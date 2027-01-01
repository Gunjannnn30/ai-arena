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

  // 1. Landing Page (with 3D Connect Four preview + real benchmark highlights)
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2400);
  await page.screenshot({ path: path.join(OUT, "landing-desktop.png"), fullPage: false });

  // 2. Connect Four (3D board)
  await page.goto(`${BASE}/connect-four`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(OUT, "connect-four-3d.png"), fullPage: false });

  // 3. Connect Four (2D + move + Explain Agent decision telemetry)
  await page.getByRole("button", { name: /^2D$/ }).click();
  const col4 = page.getByRole("button", { name: "Drop piece in column 4" });
  await col4.waitFor({ state: "visible", timeout: 10000 });
  await col4.click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT, "connect-four-explain.png"), fullPage: false });

  // 4. GridWorld (2D + Compare All)
  await page.goto(`${BASE}/gridworld`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Compare All/i }).click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT, "gridworld-compare.png"), fullPage: false });

  // 5. GridWorld Isometric 3D
  await page.getByRole("button", { name: /3D Iso/i }).click();
  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(OUT, "gridworld-3d.png"), fullPage: false });

  // 6. Benchmark Lab
  await page.goto(`${BASE}/benchmarks`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT, "benchmark-lab.png"), fullPage: false });

  // 7. Analytics (Learning curve + Held-out table)
  await page.goto(`${BASE}/analytics`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT, "analytics-learning-curve.png"), fullPage: false });

  // 8. Mobile Layout (375x812)
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT, "mobile-landing.png"), fullPage: false });

  await browser.close();
  console.log("Captured 8 real screenshots to", OUT);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
