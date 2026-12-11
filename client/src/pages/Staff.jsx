import React, { useState } from 'react';
import { api, money } from '../api.js';
import { Feedback, Frame, useResource } from '../ui.jsx';

function ActionForm({ title, onSubmit, children, button, clear = false }) {
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await onSubmit(Object.fromEntries(new FormData(form)));
      if (clear) form.reset();
      setMessage('Saved.');
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  return <form className="form" onSubmit={submit}>
    {title && <h2>{title}</h2>}{children}
    <button className="button" disabled={busy}>{button}</button>
    {(error || message) && <Feedback error={error}>{message}</Feedback>}
  </form>;
}

function Stock({ product, reload }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!window.confirm(`Delete ${product.name} from the shop?`)) return;
    setBusy(true);
    setError('');
    try { await api(`/manager/products/${product._id}`, { method: 'DELETE' }); reload(); }
    catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  return <article className="panel">
    <h3>{product.name}</h3><p>{product.category?.name} · {money(product.price)} · {product.quantity} in stock</p>
    <ActionForm button="Update stock" onSubmit={async data => {
      await api(`/manager/products/${product._id}/stock`, { method: 'PATCH', data: { quantity: Number(data.quantity) } });
      reload();
    }}><label>Available units<input type="number" name="quantity" min="0" max="100000" defaultValue={product.quantity} required /></label></ActionForm>
    <button className="text-button danger" onClick={remove} disabled={busy}>Delete product</button>
    {error && <Feedback error={error} />}
  </article>;
}

export function ManagerPage() {
  const { value, error, reload } = useResource('/manager/store');
  async function save(path, method, data) {
    await api(path, { method, data });
    reload();
  }
  if (!value) return <Frame title="Store manager"><Feedback error={error}>Loading store…</Feedback></Frame>;
  const { store, categories, products } = value;
  return <Frame title="Store manager">
    <div className="staff-grid">
      <section className="panel"><ActionForm title={store ? 'Store details' : 'Add your store'} button={store ? 'Update store' : 'Create store'}
        onSubmit={data => save('/manager/store', store ? 'PATCH' : 'POST', data)}>
        <label>Store name<input name="name" defaultValue={store?.name} required /></label>
        <label>Address<textarea name="address" defaultValue={store?.address} required /></label>
        <label>Google Maps link<input name="mapsUrl" type="url" defaultValue={store?.mapsUrl} /></label>
      </ActionForm></section>
      {store && <section className="panel"><ActionForm title="Product categories" button="Add category" clear
        onSubmit={data => save('/manager/categories', 'POST', data)}>
        <label>Category name<input name="name" required /></label>
      </ActionForm>{categories.length > 0 && <ul>{categories.map(category => <li key={category._id}>{category.name}</li>)}</ul>}</section>}
      {store && categories.length > 0 && <section className="panel"><ActionForm title="Add a product" button="Publish product" clear
        onSubmit={data => save('/manager/products', 'POST', { ...data, price: Math.round(Number(data.price) * 100), quantity: Number(data.quantity) })}>
        <label>Product name<input name="name" required /></label>
        <label>Description<textarea name="description" required /></label>
        <label>Category<select name="category" required>{categories.map(category => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label>
        <label>Price in INR<input name="price" type="number" min="0.01" max="1000000" step="0.01" required /></label>
        <label>Stock<input name="quantity" type="number" min="0" max="100000" required /></label>
        <label>Image URL<input name="image" type="url" /></label>
      </ActionForm></section>}
    </div>
    {store && <><h2 className="section-title">Inventory</h2>
      {products.length === 0 && <p>No products yet.</p>}
      <div className="staff-grid">{products.map(product => <Stock key={product._id} product={product} reload={reload} />)}</div></>}
  </Frame>;
}

export function AdminPage() {
  const { value, error, reload } = useResource('/admin/accounts');
  async function save(path, data) {
    await api(path, { method: 'POST', data });
    reload();
  }
  if (!value) return <Frame title="Admin dashboard"><Feedback error={error}>Loading accounts…</Feedback></Frame>;
  return <Frame title="Admin dashboard">
    <div className="metrics">{[['Customers', value.customers.length], ['Store managers', value.managers.length], ['Stores', value.stores], ['Orders', value.orders]].map(([label, total]) =>
      <div key={label} className="panel"><strong>{total}</strong><p>{label}</p></div>)}</div>
    <div className="staff-grid">
      <section className="panel"><ActionForm title="Add a store manager" button="Create manager account" clear onSubmit={data => save('/admin/managers', data)}>
        <label>Name<input name="name" required /></label><label>Mobile number<input name="mobile" type="tel" required /></label>
        <label>Email<input name="email" type="email" required /></label><label>Initial password<input name="password" type="password" autoComplete="new-password" minLength="8" required /></label>
      </ActionForm></section>
      <section className="panel"><h2>Store managers</h2>
        {value.managers.length === 0 && <p>No managers yet.</p>}
        {value.managers.map(manager => <div className="record" key={manager._id}><strong>{manager.name}</strong>
          <p>{manager.email} · {manager.mobile}</p><p>{manager.store?.name || 'Store setup pending'}</p></div>)}
      </section>
    </div>
    <h2 className="section-title">Customers</h2>
    {value.customers.length === 0 && <p>No customers yet.</p>}
    <div className="staff-grid">{value.customers.map(customer => <article className="panel" key={customer._id}>
      <h3>{customer.name}</h3><p>{customer.email} · {customer.mobile}</p>
      <p>{customer.orders.length} orders · {customer.carts.filter(cart => cart.state === 'open').length} open carts</p>
      <ActionForm button="Create cart" clear onSubmit={data => save(`/admin/customers/${customer._id}/carts`, data)}>
        <label>New cart name<input name="name" maxLength={80} required /></label></ActionForm>
    </article>)}</div>
  </Frame>;
}
