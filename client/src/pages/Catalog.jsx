import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, Heart, ImageOff, Search, ShoppingBag } from 'lucide-react';
import { api, money, track } from '../api.js';
import { Feedback, Frame, useResource } from '../ui.jsx';

export function ProductImage({ product }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [product.image]);
  return product.image && !broken
    ? <img src={product.image} alt={product.name} onError={() => setBroken(true)} loading="lazy" />
    : <div className="placeholder" aria-label="Product image unavailable"><ImageOff size={28} /></div>;
}

function Card({ product, account, saved, onSave }) {
  const link = `#/product/${product._id}`;
  const open = () => track(account, 'product_click', product._id);
  return <article className="product">
    <div className="product-media">
      <a href={link} onClick={open} aria-label={`View ${product.name}`}><ProductImage product={product} /></a>
      {!account || account.role === 'customer' ? <button className="heart" aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'} aria-pressed={saved}
        onClick={() => onSave(product, saved)}><Heart size={19} fill={saved ? 'currentColor' : 'none'} /></button> : null}
    </div>
    <div className="product-info"><div><small>{product.category?.name || 'Clothing'}</small><h3><a href={link} onClick={open}>{product.name}</a></h3></div><strong>{money(product.price)}</strong></div>
    {!product.quantity && <small>Out of stock</small>}
  </article>;
}

function ProductGrid({ products, account, saved, onSave }) {
  return <div className="product-grid">{products.map(product =>
    <Card key={product._id} product={product} account={account} saved={saved.has(product._id)} onSave={onSave} />)}</div>;
}

function CustomerCatalog({ account, products, notify }) {
  const wishlist = useResource('/wishlist');
  const [error, setError] = useState('');
  async function save(product, saved) {
    setError('');
    try {
      await api(`/wishlist/${product._id}`, { method: saved ? 'DELETE' : 'PUT' });
      wishlist.reload();
      notify(saved ? 'Removed from your wishlist.' : 'Saved to your wishlist.');
    } catch (error) { setError(error.message); }
  }
  return <>{(error || wishlist.error) && <Feedback error={error || wishlist.error} />}
    <ProductGrid products={products} account={account} saved={new Set(wishlist.value?.map(item => item._id))} onSave={save} /></>;
}

