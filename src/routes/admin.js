const express = require('express');
const slugify = require('slugify');

const { enqueueTitles, getQueue, getPublishedPosts, deletePost, getSettings, updateSettings, getNiche, setNiche } = require('../db');
const { generateHtmlArticle, fetchFeaturedImage, generateMetaDescription } = require('../ai');

const router = express.Router();

function isAuthed(req) {
  return Boolean(req.session && req.session.isAdmin);
}

router.use((req, res, next) => {
  res.locals.isAdmin = isAuthed(req);
  next();
});

router.get('/', async (req, res, next) => {
  try {
    if (!isAuthed(req)) {
      return res.render('admin-login', { error: null });
    }
    const queue = await getQueue();
    const published = await getPublishedPosts();
    const settings = await getSettings();
    const niche = await getNiche();
    res.render('admin', { queue, published, settings, niche, preview: null, error: null, message: null });
  } catch (err) {
    next(err);
  }
});

router.post('/login', (req, res) => {
  const password = String(req.body.password || '');
  if (!process.env.ADMIN_PASSWORD) {
    return res.status(500).render('admin-login', { error: 'Missing ADMIN_PASSWORD in server env' });
  }
  if (password === process.env.ADMIN_PASSWORD) {
    req.session.isAdmin = true;
    return res.redirect('/admin-secret');
  }
  return res.status(401).render('admin-login', { error: 'كلمة المرور غير صحيحة' });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/admin-secret');
  });
});

router.post('/generate-preview', async (req, res, next) => {
  try {
    if (!isAuthed(req)) {
      return res.status(401).render('admin-login', { error: 'غير مصرح' });
    }
    const title = String(req.body.title || '').trim();
    if (!title) {
      const queue = await getQueue();
      return res.render('admin', { queue, preview: null, error: 'اكتب عنوان أولاً', message: null });
    }

    const html = await generateHtmlArticle({ title });
    const featuredImage = await fetchFeaturedImage({ title });
    const description = await generateMetaDescription({ title });
    const queue = await getQueue();
    const published = await getPublishedPosts();
    const settings = await getSettings();
    const niche = await getNiche();
    const preview = {
      title,
      slug: slugify(title, { lower: true, strict: true }),
      html,
      description,
      featuredImage,
    };

    return res.render('admin', { queue, published, settings, niche, preview, error: null, message: null });
  } catch (err) {
    try {
      console.error('Gemini preview error:', err);
      const queue = await getQueue();
      const published = await getPublishedPosts();
      const settings = await getSettings();
      const niche = await getNiche();
      const msg = err && err.message ? err.message : 'Unknown error';
      return res.status(500).render('admin', { queue, published, settings, niche, preview: null, error: msg, message: null });
    } catch (innerErr) {
      return next(innerErr);
    }
  }
});

router.post('/schedule', async (req, res, next) => {
  try {
    if (!isAuthed(req)) {
      return res.status(401).render('admin-login', { error: 'غير مصرح' });
    }

    const raw = String(req.body.titles || '');
    const titles = raw
      .split(/\r?\n/)
      .map((t) => t.trim())
      .filter(Boolean);

    await enqueueTitles(titles);
    const queue = await getQueue();
    const published = await getPublishedPosts();
    const settings = await getSettings();
    const niche = await getNiche();

    return res.render('admin', { queue, published, settings, niche, preview: null, error: null, message: 'تمت إضافة العناوين للجدولة' });
  } catch (err) {
    console.error('Schedule error:', err);
    try {
      const queue = await getQueue();
      const published = await getPublishedPosts();
      const settings = await getSettings();
      const niche = await getNiche();
      const msg = err && err.message ? err.message : 'Unknown error';
      return res.status(500).render('admin', { queue, published, settings, niche, preview: null, error: msg, message: null });
    } catch (innerErr) {
      return next(innerErr);
    }
  }
});

router.post('/delete-post/:postId', async (req, res, next) => {
  try {
    if (!isAuthed(req)) {
      return res.status(401).render('admin-login', { error: 'غير مصرح' });
    }
    await deletePost(req.params.postId);
    const queue = await getQueue();
    const published = await getPublishedPosts();
    const settings = await getSettings();
    const niche = await getNiche();
    return res.render('admin', { queue, published, settings, niche, preview: null, error: null, message: 'تم حذف المقال' });
  } catch (err) {
    console.error('Delete error:', err);
    try {
      const queue = await getQueue();
      const published = await getPublishedPosts();
      const settings = await getSettings();
      const niche = await getNiche();
      const msg = err && err.message ? err.message : 'Unknown error';
      return res.status(500).render('admin', { queue, published, settings, niche, preview: null, error: msg, message: null });
    } catch (innerErr) {
      return next(innerErr);
    }
  }
});

router.post('/niche', async (req, res, next) => {
  try {
    if (!isAuthed(req)) {
      return res.status(401).render('admin-login', { error: 'غير مصرح' });
    }
    const niche = String(req.body.niche || 'tech').trim();
    await setNiche(niche);
    const queue = await getQueue();
    const published = await getPublishedPosts();
    const settings = await getSettings();
    const newNiche = await getNiche();
    return res.render('admin', { queue, published, settings, niche: newNiche, preview: null, error: null, message: 'تم تحديث المجال' });
  } catch (err) {
    console.error('Niche error:', err);
    try {
      const queue = await getQueue();
      const published = await getPublishedPosts();
      const settings = await getSettings();
      const niche = await getNiche();
      const msg = err && err.message ? err.message : 'Unknown error';
      return res.status(500).render('admin', { queue, published, settings, niche, preview: null, error: msg, message: null });
    } catch (innerErr) {
      return next(innerErr);
    }
  }
});

router.post('/settings', async (req, res, next) => {
  try {
    if (!isAuthed(req)) {
      return res.status(401).render('admin-login', { error: 'غير مصرح' });
    }
    const dailyLimit = Number(req.body.dailyLimit) || 1;
    const scheduleDays = Number(req.body.scheduleDays) || 7;
    await updateSettings({ dailyLimit, scheduleDays });
    const queue = await getQueue();
    const published = await getPublishedPosts();
    const settings = await getSettings();
    const niche = await getNiche();
    return res.render('admin', { queue, published, settings, niche, preview: null, error: null, message: 'تم تحديث الإعدادات' });
  } catch (err) {
    console.error('Settings error:', err);
    try {
      const queue = await getQueue();
      const published = await getPublishedPosts();
      const settings = await getSettings();
      const niche = await getNiche();
      const msg = err && err.message ? err.message : 'Unknown error';
      return res.status(500).render('admin', { queue, published, settings, niche, preview: null, error: msg, message: null });
    } catch (innerErr) {
      return next(innerErr);
    }
  }
});

module.exports = router;
