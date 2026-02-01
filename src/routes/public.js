const express = require('express');
const { marked } = require('marked');
const { getPublishedPosts, getPostBySlug } = require('../db');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const posts = await getPublishedPosts();
    res.render('index', { posts });
  } catch (err) {
    next(err);
  }
});

router.get('/robots.txt', (req, res) => {
  res.type('text/plain');
  res.send(`User-agent: *\nAllow: /\nSitemap: ${process.env.BASE_URL || 'http://localhost:3000'}/sitemap.xml`);
});

router.get('/post/:slug', async (req, res, next) => {
  try {
    const post = await getPostBySlug(req.params.slug);
    if (!post) {
      return res.status(404).render('404');
    }
    const content = marked.parse(post.html);
    res.render('post', { post, content });
  } catch (err) {
    next(err);
  }
});

router.get('/sitemap.xml', async (req, res, next) => {
  try {
    const posts = await getPublishedPosts();
    const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${new Date().toISOString()}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
${posts.map(post => `  <url>
    <loc>${baseUrl}/post/${post.slug}</loc>
    <lastmod>${new Date(post.publishedAt).toISOString()}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`).join('\n')}
</urlset>`;
    res.header('Content-Type', 'application/xml');
    res.send(sitemap);
  } catch (err) {
    next(err);
  }
});

router.get('/privacy-policy', (req, res) => {
  res.render('privacy-policy');
});

router.get('/about', (req, res) => {
  res.render('about');
});

router.get('/contact', (req, res) => {
  res.render('contact');
});

module.exports = router;
