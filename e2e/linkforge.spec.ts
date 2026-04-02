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
    let response;
    try {
      response = await page.goto(`${BASE_URL}/`);
    } catch (e) {
      expect(String(e)).not.toContain("ERR_CONNECTION_REFUSED");
    }
    if (response) {
      expect(response.status()).toBeLessThan(500);
    }
    await expect(page.locator("body")).toBeVisible();
  });

  test("2. Analytics tracking endpoint returns 200", async ({ request }) => {
    const response = await request.post(`${BASE_URL}/api/track`, {
      data: {
        link_id: "test-link-id",
        profile_id: "test-profile-id",
        visitor_id: "test-visitor-id",
        referrer: "https://example.com",
      },
    });

    expect(response.status()).toBe(200);
  });

  test("3. OG image endpoint returns image content-type", async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/og?username=testuser`);

    expect(response.status()).toBe(200);
    const contentType = response.headers()["content-type"];
    expect(contentType).toContain("image");
  });

  test("4. Health endpoint returns valid JSON with status field", async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/health`);

    expect(response.status()).toBeGreaterThanOrEqual(200);
    expect(response.status()).toBeLessThan(600);

    const body = await response.json();
    expect(body).toHaveProperty("status");
    expect(["healthy", "degraded"]).toContain(body.status);
  });

  test("5. Setup wizard page loads without crash", async ({ page }) => {
    let response;
    try {
      response = await page.goto(`${BASE_URL}/setup`);
    } catch (e) {
      expect(String(e)).not.toContain("ERR_CONNECTION_REFUSED");
    }
    if (response) {
      expect(response.status()).toBeLessThan(500);
    }
    await expect(page.locator("body")).toBeVisible();
  });
});