export function Catalog({ account, signIn, notify }) {
  const { value, error } = useResource('/products');
  const [selected, setSelected] = useState('All pieces');
  const [search, setSearch] = useState('');
  useEffect(() => track(account, 'catalog_view'), [account?._id]);
  const products = value ?? [];
  const categories = ['All pieces', ...new Set(products.map(item => item.category?.name).filter(Boolean))];
  const matches = products.filter(item => (selected === categories[0] || item.category?.name === selected)
    && `${item.name} ${item.description}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <>
    <section className="shell hero">
      <div className="hero-copy"><p className="eyebrow">THE EVERYDAY COLLECTION</p><h1>Made to<br /> be worn<span>.</span></h1>
        <p>Easy layers and everyday staples for wherever the day takes you.</p>
        <button className="button" onClick={() => document.getElementById('collection').scrollIntoView({ behavior: 'smooth' })}>Explore the collection <ArrowDown size={18} /></button>
      </div>
      <img className="hero-image" src="https://www.hola.com/horizon/landscape/52a4a17d76ec-wu0a6261-1.jpg" alt="Model wearing a relaxed neutral jacket" fetchPriority="high" />
    </section>
    <section id="collection" className="shell collection"><div className="collection-heading">
      <div><p className="eyebrow">THE SHOP</p><h2>Everyday essentials</h2></div>
      <label className="search"><Search size={19} /><input aria-label="Search clothing" placeholder="Search clothing" value={search} onChange={event => setSearch(event.target.value)} /></label>
    </div>
      <div className="filters">{categories.map(category =>
        <button type="button" key={category} aria-pressed={selected === category} onClick={() => setSelected(category)}>{category}</button>)}</div>
      {error ? <Feedback error={error} /> : !value ? <Feedback>Loading the collection…</Feedback> :
        !matches.length ? <Feedback>No products match your selection.</Feedback> :
        account?.role === 'customer' ? <CustomerCatalog account={account} products={matches} notify={notify} /> :
          <ProductGrid products={matches} account={account} saved={new Set()} onSave={signIn} />}
    </section>
  </>;
}

function CartPicker({ product, notify, fromWishlist, onAdded }) {
  const carts = useResource('/carts');
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const cart = carts.value?.find(item => item._id === selected) ?? carts.value?.[0];
  async function add(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(`/carts/${cart._id}/items/${product._id}`, { method: 'PUT', data: { quantity: 1, add: true, fromWishlist } });
      notify(`Added to ${cart.name}.`);
      onAdded?.();
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  if (!product.quantity) return <Feedback>Out of stock.</Feedback>;
  if (carts.error) return <Feedback error={carts.error} />;
  if (!carts.value) return <Feedback>Loading carts…</Feedback>;
  if (!cart) return <Feedback>Ask an administrator to add a cart to your account.</Feedback>;
  return <form className="inline-form" onSubmit={add}>
    <select aria-label="Choose a cart" value={cart._id} onChange={event => setSelected(event.target.value)}>
      {carts.value.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}
    </select>
    <button className="button" disabled={busy}><ShoppingBag size={17} />{fromWishlist ? 'Move to bag' : 'Add to bag'}</button>
    {error && <Feedback error={error} />}
  </form>;
}

function SaveProduct({ product, notify }) {
  const wishlist = useResource('/wishlist');
  const [error, setError] = useState('');
  const saved = wishlist.value?.some(item => item._id === product._id);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    setError('');
    try {
      await api(`/wishlist/${product._id}`, { method: saved ? 'DELETE' : 'PUT' });
      wishlist.reload();
      notify(saved ? 'Removed from your wishlist.' : 'Saved to your wishlist.');
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  return <><button className="button secondary" disabled={busy || !wishlist.value} onClick={save}><Heart size={18} fill={saved ? 'currentColor' : 'none'} />
    {saved ? 'Remove from wishlist' : 'Save to wishlist'}</button>
    {(error || wishlist.error) && <Feedback error={error || wishlist.error} />}</>;
}

function Share({ product, notify }) {
  const link = `${window.location.origin}${window.location.pathname}#/product/${product._id}`;
  const encoded = encodeURIComponent(link);
  const title = encodeURIComponent(product.name);
  const [error, setError] = useState('');
  async function copy() {
    try { await navigator.clipboard.writeText(link); notify('Product link copied.'); }
    catch { setError('Copy the public link from the field below.'); }
  }
  return <div className="share"><h2>Share this piece</h2>
    <div className="share-links"><a href={`https://wa.me/?text=${title}%20${encoded}`} target="_blank" rel="noreferrer">WhatsApp</a>
      <a href={`https://t.me/share/url?url=${encoded}&text=${title}`} target="_blank" rel="noreferrer">Telegram</a>
      <a href={`mailto:?subject=${title}&body=${encoded}`}>Email</a>
      <button className="text-button" onClick={copy}>Copy link</button></div>
    {error && <Feedback error={error} />}
    <input className="public-link" aria-label="Public product link" readOnly value={link} onFocus={event => event.target.select()} />
  </div>;
}

export function ProductPage({ id, account, signIn, notify }) {
  const { value: item, error } = useResource(`/products/${encodeURIComponent(id)}`);
  useEffect(() => { if (item?._id) track(account, 'product_view', item._id); }, [account?._id, item?._id]);
  if (!item) return <Frame title={error ? 'Product unavailable' : 'Loading product'}>{error && <Feedback error={error} />}<a href="#/">Return to shop</a></Frame>;
  return <section className="shell interior"><a className="back" href="#/"><ArrowLeft size={18} /> Back to the collection</a>
    <div className="detail"><div className="detail-image"><ProductImage product={item} /></div>
      <div><p className="eyebrow">{item.category?.name}</p><h1>{item.name}</h1><strong className="price">{money(item.price)}</strong>
        <p>{item.description}</p><p>Sold by {item.store?.name}</p>
        {item.store?.mapsUrl && <a href={item.store.mapsUrl} target="_blank" rel="noreferrer">View store on Google Maps <ArrowRight size={14} /></a>}
        <div className="detail-actions">{account?.role === 'customer' ? <>
          <CartPicker product={item} notify={notify} /><SaveProduct product={item} notify={notify} />
        </> : !account && <button className="button" onClick={signIn}>Sign in to shop</button>}</div>
        <Share product={item} notify={notify} />
      </div></div>
  </section>;
}

export function WishlistPage({ notify }) {
  const { value, error, reload } = useResource('/wishlist');
  const [actionError, setError] = useState('');
  async function remove(id) {
    setError('');
    try { await api(`/wishlist/${id}`, { method: 'DELETE' }); reload(); }
    catch (error) { setError(error.message); }
  }
  return <Frame title="Your wishlist">
    {(error || actionError) && <Feedback error={error || actionError} />}
    {!value && !error && <Feedback>Loading wishlist…</Feedback>}
    {value?.length === 0 && <p>Your wishlist is empty. <a href="#/">Browse the collection</a></p>}
    <div className="stack">{value?.map(item => <article className="panel line-item" key={item._id}>
      <a className="thumbnail" href={`#/product/${item._id}`}><ProductImage product={item} /></a>
      <div><h2><a href={`#/product/${item._id}`}>{item.name}</a></h2><p>{money(item.price)}</p>
        <CartPicker product={item} notify={notify} fromWishlist onAdded={reload} />
        <button className="text-button" onClick={() => remove(item._id)}>Remove</button></div>
    </article>)}</div>
  </Frame>;
}
