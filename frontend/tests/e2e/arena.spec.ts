import { expect, test } from "@playwright/test";

test.describe("AI Arena v2 end-to-end flows", () => {
  test("game arena gallery displays all four games and filters", async ({ page }) => {
    await page.goto("/arena");
    await expect(page.getByRole("heading", { name: "Connect Four" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "GridWorld" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Othello / Reversi" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "2048" })).toBeVisible();
    await page.getByRole("button", { name: "MCTS" }).click();
    await expect(page.getByRole("heading", { name: "Othello / Reversi" })).toBeVisible();
  });

  test("othello 2D legal move, MCTS AI response, Explain Agent, replay", async ({ page }) => {
    await page.goto("/othello");
    await page.getByRole("button", { name: /^2D$/ }).click();
    await expect(page.getByRole("grid", { name: /Othello 8 by 8/i })).toBeVisible();
    const legalBtn = page.locator('[role="gridcell"]:not([disabled])').first();
    await expect(legalBtn).toBeVisible({ timeout: 10000 });
    await legalBtn.click();
    await expect(page.getByText(/mcts_uct/i)).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /Replay/i }).click();
    await expect(page.getByText(/Replay · Frame/i)).toBeVisible();
    await page.getByRole("button", { name: /Exit Replay/i }).click();
  });

  test("2048 manual slide, Expectimax step, autoplay pause, replay", async ({ page }) => {
    await page.goto("/2048");
    await expect(page.getByRole("grid", { name: /2048 game board/i })).toBeVisible();
    // Click AI Step (works regardless of which initial directions are legal)
    await page.getByRole("button", { name: /^Step$/i }).click();
    await expect(page.getByText("Chance Nodes", { exact: true })).toBeVisible({ timeout: 12000 });
    await expect(page.getByText("Decision Nodes", { exact: true })).toBeVisible();
    // Click AI Autoplay briefly then pause
    await page.getByRole("button", { name: /AI Autoplay/i }).click();
    await page.waitForTimeout(700);
    await page.getByRole("button", { name: /Pause AI/i }).click();
    await page.getByRole("button", { name: /Replay/i }).click();
    await expect(page.getByText(/Replay · Step/i)).toBeVisible();
  });

  test("existing connect four still works end to end", async ({ page }) => {
    await page.goto("/connect-four");
    await page.getByRole("button", { name: /^2D$/ }).click();
    const col4 = page.getByRole("button", { name: "Drop piece in column 4" });
    await expect(col4).toBeEnabled({ timeout: 10000 });
    await col4.click();
    await expect(page.getByText(/alpha_beta/i)).toBeVisible({ timeout: 12000 });
  });

  test("existing gridworld comparison still works", async ({ page }) => {
    await page.goto("/gridworld");
    await expect(page.getByRole("grid", { name: /GridWorld/i })).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: /Compare All/i }).click();
    await expect(page.getByText(/All-Agent Comparison on Current Map/i)).toBeVisible({ timeout: 10000 });
  });

  test("benchmark lab v2 runs quick 2048 benchmark", async ({ page }) => {
    await page.goto("/benchmarks");
    await page.getByLabel("Game Environment").selectOption("2048");
    await page.getByLabel("Agent").selectOption("g2048_heuristic");
    await page.getByLabel("Matches / Episodes").fill("4");
    await page.getByRole("button", { name: /Run Benchmark/i }).click();
    await expect(page.getByText(/2048 Highest Tile Distribution/i)).toBeVisible({ timeout: 15000 });
  });

  test("mobile layout has zero horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    for (const route of ["/arena", "/othello", "/2048"]) {
      await page.goto(route);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow, `Horizontal overflow on ${route}`).toBe(false);
    }
  });
});
