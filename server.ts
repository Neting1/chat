import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createServer } from 'http';
import { Server } from 'socket.io';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import cors from 'cors';
import path from 'path';
import * as admin from 'firebase-admin';

// Initialize Firebase Admin for token verification
admin.initializeApp({
  projectId: 'chat-3578d'
});

async function startServer() {
  const app = express();
  const PORT = 3000;
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: '*' }
  });

  app.use(cors());
  app.use(express.json());

  // Initialize SQLite Database
  const db = await open({
    filename: './database.sqlite',
    driver: sqlite3.Database
  });

  // Drop existing tables to update schema for Firebase UID (TEXT)
  await db.exec(`
    DROP TABLE IF EXISTS group_members;
    DROP TABLE IF EXISTS groups;
    DROP TABLE IF EXISTS messages;
    DROP TABLE IF EXISTS users;

    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      role TEXT DEFAULT 'student',
      status TEXT DEFAULT 'offline',
      last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id TEXT NOT NULL,
      receiver_id TEXT,
      group_id INTEGER,
      content TEXT NOT NULL,
      status TEXT DEFAULT 'sent',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(sender_id) REFERENCES users(id),
      FOREIGN KEY(receiver_id) REFERENCES users(id)
    );

    CREATE TABLE groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(created_by) REFERENCES users(id)
    );

    CREATE TABLE group_members (
      group_id INTEGER,
      user_id TEXT,
      joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (group_id, user_id),
      FOREIGN KEY(group_id) REFERENCES groups(id),
      FOREIGN KEY(user_id) REFERENCES users(id)
    );
  `);

  // Middleware to verify Firebase ID Token
  const authenticateToken = async (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.sendStatus(401);

    try {
      const decodedToken = await admin.auth().verifyIdToken(token);
      req.user = decodedToken;
      next();
    } catch (error) {
      console.error('Error verifying token:', error);
      res.sendStatus(403);
    }
  };

  // Auth Routes
  app.post('/api/auth/sync', authenticateToken, async (req: any, res) => {
    try {
      const { uid, email, name } = req.user;
      const username = req.body.username || name || email.split('@')[0];
      
      // Check if user exists
      let user = await db.get('SELECT * FROM users WHERE id = ?', [uid]);
      
      if (!user) {
        // Create user
        await db.run(
          'INSERT INTO users (id, username, email, status) VALUES (?, ?, ?, "online")',
          [uid, username, email]
        );
        user = await db.get('SELECT * FROM users WHERE id = ?', [uid]);
      } else {
        // Update status
        await db.run('UPDATE users SET status = "online", last_seen = CURRENT_TIMESTAMP WHERE id = ?', [uid]);
      }
      
      res.json({ user });
    } catch (error) {
      console.error('Sync error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.get('/api/auth/me', authenticateToken, async (req: any, res) => {
    try {
      const user = await db.get('SELECT id, username, email, role, status, last_seen FROM users WHERE id = ?', [req.user.uid]);
      if (!user) return res.status(404).json({ error: 'User not found' });
      res.json({ user });
    } catch (error) {
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // API Routes
  app.get('/api/users', authenticateToken, async (req: any, res) => {
    const users = await db.all('SELECT id, username, email, role, status, last_seen FROM users WHERE id != ?', [req.user.uid]);
    res.json(users);
  });

  app.get('/api/messages/:userId', authenticateToken, async (req: any, res) => {
    const messages = await db.all(
      `SELECT * FROM messages 
       WHERE (sender_id = ? AND receiver_id = ?) 
          OR (sender_id = ? AND receiver_id = ?) 
       ORDER BY created_at ASC`,
      [req.user.uid, req.params.userId, req.params.userId, req.user.uid]
    );
    res.json(messages);
  });

  // Socket.io for Real-time Chat
  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error('Authentication error'));
    
    try {
      const decodedToken = await admin.auth().verifyIdToken(token);
      socket.data.user = decodedToken;
      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });

  const userSockets = new Map();

  io.on('connection', async (socket) => {
    const userId = socket.data.user.uid;
    userSockets.set(userId, socket.id);
    
    await db.run('UPDATE users SET status = "online" WHERE id = ?', [userId]);
    io.emit('user_status', { userId, status: 'online' });

    socket.on('send_message', async (data) => {
      const { receiverId, content } = data;
      const result = await db.run(
        'INSERT INTO messages (sender_id, receiver_id, content) VALUES (?, ?, ?)',
        [userId, receiverId, content]
      );
      
      const message = await db.get('SELECT * FROM messages WHERE id = ?', [result.lastID]);
      
      // Send to receiver if online
      const receiverSocketId = userSockets.get(receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('receive_message', message);
      }
      
      // Send back to sender for confirmation
      socket.emit('message_sent', message);
    });

    socket.on('typing', (data) => {
      const receiverSocketId = userSockets.get(data.receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('typing', { userId, isTyping: data.isTyping });
      }
    });

    socket.on('disconnect', async () => {
      userSockets.delete(userId);
      await db.run('UPDATE users SET status = "offline", last_seen = CURRENT_TIMESTAMP WHERE id = ?', [userId]);
      io.emit('user_status', { userId, status: 'offline', lastSeen: new Date().toISOString() });
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);
