import { test, expect } from "@playwright/test";

const BASE_URL = "http://localhost:3000";

test.describe("LinkForge Critical Flows", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/*", async (route) => {
      const url = route.request().url();
      if (
        url.includes("fonts.googleapis.com") ||
        url.includes("fonts.gstatic.com") ||
        url.includes("connect.facebook.net") ||
        url.includes("www.google-analytics.com") ||
        url.includes("analytics.google.com")
      ) {
        await route.fulfill({ status: 200, body: "" });
      } else {
        await route.continue();
      }
    });
  });

  test("1. Public page loads without crash", async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    expect(response).not.toBeNull();
    expect(response!.status()).toBeLessThan(500);
    await expect(page.locator("body")).toBeVisible();
  });

  test("2. Analytics tracking endpoint accepts valid events", async ({ request }) => {
    const response = await request.post(`${BASE_URL}/api/track`, {
      data: {
        event_type: "page_view",
      },
    });

    expect(response.status()).toBeLessThan(500);
  });

  test("3. OG image endpoint returns image content-type", async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/og`);

    expect(response.status()).toBe(200);
    const contentType = response.headers()["content-type"];
    expect(contentType).toContain("image");
  });

  test("4. Health endpoint returns valid JSON with status field", async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/health`);

    expect(response.status()).toBeLessThan(500);

    const body = await response.json();
    expect(body).toHaveProperty("status");
    expect(["healthy", "degraded"]).toContain(body.status);
  });

  test("5. Setup wizard page loads without crash", async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/setup`, { waitUntil: "domcontentloaded" });
    expect(response).not.toBeNull();
    expect(response!.status()).toBeLessThan(500);
    await expect(page.locator("body")).toBeVisible();
  });
});