import { expect, test } from "@playwright/test";

test.describe("AI Arena end-to-end flows", () => {
  test("landing page renders and navigates to Connect Four", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Explore how AI agents think and play/i })).toBeVisible();
    await page.getByRole("link", { name: /Launch Arena/i }).first().click();
    await expect(page).toHaveURL(/\/connect-four/);
  });

  test("connect four 2D fallback, human move, AI decision details, replay", async ({ page }) => {
    await page.goto("/connect-four");
    await page.getByRole("button", { name: /^2D$/ }).click();
    await expect(page.getByRole("grid", { name: /Connect Four board/i })).toBeVisible();

    // Wait for game creation and play column 4 (index 3)
    const col4 = page.getByRole("button", { name: "Drop piece in column 4" });
    await expect(col4).toBeEnabled({ timeout: 10000 });
    await col4.click();

    // Wait for AI reply & Explain Agent decision telemetry
    await expect(page.getByText(/Nodes Expanded/i)).toBeVisible({ timeout: 12000 });
    await expect(page.getByText(/alpha_beta/i)).toBeVisible();

    // Open replay and exit
    await page.getByRole("button", { name: /Replay/i }).click();
    await expect(page.getByText(/Replay · Frame/i)).toBeVisible();
    await page.getByRole("button", { name: /Exit Replay/i }).click();
  });

  test("gridworld runs agent comparison", async ({ page }) => {
    await page.goto("/gridworld");
    await expect(page.getByRole("grid", { name: /GridWorld/i })).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: /Compare All/i }).click();
    await expect(page.getByText(/All-Agent Comparison on Current Map/i)).toBeVisible({ timeout: 10000 });
  });

  test("benchmark lab launches and completes quick benchmark", async ({ page }) => {
    await page.goto("/benchmarks");
    await expect(page.getByRole("heading", { name: /Benchmark Experiment Lab/i })).toBeVisible();
    await page.getByLabel("Experiment Name").fill("E2E Heuristic vs Random");
    await page.getByLabel("Agent A").selectOption("c4_heuristic");
    await page.getByLabel("Agent B").selectOption("c4_random");
    await page.getByLabel("Matches / Episodes").fill("6");
    await page.getByRole("button", { name: /Run Benchmark/i }).click();
    await expect(page.getByText(/Win Rate \(95% Wilson CI\)/i)).toBeVisible({ timeout: 15000 });
  });

  test("mobile layout has zero horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);
  });
});
