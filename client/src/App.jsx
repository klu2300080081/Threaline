import React, { useEffect, useState } from 'react';
import { ArrowUpRight, CircleHelp, Heart, Package, ShoppingBag, UserRound } from 'lucide-react';
import { api } from './api.js';
import { Catalog, ProductPage, WishlistPage } from './pages/Catalog.jsx';
import { AccountPage, CartPage, OrdersPage, SignIn } from './pages/Customer.jsx';
import { AdminPage, ManagerPage } from './pages/Staff.jsx';

import { Frame } from './ui.jsx';

function Help() {
  return <Frame title="Help desk">
    <div className="help-grid">
      <article className="panel"><h2>Shopping walkthrough</h2>
        <ol><li>Open the collection and choose a product.</li><li>Sign in to save it or select a cart and add it.</li>
          <li>Set a delivery address under Account.</li><li>Open your bag and choose cash on delivery or a simulated online payment.</li>
          <li>Review your receipt under Orders.</li></ol>
        <a className="button" href="#/">Try the walkthrough <ArrowUpRight size={16} /></a>
      </article>
      <article className="panel"><h2>Common questions</h2>
        <details><summary>How do I get another cart?</summary><p>An administrator can add another named cart to your account.</p></details>
        <details><summary>Can I test a declined payment?</summary><p>Choose Online test payment and then Simulate decline. You can retry using Simulate approval.</p></details>
        <details><summary>How does browsing history work?</summary><p>While you are signed in as a customer, the store records collection visits and product views and clicks for future recommendations.</p></details>
        <h2>Contact support</h2><p>Demo contact address</p><a href="mailto:support@threadline.test">support@threadline.test</a>
      </article>
    </div>
  </Frame>;
}

export default function App() {
  const [path, setPath] = useState(window.location.hash.slice(1) || '/');
  const [account, setAccount] = useState(null);
  const [ready, setReady] = useState(!sessionStorage.getItem('threadline-token'));
  const [returnTo, setReturnTo] = useState('/');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    function changed() {
      setPath(window.location.hash.slice(1) || '/');
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  useEffect(() => {
    if (sessionStorage.getItem('threadline-token')) {
      api('/me').then(setAccount).catch(error => {
        if (error.status === 401) sessionStorage.removeItem('threadline-token');
        else setNotice(error.message);
      }).finally(() => setReady(true));
    }
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  function signIn() {
    setReturnTo(path);
    window.location.hash = '/signin';
  }
  function signedIn(session) {
    sessionStorage.setItem('threadline-token', session.token);
    setAccount(session.account);
    window.location.hash = session.account.role === 'customer' ? returnTo : '/dashboard';
    setReturnTo('/');
  }
  function signOut() {
    sessionStorage.removeItem('threadline-token');
    setAccount(null);
    window.location.hash = '/';
  }

  const customer = account?.role === 'customer';
  const staff = account && !customer;
  let page;
  if (!ready) page = <Frame title="Loading your session" />;
  else if (path === '/') page = <Catalog account={account} signIn={signIn} notify={setNotice} />;
  else if (path.startsWith('/product/')) page = <ProductPage id={path.split('/')[2]} account={account} signIn={signIn} notify={setNotice} />;
  else if (path === '/help') page = <Help />;
  else if (path === '/signin' && !account) page = <SignIn onSession={signedIn} />;
  else if (path === '/dashboard' && staff) page = account.role === 'admin' ? <AdminPage /> : <ManagerPage />;
  else if (path === '/account' && account) page = <AccountPage account={account} update={setAccount} signOut={signOut} />;
  else if (path === '/wishlist' && customer) page = <WishlistPage account={account} notify={setNotice} />;
  else if (path === '/cart' && customer) page = <CartPage account={account} notify={setNotice} />;
  else if (path === '/orders' && customer) page = <OrdersPage />;
  else if (!account && ['/account', '/wishlist', '/cart', '/orders'].includes(path)) {
    page = <Frame title="Sign in to continue"><button className="button" onClick={signIn}>Sign in or register</button></Frame>;
  } else page = <Frame title="Page unavailable"><a href="#/">Back to the collection</a></Frame>;

  return <>
    <div className="topline">THREADLINE CLOTHING STUDIO</div>
    <header className="header"><div className="shell nav">
      <a href="#/" className="wordmark" aria-label="Threadline home">threadline<span>.</span></a>
      <nav className="nav-links" aria-label="Main navigation">
        <a href="#/" aria-current={path === '/' ? 'page' : undefined}>Shop</a>
        {staff && <a href="#/dashboard">Dashboard</a>}
        {customer && <a href="#/orders"><Package size={17} /> <span>Orders</span></a>}
        <a href="#/help"><CircleHelp size={17} /> <span>Help</span></a>
      </nav>
      <nav className="nav-icons" aria-label="Account and shopping">
        {!staff && <><a href="#/wishlist" aria-label="Wishlist"><Heart size={21} /></a>
          <a href="#/cart" aria-label="Shopping bag"><ShoppingBag size={21} /></a></>}
        <a href={account ? '#/account' : '#/signin'} aria-label={account ? 'Account' : 'Sign in'}><UserRound size={21} /></a>
      </nav>
    </div></header>
    <main>{page}</main>
    {notice && <div className="toast" role="status">{notice}</div>}
    <footer><div className="shell footer"><a className="wordmark" href="#/">threadline<span>.</span></a><a href="#/help">Help &amp; support <ArrowUpRight size={15} /></a></div></footer>
  </>;
}
