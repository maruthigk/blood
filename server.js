require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');
const db = require('./src/db');
const MySQLSessionStore = require('./src/mysql-session-store');
const authRoutes = require('./routes/auth');
const donorRoutes = require('./routes/donors');
const requestRoutes = require('./routes/requests');
const adminRoutes = require('./routes/admin');

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
const sessionSecret = process.env.SESSION_SECRET;
if (isProduction && !sessionSecret) {
  throw new Error('SESSION_SECRET must be configured in production.');
}

app.disable('x-powered-by');
if (isProduction) app.set('trust proxy', 1);
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false }));
const sessionStore = new MySQLSessionStore(db);
app.use(session({
  name: 'blooddonor.sid',
  store: sessionStore,
  secret: sessionSecret || 'development-only-change-this-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: isProduction, maxAge: 1000 * 60 * 60 * 4 }
}));

app.use('/api/auth', authRoutes);
app.use('/api/donors', donorRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/admin', adminRoutes);
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/health', async (req, res) => {
  try { await db.query('SELECT 1'); res.json({ status: 'ok', database: 'connected' }); }
  catch { res.status(503).json({ status: 'error', database: 'disconnected' }); }
});
app.use((req, res) => res.status(404).json({ message: 'Page or API endpoint not found.' }));
app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'This record already exists.' });
  res.status(500).json({ message: 'Something went wrong. Check the server terminal.' });
});

const port = Number(process.env.PORT || 3000);
async function start() {
  try {
    await sessionStore.initialize();
  } catch (error) {
    console.error('Failed to initialize the MySQL session store:', error);
    sessionStore.close();
    try {
      await db.end();
    } catch (closeError) {
      console.error('Failed to close the database pool after startup failure:', closeError);
    }
    process.exitCode = 1;
    return;
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Blood Donor Management System running on port ${port}`);
  });
}

start();
