import dotenv from 'dotenv';
import dns from 'node:dns';
import { isIP } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import connectDB, { dbStatus } from './config/db.js';
import auth from './routes/auth.js';
import users from './routes/users.js';
import requests from './routes/requests.js';
import notifications from './routes/notifications.js';
import admin from './routes/admin.js';

const serverEnvPath = resolve(dirname(fileURLToPath(import.meta.url)), '../.env');
const inheritedMongoUri = process.env.MONGO_URI;
const envConfig = dotenv.config({ path: serverEnvPath });
const mongoUriHost = uri => {
  try {
    return new URL(uri).hostname;
  } catch {
    return null;
  }
};
const configuredMongoHost = mongoUriHost(envConfig.parsed?.MONGO_URI);
const activeMongoHost = mongoUriHost(process.env.MONGO_URI);
const mongoUriSource = inheritedMongoUri ? 'process environment' : 'server/.env';

if (activeMongoHost) {
  console.log(`MongoDB URI source: ${mongoUriSource}; host: ${activeMongoHost}`);
}
if (inheritedMongoUri && configuredMongoHost && activeMongoHost !== configuredMongoHost) {
  console.warn(`Process environment MONGO_URI overrides server/.env (file host: ${configuredMongoHost}; active host: ${activeMongoHost})`);
}

const dnsServers = (process.env.MONGODB_DNS_SERVERS || '')
  .split(',')
  .map(server => server.trim())
  .filter(Boolean);
if (dnsServers.length) {
  if (dnsServers.some(server => !isIP(server))) {
    throw new Error('MONGODB_DNS_SERVERS must contain comma-separated IP addresses');
  }
  dns.setServers(dnsServers);
  console.log(`MongoDB DNS override enabled (${dnsServers.length} server${dnsServers.length === 1 ? '' : 's'})`);
}

const app = express();
const configuredOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);
if (process.env.NODE_ENV !== 'production') {
  configuredOrigins.push('http://localhost:5174', 'http://127.0.0.1:5173', 'http://127.0.0.1:5174');
}

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters');
}

// Security & utilities
app.use(helmet());
app.use(cors({
  origin: configuredOrigins,
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

// Rate limiting on all /api routes
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
}));

// Health check (no auth required)
app.get('/api/health', (req, res) => {
  res.status(dbStatus.connected ? 200 : 503).json({
    status: dbStatus.connected ? 'ok' : 'degraded',
    service: 'Neighbourhood Skill Exchange API',
    database: { connected: dbStatus.connected, error: dbStatus.connected ? null : 'Database unavailable' },
  });
});

// Never let Mongoose buffer authentication and other API requests while disconnected.
app.use('/api', (req, res, next) => {
  if (!dbStatus.connected) {
    return res.status(503).json({ message: 'Database unavailable; retry when the API reports database readiness' });
  }
  return next();
});

// Routes
app.use('/api/auth', auth);
app.use('/api/users', users);
app.use('/api/requests', requests);
app.use('/api/notifications', notifications);
app.use('/api/admin', admin);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.method} ${req.path} not found` });
});

// Global error handler
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error('Unhandled error:', err);
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: err.message });
  }
  const status = err.status || 500;
  return res.status(status).json({ message: status >= 500 ? 'Unexpected server error' : err.message });
});

// Start
const port = Number(process.env.PORT) || 5000;

connectDB()
  .then(() => {
    app.listen(port, () => {
      console.log(`🚀 API running on http://localhost:${port}`);
      console.log(`   Health: http://localhost:${port}/api/health`);
    });
  })
  .catch(err => {
    console.error('💥 Server failed to start:', err.message);
    process.exit(1);
  });

