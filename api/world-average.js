const worldAverageApiUrl = process.env.WORLD_AVERAGE_API_URL || 'https://ourworldindata.org/grapher/co2-per-capita.csv';
const worldAverageFallbackKgPerYear = parseFloat(process.env.WORLD_AVERAGE_KG_PER_YEAR) || 4700;

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const response = await fetch(worldAverageApiUrl);
    if (!response.ok) {
      throw new Error(`World average fetch failed with status ${response.status}`);
    }

    const csv = await response.text();
    const lines = csv.trim().split('\n');
    let latestValue = null;

    for (let index = lines.length - 1; index > 0; index--) {
      const row = lines[index].trim();
      if (!row) continue;

      const cells = row.split(',');
      const lastCell = cells[cells.length - 1];
      const value = parseFloat(lastCell);

      if (!Number.isNaN(value)) {
        latestValue = value;
        break;
      }
    }

    if (latestValue === null) {
      throw new Error('Could not parse world average CSV');
    }

    return res.status(200).json({ worldAverageTonsPerYear: latestValue });
  } catch (error) {
    console.error('World average proxy error:', error);
    return res.status(200).json({
      worldAverageTonsPerYear: worldAverageFallbackKgPerYear / 1000,
      fallback: true
    });
  }
}
