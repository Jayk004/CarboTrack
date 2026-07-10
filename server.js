import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const frontendOrigin = process.env.FRONTEND_ORIGIN;

app.use(express.json());
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (frontendOrigin && origin === frontendOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  }

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  return next();
});
app.use(express.static(path.join(__dirname, '.')));

const geminiApiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
// Our World in Data CSV endpoint (fallback used if this fails)
const worldAverageApiUrl = process.env.WORLD_AVERAGE_API_URL || 'https://ourworldindata.org/grapher/co2-per-capita.csv';
const worldAverageFallbackKgPerYear = parseFloat(process.env.WORLD_AVERAGE_KG_PER_YEAR) || 4700;

app.get('/api/world-average', async (req, res) => {
  try {
    const response = await fetch(worldAverageApiUrl);
    if (!response.ok) {
      throw new Error(`World average fetch failed with status ${response.status}`);
    }

    const csv = await response.text();
    const lines = csv.trim().split('\n');
    let latestValue = null;

    for (let i = lines.length - 1; i > 0; i--) {
      const row = lines[i].trim();
      if (!row) continue;
      const cells = row.split(',');
      const lastCell = cells[cells.length - 1];
      const v = parseFloat(lastCell);
      if (!isNaN(v)) {
        latestValue = v;
        break;
      }
    }

    if (latestValue === null) {
      throw new Error('Could not parse world average CSV');
    }

    return res.json({ worldAverageTonsPerYear: latestValue });
  } catch (error) {
    console.error('World average proxy error:', error);
    return res.json({ worldAverageTonsPerYear: worldAverageFallbackKgPerYear / 1000, fallback: true });
  }
});

app.post('/api/gemini', async (req, res) => {
  const prompt = req.body?.prompt;
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Missing prompt' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Missing GEMINI_API_KEY in environment' });
  }

  try {
    const response = await fetch(`${geminiApiUrl}?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: prompt
              }
            ]
          }
        ]
      })
    });

    const raw = await response.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch (parseError) {
      console.error('Gemini response parse error:', parseError, raw);
      return res.status(500).json({ error: 'Gemini response parse failed' });
    }

    if (!response.ok) {
      console.error('Gemini remote error:', response.status, data);
      return res.status(response.status).json({ error: data.error?.message || raw || 'Gemini request failed' });
    }

    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No Gemini response available.';
    return res.json({ reply });
  } catch (error) {
    console.error('Gemini error:', error);
    return res.status(500).json({ error: 'Gemini request failed' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
