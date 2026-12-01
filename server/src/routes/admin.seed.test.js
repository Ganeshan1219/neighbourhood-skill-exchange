import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import adminRouter from './admin.js';

test('skill seed endpoint requires authentication and an admin role', async () => {
  const previousSecret = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  const secret = 'skill-seed-route-test-secret-with-adequate-length';
  const userId = '64b000000000000000000001';
  process.env.JWT_SECRET = secret;
  User.findById = async () => ({ _id: userId, active: true, role: 'user' });

  const app = express();
  app.use('/api/admin', adminRouter);
  const server = app.listen(0);

  try {
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const url = `http://127.0.0.1:${server.address().port}/api/admin/skills/seed`;

    const unauthenticated = await fetch(url, { method: 'POST' });
    assert.equal(unauthenticated.status, 401);

    const token = jwt.sign({ id: userId }, secret);
    const nonAdmin = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(nonAdmin.status, 403);
  } finally {
    User.findById = originalFindById;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
});
