/* =====================================================================
   NOVA core — shared state, layout (header/footer/drawers) & components.
   Everything is front-end only: cart, wishlist, auth and orders persist
   in localStorage so the demo behaves like a real store.
===================================================================== */
(function () {
  'use strict';
  const D = window.NOVA_DATA;

  /* ---------------------------------------------------------------- utils */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  const param = (k) => new URLSearchParams(location.search).get(k);
  const icon = (name, cls = 'text-[20px]', fill = false) => `<span class="material-symbols-outlined ${cls}${fill ? ' icon-fill' : ''}" aria-hidden="true">${name}</span>`;
  const fmtDate = (iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-IN', opts);
  const stars = (r, size = 'text-[15px]') => {
    let h = '';
    for (let i = 1; i <= 5; i++) h += icon(r >= i - 0.25 ? 'star' : r >= i - 0.75 ? 'star_half' : 'star', `${size} ${r >= i - 0.75 ? 'text-accent' : 'text-outline'}`, r >= i - 0.75);
    return `<span class="inline-flex items-center" aria-label="Rated ${r} out of 5">${h}</span>`;
  };
  const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));

  /* ---------------------------------------------------------------- storage */
  const KEY = 'nova:v1:';
  const store = {
    get(k, fallback) { try { const v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
    set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* storage full / private mode */ } },
    del(k) { localStorage.removeItem(KEY + k); },
  };

  /* ---------------------------------------------------------------- catalogue */
  const product = (id) => D.products.find((p) => p.id === id);
  const defaultVariant = (p) => p.variants.find((v) => v.default) || p.variants[0];
  const variantOf = (p, label) => p.variants.find((v) => v.label === label) || defaultVariant(p);
  const categoryName = (slug) => (D.categories.find((c) => c.slug === slug) || {}).name || '';

  /* ---------------------------------------------------------------- cart */
  const cart = {
    items() { return store.get('cart', null) ?? cart.seed(); },
    seed() { // first visit: show a realistic bag (matches the Stitch "2" badge)
      if (store.get('seeded', false)) return [];
      const seed = [{ id: 'vetiver-neroli-body-oil', variant: '100 ml', qty: 1 }, { id: 'rosewater-oat-cleanser', variant: '150 ml', qty: 1 }];
      store.set('seeded', true); store.set('cart', seed); return seed;
    },
    save(items) { store.set('cart', items); emit('nova:cart', items); },
    count() { return cart.items().reduce((n, i) => n + i.qty, 0); },
    add(id, variant, qty = 1) {
      const p = product(id); if (!p || p.stock <= 0) return false;
      variant = variant || defaultVariant(p).label;
      const items = cart.items();
      const line = items.find((i) => i.id === id && i.variant === variant);
      if (line) line.qty = Math.min(line.qty + qty, 10); else items.push({ id, variant, qty: Math.min(qty, 10) });
      cart.save(items); return true;
    },
    setQty(id, variant, qty) {
      let items = cart.items();
      if (qty <= 0) items = items.filter((i) => !(i.id === id && i.variant === variant));
      else items.forEach((i) => { if (i.id === id && i.variant === variant) i.qty = Math.min(qty, 10); });
      cart.save(items);
    },
    remove(id, variant) { const removed = cart.items().find((i) => i.id === id && i.variant === variant); cart.setQty(id, variant, 0); return removed; },
    clear() { cart.save([]); store.del('coupon'); },
    lines() {
      return cart.items().map((i) => { const p = product(i.id); if (!p) return null; const v = variantOf(p, i.variant); return { ...i, product: p, price: v.price, compareAt: v.compareAt, total: v.price * i.qty }; }).filter(Boolean);
    },
    coupon() { return store.get('coupon', null); },
    applyCoupon(code) {
      code = String(code || '').trim().toUpperCase();
      const c = D.coupons[code];
      if (!c) return { ok: false, msg: 'That code isn’t valid. Try NOVA10.' };
      const sub = cart.totals().subtotal;
      if (c.min && sub < c.min) return { ok: false, msg: `Add ${inr(c.min - sub)} more to use ${code}.` };
      store.set('coupon', code); emit('nova:cart'); return { ok: true, msg: `${code} applied — ${c.label}.` };
    },
    removeCoupon() { store.del('coupon'); emit('nova:cart'); },
    totals(shippingMethod = 'standard') {
      const lines = cart.lines();
      const subtotal = lines.reduce((s, l) => s + l.total, 0);
      const savings = lines.reduce((s, l) => s + (l.compareAt ? (l.compareAt - l.price) * l.qty : 0), 0);
      const code = cart.coupon(); const c = code && D.coupons[code];
      let discount = 0;
      if (c && (!c.min || subtotal >= c.min)) discount = c.type === 'percent' ? Math.round(subtotal * c.value / 100) : c.value;
      let shipping = subtotal === 0 ? 0 : subtotal >= D.FREE_SHIP_THRESHOLD ? 0 : D.STANDARD_SHIP;
      if (shippingMethod === 'express' && subtotal > 0) shipping = D.EXPRESS_SHIP;
      const total = Math.max(0, subtotal - discount + shipping);
      return { lines, subtotal, savings, discount, coupon: c ? code : null, shipping, total, toFree: Math.max(0, D.FREE_SHIP_THRESHOLD - subtotal) };
    },
  };

  /* ---------------------------------------------------------------- wishlist */
  const wishlist = {
    ids() { return store.get('wishlist', ['hinoki-cedarwood-candle', 'sandalwood-chamomile-mist']); },
    has(id) { return wishlist.ids().includes(id); },
    toggle(id) {
      const ids = wishlist.ids(); const i = ids.indexOf(id);
      if (i > -1) ids.splice(i, 1); else ids.unshift(id);
      store.set('wishlist', ids); emit('nova:wishlist', ids); return i === -1;
    },
    remove(id) { store.set('wishlist', wishlist.ids().filter((x) => x !== id)); emit('nova:wishlist'); },
  };

  /* ---------------------------------------------------------------- auth (demo) */
  const auth = {
    user() { return store.get('user', null); },
    login(email, name) {
      const u = { email, name: name || email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), since: '2025-04-12', phone: D.defaultAddress.phone };
      store.set('user', u); emit('nova:auth', u); return u;
    },
    logout() { store.del('user'); emit('nova:auth', null); },
    require() { if (!auth.user()) { location.replace('login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return false; } return true; },
  };

  /* ---------------------------------------------------------------- orders */
  const orders = {
    all() {
      const ov = store.get('orderStatus', {});
      return [...store.get('orders', []), ...D.demoOrders].map((o) => (ov[o.id] ? { ...o, status: ov[o.id] } : o));
    },
    setStatus(id, status) { const ov = store.get('orderStatus', {}); ov[id] = status; store.set('orderStatus', ov); },
    find(id) { return orders.all().find((o) => o.id.toUpperCase() === String(id || '').trim().toUpperCase()); },
    add(o) { const list = store.get('orders', []); list.unshift(o); store.set('orders', list); },
    totals(o) { const subtotal = o.items.reduce((s, i) => s + i.price * i.qty, 0); return { subtotal, total: subtotal - (o.discount || 0) + (o.shipping || 0) }; },
    status: {
      processing: { label: 'Processing', chip: 'chip-warning', icon: 'inventory_2', step: 1 },
      shipped: { label: 'Shipped', chip: 'chip-primary', icon: 'local_shipping', step: 2 },
      out: { label: 'Out for delivery', chip: 'chip-primary', icon: 'two_wheeler', step: 3 },
      delivered: { label: 'Delivered', chip: 'chip-neutral', icon: 'check_circle', step: 4 },
      cancelled: { label: 'Cancelled', chip: 'chip-error', icon: 'cancel', step: -1 },
    },
  };

  /* ---------------------------------------------------------------- toast */
  function toast(message, opts = {}) {
    let wrap = $('#toast-region');
    if (!wrap) { wrap = document.createElement('div'); wrap.id = 'toast-region'; wrap.setAttribute('role', 'status'); wrap.setAttribute('aria-live', 'polite'); wrap.className = 'fixed z-[80] left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 flex flex-col items-center gap-2 w-[calc(100%-2rem)] max-w-md pointer-events-none'; document.body.appendChild(wrap); }
    const t = document.createElement('div');
    const tone = opts.tone === 'error' ? 'bg-error text-on-error' : 'bg-secondary text-on-secondary';
    t.className = `pointer-events-auto w-full flex items-center gap-3 ${tone} rounded-md px-4 py-3 shadow-xl animate-fade-up`;
    t.innerHTML = `${icon(opts.icon || (opts.tone === 'error' ? 'error' : 'check_circle'), 'text-[20px]', true)}<span class="flex-1 font-label text-label-lg">${esc(message)}</span>${opts.action ? `<button type="button" class="font-label text-label-lg underline underline-offset-4 text-primary-container">${esc(opts.action.label)}</button>` : ''}`;
    if (opts.action) $('button', t).addEventListener('click', () => { opts.action.onClick(); t.remove(); });
    wrap.appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity 200ms'; t.style.opacity = '0'; setTimeout(() => t.remove(), 220); }, opts.duration || 3200);
  }

  /* ---------------------------------------------------------------- product card */
  function productCard(p, opts = {}) {
    const v = defaultVariant(p);
    const inWish = wishlist.has(p.id);
    const out = p.stock <= 0;
    const badge = p.badge ? `<span class="absolute top-3 left-3 ${p.badge.tone === 'accent' ? 'chip-accent' : 'chip-primary'}">${esc(p.badge.label)}</span>` : '';
    const stockFlag = out ? `<span class="absolute bottom-3 left-3 chip bg-surface/95 text-on-surface border border-outline">Sold out</span>`
      : p.stock <= 5 ? `<span class="absolute bottom-3 left-3 chip bg-surface/95 text-warning border border-outline">${icon('schedule', 'text-[14px]')}Only ${p.stock} left</span>` : '';
    return `
    <article class="product-card group card overflow-hidden flex flex-col h-full transition-shadow duration-surface-enter hover:shadow-[0_12px_32px_-12px_rgba(53,47,42,0.25)]" data-id="${p.id}">
      <div class="relative aspect-[3/4] bg-surface-container-low overflow-hidden">
        <a href="product.html?id=${p.id}" class="block w-full h-full" aria-label="${esc(p.name)}">
          <img src="${p.images[0]}" alt="${esc(p.name)}" loading="lazy" class="absolute inset-0 w-full h-full object-cover transition-all duration-surface-enter group-hover:scale-105 ${out ? 'grayscale-[35%] opacity-80' : ''}">
          ${p.images[1] ? `<img src="${p.images[1]}" alt="" aria-hidden="true" loading="lazy" class="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-surface-enter md:group-hover:opacity-100">` : ''}
        </a>
        ${badge}${stockFlag}
        <button type="button" class="wish-btn absolute top-3 right-3 w-9 h-9 rounded-full bg-surface/90 backdrop-blur flex items-center justify-center border border-outline hover:border-primary transition-colors ${inWish ? 'text-accent' : 'text-on-surface'}" data-wish="${p.id}" aria-pressed="${inWish}" aria-label="${inWish ? 'Remove from' : 'Save to'} wishlist">${icon('favorite', 'text-[18px]', inWish)}</button>
      </div>
      <div class="p-3 md:p-4 flex flex-col justify-between flex-1 gap-3">
        <div class="flex flex-col gap-0.5">
          <a href="product.html?id=${p.id}" class="font-title text-title-md text-on-surface hover:text-primary transition-colors line-clamp-2">${esc(p.name)}</a>
          <p class="font-body text-body-md text-on-surface-variant">${esc(v.label)} • ${esc(p.subtitle)}</p>
          ${opts.hideRating ? '' : `<div class="flex items-center gap-1.5 mt-1">${stars(p.rating, 'text-[13px]')}<span class="font-label text-label-sm text-on-surface-variant tabular-nums">(${p.reviews})</span></div>`}
        </div>
        <div class="flex flex-col gap-3">
          <div class="flex items-baseline gap-2 flex-wrap">
            <span class="font-title text-title-md text-on-surface tabular-nums">${inr(v.price)}</span>
            ${v.compareAt ? `<span class="font-body text-body-md text-on-surface-variant line-through tabular-nums">${inr(v.compareAt)}</span><span class="font-label text-label-sm text-accent-text">${Math.round((1 - v.price / v.compareAt) * 100)}% off</span>` : ''}
          </div>
          ${out
            ? `<button type="button" class="notify-btn btn-outline btn-sm w-full" data-notify="${p.id}">${icon('notifications', 'text-[18px]')}Notify Me</button>`
            : `<button type="button" class="quick-add-btn btn-primary btn-sm w-full" data-add="${p.id}">${icon('add_shopping_cart', 'text-[18px] hidden sm:inline-block')}<span>Quick Add</span></button>`}
        </div>
      </div>
    </article>`;
  }

  function skeletonCards(n = 6) {
    return Array.from({ length: n }, () => `<div class="card overflow-hidden"><div class="skeleton aspect-[3/4] rounded-none"></div><div class="p-4 flex flex-col gap-2"><div class="skeleton h-4 w-3/4"></div><div class="skeleton h-3 w-1/2"></div><div class="skeleton h-9 w-full rounded-full mt-3"></div></div></div>`).join('');
  }

  function emptyState({ icon: ic, title, body, cta, href }) {
    return `<div class="card px-6 py-14 md:py-20 flex flex-col items-center text-center gap-4">
      <span class="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-primary">${icon(ic, 'text-[30px]')}</span>
      <h2 class="font-headline text-headline-md text-on-surface">${esc(title)}</h2>
      <p class="font-body text-body-md text-on-surface-variant max-w-sm text-pretty">${esc(body)}</p>
      ${cta ? `<a href="${href}" class="btn-primary mt-2">${esc(cta)}</a>` : ''}
    </div>`;
  }

  /* Delegated card interactions (work for any card on any page) */
  document.addEventListener('click', (e) => {
    const add = e.target.closest('[data-add]');
    if (add) {
      e.preventDefault();
      const id = add.dataset.add; const p = product(id);
      if (cart.add(id, add.dataset.variant)) {
        const prev = add.innerHTML;
        add.disabled = true; add.innerHTML = add.hasAttribute('data-icon-only') ? icon('check') : `${icon('check', 'text-[18px]')}<span>Added</span>`;
        setTimeout(() => { add.disabled = false; add.innerHTML = prev; }, 1600);
        if (add.dataset.noDrawer === undefined && !document.body.dataset.noDrawer) openCart(); else toast(`${p.name} added to your bag`, { icon: 'shopping_bag' });
      }
      return;
    }
    const wish = e.target.closest('[data-wish]');
    if (wish) {
      e.preventDefault();
      const id = wish.dataset.wish; const added = wishlist.toggle(id);
      toast(added ? 'Saved to your wishlist' : 'Removed from wishlist', { icon: 'favorite', action: added ? { label: 'View', onClick: () => (location.href = 'wishlist.html') } : null });
      return;
    }
    const notify = e.target.closest('[data-notify]');
    if (notify) {
      notify.disabled = true; notify.innerHTML = `${icon('check', 'text-[18px]')}We’ll email you`;
      toast('We’ll let you know the moment it’s back.', { icon: 'notifications' });
    }
  });

  /* keep heart icons in sync everywhere */
  document.addEventListener('nova:wishlist', () => {
    $$('[data-wish]').forEach((b) => {
      const on = wishlist.has(b.dataset.wish);
      b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', (on ? 'Remove from' : 'Save to') + ' wishlist');
      b.classList.toggle('text-accent', on); b.classList.toggle('text-on-surface', !on);
      const ic = $('.material-symbols-outlined', b); if (ic) ic.classList.toggle('icon-fill', on);
    });
  });

  /* ---------------------------------------------------------------- header */
  const NAV = [
    { key: 'shop', label: 'Shop', href: 'shop.html', mega: true },
    { key: 'new', label: 'New Arrivals', href: 'category.html?c=new' },
    { key: 'bestsellers', label: 'Bestsellers', href: 'category.html?c=bestsellers' },
    { key: 'collections', label: 'Collections', href: 'index.html#collections' },
    { key: 'about', label: 'Our Story', href: 'about.html' },
  ];

  function headerHTML(active) {
    const user = auth.user();
    const megaCats = D.categories.map((c) => `<a href="category.html?c=${c.slug}" class="block font-body text-body-md text-on-surface hover:text-primary py-1">${esc(c.name)}</a>`).join('');
    const megaCols = D.collections.map((c) => `<a href="category.html?c=${c.slug}" class="block font-body text-body-md text-on-surface hover:text-primary py-1">${esc(c.name)}</a>`).join('');
    const nav = NAV.map((n) => n.mega
      ? `<div class="relative group/mega">
          <a href="${n.href}" class="nav-link inline-flex items-center gap-0.5 ${active === n.key ? 'is-active' : ''}" aria-haspopup="true">${n.label}${icon('expand_more', 'text-[18px] transition-transform group-hover/mega:rotate-180')}</a>
          <div class="absolute left-1/2 -translate-x-1/2 top-full pt-4 opacity-0 invisible translate-y-1 group-hover/mega:opacity-100 group-hover/mega:visible group-hover/mega:translate-y-0 group-focus-within/mega:opacity-100 group-focus-within/mega:visible transition-all duration-state-change">
            <div class="w-[640px] card shadow-xl p-6 grid grid-cols-3 gap-6">
              <div><span class="eyebrow block mb-3">Categories</span>${megaCats}<a href="shop.html" class="btn-link inline-block mt-3">Shop all</a></div>
              <div><span class="eyebrow block mb-3">Collections</span>${megaCols}<a href="category.html?c=bestsellers" class="block font-body text-body-md text-on-surface hover:text-primary py-1">Bestsellers</a></div>
              <a href="product.html?id=ritual-edit-gift-box" class="group/feat block rounded overflow-hidden relative">
                <img src="assets/images/ritual-edit-gift-box.jpg" alt="" class="w-full h-44 object-cover group-hover/feat:scale-105 transition-transform duration-surface-enter">
                <span class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-dark-brown/80 to-transparent p-3 font-label text-label-lg text-white">The Ritual Edit Gift Box →</span>
              </a>
            </div>
          </div>
        </div>`
      : `<a href="${n.href}" class="nav-link ${active === n.key ? 'is-active' : ''}">${n.label}</a>`).join('');

    const announce = sessionStorage.getItem('nova:announce') === 'off' ? '' : `
      <div id="announcement-bar" class="bg-secondary text-on-secondary py-2 px-4">
        <div class="max-w-page mx-auto flex items-center justify-between gap-3">
          <div class="hidden sm:block w-6"></div>
          <p class="font-label text-label-sm text-center tracking-wide flex-1"><span class="hidden md:inline">Complimentary shipping above ₹1,499 &nbsp;•&nbsp; Autumn Botanicals Edit Now Live &nbsp;•&nbsp; Free Mini Oil above ₹2,999</span><span class="md:hidden">Free shipping above ₹1,499 • Use code <b>NOVA10</b></span></p>
          <button id="close-announcement" type="button" aria-label="Dismiss announcement" class="inline-flex items-center justify-center w-6 h-6 rounded-full hover:bg-primary transition-colors duration-state-change shrink-0">${icon('close', 'text-[16px]')}</button>
        </div>
      </div>`;

    return `${announce}
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] btn-primary">Skip to content</a>
    <header id="site-header-bar" class="sticky top-0 z-40 bg-surface/95 backdrop-blur border-b border-outline transition-shadow duration-state-change">
      <div class="max-w-page mx-auto px-4 md:px-page-margin h-14 md:h-20 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2 lg:hidden w-[88px]">
          <button id="mobile-menu-btn" type="button" aria-label="Open navigation menu" aria-controls="mobile-drawer" aria-expanded="false" class="inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline text-on-surface hover:border-primary">${icon('menu')}</button>
        </div>
        <a href="index.html" class="shrink-0" aria-label="NOVA home"><span class="font-headline text-headline-md text-primary tracking-widest uppercase">NOVA</span></a>
        <nav aria-label="Main navigation" class="hidden lg:flex items-center gap-8">${nav}</nav>
        <div class="flex items-center justify-end gap-0.5 sm:gap-1.5 shrink-0 w-[88px] lg:w-auto">
          <button type="button" data-open-search aria-label="Search" class="icon-btn w-9 h-9 sm:w-10 sm:h-10">${icon('search')}</button>
          <a href="${user ? 'account.html' : 'login.html'}" aria-label="${user ? 'My account' : 'Sign in'}" class="hidden sm:inline-flex icon-btn ${active === 'account' ? 'bg-surface-container-high' : ''}">
            ${user ? `<span class="w-7 h-7 rounded-full bg-primary text-on-primary font-label text-label-sm flex items-center justify-center">${esc(user.name.charAt(0).toUpperCase())}</span>` : icon('person')}
          </a>
          <a href="wishlist.html" aria-label="Wishlist" class="hidden sm:inline-flex icon-btn relative ${active === 'wishlist' ? 'bg-surface-container-high' : ''}">
            ${icon('favorite')}<span data-wish-count class="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-accent text-on-accent text-[10px] font-label font-semibold flex items-center justify-center tabular-nums"></span>
          </a>
          <button type="button" data-open-cart aria-label="Shopping bag" class="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-surface-container border border-outline hover:border-primary transition-colors duration-state-change">
            ${icon('shopping_bag', 'text-[19px] text-on-surface')}
            <span data-cart-count role="status" class="inline-flex items-center justify-center min-w-5 h-5 px-1.5 bg-primary text-on-primary rounded-full font-label text-label-sm tabular-nums">0</span>
          </button>
        </div>
      </div>
    </header>`;
  }

  function checkoutHeaderHTML() {
    return `<header class="sticky top-0 z-40 bg-surface/95 backdrop-blur border-b border-outline">
      <div class="max-w-page mx-auto px-4 md:px-page-margin h-14 md:h-20 flex items-center justify-between gap-3">
        <a href="cart.html" class="inline-flex items-center gap-1 font-label text-label-lg text-on-surface hover:text-primary">${icon('arrow_back', 'text-[18px]')}<span class="hidden sm:inline">Back to bag</span></a>
        <a href="index.html" aria-label="NOVA home"><span class="font-headline text-headline-md text-primary tracking-widest uppercase">NOVA</span></a>
        <span class="inline-flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">${icon('lock', 'text-[16px] text-primary')}<span class="hidden sm:inline">Secure checkout</span></span>
      </div>
    </header>`;
  }

  function mobileDrawerHTML() {
    const user = auth.user();
    const link = (href, ic, label) => `<a href="${href}" class="flex items-center gap-3 px-3 py-3 rounded hover:bg-surface-container-high font-title text-title-md text-on-surface">${icon(ic, 'text-[20px] text-primary')}${label}</a>`;
    return `
    <div id="mobile-overlay" class="overlay" data-close-drawers></div>
    <aside id="mobile-drawer" class="drawer drawer-left" aria-label="Menu" aria-hidden="true">
      <div class="flex items-center justify-between px-5 h-14 border-b border-outline">
        <span class="font-headline text-headline-md text-primary tracking-widest uppercase">NOVA</span>
        <button type="button" data-close-drawers aria-label="Close menu" class="icon-btn">${icon('close')}</button>
      </div>
      <div class="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-1">
        <button type="button" data-open-search class="mx-2 mb-3 flex items-center gap-2 px-4 py-2.5 rounded-full border border-outline-strong bg-surface-container text-on-surface-variant font-body text-body-md">${icon('search', 'text-[18px]')}Search botanicals…</button>
        ${link('shop.html', 'storefront', 'Shop All')}
        <details class="group" open>
          <summary class="flex items-center justify-between px-3 py-3 rounded hover:bg-surface-container-high font-title text-title-md text-on-surface cursor-pointer"><span class="flex items-center gap-3">${icon('category', 'text-[20px] text-primary')}Categories</span>${icon('expand_more', 'chev text-[20px]')}</summary>
          <div class="pl-12 pb-2 flex flex-col">${D.categories.map((c) => `<a href="category.html?c=${c.slug}" class="py-2 font-body text-body-md text-on-surface hover:text-primary">${esc(c.name)}</a>`).join('')}</div>
        </details>
        ${link('category.html?c=new', 'auto_awesome', 'New Arrivals')}
        ${link('category.html?c=bestsellers', 'local_fire_department', 'Bestsellers')}
        ${link('about.html', 'spa', 'Our Story')}
        <div class="border-t border-outline my-3"></div>
        ${user ? link('account.html', 'person', 'My Account') : link('login.html', 'login', 'Sign in / Register')}
        ${link('orders.html', 'package_2', 'My Orders')}
        ${link('wishlist.html', 'favorite', 'Wishlist')}
        ${link('track-order.html', 'local_shipping', 'Track Order')}
        ${link('faq.html', 'help', 'Help & FAQ')}
        ${link('contact.html', 'mail', 'Contact Us')}
      </div>
      <div class="px-5 py-4 border-t border-outline bg-surface-container-low">
        <p class="font-label text-label-sm text-on-surface-variant">Need help? <a class="text-primary font-mono" href="tel:+912248903120">+91 22 4890 3120</a></p>
      </div>
    </aside>`;
  }

  function searchOverlayHTML() {
    const popular = ['Body oil', 'Candle', 'Cleanser', 'Gift set', 'Vetiver'];
    return `
    <div id="search-overlay" class="fixed inset-0 z-[70] bg-dark-brown/40 backdrop-blur-[2px] hidden" role="dialog" aria-modal="true" aria-label="Search">
      <div class="bg-surface border-b border-outline shadow-xl animate-fade-up">
        <div class="max-w-3xl mx-auto px-4 py-5 md:py-8">
          <form id="search-form" action="search.html" class="flex items-center gap-3" role="search">
            <div class="flex-1 relative">
              <span class="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant">${icon('search')}</span>
              <input id="search-input" name="q" type="search" autocomplete="off" placeholder="Search oils, candles, cleansers…" class="input rounded-full pl-12 pr-4 py-3 text-body-lg" aria-label="Search products">
            </div>
            <button type="button" data-close-search class="btn-ghost px-3">Cancel</button>
          </form>
          <div id="search-suggest" class="mt-5"></div>
          <div id="search-popular" class="mt-5">
            <span class="eyebrow">Popular searches</span>
            <div class="flex flex-wrap gap-2 mt-3">${popular.map((p) => `<a href="search.html?q=${encodeURIComponent(p)}" class="pill-toggle">${p}</a>`).join('')}</div>
          </div>
        </div>
      </div>
    </div>`;
  }

  function cartDrawerHTML() {
    return `
    <div id="cart-overlay" class="overlay" data-close-drawers></div>
    <aside id="cart-drawer" class="drawer drawer-right" aria-label="Shopping bag" aria-hidden="true">
      <div class="flex items-center justify-between px-5 h-14 md:h-16 border-b border-outline">
        <h2 class="font-title text-title-lg text-on-surface">Your Bag <span data-cart-count-text class="text-on-surface-variant font-body text-body-md"></span></h2>
        <button type="button" data-close-drawers aria-label="Close bag" class="icon-btn">${icon('close')}</button>
      </div>
      <div id="cart-drawer-body" class="flex-1 overflow-y-auto"></div>
      <div id="cart-drawer-foot" class="border-t border-outline p-5 flex flex-col gap-3 bg-surface-container"></div>
    </aside>`;
  }

  function freeShipBar(t) {
    const pct = Math.min(100, Math.round((t.subtotal / D.FREE_SHIP_THRESHOLD) * 100));
    return `<div class="flex flex-col gap-2">
      <p class="font-label text-label-sm text-on-surface flex items-center gap-1.5">${icon(t.toFree ? 'local_shipping' : 'celebration', 'text-[16px] text-primary')}${t.toFree ? `You’re <b class="tabular-nums">${inr(t.toFree)}</b>&nbsp;away from free shipping` : 'You’ve unlocked complimentary shipping'}</p>
      <div class="h-1.5 rounded-full bg-surface-container-high overflow-hidden"><div class="h-full bg-primary rounded-full transition-all duration-surface-enter" style="width:${pct}%"></div></div>
    </div>`;
  }

  function qtyStepper(id, variant, qty, size = 'sm') {
    const s = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
    return `<div class="inline-flex items-center border border-outline-strong rounded-full bg-surface px-1">
      <button type="button" data-qty="${id}|${esc(variant)}|${qty - 1}" aria-label="Decrease quantity" class="${s} rounded-full flex items-center justify-center hover:bg-surface-container-high">${icon(qty <= 1 ? 'delete' : 'remove', 'text-[16px]')}</button>
      <span class="w-7 text-center font-label text-label-lg tabular-nums" aria-live="polite">${qty}</span>
      <button type="button" data-qty="${id}|${esc(variant)}|${qty + 1}" aria-label="Increase quantity" ${qty >= 10 ? 'disabled' : ''} class="${s} rounded-full flex items-center justify-center hover:bg-surface-container-high disabled:opacity-40">${icon('add', 'text-[16px]')}</button>
    </div>`;
  }

  function renderCartDrawer() {
    const body = $('#cart-drawer-body'); const foot = $('#cart-drawer-foot'); if (!body) return;
    const t = cart.totals();
    if (!t.lines.length) {
      body.innerHTML = `<div class="h-full flex flex-col items-center justify-center text-center gap-4 px-8 py-16">
        <span class="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-primary">${icon('shopping_bag', 'text-[30px]')}</span>
        <h3 class="font-headline text-headline-md">Your bag is empty</h3>
        <p class="font-body text-body-md text-on-surface-variant">Discover small-batch rituals made in our Mumbai studio.</p>
        <a href="shop.html" class="btn-primary">Start Shopping</a></div>`;
      foot.hidden = true; return;
    }
    foot.hidden = false;
    body.innerHTML = `<div class="px-5 pt-4 pb-2">${freeShipBar(t)}</div>
      <ul class="divide-y divide-outline px-5">${t.lines.map((l) => `
        <li class="py-4 flex gap-3">
          <a href="product.html?id=${l.id}" class="shrink-0"><img src="${l.product.images[0]}" alt="${esc(l.product.name)}" class="w-20 h-24 object-cover rounded-sm border border-outline"></a>
          <div class="flex-1 min-w-0 flex flex-col gap-1">
            <div class="flex justify-between gap-2">
              <a href="product.html?id=${l.id}" class="font-title text-title-md text-on-surface hover:text-primary line-clamp-2">${esc(l.product.name)}</a>
              <button type="button" data-remove="${l.id}|${esc(l.variant)}" aria-label="Remove ${esc(l.product.name)}" class="text-on-surface-variant hover:text-error h-6">${icon('close', 'text-[18px]')}</button>
            </div>
            <span class="font-label text-label-sm text-on-surface-variant">${esc(l.variant)}</span>
            <div class="flex items-center justify-between mt-auto pt-1">${qtyStepper(l.id, l.variant, l.qty)}<span class="font-title text-title-md tabular-nums">${inr(l.total)}</span></div>
          </div>
        </li>`).join('')}</ul>`;
    foot.innerHTML = `
      <div class="flex justify-between items-baseline"><span class="font-body text-body-md text-on-surface-variant">Subtotal</span><span class="font-headline text-headline-md tabular-nums">${inr(t.subtotal - t.discount)}</span></div>
      <p class="font-label text-label-sm text-on-surface-variant -mt-1">Taxes included. ${t.shipping ? 'Shipping calculated at checkout.' : 'Shipping is on us.'}</p>
      <a href="checkout.html" class="btn-primary btn-lg w-full">${icon('lock', 'text-[18px]')}Checkout</a>
      <a href="cart.html" class="btn-secondary w-full">View Full Bag</a>`;
  }

  function updateBadges() {
    const n = cart.count();
    $$('[data-cart-count]').forEach((el) => (el.textContent = n));
    $$('[data-cart-count-text]').forEach((el) => (el.textContent = n ? `(${n})` : ''));
    const w = wishlist.ids().length;
    $$('[data-wish-count]').forEach((el) => { el.textContent = w; el.hidden = !w; });
  }

  /* ---------------------------------------------------------------- drawers */
  let lastFocus = null;
  function openDrawer(drawerId, overlayId) {
    lastFocus = document.activeElement;
    const d = $('#' + drawerId), o = $('#' + overlayId); if (!d) return;
    d.classList.add('is-open'); o && o.classList.add('is-open'); d.setAttribute('aria-hidden', 'false');
    document.documentElement.style.overflow = 'hidden';
    setTimeout(() => { const f = d.querySelector('button, a, input'); f && f.focus(); }, 50);
    if (drawerId === 'mobile-drawer') $('#mobile-menu-btn')?.setAttribute('aria-expanded', 'true');
  }
  function closeDrawers() {
    $$('.drawer.is-open').forEach((d) => { d.classList.remove('is-open'); d.setAttribute('aria-hidden', 'true'); });
    $$('.overlay.is-open').forEach((o) => o.classList.remove('is-open'));
    closeSearch();
    document.documentElement.style.overflow = '';
    $('#mobile-menu-btn')?.setAttribute('aria-expanded', 'false');
    lastFocus && lastFocus.focus && lastFocus.focus();
  }
  function openCart() {
    const page = document.body.dataset.page;
    if (page === 'cart') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (page === 'checkout') { location.href = 'cart.html'; return; }
    renderCartDrawer(); openDrawer('cart-drawer', 'cart-overlay');
  }

  /* ---------------------------------------------------------------- search */
  function searchProducts(q) {
    q = String(q || '').trim().toLowerCase(); if (!q) return [];
    const terms = q.split(/\s+/);
    return D.products.map((p) => {
      const hay = `${p.name} ${p.subtitle} ${p.tagline} ${categoryName(p.category)} ${p.ingredients}`.toLowerCase();
      const score = terms.reduce((s, t) => s + (p.name.toLowerCase().includes(t) ? 3 : hay.includes(t) ? 1 : (t.length > 3 && hay.includes(t.slice(0, -1)) ? 0.5 : -10)), 0);
      return { p, score };
    }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score).map((r) => r.p);
  }
  function openSearch() {
    closeDrawers();
    const o = $('#search-overlay'); o.classList.remove('hidden'); document.documentElement.style.overflow = 'hidden';
    const inp = $('#search-input'); inp.value = param('q') || ''; setTimeout(() => inp.focus(), 30); renderSuggest(inp.value);
  }
  function closeSearch() { const o = $('#search-overlay'); if (o && !o.classList.contains('hidden')) { o.classList.add('hidden'); document.documentElement.style.overflow = ''; } }
  function renderSuggest(q) {
    const box = $('#search-suggest'); const pop = $('#search-popular');
    const res = searchProducts(q).slice(0, 4);
    pop.hidden = !!q.trim();
    if (!q.trim()) { box.innerHTML = ''; return; }
    box.innerHTML = res.length
      ? `<span class="eyebrow">Products</span><ul class="mt-3 flex flex-col gap-1">${res.map((p) => `<li><a href="product.html?id=${p.id}" class="flex items-center gap-3 p-2 rounded hover:bg-surface-container-high"><img src="${p.images[0]}" alt="" class="w-12 h-14 object-cover rounded-sm"><span class="flex-1"><span class="block font-title text-title-md">${esc(p.name)}</span><span class="font-label text-label-sm text-on-surface-variant">${esc(categoryName(p.category))}</span></span><span class="font-title text-title-md tabular-nums">${inr(defaultVariant(p).price)}</span></a></li>`).join('')}</ul>
         <a href="search.html?q=${encodeURIComponent(q)}" class="btn-link inline-block mt-3">See all results for “${esc(q)}”</a>`
      : `<p class="font-body text-body-md text-on-surface-variant">No matches for “${esc(q)}”. Try “oil” or “candle”.</p>`;
  }

  /* ---------------------------------------------------------------- footer */
  function footerHTML() {
    return `
    <footer class="bg-secondary text-on-secondary pt-14 pb-24 md:pb-8 px-4 md:px-page-margin mt-auto">
      <div class="max-w-page mx-auto grid grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-primary">
        <div class="col-span-2 lg:col-span-4 flex flex-col gap-4">
          <span class="font-headline text-headline-md tracking-widest uppercase">NOVA</span>
          <p class="font-body text-body-md max-w-sm text-pretty">Modern botanical lifestyle &amp; personal care essentials, formulated in small batches in Mumbai for unhurried everyday living.</p>
          <div class="flex gap-2 mt-1">
            ${['photo_camera', 'smart_display', 'push_pin'].map((i, k) => `<a href="#" aria-label="${['Instagram', 'YouTube', 'Pinterest'][k]}" class="w-9 h-9 rounded-full border border-primary flex items-center justify-center hover:bg-primary transition-colors">${icon(i, 'text-[18px]')}</a>`).join('')}
          </div>
        </div>
        <div class="lg:col-span-2 flex flex-col gap-3">
          <span class="font-label text-label-lg">Shop</span>
          <a href="shop.html" class="font-body text-body-md text-primary-container hover:underline">All Products</a>
          <a href="category.html?c=new" class="font-body text-body-md text-primary-container hover:underline">New Arrivals</a>
          <a href="category.html?c=bestsellers" class="font-body text-body-md text-primary-container hover:underline">Bestsellers</a>
          <a href="category.html?c=home" class="font-body text-body-md text-primary-container hover:underline">Home Scents</a>
          <a href="category.html?c=gifting" class="font-body text-body-md text-primary-container hover:underline">Gifting</a>
        </div>
        <div class="lg:col-span-3 flex flex-col gap-3">
          <span class="font-label text-label-lg">Customer Care</span>
          <a href="track-order.html" class="font-body text-body-md text-primary-container hover:underline">Track Your Order</a>
          <a href="faq.html" class="font-body text-body-md text-primary-container hover:underline">Shipping &amp; Returns</a>
          <a href="faq.html" class="font-body text-body-md text-primary-container hover:underline">FAQ</a>
          <a href="contact.html" class="font-body text-body-md text-primary-container hover:underline">Contact Us</a>
          <a href="about.html" class="font-body text-body-md text-primary-container hover:underline">Our Story</a>
        </div>
        <div class="col-span-2 sm:col-span-1 lg:col-span-3 flex flex-col gap-3">
          <span class="font-label text-label-lg">Studio Contact</span>
          <span class="font-body text-body-md">14 Kala Ghoda, Fort, Mumbai 400001</span>
          <a href="mailto:hello@novabotanicals.in" class="font-body text-body-md hover:underline">hello@novabotanicals.in</a>
          <a href="tel:+912248903120" class="font-mono text-mono-sm text-primary-container">+91 22 4890 3120</a>
          <span class="font-label text-label-sm opacity-80">Mon–Sat, 10am – 7pm IST</span>
        </div>
      </div>
      <div class="max-w-page mx-auto pt-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div class="flex flex-col sm:flex-row items-center gap-2 sm:gap-5 text-center">
          <span class="font-label text-label-sm">© 2026 NOVA Botanicals India Pvt. Ltd. All rights reserved.</span>
          <span class="flex gap-4"><a href="privacy.html" class="font-label text-label-sm text-primary-container hover:underline">Privacy Policy</a><a href="terms.html" class="font-label text-label-sm text-primary-container hover:underline">Terms &amp; Conditions</a><a href="pages.html" class="font-label text-label-sm text-primary-container hover:underline">All Pages</a></span>
        </div>
        <div class="flex items-center gap-2">${['UPI', 'VISA', 'RUPAY', 'COD'].map((m) => `<span class="px-2.5 py-1 rounded-sm bg-surface text-on-surface font-mono text-mono-sm">${m}</span>`).join('')}</div>
      </div>
    </footer>`;
  }

  function checkoutFooterHTML() {
    return `<footer class="border-t border-outline py-6 px-4 mt-auto"><div class="max-w-page mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 font-label text-label-sm text-on-surface-variant">
      <span>© 2026 NOVA Botanicals India Pvt. Ltd.</span>
      <span class="flex gap-4"><a href="faq.html" class="hover:text-primary">Shipping &amp; Returns</a><a href="privacy.html" class="hover:text-primary">Privacy</a><a href="terms.html" class="hover:text-primary">Terms</a><a href="contact.html" class="hover:text-primary">Help</a></span>
    </div></footer>`;
  }

  /* ---------------------------------------------------------------- form validation */
  const MESSAGES = {
    valueMissing: 'This field is required.',
    typeMismatch: { email: 'Enter a valid email, e.g. name@domain.in', tel: 'Enter a valid phone number.' },
    patternMismatch: 'Please check the format.',
    tooShort: (el) => `Use at least ${el.minLength} characters.`,
  };
  function fieldError(el) {
    const v = el.validity; if (v.valid && !(el.dataset.match && el.value !== $(el.dataset.match).value)) return '';
    if (el.dataset.match && el.value !== $(el.dataset.match).value) return 'Passwords don’t match.';
    if (v.valueMissing) return el.type === 'checkbox' ? 'Please tick this box to continue.' : (el.dataset.required || MESSAGES.valueMissing);
    if (v.typeMismatch) return MESSAGES.typeMismatch[el.type] || 'Invalid value.';
    if (v.patternMismatch) return el.dataset.pattern || el.title || MESSAGES.patternMismatch;
    if (v.tooShort) return MESSAGES.tooShort(el);
    return el.validationMessage;
  }
  function showFieldError(el) {
    const msg = fieldError(el);
    const host = el.closest('.field') || el.parentElement;
    let err = host.querySelector(':scope > .field-error');
    el.classList.toggle('is-invalid', !!msg); el.setAttribute('aria-invalid', !!msg);
    if (msg) {
      if (!err) { err = document.createElement('p'); err.className = 'field-error'; err.id = (el.id || el.name) + '-err'; host.appendChild(err); }
      err.innerHTML = `${icon('error', 'text-[14px]')}${esc(msg)}`; el.setAttribute('aria-describedby', err.id);
    } else if (err) err.remove();
    return !msg;
  }
  function validate(form) {
    form.noValidate = true;
    const fields = $$('input, select, textarea', form).filter((el) => !el.disabled && el.type !== 'hidden' && el.offsetParent !== null);
    let first = null;
    fields.forEach((el) => { if (!showFieldError(el) && !first) first = el; });
    if (!form.dataset.live) {
      form.dataset.live = '1';
      form.addEventListener('input', (e) => { if (e.target.matches('.is-invalid, [data-match]')) showFieldError(e.target); });
      form.addEventListener('change', (e) => { if (e.target.matches('.is-invalid')) showFieldError(e.target); });
    }
    if (first) { first.focus(); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    return !first;
  }
  /** Button loading state helper */
  function busy(btn, on, label = 'Please wait…') {
    if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="w-4 h-4 border-2 border-current border-r-transparent rounded-full animate-spin"></span>${label}`; }
    else { btn.disabled = false; btn.innerHTML = btn.dataset.label || btn.innerHTML; }
  }

  /* ---------------------------------------------------------------- mount */
  function mount() {
    const page = document.body.dataset.page || '';
    const layout = document.body.dataset.layout || 'default';
    const h = $('#site-header'); const f = $('#site-footer');
    if (h) h.outerHTML = layout === 'checkout' ? checkoutHeaderHTML() : headerHTML(document.body.dataset.nav || page);
    if (f) f.outerHTML = layout === 'checkout' ? checkoutFooterHTML() : footerHTML();
    document.body.insertAdjacentHTML('beforeend', mobileDrawerHTML() + searchOverlayHTML() + cartDrawerHTML());
    updateBadges();

    $('#close-announcement')?.addEventListener('click', () => { $('#announcement-bar').remove(); sessionStorage.setItem('nova:announce', 'off'); });
    $('#mobile-menu-btn')?.addEventListener('click', () => openDrawer('mobile-drawer', 'mobile-overlay'));

    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-open-cart]')) { e.preventDefault(); openCart(); }
      else if (e.target.closest('[data-open-search]')) { e.preventDefault(); openSearch(); }
      else if (e.target.closest('[data-close-search]') || e.target.id === 'search-overlay') closeSearch();
      else if (e.target.closest('[data-close-drawers]')) closeDrawers();
      const q = e.target.closest('[data-qty]');
      if (q) { const [id, v, n] = q.dataset.qty.split('|'); cart.setQty(id, v, +n); }
      const r = e.target.closest('[data-remove]');
      if (r) {
        const [id, v] = r.dataset.remove.split('|'); const line = cart.remove(id, v);
        if (line) toast(`${product(id).name} removed`, { icon: 'delete', action: { label: 'Undo', onClick: () => cart.add(line.id, line.variant, line.qty) } });
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDrawers();
      if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); openSearch(); }
    });
    $('#search-input')?.addEventListener('input', debounce((e) => renderSuggest(e.target.value), 120));
    $('#search-form')?.addEventListener('submit', (e) => { if (!$('#search-input').value.trim()) e.preventDefault(); });

    document.addEventListener('nova:cart', () => { updateBadges(); if ($('#cart-drawer.is-open')) renderCartDrawer(); });
    document.addEventListener('nova:wishlist', updateBadges);

    const bar = $('#site-header-bar');
    if (bar) window.addEventListener('scroll', () => bar.classList.toggle('shadow-[0_4px_20px_-12px_rgba(53,47,42,0.3)]', window.scrollY > 8), { passive: true });

    // page module
    const init = window.NOVA_PAGES && window.NOVA_PAGES[page];
    if (init) init();
  }

  window.NOVA = { $, $$, esc, inr, param, icon, stars, fmtDate, debounce, store, product, defaultVariant, variantOf, categoryName, cart, wishlist, auth, orders, toast, productCard, skeletonCards, emptyState, freeShipBar, qtyStepper, searchProducts, validate, busy, openCart, data: D };

  // Scripts are loaded with `defer`, so DOMContentLoaded fires after pages.js has registered its modules.
  if (document.readyState === 'complete') mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
