const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data', 'db.json');

function getInitialDb() {
  return {
    posts: [],
    queue: [],
    lastPublishedAt: null,
    dailyLimit: 1,
    scheduleDays: 7,
    publishedTodayCount: 0,
    lastPublishDate: null,
    niche: 'tech',
  };
}

async function ensureDirExists(dirPath) {
  await fsp.mkdir(dirPath, { recursive: true });
}

async function initDb() {
  try {
    await ensureDirExists(path.dirname(DB_PATH));

    if (!fs.existsSync(DB_PATH)) {
      const initial = getInitialDb();
      await fsp.writeFile(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    }
  } catch (err) {
    console.error('DB init error:', err);
  }
}

async function readDb() {
  try {
    await initDb();
    const raw = await fsp.readFile(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : getInitialDb();
  } catch (err) {
    console.error('DB read error:', err);
    return getInitialDb();
  }
}

async function writeDb(db) {
  try {
    await initDb();
    await fsp.writeFile(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('DB write error:', err);
    return false;
  }
}

async function addPost(post) {
  try {
    const db = await readDb();
    db.posts.push(post);
    await writeDb(db);
    return post;
  } catch (err) {
    console.error('addPost error:', err);
    return null;
  }
}

async function getPublishedPosts() {
  try {
    const db = await readDb();
    return (db.posts || [])
      .filter((p) => p.status === 'published')
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  } catch (err) {
    console.error('getPublishedPosts error:', err);
    return [];
  }
}

async function getPostBySlug(slug) {
  try {
    const db = await readDb();
    return (db.posts || []).find((p) => p.slug === slug && p.status === 'published') || null;
  } catch (err) {
    console.error('getPostBySlug error:', err);
    return null;
  }
}

async function enqueueTitles(titles) {
  try {
    const db = await readDb();
    const cleaned = titles
      .map((t) => String(t).trim())
      .filter(Boolean)
      .slice(0, 30);

    const existing = new Set((db.queue || []).map((q) => q.title));
    db.queue = db.queue || [];
    for (const title of cleaned) {
      if (!existing.has(title)) {
        db.queue.push({ title, addedAt: new Date().toISOString() });
        existing.add(title);
      }
    }
    await writeDb(db);
    return db.queue;
  } catch (err) {
    console.error('enqueueTitles error:', err);
    return [];
  }
}

async function popNextQueuedTitle() {
  try {
    const db = await readDb();
    db.queue = db.queue || [];
    const next = db.queue.shift() || null;
    await writeDb(db);
    return next;
  } catch (err) {
    console.error('popNextQueuedTitle error:', err);
    return null;
  }
}

async function setLastPublishedAt(iso) {
  try {
    const db = await readDb();
    db.lastPublishedAt = iso;
    await writeDb(db);
  } catch (err) {
    console.error('setLastPublishedAt error:', err);
  }
}

async function getQueue() {
  try {
    const db = await readDb();
    return db.queue || [];
  } catch (err) {
    console.error('getQueue error:', err);
    return [];
  }
}

async function getLastPublishedAt() {
  try {
    const db = await readDb();
    return db.lastPublishedAt;
  } catch (err) {
    console.error('getLastPublishedAt error:', err);
    return null;
  }
}

async function deletePost(postId) {
  try {
    const db = await readDb();
    db.posts = (db.posts || []).filter((p) => p.id !== postId);
    await writeDb(db);
    return true;
  } catch (err) {
    console.error('deletePost error:', err);
    return false;
  }
}

async function getSettings() {
  try {
    const db = await readDb();
    return {
      dailyLimit: Number(db.dailyLimit) || 1,
      scheduleDays: Number(db.scheduleDays) || 7,
    };
  } catch (err) {
    console.error('getSettings error:', err);
    return { dailyLimit: 1, scheduleDays: 7 };
  }
}

async function updateSettings({ dailyLimit, scheduleDays }) {
  try {
    const db = await readDb();
    if (typeof dailyLimit === 'number' && dailyLimit >= 0) db.dailyLimit = dailyLimit;
    if (typeof scheduleDays === 'number' && scheduleDays >= 0) db.scheduleDays = scheduleDays;
    await writeDb(db);
    return { dailyLimit: db.dailyLimit, scheduleDays: db.scheduleDays };
  } catch (err) {
    console.error('updateSettings error:', err);
    return { dailyLimit: 1, scheduleDays: 7 };
  }
}

async function incrementPublishedToday() {
  try {
    const db = await readDb();
    db.publishedTodayCount = (db.publishedTodayCount || 0) + 1;
    db.lastPublishDate = new Date().toISOString().split('T')[0];
    await writeDb(db);
  } catch (err) {
    console.error('incrementPublishedToday error:', err);
  }
}

async function resetPublishedToday() {
  try {
    const db = await readDb();
    db.publishedTodayCount = 0;
    await writeDb(db);
  } catch (err) {
    console.error('resetPublishedToday error:', err);
  }
}

async function getPublishedTodayCount() {
  try {
    const db = await readDb();
    const today = new Date().toISOString().split('T')[0];
    if (db.lastPublishDate !== today) {
      await resetPublishedToday();
      return 0;
    }
    return db.publishedTodayCount || 0;
  } catch (err) {
    console.error('getPublishedTodayCount error:', err);
    return 0;
  }
}

async function getNiche() {
  try {
    const db = await readDb();
    return db.niche || 'tech';
  } catch (err) {
    console.error('getNiche error:', err);
    return 'tech';
  }
}

async function setNiche(niche) {
  try {
    const db = await readDb();
    db.niche = niche;
    await writeDb(db);
    return db.niche;
  } catch (err) {
    console.error('setNiche error:', err);
    return 'tech';
  }
}

module.exports = {
  initDb,
  readDb,
  writeDb,
  addPost,
  getPublishedPosts,
  getPostBySlug,
  enqueueTitles,
  popNextQueuedTitle,
  setLastPublishedAt,
  getQueue,
  getLastPublishedAt,
  deletePost,
  getSettings,
  updateSettings,
  incrementPublishedToday,
  resetPublishedToday,
  getPublishedTodayCount,
  getNiche,
  setNiche,
};
