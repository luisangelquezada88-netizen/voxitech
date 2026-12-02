import { chromium } from "playwright-core";
import fs from "node:fs";

const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const base = process.env.QA_URL ?? "http://localhost:4173/voxitech/";
const outDir = "C:\\Users\\qluis\\AppData\\Local\\Temp\\opencode\\voxi-shots";
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const errors = [];
const failed = [];
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("pageerror", (err) => errors.push(err.message));
page.on("requestfailed", (req) => failed.push(`${req.url()} :: ${req.failure()?.errorText}`));

await page.goto(base, { waitUntil: "networkidle" });
await page.waitForFunction(() => document.querySelector("#stat-docs")?.textContent !== "—", null, {
  timeout: 15000,
});

const data = await page.evaluate(() => ({
  docs: document.querySelector("#stat-docs")?.textContent,
  eligible: document.querySelector("#stat-eligible")?.textContent,
  words: document.querySelector("#stat-words")?.textContent,
  mentions: document.querySelector("#stat-mentions")?.textContent,
  themes: document.querySelector("#stat-themes")?.textContent,
  nodes: document.querySelectorAll("#graph .node").length,
  edges: document.querySelectorAll("#graph .edge").length,
  cloudWords: document.querySelectorAll("#cloud text").length,
  sankeyNodes: document.querySelectorAll("#sankey .node").length,
  heatmapCells: document.querySelectorAll(".hm-cell").length,
  docRows: document.querySelectorAll(".doc-row").length,
  overflow: document.documentElement.scrollWidth - window.innerWidth,
  title: document.querySelector("h1")?.textContent,
}));

await page.screenshot({ path: `${outDir}/desktop.png`, fullPage: true });

// Select the first graph node.
await page.locator("#graph .node circle").first().click({ force: true });
await page.waitForTimeout(400);
const inspector = await page.evaluate(() => ({
  heading: document.querySelector("#inspector h3")?.textContent,
  terms: document.querySelectorAll("#inspector .inspector-terms span").length,
  url: window.location.search,
}));

// Filter by a document type and force a low threshold.
await page.locator('[data-type="fact_sheet"]').click({ force: true });
await page.waitForTimeout(400);
const filtered = await page.evaluate(() => ({
  edges: document.querySelectorAll("#graph .edge").length,
  cloudStatus: document.querySelector("#cloud-filter")?.textContent,
  docs: document.querySelector("#doc-count")?.textContent,
  typePressed: document.querySelector('[data-type="fact_sheet"]')?.getAttribute("aria-pressed"),
}));

await page.locator("#threshold").fill("1");
await page.locator("#threshold").dispatchEvent("input");
await page.waitForTimeout(400);
const lowThreshold = await page.evaluate(() => ({
  edges: document.querySelectorAll("#graph .edge").length,
  threshold: document.querySelector("#threshold-value")?.textContent,
}));

// Ranking view.
await page.locator('#cloud-view [data-view="rank"]').click();
await page.waitForTimeout(300);
const ranking = await page.evaluate(() => ({
  hidden: document.querySelector("#term-rank")?.hidden,
  items: document.querySelectorAll("#term-rank li").length,
}));

// Switch to English.
await page.locator('[data-lang="en"]').click();
await page.waitForTimeout(500);
const english = await page.evaluate(() => ({
  title: document.querySelector("h1")?.textContent,
  lang: document.documentElement.lang,
  map: document.querySelector('[data-i18n="nav.map"]')?.textContent,
  inspector: document.querySelector("#inspector h3")?.textContent,
  allOption: document.querySelector('#sankey-top option[value="13"]')?.textContent,
  docTitle: document.title,
}));
await page.screenshot({ path: `${outDir}/desktop-selected.png`, fullPage: false });

// Mobile viewport.
const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
mobile.on("pageerror", (err) => errors.push(`mobile: ${err.message}`));
await mobile.goto(base, { waitUntil: "networkidle" });
await mobile.waitForFunction(() => document.querySelector("#stat-docs")?.textContent !== "—", null, {
  timeout: 15000,
});
const mobileInfo = await mobile.evaluate(() => ({
  overflow: document.documentElement.scrollWidth - window.innerWidth,
  docs: document.querySelector("#stat-docs")?.textContent,
  nodes: document.querySelectorAll("#graph .node").length,
  docRows: document.querySelectorAll(".doc-row").length,
  cloudDisplay: getComputedStyle(document.querySelector("#cloud")).display,
  rankHidden: document.querySelector("#term-rank")?.hidden,
}));
await mobile.screenshot({ path: `${outDir}/mobile.png`, fullPage: true });

const result = { data, inspector, filtered, lowThreshold, ranking, english, mobileInfo, errors, failed };
fs.writeFileSync(`${outDir}/qa.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));

await browser.close();
