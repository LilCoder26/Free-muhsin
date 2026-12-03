import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const port = process.env.PORT || 3000;
const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");

app.get("/api/search", async (req, res) => {
  res.set("Content-Type", "application/json");

  const query = String(req.query.q || "").trim().slice(0, 300);
  if (!query) {
    return res.status(400).json({ error: "Enter a search term." });
  }

  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) {
    console.error("SERPER_API_KEY is missing from .env");
    return res.status(500).json({ error: "Server is missing its Serper API key." });
  }

  try {
    const upstream = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ q: query, num: 8 }),
      signal: AbortSignal.timeout(15000)
    });

    if (!upstream.ok) {
      console.error("Serper error:", upstream.status, await upstream.text());
      return res.status(502).json({
        error: `Serper returned an error (HTTP ${upstream.status}). Check your API key and account.`
      });
    }

    const data = await upstream.json();
    const results = (data.organic || [])
      .filter(item => item.link)
      .map(item => ({
        title: item.title || "Untitled result",
        url: item.link,
        description: item.snippet || ""
      }));

    return res.json({ results });
  } catch (error) {
    console.error("Search failed:", error);
    return res.status(500).json({ error: "Search failed. Check the server terminal." });
  }
});

app.use(express.static(publicDir));

app.get("*", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(port, () => {
  console.log(`Open http://localhost:${port}`);
});
