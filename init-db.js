// init-db.js
import Database from 'better-sqlite3';

function init() {
  const db = new Database('./db.sqlite');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE,
      password TEXT
    );

    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      author TEXT,
      price INTEGER,
      image TEXT
    );

    CREATE TABLE IF NOT EXISTS carts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      book_id INTEGER,
      qty INTEGER DEFAULT 1,
      FOREIGN KEY(user_id) REFERENCES users(id),
      FOREIGN KEY(book_id) REFERENCES books(id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      created_at TEXT,
      total INTEGER,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      book_id INTEGER,
      qty INTEGER,
      price INTEGER,
      FOREIGN KEY(order_id) REFERENCES orders(id),
      FOREIGN KEY(book_id) REFERENCES books(id)
    );
  `);

  // seed books if empty
  const row = db.prepare(`SELECT COUNT(1) as c FROM books`).get();
  if (row.c === 0) {
    const books = [
      ["Война и мир", "Лев Толстой", 1200, "https://picsum.photos/300/400?random=11"],
      ["Преступление и наказание", "Фёдор Достоевский", 900, "https://picsum.photos/300/400?random=12"],
      ["Мастер и Маргарита", "Михаил Булгаков", 800, "https://picsum.photos/300/400?random=13"],
      ["Анна Каренина", "Лев Толстой", 1100, "https://picsum.photos/300/400?random=14"]
    ];
    const insert = db.prepare(`INSERT INTO books (title,author,price,image) VALUES (?,?,?,?)`);
    const insertMany = db.transaction((books) => {
      for (const b of books) insert.run(...b);
    });
    insertMany(books);
    console.log('Seeded books');
  }

  db.close();
  console.log('DB initialized.');
}

init();
