// server.js
import express from 'express';
import cors from 'cors';
import Database from 'better-sqlite3';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

const SECRET = 'change_this_secret_in_prod';
const app = express();
app.use(cors());
app.use(express.json());

// --- DB ---
const db = new Database('./db.sqlite');

// --- Auth helpers ---
function createUser(username, password) {
  const hash = bcrypt.hashSync(password, 10);
  const stmt = db.prepare(`INSERT INTO users (username, password) VALUES (?, ?)`);
  const info = stmt.run(username, hash);
  return info.lastInsertRowid;
}

function findUserByUsername(username) {
  return db.prepare(`SELECT * FROM users WHERE username = ?`).get(username);
}

function signToken(user) {
  return jwt.sign({ id: user.id, username: user.username }, SECRET, { expiresIn: '7d' });
}

function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ message: 'No token' });
  const token = auth.replace('Bearer ', '');
  try {
    const payload = jwt.verify(token, SECRET);
    req.user = payload;
    next();
  } catch (e) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

// --- Routes ---

// register
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'Missing fields' });
  const exists = findUserByUsername(username);
  if (exists) return res.status(400).json({ message: 'User exists' });
  const id = createUser(username, password);
  res.json({ message: 'Registered', userId: id });
});

// login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = findUserByUsername(username);
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });
  const ok = bcrypt.compareSync(password, user.password);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });
  const token = signToken(user);
  res.json({ token, user: { id: user.id, username: user.username } });
});

// list books
app.get('/api/books', (req, res) => {
  const books = db.prepare(`SELECT * FROM books`).all();
  res.json(books);
});

// cart
app.get('/api/cart', authMiddleware, (req, res) => {
  const userId = req.user.id;
  const items = db.prepare(`
    SELECT c.id as cart_id, b.* , c.qty
    FROM carts c JOIN books b ON b.id = c.book_id
    WHERE c.user_id = ?
  `).all(userId);
  res.json(items);
});

app.post('/api/cart', authMiddleware, (req, res) => {
  const userId = req.user.id;
  const { bookId, qty = 1 } = req.body; // ✅ исправлено

  // проверяем, есть ли уже эта книга в корзине
  const existing = db.prepare(
    `SELECT * FROM carts WHERE user_id = ? AND book_id = ?`
  ).get(userId, bookId);

  if (existing) {
    db.prepare(`UPDATE carts SET qty = qty + ? WHERE id = ?`)
      .run(qty, existing.id);
  } else {
    db.prepare(`INSERT INTO carts (user_id, book_id, qty) VALUES (?,?,?)`)
      .run(userId, bookId, qty);
  }

  const items = db.prepare(`
    SELECT c.id as cart_id, b.* , c.qty
    FROM carts c JOIN books b ON b.id = c.book_id
    WHERE c.user_id = ?
  `).all(userId);

  res.json({ message: 'Added to cart', cart: items });
});
const PORT = 3001;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});


