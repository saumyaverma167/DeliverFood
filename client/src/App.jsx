import { useEffect, useState } from 'react';

const fields = f => Object.fromEntries(new FormData(f));

export default function App() {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));
  const [page, setPage] = useState('menu');
  const [menu, setMenu] = useState({ restaurants: [], items: [] });
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState({});
  const [signup, setSignup] = useState(false);
  const [msg, setMsg] = useState('');
  const [search, setSearch] = useState('');
  const [cuisine, setCuisine] = useState('All');
  const [vegOnly, setVegOnly] = useState(false);
  const isAdmin = user?.role === 'admin';
  const logout = () => { localStorage.clear(); setUser(null); setCart({}); setOrders([]); setPage('menu'); };

  async function api(path, body, method = body ? 'POST' : 'GET') {
    const res = await fetch('/api' + path, { method, body: body && JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` } });
    const data = await res.json().catch(() => ({ error: 'Cannot reach the server' }));
    if (!res.ok) { if (res.status === 401 && user) logout(); throw new Error(data.error); }
    return data;
  }
  const run = async fn => { setMsg(''); try { await fn(); } catch (e) { setMsg(e.message); } };
  const loadMenu = async () => setMenu(await api('/menu'));
  const loadOrders = async () => setOrders(await api('/orders'));
  useEffect(() => { run(loadMenu); }, []);
  useEffect(() => {
    if (page !== 'orders' || !user) return;
    run(loadOrders);
    const timer = setInterval(() => loadOrders().catch(() => {}), 10000);
    return () => clearInterval(timer);
  }, [page, user]);

  const lines = menu.items.filter(i => cart[i.id]);
  const total = lines.reduce((a, i) => a + i.price * cart[i.id], 30);
  const change = (item, d) => {
    if (d > 0 && lines.some(l => l.restaurant_id !== item.restaurant_id)) return setMsg('Order from one restaurant at a time');
    setMsg(''); setCart({ ...cart, [item.id]: Math.min(20, Math.max(0, (cart[item.id] || 0) + d)) });
  };

  const auth = e => {
    e.preventDefault(); const body = fields(e.target);
    run(async () => {
      const u = await api(signup ? '/register' : '/login', body);
      localStorage.setItem('user', JSON.stringify(u)); setUser(u); setPage(u.role === 'admin' ? 'orders' : 'menu');
    });
  };
  const placeOrder = e => {
    e.preventDefault(); const body = fields(e.target);
    run(async () => {
      await api('/orders', { ...body, cart: lines.map(i => ({ id: i.id, qty: cart[i.id] })) });
      setCart({}); setPage('orders');
    });
  };

  if (!user) return (
    <main className="home">
      <section className="hero">
        <h1>DeliverFood</h1>
        <p>Hot food from 15 kitchens, delivered to your door.</p>
        <div className="floating" aria-hidden="true"><span>🍕</span><span>🍛</span><span>🍔</span><span>🍜</span></div>
      </section>
      <form className="card" onSubmit={auth}>
        <h2>{signup ? 'Create your account' : 'Welcome back'}</h2>
        {signup && <input name="name" placeholder="Name" required />}
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" minLength="6" required />
        <button>{signup ? 'Sign up' : 'Log in'}</button>
        <button type="button" className="ghost" onClick={() => setSignup(!signup)}>{signup ? 'Already registered? Log in' : 'New here? Sign up'}</button>
        <p role="status">{msg}</p>
      </form>
    </main>
  );

  const q = search.trim().toLowerCase();
  const shown = menu.restaurants
    .filter(r => cuisine === 'All' || r.cuisine === cuisine)
    .map(r => ({ ...r, dishes: menu.items.filter(i => i.restaurant_id === r.id && (!vegOnly || i.veg)
      && (i.name + ' ' + r.name).toLowerCase().includes(q)) }))
    .filter(r => r.dishes.length || (isAdmin && !q));
  const count = lines.reduce((a, i) => a + cart[i.id], 0);

  return (
    <>
      <header>
        <b>DeliverFood</b>
        <button onClick={() => setPage('menu')}>Food</button>
        <button onClick={() => setPage('orders')}>{isAdmin ? 'All orders' : 'My orders'}</button>
        {count > 0 && <button onClick={() => setPage('cart')}>Cart ({count})</button>}
        <button onClick={logout}>Log out</button>
      </header>
      <main>
        <p role="status">{msg}</p>

        {page === 'menu' && <>
          <h1>What would you like, {user.name}?</h1>
          <input className="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search dishes or restaurants" aria-label="Search" />
          <div className="chips">
            <button className={vegOnly ? 'on' : ''} aria-pressed={vegOnly} onClick={() => setVegOnly(!vegOnly)}>🟢 Veg only</button>
            {['All', ...new Set(menu.restaurants.map(r => r.cuisine))].map(c => (
              <button key={c} className={c === cuisine ? 'on' : ''} onClick={() => setCuisine(c)}>{c}</button>
            ))}
          </div>
          {!shown.length && <p>No dishes match. Try another search or filter.</p>}
          {shown.map(r => (
            <section key={r.id}>
              <div className="rhead"><h2>{r.name}</h2><span className="rating">★ {r.rating}</span><small>{r.cuisine}, {r.mins} min</small></div>
              <div className="grid">
                {r.dishes.map(i => (
                  <article key={i.id} className="dish">
                    <div className={'photo p' + (r.id % 5)}>
                      <span aria-hidden="true">{i.emoji}</span>
                      <img src={`/food/${i.id}.jpg`} alt="" onError={e => e.target.remove()} />
                    </div>
                    <div className="info">
                      <h3>{i.veg ? '🟢' : '🔴'} {i.name}</h3>
                      <b>₹{i.price}</b>
                      {isAdmin ? <button onClick={() => run(async () => { await api('/items/' + i.id, null, 'DELETE'); await loadMenu(); })}>Remove</button>
                        : cart[i.id] ? <div className="qty"><button onClick={() => change(i, -1)} aria-label={'Remove one ' + i.name}>−</button>{cart[i.id]}<button onClick={() => change(i, 1)} aria-label={'Add one ' + i.name}>+</button></div>
                        : <button onClick={() => change(i, 1)}>Add</button>}
                    </div>
                  </article>
                ))}
              </div>
              {isAdmin && (
                <form className="inline" onSubmit={e => { e.preventDefault(); const f = e.target;
                  run(async () => { await api('/items', { ...fields(f), restaurantId: r.id }); f.reset(); await loadMenu(); }); }}>
                  <input name="name" placeholder="New dish" required />
                  <input name="price" type="number" min="1" placeholder="Price ₹" required />
                  <label><input name="veg" type="checkbox" /> Veg</label>
                  <button>Add dish</button>
                </form>
              )}
            </section>
          ))}
          {count > 0 && <button className="cartbar" onClick={() => setPage('cart')}>{count} in cart, ₹{total}. View cart</button>}
        </>}

        {page === 'cart' && (
          <section className="card">
            <h1>Your cart</h1>
            {!lines.length && <p>Your cart is empty. Add something from the Food page.</p>}
            {lines.length > 0 && <>
              {lines.map(i => <div className="row" key={i.id}><span>{i.emoji} {i.name}</span>
                <span className="qty"><button onClick={() => change(i, -1)} aria-label={'Remove one ' + i.name}>−</button>{cart[i.id]}<button onClick={() => change(i, 1)} aria-label={'Add one ' + i.name}>+</button></span>
                <span>₹{i.price * cart[i.id]}</span></div>)}
              <div className="row"><span>Delivery fee</span><span>₹30</span></div>
              <div className="row"><b>Total (cash on delivery)</b><b>₹{total}</b></div>
              <form onSubmit={placeOrder}>
                <input name="address" placeholder="Delivery address" required />
                <input name="phone" pattern="\d{10}" placeholder="10-digit phone" required />
                <button>Place order</button>
              </form>
            </>}
          </section>
        )}

        {page === 'orders' && (
          <section>
            <h1>Orders</h1>
            {!orders.length && <p>No orders yet.</p>}
            {orders.map(o => (
              <article className="card" key={o.id}>
                <div className="row"><b>Order #{o.id}, ₹{o.total}</b><mark>{o.status}</mark></div>
                <p>{o.summary}</p>
                {isAdmin && <p>{o.address}, {o.phone}</p>}
                {o.next.map(s => <button key={s} onClick={() => run(async () => { await api('/orders/' + o.id, { status: s }, 'PATCH'); await loadOrders(); })}>
                  {s === 'Cancelled' ? 'Cancel order' : 'Mark ' + s}</button>)}
              </article>
            ))}
          </section>
        )}
      </main>
    </>
  );
}
