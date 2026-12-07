import fs from "node:fs";
import path from "node:path";

const webDir = path.resolve(process.cwd(), ".output", "public");
const indexFile = path.join(webDir, "index.html");

fs.mkdirSync(webDir, { recursive: true });

if (!fs.existsSync(indexFile)) {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#0f172a" />
    <title>SOT — Stash Or Trash</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        background: #0f172a;
        color: #f8fafc;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        padding: 24px;
        text-align: center;
      }
      .card {
        max-width: 400px;
        padding: 28px;
        border-radius: 20px;
        background: rgba(30, 41, 59, 0.9);
        border: 1px solid rgba(148, 163, 184, 0.25);
      }
      h1 {
        margin: 0 0 10px;
        font-size: 1.25rem;
      }
      p {
        margin: 0;
        font-size: 0.95rem;
        line-height: 1.5;
        color: #cbd5e1;
      }
    </style>
  </head>
  <body>
    <main class="card">
      <h1>SOT — Stash Or Trash</h1>
      <p>Connecting to the live Stash Or Trash Open Brand Ledger. Please ensure you have an active connection or set CAPACITOR_SERVER_URL when building native binaries.</p>
    </main>
  </body>
</html>
`;
  fs.writeFileSync(indexFile, html, "utf8");
  console.log("[prepare-capacitor-webdir] Created fallback .output/public/index.html for Capacitor sync.");
}
