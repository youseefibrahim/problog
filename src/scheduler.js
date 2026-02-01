const cron = require('node-cron');
const slugify = require('slugify');

const { popNextQueuedTitle, addPost, getLastPublishedAt, setLastPublishedAt, getSettings, incrementPublishedToday, getPublishedTodayCount } = require('./db');
const { generateHtmlArticle, fetchFeaturedImage, generateMetaDescription } = require('./ai');

function isMoreThan24hAgo(iso) {
  if (!iso) return true;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return true;
  const now = Date.now();
  return now - then >= 1000 * 60 * 60 * 24;
}

async function publishNextIfDue() {
  const settings = await getSettings();
  const todayCount = await getPublishedTodayCount();

  if (todayCount >= settings.dailyLimit) {
    return { published: false, reason: 'daily_limit_reached', todayCount, dailyLimit: settings.dailyLimit };
  }

  const next = await popNextQueuedTitle();
  if (!next) return { published: false, reason: 'empty_queue' };

  const title = next.title;
  const html = await generateHtmlArticle({ title });
  const featuredImage = await fetchFeaturedImage({ title });
  const description = await generateMetaDescription({ title });

  const nowIso = new Date().toISOString();
  const slug = slugify(title, { lower: true, strict: true });

  await addPost({
    id: `post_${Date.now()}`,
    title,
    slug,
    html,
    description,
    featuredImage,
    status: 'published',
    createdAt: nowIso,
    publishedAt: nowIso,
  });
  await setLastPublishedAt(nowIso);
  await incrementPublishedToday();

  return { published: true, title, slug, todayCount: todayCount + 1, dailyLimit: settings.dailyLimit };
}

function startPublisherCron() {
  if (process.env.VERCEL) return;
  const enabled = String(process.env.ENABLE_CRON || 'true').toLowerCase() === 'true';
  if (!enabled) return;

  // Run immediately on start
  setImmediate(async () => {
    try {
      const res = await publishNextIfDue();
      if (res.published) {
        console.log(`Published: ${res.title}`);
      } else {
        console.log('No article published:', res.reason);
      }
    } catch (e) {
      console.error('Initial publish error:', e);
    }
  });

  cron.schedule('*/10 * * * *', async () => {
    try {
      const res = await publishNextIfDue();
      if (res.published) {
        console.log(`Published: ${res.title}`);
      }
    } catch (e) {
      console.error('Cron publish error:', e);
    }
  });
}

module.exports = {
  startPublisherCron,
  publishNextIfDue,
};
