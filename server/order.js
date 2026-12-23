export const DELIVERY_FEE = 30;
export const NEXT = { Placed: ['Preparing', 'Cancelled'], Preparing: ['Out for delivery', 'Cancelled'],
  'Out for delivery': ['Delivered'], Delivered: [], Cancelled: [] };
// prices come from the database, never from the browser
export function price(cart, items) {
  if (!Array.isArray(cart) || !cart.length) throw new Error('Your cart is empty');
  if (new Set(cart.map(c => c.id)).size !== cart.length) throw new Error('Duplicate item');
  const lines = cart.map(c => {
    const item = items.find(i => i.id === c.id);
    if (!item) throw new Error('An item is no longer available');
    if (!Number.isInteger(c.qty) || c.qty < 1 || c.qty > 20) throw new Error('Quantity must be 1 to 20');
    return { id: item.id, qty: c.qty, price: item.price, restaurant: item.restaurant_id };
  });
  if (new Set(lines.map(l => l.restaurant)).size > 1) throw new Error('Order from one restaurant at a time');
  return { lines, total: lines.reduce((a, l) => a + l.qty * l.price, DELIVERY_FEE) };
}
