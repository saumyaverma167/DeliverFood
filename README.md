# DeliverFood
Online food ordering and delivery tracking. React (Vite), Node.js, Express, MySQL, JWT.

## Run on Windows (Node.js 18+, MySQL 8)
1. Run `server/schema.sql` in MySQL Workbench.
2. In `server`: `copy .env.example .env`, edit it, `npm install`, `npm start`
3. In `client`: `npm install`, `npm run dev`, open http://localhost:5173
4. Admin logs in with ADMIN_EMAIL and ADMIN_PASSWORD. Customers register in the app.

## Report notes
- Modules: authentication (customer/admin), menu, cart, ordering, status tracking.
- Tables: users, restaurants, items, orders, order_items.
- Order flow: Placed, Preparing, Out for delivery, Delivered; cancel before dispatch (customers only while Placed).
- Prices are calculated on the server; order_items keeps the price at time of order.
Dish photos: put JPGs in `client/public/food/` named by item id (1.jpg, 2.jpg); emoji show until then. Ratings and delivery times are sample data.
- Future scope: online payment, delivery partner role, live map, ratings, adding restaurants from the app.
