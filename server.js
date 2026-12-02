import "dotenv/config";
import express from "express";

const app = express();
const port = process.env.PORT || 3000;

app.use(express.static("public"));

app.get("/api/search", async (req, res) => {
  const query = String(req.query.q || "").trim().slice(0, 300);

  if (!query) {
    return res.status(400).json({ error: "Enter a search query." });
  }

  const apiKey = process.env.SERPER_API_KEY;

  if (!apiKey) {
    console.error("SERPER_API_KEY is missing.");
    return res.status(500).json({ error: "Search is not configured." });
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
      console.error("Serper returned HTTP", response.status);
      return res.status(502).json({ error: "The search provider returned an error." });
    }

    const data = await response.json();

    const results = (data.organic || [])
      .filter(item => item.link)
      .map(item => ({
        title: item.title || "Untitled result",
        url: item.link,
        description: item.snippet || ""
      }));

    res.json({ results });
  } catch (error) {
    console.error("Search request failed:", error.message);
    res.status(500).json({ error: "Search failed. Please try again." });
  }
});

app.listen(port, () => {
  console.log(`Site running at http://localhost:${port}`);
});
