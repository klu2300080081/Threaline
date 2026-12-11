import React, { useState } from 'react';
import { ArrowRight, Trash2 } from 'lucide-react';
import { api, money } from '../api.js';
import { Feedback, Frame, useResource } from '../ui.jsx';
import { ProductImage } from './Catalog.jsx';

export function SignIn({ onSession }) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = Object.fromEntries(new FormData(event.currentTarget));
      onSession(await api(register ? '/register' : '/login', { method: 'POST', data }));
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  return <Frame title={register ? 'Create your account' : 'Sign in'}>
    <form className="panel form narrow" onSubmit={submit}>
      {register && <><label>Name<input name="name" autoComplete="name" required maxLength={100} /></label>
        <label>Mobile number<input name="mobile" type="tel" autoComplete="tel" required /></label></>}
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} required /></label>
      {error && <Feedback error={error} />}
      <button className="button" disabled={busy}>{register ? 'Create account' : 'Sign in'} <ArrowRight size={16} /></button>
      <button className="text-button" type="button" onClick={() => { setRegister(!register); setError(''); }}>
        {register ? 'Already have an account? Sign in' : 'New to Threadline? Create an account'}
      </button>
    </form>
  </Frame>;
}

export function AccountPage({ account, update, signOut }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      update(await api('/me/address', { method: 'PATCH', data: Object.fromEntries(new FormData(event.currentTarget)) }));
      setMessage('Delivery address updated.');
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  return <Frame title="Your account"><section className="panel narrow">
    <h2>{account.name}</h2><p>{account.email}</p><p>{account.mobile}</p>
    {account.role === 'customer' && <form className="form" onSubmit={save}>
      <label>Delivery address<textarea name="address" defaultValue={account.address} maxLength={500} required /></label>
      {(message || error) && <Feedback error={error}>{message}</Feedback>}
      <button className="button" disabled={busy}>Save address</button>
    </form>}
    <button className="text-button" onClick={signOut}>Sign out</button>
  </section></Frame>;
}

function CartContents({ cart, account, reload, notify }) {
  const [paymentMode, setPayment] = useState('cod');
  const [testResult, setResult] = useState('approved');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const endpoint = `/carts/${cart._id}`;
  async function run(path, options, done) {
    setBusy(true);
    setError('');
    try { await api(path, options); done(); }
    catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  const change = (product, quantity) => run(`${endpoint}/items/${product}`, { method: 'PUT', data: { quantity } }, reload);
  return <div className="cart-layout"><section className="panel stack">
    <h2>{cart.name}</h2>
    {cart.items.length === 0 && <p>This cart is empty. <a href="#/">Browse the collection</a></p>}
    {cart.items.map(({ product, quantity, available }) => <div key={product._id} className="line-item">
      <span className="thumbnail"><ProductImage product={product} /></span>
      <div><h3>{product.name}</h3><p>{money(product.price)} · {quantity} {quantity === 1 ? 'piece' : 'pieces'}</p>
        {!available && <p className="error">Requested quantity unavailable.</p>}
        <div className="inline-form">
          <button className="small-button" aria-label={`Decrease quantity of ${product.name}`} disabled={busy || quantity === 1} onClick={() => change(product._id, quantity - 1)}>−</button>
          <button className="small-button" aria-label={`Increase quantity of ${product.name}`} disabled={busy || !available || quantity >= Math.min(product.quantity, 99)} onClick={() => change(product._id, quantity + 1)}>+</button>
          <button className="text-button" disabled={busy} onClick={() => change(product._id, 0)}>Remove</button>
        </div>
      </div></div>)}
    <button className="text-button danger" disabled={busy} onClick={() => {
      if (window.confirm(`Delete ${cart.name}?`)) run(endpoint, { method: 'DELETE' }, () => { reload(); notify('Cart deleted.'); });
    }}><Trash2 size={15} /> Delete cart</button>
    {error && <Feedback error={error} />}
  </section><section className="panel">
    <h2>Order summary</h2><p>{cart.totalProducts} {cart.totalProducts === 1 ? 'piece' : 'pieces'}</p>
    <p className="price">{money(cart.totalPrice)}</p>
    <form className="form" onSubmit={event => {
      event.preventDefault();
      run(`${endpoint}/checkout`, { method: 'POST', data: { paymentMode, testResult } }, () => {
        notify('Order placed.'); window.location.hash = '/orders';
      });
    }}>
      <label>Payment method<select value={paymentMode} onChange={event => setPayment(event.target.value)}>
        <option value="cod">Cash on delivery</option><option value="online">Online test payment</option>
      </select></label>
      {paymentMode === 'online' && <label>Test result<select value={testResult} onChange={event => setResult(event.target.value)}>
        <option value="approved">Simulate approval</option><option value="declined">Simulate decline</option>
      </select></label>}
      {account.address ? <p>Deliver to {account.address}</p> : <a href="#/account">Add a delivery address</a>}
      <button className="button" disabled={busy || !account.address || !cart.items.length || cart.items.some(item => !item.available)}>Place order <ArrowRight size={16} /></button>
    </form>
  </section></div>;
}
export function CartPage({ account, notify }) {
  const { value, error, reload } = useResource('/carts');
  const [selected, setSelected] = useState('');
  const cart = value?.find(item => item._id === selected) ?? value?.[0];
  return <Frame title="Your shopping bag">
    {error && <Feedback error={error} />}
    {!value && !error && <Feedback>Loading carts…</Feedback>}
    {value?.length === 0 && <p>Ask an administrator to add a cart to your account.</p>}
    {cart && <><label className="cart-choice">Active cart<select value={cart._id} onChange={event => setSelected(event.target.value)}>
      {value.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}
    </select></label><CartContents key={cart._id} cart={cart} account={account} notify={notify} reload={reload} /></>}
  </Frame>;
}

export function OrdersPage() {
  const { value, error } = useResource('/orders');
  return <Frame title="Your orders">
    {error && <Feedback error={error} />}
    {!value && !error && <Feedback>Loading orders…</Feedback>}
    {value?.length === 0 && <p>You haven’t placed an order yet.</p>}
    <div className="stack">{value?.map(order => <article className="panel" key={order._id}>
      <h2>Order {order._id.slice(-8).toUpperCase()}</h2>
      <p>{new Date(order.timestamp).toLocaleString()} · {order.status === 'placed' ? 'Placed' : order.status}</p>
      <ul>{order.items.map(item => <li key={item.product}>{item.name} × {item.quantity} · {money(item.price * item.quantity)}</li>)}</ul>
      <p>{order.address}</p><strong>{money(order.price)}</strong>
      <p>{order.paymentMode === 'cod' ? 'Cash due on delivery' : 'Test payment approved'}</p>
    </article>)}</div>
  </Frame>;
}
