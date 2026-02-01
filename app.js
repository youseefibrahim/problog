const path = require('path');
const express = require('express');
const session = require('express-session');
require('dotenv').config();

const { initDb } = require('./src/db');
const publicRoutes = require('./src/routes/public');
const adminRoutes = require('./src/routes/admin');
const { startPublisherCron } = require('./src/scheduler');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: '1mb' }));

const ready = initDb().then(() => {
  if (String(process.env.ENABLE_CRON || '').toLowerCase() === 'true' && !process.env.VERCEL) {
    startPublisherCron();
  }
});

app.use((req, res, next) => {
  ready.then(() => next()).catch(next);
});

app.use(
  session({
    name: 'blog_admin',
    secret: process.env.SESSION_SECRET || 'fallback-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  })
);

app.use('/public', express.static(path.join(__dirname, 'public')));

app.use('/', publicRoutes);
app.use('/admin-secret', adminRoutes);

app.use((req, res) => {
  res.status(404).render('404');
});

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).send('Server error');
});

const port = Number(process.env.PORT || 3000);

if (require.main === module) {
  ready
    .then(() => {
      app.listen(port, () => {
        console.log(`Server running on http://localhost:${port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start app:', err);
      process.exit(1);
    });
}

module.exports = app;
