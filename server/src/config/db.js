import mongoose from 'mongoose';

// Track connection state so the health endpoint can report it
export let dbStatus = { connected: false, error: null };

function safeErrorMessage(error, uri) {
  let message = error?.message || 'Unknown MongoDB connection error';
  message = message.replace(/mongodb(?:\+srv)?:\/\/[^@\s]+@/gi, 'mongodb://[redacted]@');
  if (uri) {
    try {
      const { username, password } = new URL(uri);
      for (const secret of [username, password, decodeURIComponent(username), decodeURIComponent(password)]) {
        if (secret) message = message.split(secret).join('[redacted]');
      }
    } catch {
      // The URI parser will report malformed configuration without logging its value.
    }
  }
  return message;
}

export default async function connectDB() {
  mongoose.connection.on('connected', () => {
    dbStatus.connected = true;
    dbStatus.error = null;
    console.log('✅ MongoDB connected');
  });
  mongoose.connection.on('disconnected', () => {
    dbStatus.connected = false;
    console.warn('⚠️  MongoDB disconnected');
  });

  if (!process.env.MONGO_URI) {
    const msg =
      'MONGO_URI environment variable is not set. ' +
      'Copy server/.env.example to server/.env and add your MongoDB connection string.';
    console.error('❌', msg);
    dbStatus.error = msg;
    return;
  }

  const uri = process.env.MONGO_URI;
  const isAtlas = uri.includes('mongodb+srv');

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    dbStatus.connected = true;
    dbStatus.error = null;
    const dbName = mongoose.connection.db?.databaseName || 'unknown';
    console.log(`✅ MongoDB connected (${isAtlas ? 'Atlas' : 'local'}) – db: ${dbName}`);
  } catch (err) {
    const message = safeErrorMessage(err, uri);
    dbStatus.error = message;
    console.error('');
    console.error('❌ MongoDB connection failed:', message);
    if (err.reason?.servers instanceof Map) {
      for (const [address, server] of err.reason.servers) {
        if (server.error) {
          console.error(`   MongoDB node ${address}: ${safeErrorMessage(server.error, uri)}`);
        }
      }
    }
    if (isAtlas) {
      console.error('   Check your Atlas cluster URI, username, password and IP whitelist.');
    } else {
      console.error('   Make sure MongoDB is running locally (mongod) on the URI:', uri);
    }
    console.error('');
    console.error('⚠️  Server will start anyway — health endpoint and static routes work.');
    console.error('   Database-dependent routes will return 503 until MongoDB is available.');
    console.error('');
    // DON'T throw — let the server start so health checks and debugging still work
  }

}
