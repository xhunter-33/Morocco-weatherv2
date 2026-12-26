import { chromium } from "playwright";

const liveUrl = "https://xhunter-33.github.io/Morocco-weatherv2/";
const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=swiftshader", "--enable-webgl"],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  permissions: ["geolocation"],
  geolocation: { latitude: 33.25, longitude: -8.5 },
});
const page = await context.newPage();
const pageErrors = [];
const tileResponses = [];
page.on("pageerror", error => pageErrors.push(error.message));
page.on("response", response => {
  if (response.url().includes("server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map")) {
    tileResponses.push({ status: response.status(), url: response.url() });
  }
});

try {
  const response = await page.goto(liveUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (!response?.ok()) throw new Error(`Live website returned HTTP ${response?.status() ?? "no response"}`);

  await page.getByText("MOROCCO", { exact: false }).first().waitFor({ timeout: 20000 });
  await page.locator(".maplibregl-canvas").waitFor({ timeout: 20000 });
  console.log("PASS live site loads and MapLibre canvas initializes");

  await page.getByRole("heading", { name: "Your location", exact: true }).waitFor({ timeout: 15000 });
  console.log("PASS browser geolocation selects device coordinates");

  await page.getByRole("button", { name: "Choose forecast city" }).click();
  await page.getByRole("textbox", { name: "Search forecast cities" }).fill("Imlil");
  await page.getByRole("button", { name: "Imlil" }).click();
  await page.getByRole("heading", { name: "Imlil", exact: true }).waitFor({ timeout: 10000 });
  console.log("PASS city picker search and location selection");

  await page.getByRole("button", { name: "Toggle menu" }).click();
  await page.getByRole("button", { name: /Rain/ }).first().click();
  await page.getByText("RAIN", { exact: true }).waitFor({ timeout: 10000 });
  console.log("PASS mobile menu and weather measurement selector");

  await page.getByRole("button", { name: "Settings" }).click();
  const settings = page.getByRole("dialog", { name: "Weather settings" });
  await settings.waitFor({ timeout: 10000 });
  const selects = settings.getByRole("combobox");
  await selects.nth(1).click();
  await page.getByRole("option", { name: /Fahrenheit/ }).click();
  await settings.getByRole("button", { name: "Reset all preferences" }).click();
  await settings.getByRole("button", { name: "Close" }).click();
  console.log("PASS settings dialog, unit selection and reset");

  await page.getByRole("button", { name: "Help and guide" }).click();
  await page.getByRole("dialog", { name: "Help and guide" }).waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "Close" }).click();
  console.log("PASS help dialog opens and closes");

  const timelineThumb = page.locator("[class*=\"timeSlider\"] [role=\"slider\"]").first();
  await timelineThumb.waitFor({ timeout: 10000 });
  await timelineThumb.press("ArrowRight");
  console.log("PASS forecast timeline control renders and accepts keyboard input");

  await page.waitForFunction(() => document.body.innerText.includes("LIVE FORECAST"), null, { timeout: 45000 });
  console.log("PASS point forecast reaches the live UI");

  await page.waitForTimeout(2500);
  const successfulTiles = tileResponses.filter(item => item.status >= 200 && item.status < 300);
  if (successfulTiles.length === 0) {
    throw new Error(`No successful Esri basemap tile response observed; tile responses: ${JSON.stringify(tileResponses.slice(0, 5))}`);
  }
  console.log(`PASS Esri basemap tiles loaded (${successfulTiles.length} successful responses)`);

  if (pageErrors.length) throw new Error(`Browser runtime errors: ${pageErrors.join(" | ")}`);
  console.log("PASS no uncaught browser runtime errors");
} finally {
  await browser.close();
}
