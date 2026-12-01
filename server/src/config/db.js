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

export function safeErrorSummary(error, uri) {
  const details = [error?.name, error?.code].filter(Boolean).join(' ');
  const message = safeErrorMessage(error, uri);
  return details ? `${details}: ${message}` : message;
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
      ...(isAtlas && { tls: true }),
      tlsAllowInvalidCertificates: false,
      tlsAllowInvalidHostnames: false,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    dbStatus.connected = true;
    dbStatus.error = null;
    const dbName = mongoose.connection.db?.databaseName || 'unknown';
    console.log(`✅ MongoDB connected (${isAtlas ? 'Atlas' : 'local'}) – db: ${dbName}`);
  } catch (err) {
    const message = safeErrorSummary(err, uri);
    dbStatus.error = message;
    console.error('');
    console.error('❌ MongoDB connection failed:', message);
    if (err.reason?.servers instanceof Map) {
      for (const [address, server] of err.reason.servers) {
        if (server.error) {
          console.error(`   MongoDB node ${address}: ${safeErrorSummary(server.error, uri)}`);
        }
      }
    }
    if (isAtlas) {
      console.error('   Atlas TLS certificate and hostname verification are enabled.');
      console.error('   Check the Atlas cluster URI, database credentials and network access list.');
    } else {
      console.error('   Check that the MongoDB host is reachable and the connection URI is correct.');
    }
    console.error('');
    console.error('⚠️  Server will start anyway — health endpoint and static routes work.');
    console.error('   Database-dependent routes will return 503 until MongoDB is available.');
    console.error('');
    // DON'T throw — let the server start so health checks and debugging still work
  }

}
