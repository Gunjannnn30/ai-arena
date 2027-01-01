import { chromium } from "@playwright/test";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, "../../docs/screenshots");
const BASE = "https://ai-arena-web-one.vercel.app";

async function run() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  // Live Landing Page
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2400);
  await page.screenshot({ path: path.join(OUT, "landing-desktop.png"), fullPage: false });

  // Live Arena Gallery
  await page.goto(`${BASE}/arena`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(OUT, "arena-gallery-v2.png"), fullPage: false });

  // Live Agent Lab (18 agents across 4 games)
  await page.goto(`${BASE}/agents`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, "agent-lab.png"), fullPage: false });

  // Live Benchmark Lab v2 (Othello or Connect Four)
  await page.goto(`${BASE}/benchmarks`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT, "benchmark-lab.png"), fullPage: false });

  // Live Mobile Arena Gallery (confirm fixed header badge breakpoint!)
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${BASE}/arena`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(OUT, "mobile-arena-v2.png"), fullPage: false });

  await browser.close();
  console.log("Captured fresh live screenshots from", BASE);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
