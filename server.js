import "dotenv/config";
import express from "express";
import rateLimit from "express-rate-limit";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const port = process.env.PORT || 3000;
const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");

app.disable("x-powered-by");

// Basic browser security headers.
app.use((_req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "DENY"
  });
  next();
});

const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many searches. Please wait a minute and try again." }
});

app.get("/api/search", searchLimiter, async (req, res) => {
  res.set("Cache-Control", "no-store");

  const query = String(req.query.q || "").trim().slice(0, 300);
  if (!query) {
    return res.status(400).json({ error: "Enter a search term." });
  }

  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) {
    console.error("SERPER_API_KEY is missing.");
    return res.status(500).json({ error: "Search is not configured on the server." });
  }

  try {
    const response = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ q: query, num: 8 }),
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      // Don't print the upstream response; it may contain sensitive details.
      console.error("Search provider returned HTTP", response.status);
      return res.status(502).json({ error: "The search provider could not complete the request." });
    }

    const data = await response.json();
    const results = (Array.isArray(data.organic) ? data.organic : [])
      .filter(item => typeof item.link === "string")
      .map(item => ({
        title: String(item.title || "Untitled result"),
        url: item.link,
        description: String(item.snippet || "")
      }));

    res.json({ results });
  } catch {
    console.error("Search request failed.");
    res.status(502).json({ error: "Search failed. Please try again." });
  }
});

app.use(express.static(publicDir, {
  index: "index.html",
  dotfiles: "deny"
}));

app.listen(port, () => {
  console.log(`Search app listening on port ${port}`);
});
