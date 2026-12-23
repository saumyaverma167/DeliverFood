import 'dotenv/config';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';
import { price, NEXT } from './order.js';

const { DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, PORT = 5000 } = process.env;
if (!JWT_SECRET || !ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Fill in server/.env');
const db = mysql.createPool({ host: DB_HOST, user: DB_USER, password: DB_PASSWORD, database: DB_NAME, charset: 'utf8mb4' });
const q = async (sql, args) => (await db.query(sql, args))[0];
await q("INSERT IGNORE INTO users(name,email,password,role) VALUES('Admin',?,?,'admin')", [ADMIN_EMAIL, await bcrypt.hash(ADMIN_PASSWORD, 10)]);

const app = express();
app.use(express.json());
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const h = fn => (req, res, next) => fn(req, res, next).catch(e => {
  console.error(e);
  res.status(e.status || 500).json({ error: e.status ? e.message : 'Server error' });
});
const session = u => ({ token: jwt.sign({ id: u.id, role: u.role }, JWT_SECRET, { expiresIn: '1d' }), name: u.name, role: u.role });

app.post('/api/register', h(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name?.trim() || !email?.includes('@') || !(password?.length >= 6)) fail('Enter name, email and a 6+ character password');
  if ((await q('SELECT id FROM users WHERE email=?', [email])).length) fail('Email already registered');
  const r = await q('INSERT INTO users(name,email,password) VALUES(?,?,?)', [name.trim(), email, await bcrypt.hash(password, 10)]);
  res.json(session({ id: r.insertId, name: name.trim(), role: 'customer' }));
}));
app.post('/api/login', h(async (req, res) => {
  const [u] = await q('SELECT * FROM users WHERE email=?', [String(req.body.email)]);
  if (!u || !(await bcrypt.compare(String(req.body.password), u.password))) fail('Wrong email or password', 401);
  res.json(session(u));
}));
app.get('/api/menu', h(async (req, res) => res.json({
  restaurants: await q('SELECT * FROM restaurants'),
  items: await q('SELECT * FROM items WHERE available=1'),
})));

app.use('/api', (req, res, next) => {
  try { req.user = jwt.verify(req.headers.authorization?.split(' ')[1], JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Please log in again' }); }
});
const admin = (req, res, next) => req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Admins only' });

app.post('/api/orders', h(async (req, res) => {
  const { cart, address, phone } = req.body;
  if (!address?.trim() || !/^\d{10}$/.test(phone)) fail('Enter an address and a 10-digit phone number');
  let order;
  try { order = price(cart, await q('SELECT * FROM items WHERE available=1')); } catch (e) { fail(e.message); }
  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    const [r] = await c.query('INSERT INTO orders(user_id,address,phone,total) VALUES(?,?,?,?)', [req.user.id, address.trim(), phone, order.total]);
    await c.query('INSERT INTO order_items VALUES ?', [order.lines.map(l => [r.insertId, l.id, l.qty, l.price])]);
    await c.commit();
    res.json({ id: r.insertId });
  } catch (e) { await c.rollback(); throw e; } finally { c.release(); }
}));
app.get('/api/orders', h(async (req, res) => {
  const all = req.user.role === 'admin';
  const orders = await q(`SELECT o.*, GROUP_CONCAT(CONCAT(i.name,' x ',oi.qty) SEPARATOR ', ') summary
    FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN items i ON i.id=oi.item_id
    ${all ? '' : 'WHERE o.user_id=?'} GROUP BY o.id ORDER BY o.id DESC`, all ? [] : [req.user.id]);
  res.json(orders.map(o => ({ ...o, next: all ? NEXT[o.status] : o.status === 'Placed' ? ['Cancelled'] : [] })));
}));
app.patch('/api/orders/:id', h(async (req, res) => {
  const [o] = await q('SELECT * FROM orders WHERE id=?', [req.params.id]);
  const isAdmin = req.user.role === 'admin';
  if (!o || (!isAdmin && o.user_id !== req.user.id)) fail('Order not found', 404);
  const { status } = req.body;
  if (!NEXT[o.status].includes(status) || (!isAdmin && !(o.status === 'Placed' && status === 'Cancelled')))
    fail('That status change is not allowed');
  const r = await q('UPDATE orders SET status=? WHERE id=? AND status=?', [status, o.id, o.status]);
  if (!r.affectedRows) fail('Order changed, please refresh');
  res.json({ ok: true });
}));
app.post('/api/items', admin, h(async (req, res) => {
  const { restaurantId, name, price: cost, veg } = req.body;
  if (!name?.trim() || !Number.isInteger(Number(cost)) || Number(cost) < 1) fail('Enter a name and whole-rupee price');
  await q('INSERT INTO items(restaurant_id,name,price,veg) VALUES(?,?,?,?)', [restaurantId, name.trim(), cost, !!veg]);
  res.json({ ok: true });
}));
app.delete('/api/items/:id', admin, h(async (req, res) => {
  await q('UPDATE items SET available=0 WHERE id=?', [req.params.id]); // keeps old orders intact
  res.json({ ok: true });
}));
app.listen(PORT, () => console.log(`DeliverFood API on http://localhost:${PORT}`));
