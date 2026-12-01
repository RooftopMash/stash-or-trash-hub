import { chromium } from "playwright";

const BASE = "http://localhost:3000";

async function testApis() {
  console.log("--- Testing APIs ---");
  const auditRes = await fetch(`${BASE}/api/public-audit?slug=microsoft`);
  const auditJson = await auditRes.json();
  if (auditRes.status !== 200 || auditJson.piiIncluded !== false || auditJson.publicEquity?.symbol !== "MSFT") {
    throw new Error(`Public audit API failed: ${auditRes.status} ${JSON.stringify(auditJson)}`);
  }
  console.log("PASS GET /api/public-audit?slug=microsoft -> MSFT, piiIncluded=false");

  const auditMissing = await fetch(`${BASE}/api/public-audit`);
  if (auditMissing.status !== 400) {
    throw new Error(`Expected 400 for missing slug, got ${auditMissing.status}`);
  }
  console.log("PASS GET /api/public-audit missing slug -> 400");

  const validHex = "a".repeat(64);
  const attestRes = await fetch(`${BASE}/api/passport-attest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      passportDigestHex: validHex,
      documentType: "icao_passport",
      countryCode: "ZA",
      userUid: "guest",
    }),
  });
  const attestJson = await attestRes.json();
  if (
    attestRes.status !== 200 ||
    !attestJson.verified ||
    attestJson.piiStored !== false ||
    !String(attestJson.humanProofHash || "").startsWith("SOT-ID-")
  ) {
    throw new Error(`Passport attest API failed: ${attestRes.status} ${JSON.stringify(attestJson)}`);
  }
  console.log("PASS POST /api/passport-attest (64-hex digest) -> verified, piiStored=false");

  const rawPiiRes = await fetch(`${BASE}/api/passport-attest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      passportDigestHex: "A1234567",
      documentType: "icao_passport",
      countryCode: "ZA",
    }),
  });
  if (rawPiiRes.status !== 400) {
    throw new Error(`Expected 400 when rejecting raw passport input, got ${rawPiiRes.status}`);
  }
  console.log("PASS POST /api/passport-attest rejects raw passport string -> 400");

  const inspectRes = await fetch(`${BASE}/api/site-inspect`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: "https://chatgpt.com" }),
  });
  const inspectJson = await inspectRes.json();
  if (inspectRes.status !== 200 || typeof inspectJson.webReachScore !== "number") {
    throw new Error(`Site inspect API failed: ${inspectRes.status} ${JSON.stringify(inspectJson)}`);
  }
  console.log(
    `PASS POST /api/site-inspect -> webReachScore=${inspectJson.webReachScore}, latencyGrade=${inspectJson.latencyGrade}`,
  );

  const ssrfRes = await fetch(`${BASE}/api/site-inspect`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: "http://127.0.0.1:3000" }),
  });
  if (ssrfRes.status !== 400) {
    throw new Error(`Expected 400 SSRF block, got ${ssrfRes.status}`);
  }
  console.log("PASS POST /api/site-inspect blocks loopback SSRF -> 400");
}

