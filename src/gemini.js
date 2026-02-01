async function generateHtmlArticle({ title }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY in environment');
  }

  const modelName = 'gemini-1.0-pro';

  const prompt = [
    'اكتب مقال عربي احترافي ومفيد ومناسب للسيو.',
    `عنوان المقال: ${title}`,
    '',
    'الشروط:',
    '- أرجع النتيجة كـ HTML فقط (بدون Markdown).',
    '- استخدم وسوم HTML: h1, h2, h3, p, ul, ol, li, strong, em.',
    '- ابدأ بـ <h1> للعنوان.',
    '- أضف مقدمة، ثم عناوين فرعية، ثم خاتمة.',
    '- لا تضع أي نص خارج HTML.',
  ].join('\n');

  async function call(version) {
    const url = `https://generativelanguage.googleapis.com/${version}/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
      }),
    });
  }

  const resp = await call('v1');

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Gemini API error (${resp.status}) [model=${modelName}]: ${text || resp.statusText}`);
  }

  const json = await resp.json();
  const candidate = json && Array.isArray(json.candidates) ? json.candidates[0] : null;
  const part = candidate && candidate.content && Array.isArray(candidate.content.parts) ? candidate.content.parts[0] : null;
  const out = part && typeof part.text === 'string' ? part.text : '';
  return String(out || '').trim();
}

module.exports = {
  generateHtmlArticle,
};
