const Groq = require('groq-sdk');
const axios = require('axios');

function getClient() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GROQ_API_KEY in environment');
  }
  return new Groq({ apiKey });
}

async function generateOutline({ title, niche }) {
  const client = getClient();
  const model = String(process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim() || 'llama-3.3-70b-versatile';

  const prompt = [
    'اكتب مخطط مقال احترافي بالعربي.',
    `المجال (niche): ${niche}`,
    `عنوان المقال: ${title}`,
    '',
    'الشروط:',
    '- أرجع 6 عناوين فرعية فقط (H2).',
    '- كل عنوان في سطر منفصل.',
    '- بدون أي نص آخر.',
    '- بدون ترقيم أو نقاط.',
  ].join('\n');

  const resp = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: 'You are a helpful assistant that writes concise article outlines in Arabic.' },
      { role: 'user', content: prompt },
    ],
    temperature: 0.3,
  });

  const text = resp && resp.choices && resp.choices[0] && resp.choices[0].message ? resp.choices[0].message.content : '';
  const lines = String(text || '').trim().split('\n').map(l => l.trim()).filter(Boolean);
  return lines.slice(0, 6);
}

async function generateSection({ title, sectionTitle, niche }) {
  const client = getClient();
  const model = String(process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim() || 'llama-3.3-70b-versatile';

  const prompt = [
    'اكتب قسم مفصل لمقال بالعربي.',
    `المجال (niche): ${niche}`,
    `عنوان المقال العام: ${title}`,
    `القسم (العنوان الفرعي): ${sectionTitle}`,
    '',
    'الشروط:',
    '- اكتب شرح مفصل لا يقل عن 200 كلمة.',
    '- استخدم Markdown (H3, bold, bullet points).',
    '- لا تبدأ بالعنوان نفسه، ابدأ مباشرة بالشرح.',
  ].join('\n');

  const resp = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: 'You are a helpful assistant that writes detailed article sections in Markdown.' },
      { role: 'user', content: prompt },
    ],
    temperature: 0.7,
  });

  const text = resp && resp.choices && resp.choices[0] && resp.choices[0].message ? resp.choices[0].message.content : '';
  return String(text || '').trim();
}

async function generateHtmlArticle({ title }) {
  const { getNiche } = require('./db');
  const niche = await getNiche();
  const outline = await generateOutline({ title, niche });
  const sections = [];
  for (const sectionTitle of outline) {
    const section = await generateSection({ title, sectionTitle, niche });
    sections.push(`## ${sectionTitle}\n\n${section}`);
  }
  const fullMarkdown = `# ${title}\n\n${sections.join('\n\n')}`;
  return fullMarkdown;
}

async function translateToEnglish(text) {
  const client = getClient();
  const model = String(process.env.GROQ_MODEL || 'llama-3.1-8b-instant').trim() || 'llama-3.1-8b-instant';
  try {
    const resp = await client.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: 'Translate the following Arabic title to a professional English prompt suitable for Leonardo.ai image generation. Return only the translated prompt, nothing else.' },
        { role: 'user', content: text },
      ],
      temperature: 0.2,
    });
    const out = resp && resp.choices && resp.choices[0] && resp.choices[0].message ? resp.choices[0].message.content : '';
    return String(out || text).trim();
  } catch {
    return text;
  }
}

async function fetchFeaturedImage({ title }) {
  const leonardoKey = process.env.LEONARDO_API_KEY;
  if (!leonardoKey) return null;

  try {
    const englishTitle = await translateToEnglish(title);
    const prompt = `Professional gym and fitness cinematic photography, high resolution, 8k. Subject: ${englishTitle}`;

    // 1) Generate image
    const genResp = await axios.post(
      'https://cloud.leonardo.ai/api/rest/v1/generations',
      {
        modelId: '6bef9f1b-29cb-40c7-b9df-32b51c1f67d3', // leonardo_phoenix
        prompt,
        width: 1920,
        height: 1080,
        num_images: 1,
        guidance_scale: 7,
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${leonardoKey}`,
        },
      }
    );

    if (genResp.status === 200) {
      const generationId = genResp.data && genResp.data.sdGenerationJob && genResp.data.sdGenerationJob.generationId;
      if (generationId) {
        // 2) Poll for completion
        for (let i = 0; i < 20; i++) {
          await new Promise(r => setTimeout(r, 2000));
          const statusResp = await axios.get(`https://cloud.leonardo.ai/api/rest/v1/generations/${generationId}`, {
            headers: { 'Authorization': `Bearer ${leonardoKey}` },
          });
          if (statusResp.status === 200) {
            const gen = statusResp.data && statusResp.data.generations && statusResp.data.generations[0];
            if (gen && gen.status === 'COMPLETE' && gen.images && gen.images[0] && gen.images[0].url) {
              return gen.images[0].url;
            }
          }
        }
      }
    }
  } catch (e) {
    console.error('Leonardo image generation failed:', e);
  }

  return null;
}

async function generateMetaDescription({ title }) {
  const client = getClient();
  const model = String(process.env.GROQ_MODEL || 'llama-3.1-8b-instant').trim() || 'llama-3.1-8b-instant';
  try {
    const resp = await client.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: 'Write a short SEO meta description in Arabic for the given article title. Maximum 150 characters. Return only the description, nothing else.' },
        { role: 'user', content: title },
      ],
      temperature: 0.3,
    });
    const out = resp && resp.choices && resp.choices[0] && resp.choices[0].message ? resp.choices[0].message.content : '';
    return String(out || '').trim().substring(0, 150);
  } catch {
    return '';
  }
}

module.exports = {
  generateHtmlArticle,
  fetchFeaturedImage,
  generateMetaDescription,
};
