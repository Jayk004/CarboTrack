const geminiApiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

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
    return res.status(200).json({ reply });
  } catch (error) {
    console.error('Gemini error:', error);
    return res.status(500).json({ error: 'Gemini request failed' });
  }
}