async function runBrowserChecks() {
  console.log("--- Running Browser E2E Checks ---");
  const browser = await chromium.launch({
    executablePath: "/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell",
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().includes("favicon")) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  // 1. Home Desktop
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  const homeOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (homeOverflow) throw new Error("Horizontal overflow on desktop /");
  const headerRect = await page.locator("header").boundingBox();
  console.log(`Home header height: ${headerRect?.height}px`);
  await page.screenshot({ path: "_audit_tmp/home-desktop.png" });

  // 2. Brands + Web Authority Leaderboard
  await page.goto(`${BASE}/brands`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#web-authority-index");
  await page.getByRole("button", { name: "AI Platforms" }).click();
  await page.getByText(/chatgpt\.com/i).first().waitFor({ timeout: 5000 });
  await page.screenshot({ path: "_audit_tmp/brands-leaderboard.png" });
  console.log("PASS /brands Web & AI Authority Leaderboard + AI Platforms filter");

  // 3. Institutional Ballots + Zero-PII Passport Verification
  await page.goto(`${BASE}/awards?view=institutional`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Use ICAO Sample Checksum Line/i }).click();
  await page.getByRole("button", { name: /Verify Zero-PII Passport/i }).click();
  await page.getByText(/Passport-Verified Citizen Standing Active/i).waitFor({ timeout: 8000 });
  await page.screenshot({ path: "_audit_tmp/awards-institutional-passport.png" });
  console.log("PASS /awards?view=institutional Zero-PII Passport Attestation");

  // 4. Agencies Tribunal
  await page.goto(`${BASE}/awards?view=agencies`, { waitUntil: "domcontentloaded" });
  await page.getByText(/Audit Traditional Credit Rating Agencies/i).waitFor({ timeout: 5000 });
  await page.screenshot({ path: "_audit_tmp/awards-agencies.png" });
  console.log("PASS /awards?view=agencies Moody's & S&P Tribunal");

  // 5. Scan AR Live HUD
  await page.goto(`${BASE}/scan`, { waitUntil: "domcontentloaded" });
  const arTab = page.getByRole("tab", { name: /AR Live HUD/i });
  await arTab.waitFor({ timeout: 5000 });
  await page.waitForTimeout(300);
  await arTab.click();
  await page.waitForFunction(() => {
    const el = Array.from(document.querySelectorAll('[role="tab"]')).find((n) => /AR Live HUD/i.test(n.textContent || ""));
    return el?.getAttribute("aria-selected") === "true";
  });
  await page.screenshot({ path: "_audit_tmp/scan-ar-hud.png" });
  console.log("PASS /scan AR Live HUD mode tab");

  // 6. Robotics Registry (/robots)
  await page.goto(`${BASE}/robots`, { waitUntil: "domcontentloaded" });
  await page.getByText(/Global Robotics & Autonomous Systems Registry/i).waitFor({ timeout: 5000 });
  await page.getByPlaceholder(/Verify OEM Serial Prefix/i).fill("UT-G1-8841");
  await page.getByText(/Unitree Robotics Unitree G1 Humanoid/i).first().waitFor({ timeout: 5000 });
  await page.screenshot({ path: "_audit_tmp/robots-registry.png" });
  console.log("PASS /robots OEM serial lookup");

  // 7. Brand Dossier (/brands/microsoft) Public Audit + Registry strip
  await page.goto(`${BASE}/brands/microsoft`, { waitUntil: "domcontentloaded" });
  await page.getByText(/Public Audit JSON/i).waitFor({ timeout: 8000 });
  await page.screenshot({ path: "_audit_tmp/brand-microsoft.png" });
  console.log("PASS /brands/microsoft registry + Public Audit JSON link");

  // 8. Mobile Viewport (375x812) + Dark Mode + Mobile Drawer check
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await page.getByText(/Keep what serves you/i).first().waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (mobileOverflow) throw new Error("Horizontal overflow on mobile 375px /");
  await page.getByRole("button", { name: /Open navigation menu/i }).click();
  await page.getByText(/Global Robotics Registry/i).waitFor({ timeout: 5000 });
  await page.getByText(/Web & AI Authority Index/i).waitFor({ timeout: 5000 });
  await page.screenshot({ path: "_audit_tmp/home-mobile-drawer.png" });
  console.log("PASS Mobile 375px drawer & layout (0 horizontal overflow)");

  // Switch to Dark theme and verify /robots on mobile
  await page.goto(`${BASE}/robots`, { waitUntil: "domcontentloaded" });
  await page.getByText(/Global Robotics & Autonomous Systems Registry/i).waitFor({ timeout: 5000 });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(200);
  const mobileRobotsOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (mobileRobotsOverflow) throw new Error("Horizontal overflow on mobile 375px /robots");
  await page.screenshot({ path: "_audit_tmp/robots-mobile-dark.png" });

  await browser.close();

  if (pageErrors.length > 0) {
    throw new Error(`Page errors found: ${pageErrors.join(" | ")}`);
  }
  if (consoleErrors.length > 0) {
    throw new Error(`Console errors found: ${consoleErrors.join(" | ")}`);
  }
  if (failedRequests.length > 0) {
    throw new Error(`Failed HTTP requests: ${failedRequests.join(" | ")}`);
  }
  console.log("PASS Zero pageerror, zero console.error, zero failed HTTP >=400 requests!");
}

await testApis();
await runBrowserChecks();
