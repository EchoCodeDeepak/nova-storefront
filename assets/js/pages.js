/* =====================================================================
   NOVA page modules. Each key matches <body data-page="…">.
   Core helpers come from window.NOVA (see core.js).
===================================================================== */
(function () {
  'use strict';
  const N = window.NOVA;
  const { $, $$, esc, inr, param, icon, stars, fmtDate, product, defaultVariant, categoryName, cart, wishlist, auth, orders, toast, productCard, skeletonCards, emptyState, freeShipBar, qtyStepper } = N;
  const D = N.data;

  /* ------------------------------------------------------------ shared */
  const sorters = {
    featured: (a, b) => (b.bestseller - a.bestseller) || (b.rating - a.rating),
    relevance: () => 0,
    'price-asc': (a, b) => defaultVariant(a).price - defaultVariant(b).price,
    'price-desc': (a, b) => defaultVariant(b).price - defaultVariant(a).price,
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
  };
  const sortProducts = (list, s) => [...list].sort(sorters[s] || sorters.featured).sort((a, b) => (a.stock <= 0) - (b.stock <= 0));
  const renderGrid = (el, list, opts) => { el.innerHTML = list.map((p) => productCard(p, opts)).join(''); };
  const setParams = (obj) => {
    const u = new URL(location.href);
    Object.entries(obj).forEach(([k, v]) => (v === '' || v == null || v === false ? u.searchParams.delete(k) : u.searchParams.set(k, v)));
    history.replaceState(null, '', u);
  };
  const localISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return localISO(d); };
  const todayISO = () => localISO(new Date());
  const copy = (text, msg = 'Copied to clipboard') => { navigator.clipboard?.writeText(text).then(() => toast(msg, { icon: 'content_copy' }), () => toast(text)); };

  /* global: password visibility, buy again, logout, copy */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-toggle-password]');
    if (t) {
      const inp = document.getElementById(t.dataset.togglePassword); const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password'; t.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      $('.material-symbols-outlined', t).textContent = show ? 'visibility_off' : 'visibility';
    }
    const b = e.target.closest('[data-buy-again]');
    if (b) {
      const o = orders.find(b.dataset.buyAgain); let n = 0;
      o.items.forEach((i) => { if (cart.add(i.id, i.variant, i.qty)) n++; });
      n ? N.openCart() : toast('These items are currently unavailable', { tone: 'error' });
    }
    if (e.target.closest('[data-logout]')) { auth.logout(); toast('You’ve been signed out', { icon: 'logout' }); setTimeout(() => (location.href = 'index.html'), 500); }
    const c = e.target.closest('[data-copy]'); if (c) copy(c.dataset.copy);
  });

  /* ------------------------------------------------------------ account chrome */
  function accountNav(active) {
    const u = auth.user();
    const items = [
      ['overview', 'account.html', 'dashboard', 'Overview'],
      ['orders', 'orders.html', 'package_2', 'My Orders'],
      ['wishlist', 'wishlist.html', 'favorite', 'Wishlist'],
      ['addresses', 'account.html?tab=addresses', 'home_pin', 'Addresses'],
      ['profile', 'account.html?tab=profile', 'manage_accounts', 'Profile & Security'],
      ['track', 'track-order.html', 'local_shipping', 'Track Order'],
    ];
    $('#account-nav').innerHTML = `
      <div class="card p-4 lg:p-5 flex flex-col gap-4">
        <div class="flex items-center gap-3">
          <span class="w-12 h-12 rounded-full bg-primary text-on-primary font-headline text-title-lg flex items-center justify-center shrink-0">${esc(u.name.charAt(0).toUpperCase())}</span>
          <div class="min-w-0"><p class="font-title text-title-md truncate">${esc(u.name)}</p><p class="font-label text-label-sm text-on-surface-variant truncate">${esc(u.email)}</p></div>
        </div>
        <nav class="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0 lg:border-t lg:border-outline lg:pt-3">
          ${items.map(([k, href, ic, label]) => `<a href="${href}" class="shrink-0 flex items-center gap-3 px-3 py-2 lg:py-2.5 rounded-full lg:rounded font-label text-label-lg transition-colors ${active === k ? 'bg-primary-container text-on-primary-container' : 'text-on-surface hover:bg-surface-container-high border border-outline lg:border-transparent'}" ${active === k ? 'aria-current="page"' : ''}>${icon(ic, 'text-[20px] hidden lg:inline-block')}${esc(label)}</a>`).join('')}
          <button type="button" data-logout class="shrink-0 flex items-center gap-3 px-3 py-2 lg:py-2.5 rounded-full lg:rounded font-label text-label-lg text-error hover:bg-error-container border border-outline lg:border-transparent lg:mt-2">${icon('logout', 'text-[20px] hidden lg:inline-block')}Sign out</button>
        </nav>
      </div>`;
  }

  function orderStatusLine(o) {
    const s = orders.status[o.status];
    const text = o.status === 'delivered' ? `Delivered on ${fmtDate(o.deliveredOn || o.eta, { weekday: 'short', day: 'numeric', month: 'short' })}`
      : o.status === 'cancelled' ? 'Cancelled — refund processed to original payment method'
      : `Arriving by ${fmtDate(o.eta, { weekday: 'short', day: 'numeric', month: 'short' })}`;
    const color = o.status === 'cancelled' ? 'text-error' : o.status === 'delivered' ? 'text-on-surface' : 'text-primary';
    return `<p class="flex items-center gap-2 font-title text-title-md ${color}">${icon(s.icon, 'text-[20px]', o.status === 'delivered')}${text}</p>`;
  }

  function orderCard(o) {
    const s = orders.status[o.status]; const t = orders.totals(o);
    return `<article class="card overflow-hidden">
      <header class="bg-surface-container-low border-b border-outline px-4 md:px-5 py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <dl class="flex flex-wrap gap-x-6 gap-y-1">
          <div><dt class="font-label text-label-sm text-on-surface-variant">Order placed</dt><dd class="font-label text-label-lg">${fmtDate(o.date)}</dd></div>
          <div><dt class="font-label text-label-sm text-on-surface-variant">Total</dt><dd class="font-label text-label-lg tabular-nums">${inr(t.total)}</dd></div>
          <div class="hidden sm:block"><dt class="font-label text-label-sm text-on-surface-variant">Ship to</dt><dd class="font-label text-label-lg">${esc(o.address.name)}</dd></div>
        </dl>
        <div class="flex items-center gap-3"><span class="font-mono text-mono-sm text-on-surface-variant">#${o.id}</span><span class="${s.chip}">${s.label}</span></div>
      </header>
      <div class="p-4 md:p-5 flex flex-col md:flex-row md:items-center gap-4 justify-between">
        <div class="flex flex-col gap-3 min-w-0">
          ${orderStatusLine(o)}
          <ul class="flex flex-col gap-2">${o.items.map((i) => { const p = product(i.id); return `<li class="flex items-center gap-3"><img src="${p.images[0]}" alt="" class="w-12 h-14 object-cover rounded-sm border border-outline"><div class="min-w-0"><a href="product.html?id=${p.id}" class="font-title text-title-md hover:text-primary line-clamp-1">${esc(p.name)}</a><p class="font-label text-label-sm text-on-surface-variant">${esc(i.variant)} · Qty ${i.qty}</p></div></li>`; }).join('')}</ul>
        </div>
        <div class="flex md:flex-col gap-2 shrink-0 flex-wrap">
          <a href="order-details.html?id=${o.id}" class="btn-primary btn-sm">View Details</a>
          ${['processing', 'shipped', 'out'].includes(o.status) ? `<a href="track-order.html?id=${o.id}" class="btn-outline btn-sm">${icon('local_shipping', 'text-[18px]')}Track</a>` : ''}
          ${['delivered', 'cancelled'].includes(o.status) ? `<button type="button" data-buy-again="${o.id}" class="btn-outline btn-sm">${icon('replay', 'text-[18px]')}Buy Again</button>` : ''}
        </div>
      </div>
    </article>`;
  }

  /* status timeline events (demo courier scans) */
  function trackingEvents(o) {
    const d = o.date; const city = o.address.city;
    const all = [
      { key: 'placed', title: 'Order placed', place: 'novabotanicals.in', date: d, time: '10:24' },
      { key: 'packed', title: 'Packed at our studio', place: 'Kala Ghoda, Mumbai', date: d, time: '18:05' },
      { key: 'shipped', title: `Shipped via ${o.courier}`, place: 'Mumbai Hub', date: addDays(d, 1), time: '09:40' },
      { key: 'transit', title: 'In transit', place: 'Bhiwandi Sorting Centre', date: addDays(d, 2), time: '06:15' },
      { key: 'out', title: 'Out for delivery', place: city, date: o.eta, time: '08:30' },
      { key: 'delivered', title: 'Delivered', place: `${city} — handed to resident`, date: o.deliveredOn || o.eta, time: '13:12' },
    ];
    if (o.status === 'cancelled') return [{ ...all[0], done: true }, { key: 'cancelled', title: 'Order cancelled', place: 'Refund initiated', date: d, time: '14:02', done: true, error: true }];
    const reached = { processing: 1, shipped: 3, out: 4, delivered: 5 }[o.status] ?? 0;
    return all.map((e, i) => ({ ...e, done: i < reached, current: i === reached }));
  }

  /* ============================================================ PAGES */
  const P = {};

  /* ------------------------------------------------------------ home */
  P.home = () => {
    renderGrid($('#home-bestsellers'), D.products.filter((p) => p.bestseller).slice(0, 4));
    $('#home-categories').innerHTML = D.categories.map((c) => {
      const p = D.products.find((x) => x.category === c.slug);
      const n = D.products.filter((x) => x.category === c.slug).length;
      return `<a href="category.html?c=${c.slug}" class="group relative shrink-0 w-[70%] sm:w-[45%] lg:w-auto snap-start rounded-md overflow-hidden border border-outline aspect-[4/5]">
        <img src="${p.images[0]}" alt="" loading="lazy" class="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-surface-enter">
        <span class="absolute inset-0 bg-gradient-to-t from-dark-brown/75 via-dark-brown/10 to-transparent"></span>
        <span class="absolute bottom-0 inset-x-0 p-4 md:p-5 flex items-end justify-between text-white"><span><span class="block font-headline text-headline-md">${esc(c.name)}</span><span class="font-label text-label-sm opacity-90">${n} products</span></span><span class="w-9 h-9 rounded-full bg-white/20 backdrop-blur flex items-center justify-center group-hover:bg-white group-hover:text-primary transition-colors">${icon('arrow_forward', 'text-[18px]')}</span></span>
      </a>`;
    }).join('');
    $('#home-reviews').innerHTML = D.reviews.map((r, i) => `<figure class="card p-6 flex flex-col gap-4">
        ${stars(r.rating)}
        <blockquote class="font-body text-body-lg text-on-surface flex-1">“${esc(r.body)}”</blockquote>
        <figcaption class="flex items-center gap-3 pt-3 border-t border-outline">
          <img src="${D.products[i].images[0]}" alt="" class="w-10 h-10 rounded-full object-cover">
          <span><span class="block font-title text-title-md">${esc(r.name)}</span><span class="font-label text-label-sm text-on-surface-variant">${esc(r.city)} · bought ${esc(D.products[i].name)}</span></span>
        </figcaption></figure>`).join('');
    const f = $('#newsletter-form');
    f.addEventListener('submit', (e) => {
      e.preventDefault(); if (!N.validate(f)) return;
      const btn = $('button', f); N.busy(btn, true, 'Joining…');
      setTimeout(() => { f.hidden = true; $('#newsletter-success').hidden = false; }, 700);
    });
  };

  /* ------------------------------------------------------------ shop (all products) */
  P.shop = () => {
    const st = {
      category: new Set((param('category') || '').split(',').filter(Boolean)),
      collection: new Set((param('collection') || '').split(',').filter(Boolean)),
      price: param('price') || 'all',
      stock: param('stock') === '1',
      sort: param('sort') || 'featured',
    };
    const prices = [['all', 'Any price'], ['u1000', 'Under ₹1,000'], ['1000-2000', '₹1,000 – ₹2,000'], ['a2000', 'Above ₹2,000']];
    const inPrice = (p, k) => { const v = defaultVariant(p).price; return k === 'all' || (k === 'u1000' && v < 1000) || (k === '1000-2000' && v >= 1000 && v <= 2000) || (k === 'a2000' && v > 2000); };
    const group = (title, inner, last) => `<div class="flex flex-col gap-3 ${last ? '' : 'border-b border-outline pb-5'}"><span class="font-label text-label-lg text-on-surface">${title}</span>${inner}</div>`;
    const filtersHTML = (pre) => `
      <div class="hidden lg:flex items-center justify-between border-b border-outline pb-3"><h2 class="font-title text-title-lg">Filter By</h2><button type="button" data-clear-filters class="btn-link">Reset</button></div>
      ${group('Category', D.categories.map((c) => `<label class="flex items-center gap-2.5 cursor-pointer group/opt"><input type="checkbox" data-f="category" value="${c.slug}" class="checkbox"><span class="font-body text-body-md group-hover/opt:text-primary">${esc(c.name)} <span class="text-on-surface-variant tabular-nums">(${D.products.filter((p) => p.category === c.slug).length})</span></span></label>`).join(''))}
      ${group('Collection', D.collections.map((c) => `<label class="flex items-center gap-2.5 cursor-pointer group/opt"><input type="checkbox" data-f="collection" value="${c.slug}" class="checkbox"><span class="font-body text-body-md group-hover/opt:text-primary">${esc(c.name)}</span></label>`).join(''))}
      ${group('Price Range', prices.map(([k, l]) => `<label class="flex items-center gap-2.5 cursor-pointer group/opt"><input type="radio" name="${pre}-price" data-f="price" value="${k}" class="radio"><span class="font-body text-body-md tabular-nums group-hover/opt:text-primary">${l}</span></label>`).join(''))}
      ${group('Availability', `<label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" data-f="stock" value="1" class="checkbox"><span class="font-body text-body-md">In Stock Only</span></label>`, true)}`;
    $('#filters-sidebar').innerHTML = filtersHTML('d');
    $('#filters-mobile').innerHTML = filtersHTML('m');
    $('#sort-select').value = st.sort;

    const sync = () => $$('[data-f]').forEach((i) => {
      const f = i.dataset.f;
      i.checked = f === 'price' ? st.price === i.value : f === 'stock' ? st.stock : st[f].has(i.value);
    });
    const activeCount = () => st.category.size + st.collection.size + (st.price !== 'all') + st.stock;
    const chips = () => {
      const list = [
        ...[...st.category].map((v) => ['category', v, categoryName(v)]),
        ...[...st.collection].map((v) => ['collection', v, D.collections.find((c) => c.slug === v).name]),
        ...(st.price !== 'all' ? [['price', st.price, prices.find((p) => p[0] === st.price)[1]]] : []),
        ...(st.stock ? [['stock', '1', 'In Stock']] : []),
      ];
      const html = list.length ? `<span class="font-label text-label-sm text-on-surface-variant">Active:</span>${list.map(([f, v, l]) => `<button type="button" data-chip="${f}:${v}" class="chip-primary hover:bg-primary hover:text-on-primary transition-colors" aria-label="Remove filter ${esc(l)}">${esc(l)}${icon('close', 'text-[14px]')}</button>`).join('')}<button type="button" data-clear-filters class="btn-link ml-1">Clear all</button>` : '';
      $('#active-filters').innerHTML = html; $('#active-filters-mobile').innerHTML = html;
      const badge = $('#filter-count-badge'); const n = activeCount();
      badge.textContent = n; badge.classList.toggle('hidden', !n); badge.classList.toggle('inline-flex', !!n);
    };
    const results = () => sortProducts(D.products.filter((p) =>
      (!st.category.size || st.category.has(p.category)) && (!st.collection.size || st.collection.has(p.collection)) && inPrice(p, st.price) && (!st.stock || p.stock > 0)), st.sort);

    const render = () => {
      const list = results(); const grid = $('#product-grid');
      $('#product-count').textContent = `Showing ${list.length} of ${D.products.length} formulations`;
      $('#filter-apply').textContent = `Show ${list.length} result${list.length === 1 ? '' : 's'}`;
      if (!list.length) {
        grid.innerHTML = `<div class="col-span-full">${emptyState({ icon: 'filter_alt_off', title: 'No products match', body: 'Try removing a filter or two — or browse everything we make.' })}</div>`;
        grid.querySelector('.card').insertAdjacentHTML('beforeend', '<button type="button" data-clear-filters class="btn-primary">Clear all filters</button>');
      } else renderGrid(grid, list);
      $('#grid-end').innerHTML = list.length ? `<p class="font-label text-label-sm text-on-surface-variant">You’ve viewed all ${list.length} products</p><div class="w-40 h-1 rounded-full bg-surface-container-high overflow-hidden"><div class="h-full bg-primary" style="width:100%"></div></div>` : '';
      chips();
      setParams({ category: [...st.category].join(','), collection: [...st.collection].join(','), price: st.price === 'all' ? '' : st.price, stock: st.stock ? '1' : '', sort: st.sort === 'featured' ? '' : st.sort });
    };
    const clear = () => { st.category.clear(); st.collection.clear(); st.price = 'all'; st.stock = false; sync(); render(); };

    document.addEventListener('change', (e) => {
      const i = e.target.closest('[data-f]'); if (!i) return;
      const f = i.dataset.f;
      if (f === 'price') st.price = i.value; else if (f === 'stock') st.stock = i.checked; else i.checked ? st[f].add(i.value) : st[f].delete(i.value);
      sync(); render();
    });
    $('#sort-select').addEventListener('change', (e) => { st.sort = e.target.value; render(); });
    document.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-chip]');
      if (chip) { const [f, v] = chip.dataset.chip.split(':'); if (f === 'price') st.price = 'all'; else if (f === 'stock') st.stock = false; else st[f].delete(v); sync(); render(); }
      if (e.target.closest('[data-clear-filters]')) clear();
      if (e.target.closest('[data-close-filters]')) { $('#filter-drawer').classList.remove('is-open'); $('#filter-overlay').classList.remove('is-open'); document.documentElement.style.overflow = ''; }
    });
    $('#filter-toggle-btn').addEventListener('click', () => { $('#filter-drawer').classList.add('is-open'); $('#filter-overlay').classList.add('is-open'); document.documentElement.style.overflow = 'hidden'; });

    sync(); chips();
    $('#product-grid').innerHTML = skeletonCards(6);
    setTimeout(render, 350); // brief skeleton → shows loading state
  };

  /* ------------------------------------------------------------ category */
  P.category = () => {
    const c = param('c') || 'skin';
    const cat = D.categories.find((x) => x.slug === c); const col = D.collections.find((x) => x.slug === c);
    const cfg = c === 'new' ? { title: 'New Arrivals', eyebrow: 'Just landed', blurb: 'The newest small batches from our studio — limited runs, poured this season.', banner: 'assets/images/banner-home.jpg', filter: (p) => p.createdAt >= '2026-08-01', sort: 'newest' }
      : c === 'bestsellers' ? { title: 'Bestsellers', eyebrow: 'Most loved', blurb: 'The rituals our community re-orders again and again.', banner: 'assets/images/banner-body.jpg', filter: (p) => p.bestseller }
      : cat ? { title: cat.name, eyebrow: 'Category', blurb: cat.blurb, banner: cat.banner, filter: (p) => p.category === c }
      : col ? { title: col.name, eyebrow: 'Collection', blurb: col.blurb + '. Thoughtfully grouped for easy everyday rituals.', banner: c === 'signature' ? 'assets/images/banner-body.jpg' : 'assets/images/banner-skin.jpg', filter: (p) => p.collection === c }
      : null;
    if (!cfg) { location.replace('category.html?c=skin'); return; }
    document.title = `${cfg.title} — NOVA Botanicals`;
    $('#cat-crumb').textContent = cfg.title; $('#cat-title').textContent = cfg.title; $('#cat-eyebrow').textContent = cfg.eyebrow; $('#cat-blurb').textContent = cfg.blurb;
    $('#cat-banner').src = cfg.banner; $('#cat-banner').alt = cfg.title;
    $$('nav[aria-label="Main navigation"] .nav-link').forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `category.html?c=${c}`));
    const pills = [['new', 'New Arrivals'], ['bestsellers', 'Bestsellers'], ...D.categories.map((x) => [x.slug, x.name])];
    $('#cat-pills').innerHTML = `<a href="shop.html" class="pill-toggle shrink-0">All</a>` + pills.map(([s, l]) => `<a href="category.html?c=${s}" class="pill-toggle shrink-0 ${s === c ? 'is-active' : ''}" ${s === c ? 'aria-current="page"' : ''}>${esc(l)}</a>`).join('');
    const sel = $('#sort-select'); sel.value = param('sort') || cfg.sort || 'featured';
    const render = () => {
      let list = D.products.filter(cfg.filter); if ($('#instock-toggle').checked) list = list.filter((p) => p.stock > 0);
      list = sortProducts(list, sel.value);
      $('#product-count').textContent = `${list.length} product${list.length === 1 ? '' : 's'}`;
      list.length ? renderGrid($('#product-grid'), list) : ($('#product-grid').innerHTML = `<div class="col-span-full">${emptyState({ icon: 'inventory_2', title: 'Nothing in stock right now', body: 'This edit is restocking. Untick “In stock” to see everything.', cta: 'Shop all', href: 'shop.html' })}</div>`);
    };
    sel.addEventListener('change', () => { setParams({ sort: sel.value }); render(); });
    $('#instock-toggle').addEventListener('change', render);
    $('#product-grid').innerHTML = skeletonCards(4);
    setTimeout(render, 250);
  };

  /* ------------------------------------------------------------ search */
  P.search = () => {
    const q = (param('q') || '').trim();
    $('#search-page-input').value = q;
    $('#search-title').innerHTML = q ? `Results for “${esc(q)}”` : 'Browse all products';
    document.title = q ? `“${q}” — Search — NOVA Botanicals` : 'Search — NOVA Botanicals';
    const base = q ? N.searchProducts(q) : D.products;
    let cat = 'all';
    if (!base.length) {
      $('#no-results').hidden = false; $('#search-toolbar').hidden = true; $('#no-results-q').textContent = `“${q}”`;
      $('#product-count').textContent = '0 results';
      renderGrid($('#suggested-grid'), D.products.filter((p) => p.bestseller).slice(0, 4)); return;
    }
    const cats = D.categories.filter((c) => base.some((p) => p.category === c.slug));
    const render = () => {
      let list = cat === 'all' ? base : base.filter((p) => p.category === cat);
      const s = $('#sort-select').value; if (s !== 'relevance') list = sortProducts(list, s);
      $('#product-count').textContent = `${list.length} result${list.length === 1 ? '' : 's'}`;
      renderGrid($('#product-grid'), list);
      $('#search-cats').innerHTML = [['all', 'All', base.length], ...cats.map((c) => [c.slug, c.name, base.filter((p) => p.category === c.slug).length])]
        .map(([s2, l, n]) => `<button type="button" data-cat="${s2}" aria-pressed="${cat === s2}" class="pill-toggle shrink-0">${esc(l)} <span class="tabular-nums opacity-70">${n}</span></button>`).join('');
    };
    $('#search-cats').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) { cat = b.dataset.cat; render(); } });
    $('#sort-select').addEventListener('change', render);
    render();
  };

  /* ------------------------------------------------------------ product details */
  P.product = () => {
    const p = product(param('id'));
    const root = $('#pdp');
    if (!p) {
      root.innerHTML = emptyState({ icon: 'search_off', title: 'Product not found', body: 'This product may have been discontinued or the link is incorrect.', cta: 'Browse all products', href: 'shop.html' });
      $('#reviews').hidden = true; renderGrid($('#related-grid'), D.products.slice(0, 4)); $('#sticky-atc').remove(); return;
    }
    document.title = `${p.name} — NOVA Botanicals`;
    let variant = defaultVariant(p); let qty = 1; const out = p.stock <= 0;

    const priceHTML = (v) => `<span class="font-headline text-headline-md tabular-nums">${inr(v.price)}</span>${v.compareAt ? `<span class="font-body text-body-md text-on-surface-variant line-through tabular-nums">${inr(v.compareAt)}</span><span class="chip-primary tabular-nums">${Math.round((1 - v.price / v.compareAt) * 100)}% Off</span>` : ''}<span class="basis-full font-label text-label-sm text-on-surface-variant">Inclusive of all taxes</span>`;
    const stockHTML = out ? `<p class="flex items-center gap-2 font-label text-label-lg text-error">${icon('block', 'text-[18px]')}Sold out — back in early January</p>`
      : p.stock <= 5 ? `<p class="flex items-center gap-2 font-label text-label-lg text-warning">${icon('schedule', 'text-[18px]')}Only ${p.stock} left — order soon</p>`
      : `<p class="flex items-center gap-2 font-label text-label-lg text-primary"><span class="w-2 h-2 rounded-full bg-primary animate-pulse"></span>In stock — ships within 24 hours</p>`;

    root.innerHTML = `
      <nav aria-label="Breadcrumb" class="flex items-center gap-2 font-label text-label-sm text-on-surface-variant flex-wrap">
        <a href="index.html" class="hover:text-primary">Home</a><span aria-hidden="true">/</span>
        <a href="category.html?c=${p.category}" class="hover:text-primary">${esc(categoryName(p.category))}</a><span aria-hidden="true">/</span>
        <span class="text-on-surface" aria-current="page">${esc(p.name)}</span>
      </nav>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
        <!-- Gallery -->
        <div class="lg:col-span-7 flex flex-col gap-3 md:gap-4 lg:sticky lg:top-28">
          <div class="relative rounded-lg overflow-hidden border border-outline bg-surface-container-low group">
            <img id="main-pdp-img" src="${p.images[0]}" alt="${esc(p.name)}" class="w-full aspect-[4/5] sm:aspect-auto sm:h-[520px] lg:h-[620px] object-cover transition-opacity duration-state-change">
            ${p.badge ? `<span class="absolute top-4 left-4 ${p.badge.tone === 'accent' ? 'chip-accent' : 'chip-primary'}">${esc(p.badge.label)}</span>` : ''}
            <button type="button" data-gal="-1" aria-label="Previous image" class="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface/90 border border-outline flex items-center justify-center md:opacity-0 md:group-hover:opacity-100 transition-opacity">${icon('chevron_left')}</button>
            <button type="button" data-gal="1" aria-label="Next image" class="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface/90 border border-outline flex items-center justify-center md:opacity-0 md:group-hover:opacity-100 transition-opacity">${icon('chevron_right')}</button>
            <span id="gal-index" class="absolute bottom-3 right-3 chip bg-surface/90 border border-outline tabular-nums">1 / ${p.images.length}</span>
          </div>
          <div class="grid grid-cols-4 gap-2 md:gap-3" role="tablist" aria-label="Product images">
            ${p.images.map((src, i) => `<button type="button" role="tab" data-thumb="${i}" aria-selected="${i === 0}" aria-label="Image ${i + 1}" class="pdp-thumb rounded-md overflow-hidden border-2 ${i === 0 ? 'border-primary' : 'border-transparent ring-1 ring-outline'} hover:border-primary transition-colors"><img src="${src}" alt="" class="w-full h-20 md:h-24 object-cover"></button>`).join('')}
          </div>
        </div>

        <!-- Details -->
        <div class="lg:col-span-5 flex flex-col gap-6 bg-surface-container border border-outline rounded-lg p-5 md:p-8">
          <div class="flex flex-col gap-2">
            <div class="flex items-center justify-between gap-3">
              <span class="eyebrow">${esc(categoryName(p.category))}</span>
              <a href="#reviews" class="flex items-center gap-1.5 text-accent-text hover:underline">${stars(p.rating, 'text-[16px]')}<span class="font-label text-label-sm tabular-nums">${p.rating} (${p.reviews} reviews)</span></a>
            </div>
            <h1 class="h-page">${esc(p.name)}</h1>
            <p class="font-body text-body-md text-on-surface-variant text-pretty">${esc(p.tagline)}</p>
          </div>
          <div id="pdp-price" class="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-y border-outline py-4">${priceHTML(variant)}</div>

          ${p.variants.length > 1 ? `<div class="flex flex-col gap-2.5">
            <span class="font-label text-label-sm">Select size: <b id="variant-label">${esc(variant.label)}</b></span>
            <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Size">${p.variants.map((v) => `<button type="button" data-variant="${esc(v.label)}" aria-pressed="${v === variant}" class="pill-toggle tabular-nums">${esc(v.label)} · ${inr(v.price)}</button>`).join('')}</div>
          </div>` : `<p class="font-label text-label-sm text-on-surface-variant">Size: <b class="text-on-surface">${esc(variant.label)}</b></p>`}

          ${stockHTML}

          ${out ? `
          <form id="notify-form" class="flex flex-col gap-3" novalidate>
            <p class="font-body text-body-md text-on-surface-variant">Get an email the moment this is back in stock.</p>
            <div class="field"><label for="notify-email" class="sr-only">Email</label><div class="flex gap-2"><input id="notify-email" type="email" required placeholder="name@domain.in" class="input rounded-full flex-1"><button type="submit" class="btn-primary">Notify Me</button></div></div>
            <button type="button" data-wish="${p.id}" aria-pressed="${wishlist.has(p.id)}" class="btn-secondary w-full ${wishlist.has(p.id) ? 'text-accent' : ''}">${icon('favorite', 'text-[18px]', wishlist.has(p.id))}Save to Wishlist</button>
          </form>` : `
          <div class="flex flex-col gap-3">
            <div class="flex items-center gap-3">
              <div class="inline-flex items-center border border-outline-strong rounded-full bg-surface px-1.5 py-1">
                <button id="qty-minus" type="button" aria-label="Decrease quantity" class="w-9 h-9 rounded-full flex items-center justify-center hover:bg-surface-container-high disabled:opacity-40" disabled>${icon('remove', 'text-[18px]')}</button>
                <span id="qty-val" class="w-8 text-center font-label text-label-lg tabular-nums" aria-live="polite">1</span>
                <button id="qty-plus" type="button" aria-label="Increase quantity" class="w-9 h-9 rounded-full flex items-center justify-center hover:bg-surface-container-high disabled:opacity-40">${icon('add', 'text-[18px]')}</button>
              </div>
              <button id="pdp-add-btn" type="button" class="btn-primary btn-lg flex-1">${icon('shopping_bag', 'text-[18px]')}<span>Add to Bag</span></button>
              <button type="button" data-wish="${p.id}" aria-pressed="${wishlist.has(p.id)}" aria-label="Save to wishlist" class="w-12 h-12 shrink-0 rounded-full border border-outline-strong flex items-center justify-center hover:border-primary transition-colors ${wishlist.has(p.id) ? 'text-accent' : 'text-on-surface'}">${icon('favorite', 'text-[20px]', wishlist.has(p.id))}</button>
            </div>
            <button id="buy-now" type="button" class="btn-secondary w-full">Buy Now</button>
          </div>`}

          <!-- Delivery check -->
          <form id="pin-form" class="flex flex-col gap-2" novalidate>
            <label for="pin-input" class="font-label text-label-sm flex items-center gap-1.5">${icon('location_on', 'text-[16px] text-primary')}Check delivery date</label>
            <div class="flex gap-2"><input id="pin-input" inputmode="numeric" maxlength="6" placeholder="Enter PIN code" class="input flex-1 tabular-nums"><button type="submit" class="btn-outline btn-sm">Check</button></div>
            <p id="pin-result" class="font-label text-label-sm" aria-live="polite"></p>
          </form>

          <ul class="grid grid-cols-3 gap-2 text-center border-y border-outline py-4">
            <li class="flex flex-col items-center gap-1 font-label text-label-sm text-on-surface-variant">${icon('local_shipping', 'text-[22px] text-primary')}Free over ₹1,499</li>
            <li class="flex flex-col items-center gap-1 font-label text-label-sm text-on-surface-variant">${icon('autorenew', 'text-[22px] text-primary')}30-day returns</li>
            <li class="flex flex-col items-center gap-1 font-label text-label-sm text-on-surface-variant">${icon('payments', 'text-[22px] text-primary')}COD available</li>
          </ul>

          <div class="flex flex-col">
            ${[['Ingredients & Benefits', `${esc(p.ingredients)}<span class="flex flex-wrap gap-2 mt-3">${p.notes.map((n) => `<span class="chip-neutral">${esc(n)}</span>`).join('')}</span>`, true], ['How to Use', esc(p.howTo)], ['Delivery & Returns', 'Dispatched within 24 hours from Mumbai. Free standard shipping above ₹1,499 (otherwise ₹99). Unopened products can be returned within 30 days.']]
              .map(([t, body, open]) => `<details ${open ? 'open' : ''} class="border-b border-outline py-3 last:border-0"><summary class="flex items-center justify-between font-title text-title-md cursor-pointer py-1">${t}${icon('expand_more', 'chev text-[20px]')}</summary><div class="font-body text-body-md text-on-surface-variant pt-2 text-pretty">${body}</div></details>`).join('')}
          </div>
        </div>
      </div>`;

    /* gallery */
    let gi = 0; const main = $('#main-pdp-img');
    const show = (i) => {
      gi = (i + p.images.length) % p.images.length; main.style.opacity = '0.3';
      setTimeout(() => { main.src = p.images[gi]; main.style.opacity = '1'; }, 120);
      $$('.pdp-thumb').forEach((t, k) => { t.setAttribute('aria-selected', k === gi); t.classList.toggle('border-primary', k === gi); t.classList.toggle('border-transparent', k !== gi); t.classList.toggle('ring-1', k !== gi); });
      $('#gal-index').textContent = `${gi + 1} / ${p.images.length}`;
    };
    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-thumb]'); if (t) show(+t.dataset.thumb);
      const g = e.target.closest('[data-gal]'); if (g) show(gi + +g.dataset.gal);
      const v = e.target.closest('[data-variant]');
      if (v) {
        variant = p.variants.find((x) => x.label === v.dataset.variant);
        $$('[data-variant]').forEach((b) => b.setAttribute('aria-pressed', b === v));
        $('#variant-label').textContent = variant.label; $('#pdp-price').innerHTML = priceHTML(variant); updateSticky();
      }
    });
    let sx = null; main.addEventListener('touchstart', (e) => (sx = e.touches[0].clientX), { passive: true });
    main.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) show(gi + (dx < 0 ? 1 : -1)); sx = null; });

    /* qty + add */
    const sticky = $('#sticky-atc');
    const updateSticky = () => { $('#sticky-img').src = p.images[0]; $('#sticky-name').textContent = p.name; $('#sticky-price').textContent = `${inr(variant.price)} · ${variant.label}`; };
    updateSticky();
    if (!out) {
      const setQty = (n) => { qty = Math.max(1, Math.min(10, n)); $('#qty-val').textContent = qty; $('#qty-minus').disabled = qty <= 1; $('#qty-plus').disabled = qty >= 10; };
      $('#qty-minus').addEventListener('click', () => setQty(qty - 1));
      $('#qty-plus').addEventListener('click', () => setQty(qty + 1));
      const add = (btn) => {
        cart.add(p.id, variant.label, qty);
        const prev = btn.innerHTML; btn.disabled = true; btn.innerHTML = `${icon('check', 'text-[18px]')}<span>Added to Bag</span>`;
        setTimeout(() => { btn.disabled = false; btn.innerHTML = prev; }, 1600);
        N.openCart();
      };
      $('#pdp-add-btn').addEventListener('click', (e) => add(e.currentTarget));
      $('#sticky-add').addEventListener('click', (e) => add(e.currentTarget));
      $('#buy-now').addEventListener('click', () => { cart.add(p.id, variant.label, qty); location.href = 'checkout.html'; });
      new IntersectionObserver(([en]) => { sticky.classList.toggle('translate-y-full', en.isIntersecting || en.boundingClientRect.top > 0); }).observe($('#pdp-add-btn'));
    } else {
      sticky.remove();
      $('#notify-form').addEventListener('submit', (e) => { e.preventDefault(); if (!N.validate(e.target)) return; e.target.querySelector('.field').outerHTML = `<p class="flex items-center gap-2 p-3 rounded bg-primary-container text-on-primary-container font-label text-label-lg">${icon('mark_email_read', 'text-[18px]', true)}Thanks! We’ll email you when it’s back.</p>`; });
    }

    /* pincode */
    $('#pin-input').addEventListener('input', (e) => (e.target.value = e.target.value.replace(/\D/g, '')));
    $('#pin-form').addEventListener('submit', (e) => {
      e.preventDefault(); const v = $('#pin-input').value; const r = $('#pin-result');
      if (!/^[1-9]\d{5}$/.test(v)) { r.className = 'field-error'; r.innerHTML = `${icon('error', 'text-[14px]')}Please enter a valid 6-digit PIN code.`; $('#pin-input').classList.add('is-invalid'); return; }
      $('#pin-input').classList.remove('is-invalid');
      const d = new Date(); d.setDate(d.getDate() + (v.startsWith('40') ? 2 : 4));
      r.className = 'font-label text-label-sm text-primary flex items-center gap-1';
      r.innerHTML = `${icon('check_circle', 'text-[16px]', true)}Delivery by <b>${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</b> · COD available`;
    });

    /* reviews */
    const dist = [78, 15, 5, 1, 1];
    const reviewItem = (r) => `<article class="py-5 border-b border-outline last:border-0 flex flex-col gap-2">
        <div class="flex items-center justify-between gap-3">${stars(r.rating)}<span class="font-label text-label-sm text-on-surface-variant">${fmtDate(r.date)}</span></div>
        <h3 class="font-title text-title-md">${esc(r.title)}</h3>
        <p class="font-body text-body-md text-on-surface-variant text-pretty">${esc(r.body)}</p>
        <p class="font-label text-label-sm text-on-surface-variant flex items-center gap-1.5">${esc(r.name)}, ${esc(r.city)}${r.verified ? ` · <span class="inline-flex items-center gap-0.5 text-primary">${icon('verified', 'text-[14px]', true)}Verified buyer</span>` : ''}</p>
      </article>`;
    $('#reviews').innerHTML = `
      <div class="flex items-end justify-between gap-4"><h2 class="h-section">Customer Reviews</h2><button type="button" id="write-review" class="btn-outline btn-sm">${icon('edit', 'text-[18px]')}Write a Review</button></div>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div class="lg:col-span-4 card p-6 flex flex-col gap-4 self-start">
          <div class="flex items-end gap-3"><span class="font-display text-display-lg leading-none">${p.rating}</span><div class="pb-1">${stars(p.rating, 'text-[18px]')}<p class="font-label text-label-sm text-on-surface-variant">Based on ${p.reviews} reviews</p></div></div>
          <ul class="flex flex-col gap-2">${dist.map((pc, i) => `<li class="flex items-center gap-3 font-label text-label-sm"><span class="w-6 tabular-nums">${5 - i}★</span><span class="flex-1 h-2 rounded-full bg-surface-container-high overflow-hidden"><span class="block h-full bg-accent rounded-full" style="width:${pc}%"></span></span><span class="w-9 text-right text-on-surface-variant tabular-nums">${pc}%</span></li>`).join('')}</ul>
          <p class="font-label text-label-sm text-on-surface-variant flex items-center gap-1.5">${icon('thumb_up', 'text-[16px] text-primary')}96% would recommend this</p>
        </div>
        <div class="lg:col-span-8">
          <form id="review-form" hidden class="card p-5 mb-4 flex flex-col gap-4" novalidate>
            <div class="field"><span class="field-label">Your rating</span><div class="flex gap-1" id="star-input" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" aria-checked="${n === 5}" data-star="${n}" aria-label="${n} star${n > 1 ? 's' : ''}" class="text-accent">${icon('star', 'text-[28px]', true)}</button>`).join('')}</div></div>
            <div class="field"><label for="rv-title" class="field-label">Title</label><input id="rv-title" required class="input" placeholder="Sum it up in a few words"></div>
            <div class="field"><label for="rv-body" class="field-label">Review</label><textarea id="rv-body" required minlength="10" rows="3" class="input" placeholder="What did you like? How did you use it?"></textarea></div>
            <div class="flex gap-3 justify-end"><button type="button" id="cancel-review" class="btn-ghost">Cancel</button><button type="submit" class="btn-primary">Submit Review</button></div>
          </form>
          <div id="review-list">${D.reviews.map(reviewItem).join('')}</div>
          <button type="button" class="btn-link mt-4" onclick="this.textContent='All reviews loaded';this.disabled=true">Load more reviews</button>
        </div>
      </div>`;
    let rating = 5; const rf = $('#review-form');
    $('#write-review').addEventListener('click', () => { rf.hidden = false; $('#rv-title').focus(); });
    $('#cancel-review').addEventListener('click', () => (rf.hidden = true));
    $('#star-input').addEventListener('click', (e) => {
      const b = e.target.closest('[data-star]'); if (!b) return; rating = +b.dataset.star;
      $$('[data-star]').forEach((s) => { const on = +s.dataset.star <= rating; s.setAttribute('aria-checked', +s.dataset.star === rating); s.className = on ? 'text-accent' : 'text-outline'; $('.material-symbols-outlined', s).classList.toggle('icon-fill', on); });
    });
    rf.addEventListener('submit', (e) => {
      e.preventDefault(); if (!N.validate(rf)) return;
      const u = auth.user();
      $('#review-list').insertAdjacentHTML('afterbegin', reviewItem({ name: u ? u.name : 'You', city: 'Just now', rating, title: $('#rv-title').value, body: $('#rv-body').value, date: todayISO(), verified: !!u }));
      rf.reset(); rf.hidden = true; toast('Thanks! Your review has been posted.', { icon: 'rate_review' });
    });

    /* related */
    const related = [...D.products.filter((x) => x.id !== p.id && x.category === p.category), ...D.products.filter((x) => x.id !== p.id && x.category !== p.category && x.bestseller)].slice(0, 4);
    renderGrid($('#related-grid'), related, { hideRating: true });
  };

  /* ------------------------------------------------------------ cart */
  P.cart = () => {
    const root = $('#cart-root');
    const render = () => {
      const t = cart.totals(); const n = cart.count();
      $('#bag-count').textContent = n ? `(${n} item${n === 1 ? '' : 's'})` : '';
      $('#cart-sticky').hidden = !t.lines.length; $('#cart-sticky-total').textContent = inr(t.total);
      if (!t.lines.length) { root.innerHTML = emptyState({ icon: 'shopping_bag', title: 'Your bag is empty', body: 'Looks like you haven’t added anything yet. Our bestsellers are a lovely place to start.', cta: 'Continue Shopping', href: 'shop.html' }); upsell(); return; }
      const c = t.coupon;
      root.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <div class="lg:col-span-8 flex flex-col gap-4">
          <div class="card p-4 md:p-5">${freeShipBar(t)}</div>
          <ul class="card divide-y divide-outline">
            ${t.lines.map((l) => `
            <li class="p-4 md:p-5 flex gap-4">
              <a href="product.html?id=${l.id}" class="shrink-0"><img src="${l.product.images[0]}" alt="${esc(l.product.name)}" class="w-24 h-28 md:w-28 md:h-32 object-cover rounded-sm border border-outline"></a>
              <div class="flex-1 min-w-0 flex flex-col gap-2">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <a href="product.html?id=${l.id}" class="font-title text-title-md md:text-title-lg hover:text-primary">${esc(l.product.name)}</a>
                    <p class="font-body text-body-md text-on-surface-variant">${esc(l.variant)} • ${esc(l.product.subtitle)}</p>
                    <p class="font-label text-label-sm text-on-surface-variant tabular-nums mt-0.5">${inr(l.price)} each ${l.compareAt ? `<span class="line-through">${inr(l.compareAt)}</span>` : ''}</p>
                  </div>
                  <span class="font-title text-title-md md:text-title-lg tabular-nums whitespace-nowrap">${inr(l.total)}</span>
                </div>
                ${l.product.stock <= 5 ? `<p class="font-label text-label-sm text-warning flex items-center gap-1">${icon('schedule', 'text-[14px]')}Only ${l.product.stock} left</p>` : `<p class="font-label text-label-sm text-primary flex items-center gap-1">${icon('check_circle', 'text-[14px]')}In stock</p>`}
                <div class="flex flex-wrap items-center justify-between gap-3 mt-auto">
                  ${qtyStepper(l.id, l.variant, l.qty, 'md')}
                  <div class="flex items-center gap-4">
                    <button type="button" data-move="${l.id}|${esc(l.variant)}" class="font-label text-label-sm text-on-surface-variant hover:text-primary inline-flex items-center gap-1">${icon('favorite', 'text-[16px]')}<span class="hidden sm:inline">Save for later</span></button>
                    <button type="button" data-remove="${l.id}|${esc(l.variant)}" class="font-label text-label-sm text-on-surface-variant hover:text-error inline-flex items-center gap-1">${icon('delete', 'text-[16px]')}<span class="hidden sm:inline">Remove</span></button>
                  </div>
                </div>
              </div>
            </li>`).join('')}
          </ul>
          <a href="shop.html" class="btn-link self-start inline-flex items-center gap-1 no-underline">${icon('arrow_back', 'text-[16px]')}Continue shopping</a>
        </div>

        <aside class="lg:col-span-4 panel flex flex-col gap-5 lg:sticky lg:top-28" aria-label="Order summary">
          <h2 class="font-headline text-headline-md">Order Summary</h2>
          <form id="coupon-form" class="flex flex-col gap-2" novalidate>
            <label for="coupon" class="field-label">Promo code</label>
            ${c ? `<div class="flex items-center justify-between gap-2 p-3 rounded bg-primary-container text-on-primary-container"><span class="flex items-center gap-2 font-label text-label-lg">${icon('sell', 'text-[18px]')}${c} applied</span><button type="button" id="remove-coupon" class="font-label text-label-sm underline">Remove</button></div>`
              : `<div class="flex gap-2"><input id="coupon" placeholder="Try NOVA10" class="input uppercase flex-1"><button type="submit" class="btn-outline btn-sm">Apply</button></div><p id="coupon-msg" class="font-label text-label-sm" aria-live="polite"></p>`}
          </form>
          <dl class="flex flex-col gap-2.5 border-t border-outline pt-4">
            <div class="flex justify-between"><dt class="font-body text-body-md text-on-surface-variant">Subtotal</dt><dd class="font-body text-body-md tabular-nums">${inr(t.subtotal)}</dd></div>
            ${t.discount ? `<div class="flex justify-between text-primary"><dt class="font-body text-body-md">Discount (${c})</dt><dd class="font-body text-body-md tabular-nums">−${inr(t.discount)}</dd></div>` : ''}
            <div class="flex justify-between"><dt class="font-body text-body-md text-on-surface-variant">Shipping</dt><dd class="${t.shipping ? 'font-body text-body-md tabular-nums' : 'font-label text-label-sm text-primary'}">${t.shipping ? inr(t.shipping) : 'Complimentary'}</dd></div>
            <div class="flex justify-between items-baseline border-t border-outline pt-3"><dt class="font-title text-title-lg">Total <span class="font-label text-label-sm text-on-surface-variant">(incl. GST)</span></dt><dd class="font-headline text-headline-md tabular-nums">${inr(t.total)}</dd></div>
            ${t.savings + t.discount ? `<p class="font-label text-label-sm text-accent-text text-right">You’re saving ${inr(t.savings + t.discount)} on this order</p>` : ''}
          </dl>
          <a href="checkout.html" class="btn-primary btn-lg w-full hidden lg:inline-flex">${icon('lock', 'text-[18px]')}Proceed to Checkout</a>
          <div class="flex flex-col gap-2 font-label text-label-sm text-on-surface-variant">
            <p class="flex items-center gap-2">${icon('verified_user', 'text-[18px] text-primary')}Secure, encrypted checkout</p>
            <p class="flex items-center gap-2">${icon('autorenew', 'text-[18px] text-primary')}Free 30-day returns on unopened items</p>
          </div>
          <div class="flex items-center gap-2 flex-wrap">${['UPI', 'VISA', 'RUPAY', 'COD'].map((m) => `<span class="px-2.5 py-1 rounded-sm border border-outline font-mono text-mono-sm">${m}</span>`).join('')}</div>
        </aside>
      </div>`;
      const cf = $('#coupon-form');
      cf.addEventListener('submit', (e) => {
        e.preventDefault(); const r = cart.applyCoupon($('#coupon').value);
        if (!r.ok) { const m = $('#coupon-msg'); m.className = 'field-error'; m.innerHTML = icon('error', 'text-[14px]') + esc(r.msg); $('#coupon').classList.add('is-invalid'); }
        else toast(r.msg, { icon: 'sell' });
      });
      $('#remove-coupon')?.addEventListener('click', () => cart.removeCoupon());
      upsell();
    };
    const upsell = () => { const inCart = cart.items().map((i) => i.id); renderGrid($('#upsell-grid'), D.products.filter((p) => !inCart.includes(p.id) && p.stock > 0).slice(0, 4), { hideRating: true }); };
    root.addEventListener('click', (e) => {
      const m = e.target.closest('[data-move]'); if (!m) return;
      const [id, v] = m.dataset.move.split('|'); if (!wishlist.has(id)) wishlist.toggle(id); cart.remove(id, v);
      toast('Moved to your wishlist', { icon: 'favorite', action: { label: 'View', onClick: () => (location.href = 'wishlist.html') } });
    });
    document.addEventListener('nova:cart', render);
    render();
  };

  /* ------------------------------------------------------------ checkout */
  P.checkout = () => {
    const form = $('#checkout-form');
    if (!cart.lines().length) {
      form.hidden = true; const e = $('#checkout-empty'); e.hidden = false;
      e.innerHTML = emptyState({ icon: 'shopping_bag', title: 'Your bag is empty', body: 'Add a few rituals to your bag before checking out.', cta: 'Shop Bestsellers', href: 'category.html?c=bestsellers' });
      return;
    }
    const method = () => (form.querySelector('[name="delivery"]:checked') || {}).value || 'standard';
    const payment = () => form.querySelector('[name="payment"]:checked').value;

    const renderSummary = () => {
      const t = cart.totals(method());
      const html = `
        <ul class="flex flex-col gap-3 border-b border-outline pb-4">${t.lines.map((l) => `
          <li class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <span class="relative shrink-0"><img src="${l.product.images[0]}" alt="" class="w-14 h-16 object-cover rounded-sm border border-outline"><span class="absolute -top-2 -right-2 min-w-5 h-5 px-1 rounded-full bg-on-surface-variant text-white text-[11px] font-label flex items-center justify-center tabular-nums">${l.qty}</span></span>
              <div class="min-w-0"><span class="font-title text-title-md block truncate">${esc(l.product.name)}</span><span class="font-label text-label-sm text-on-surface-variant">${esc(l.variant)} • Qty ${l.qty}</span></div>
            </div>
            <span class="font-title text-title-md tabular-nums">${inr(l.total)}</span>
          </li>`).join('')}
        </ul>
        <div class="flex flex-col gap-2 py-4 border-b border-outline">
          ${t.coupon ? `<div class="flex items-center justify-between gap-2 p-2.5 rounded bg-primary-container text-on-primary-container"><span class="flex items-center gap-2 font-label text-label-lg">${icon('sell', 'text-[18px]')}${t.coupon}</span><button type="button" data-remove-coupon class="font-label text-label-sm underline">Remove</button></div>`
            : `<div class="flex gap-2"><input data-coupon-input placeholder="Promo code" class="input uppercase flex-1 !py-2" aria-label="Promo code"><button type="button" data-apply-coupon class="btn-outline btn-sm">Apply</button></div><p data-coupon-msg class="font-label text-label-sm" aria-live="polite"></p>`}
        </div>
        <dl class="flex flex-col gap-2.5 pt-4">
          <div class="flex justify-between"><dt class="font-body text-body-md text-on-surface-variant">Subtotal</dt><dd class="font-body text-body-md tabular-nums">${inr(t.subtotal)}</dd></div>
          ${t.discount ? `<div class="flex justify-between text-primary"><dt class="font-body text-body-md">Discount</dt><dd class="font-body text-body-md tabular-nums">−${inr(t.discount)}</dd></div>` : ''}
          <div class="flex justify-between"><dt class="font-body text-body-md text-on-surface-variant">Shipping <span class="font-label text-label-sm">(${method() === 'express' ? 'Express' : 'Standard'})</span></dt><dd class="${t.shipping ? 'font-body text-body-md tabular-nums' : 'font-label text-label-sm text-primary'}">${t.shipping ? inr(t.shipping) : 'Complimentary'}</dd></div>
          <div class="flex justify-between items-baseline border-t border-outline pt-3"><dt class="font-title text-title-lg">Total (incl. GST)</dt><dd class="font-headline text-headline-md tabular-nums">${inr(t.total)}</dd></div>
        </dl>`;
      $$('[data-summary-body]').forEach((el) => (el.innerHTML = html));
      $$('[data-summary-total]').forEach((el) => (el.textContent = inr(t.total)));
      $('#std-ship-label').textContent = `3–5 business days • ${t.subtotal >= D.FREE_SHIP_THRESHOLD ? 'Free' : inr(D.STANDARD_SHIP)}`;
      return t;
    };
    renderSummary();
    document.addEventListener('nova:cart', renderSummary);
    form.addEventListener('change', (e) => {
      if (e.target.name === 'delivery') renderSummary();
      if (e.target.name === 'payment') $$('[data-pay-panel]').forEach((p) => (p.hidden = p.dataset.payPanel !== e.target.value));
    });
    form.addEventListener('click', (e) => {
      if (e.target.closest('[data-remove-coupon]')) cart.removeCoupon();
      const ap = e.target.closest('[data-apply-coupon]');
      if (ap) {
        const box = ap.closest('div').parentElement; const r = cart.applyCoupon($('[data-coupon-input]', box).value);
        if (!r.ok) { const m = $('[data-coupon-msg]', box); m.className = 'field-error'; m.innerHTML = icon('error', 'text-[14px]') + esc(r.msg); } else toast(r.msg, { icon: 'sell' });
      }
    });

    /* input helpers */
    const fmt = (id, fn) => $(id).addEventListener('input', (e) => { const el = e.target; el.value = fn(el.value); });
    fmt('#card-no', (v) => v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 '));
    fmt('#card-exp', (v) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d; });
    fmt('#card-cvv', (v) => v.replace(/\D/g, ''));
    const pinMap = { 40: ['Mumbai', 'Maharashtra'], 41: ['Pune', 'Maharashtra'], 11: ['New Delhi', 'Delhi'], 56: ['Bengaluru', 'Karnataka'], 60: ['Chennai', 'Tamil Nadu'], 50: ['Hyderabad', 'Telangana'], 70: ['Kolkata', 'West Bengal'], 38: ['Ahmedabad', 'Gujarat'] };
    $('#co-pin').addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '');
      const hint = $('#pin-hint'); hint.textContent = '';
      if (e.target.value.length === 6) {
        const m = pinMap[e.target.value.slice(0, 2)];
        if (m) { if (!$('#co-city').value) $('#co-city').value = m[0]; $('#co-state').value = m[1]; hint.innerHTML = `<span class="text-primary inline-flex items-center gap-1">${icon('check_circle', 'text-[14px]', true)}We deliver to ${m[0]} in ${e.target.value.startsWith('40') ? '2–3' : '3–5'} days</span>`; }
      }
    });
    $('#gift-toggle').addEventListener('change', (e) => { $('#gift-note-wrap').hidden = !e.target.checked; if (e.target.checked) $('#gift-note').focus(); });
    $('#gift-note').addEventListener('input', (e) => ($('#gift-count').textContent = e.target.value.length));

    /* prefill */
    const fill = (vals) => Object.entries(vals).forEach(([id, v]) => { const el = $('#' + id); if (el) { el.value = v; el.classList.remove('is-invalid'); el.closest('.field')?.querySelector('.field-error')?.remove(); } });
    const a = D.defaultAddress; const u = auth.user();
    const demo = { 'co-name': a.name, 'co-email': u?.email || 'ananya.d@domain.in', 'co-phone': a.phone, 'co-line1': a.line1, 'co-line2': a.line2, 'co-pin': a.pin, 'co-city': a.city, 'co-state': a.state, 'upi-id': 'ananya@okhdfcbank' };
    if (u) {
      fill({ ...demo, 'co-name': u.name, 'upi-id': '' });
      $('#checkout-signin-hint').innerHTML = `<p class="font-body text-body-md text-on-surface-variant flex items-center gap-2">${icon('account_circle', 'text-[20px] text-primary')}<span>Signed in as <b class="text-on-surface break-all">${esc(u.email)}</b> — saved address applied.</span></p>`;
    } else $('#autofill-demo').addEventListener('click', () => { fill(demo); $('#co-terms').checked = true; toast('Demo details filled in', { icon: 'magic_button' }); });

    /* submit */
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!N.validate(form)) { toast('Please complete the highlighted fields', { tone: 'error' }); return; }
      const t = cart.totals(method());
      if (payment() === 'Cash on Delivery' && t.total > 5000) { toast('Cash on Delivery is available for orders under ₹5,000', { tone: 'error' }); return; }
      const btns = $$('[data-place-order]'); btns.forEach((b) => N.busy(b, true, payment() === 'UPI' ? 'Waiting for UPI approval…' : 'Placing order…'));
      setTimeout(() => {
        const v = (id) => $('#' + id).value.trim();
        const today = todayISO(); const express = method() === 'express';
        const pay = payment() === 'Card' ? `Card •••• ${v('card-no').slice(-4)}` : payment() === 'UPI' ? `UPI (${v('upi-id')})` : payment() === 'Net Banking' ? `Net Banking — ${v('bank')}` : 'Cash on Delivery';
        const id = 'NV-' + today.slice(0, 4) + '-' + String(Math.floor(6000 + Math.random() * 3999));
        orders.add({
          id, date: today, status: 'processing', payment: pay, delivery: express ? 'Express Air' : 'Standard Delivery', email: v('co-email'),
          items: t.lines.map((l) => ({ id: l.id, variant: l.variant, qty: l.qty, price: l.price })),
          shipping: t.shipping, discount: t.discount, giftNote: $('#gift-toggle').checked ? v('gift-note') : '',
          address: { name: v('co-name'), line1: v('co-line1'), line2: v('co-line2'), city: v('co-city'), state: v('co-state'), pin: v('co-pin'), phone: v('co-phone') },
          eta: addDays(today, express ? 2 : 4), courier: express ? 'Blue Dart' : 'Delhivery', awb: (express ? 'BD' : 'DL') + Math.floor(1e9 + Math.random() * 9e9),
        });
        cart.clear();
        location.href = 'order-success.html?id=' + id;
      }, 1500);
    });
  };

  /* ------------------------------------------------------------ order success */
  P.success = () => {
    const root = $('#success-root');
    const o = orders.find(param('id')) || N.store.get('orders', [])[0];
    if (!o) { root.innerHTML = emptyState({ icon: 'receipt_long', title: 'No recent order found', body: 'Once you place an order, your confirmation will appear here.', cta: 'Start Shopping', href: 'shop.html' }); return; }
    const t = orders.totals(o); const first = o.address.name.split(' ')[0];
    const steps = [['check_circle', 'Order confirmed', 'We’ve emailed your receipt.', true], ['inventory_2', 'Packed by hand', 'Within 24 hours at our studio.'], ['local_shipping', 'Shipped', `Tracking sent via SMS & email.`], ['home', 'Delivered', `Expected by ${fmtDate(o.eta, { weekday: 'short', day: 'numeric', month: 'short' })}.`]];
    root.innerHTML = `
      <div class="flex flex-col items-center text-center gap-4 animate-fade-up">
        <span class="w-20 h-20 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-[0_0_0_10px_#D2FAE6]">${icon('check', 'text-[40px]')}</span>
        <span class="eyebrow mt-3">Order confirmed</span>
        <h1 class="h-page">Thank you, ${esc(first)}!</h1>
        <p class="font-body text-body-md md:text-body-lg text-on-surface-variant max-w-lg">Your order is being prepared in our Mumbai studio. A confirmation has been sent to <b class="text-on-surface">${esc(o.email || auth.user()?.email || 'your email')}</b>.</p>
        <div class="flex items-center gap-2 card px-4 py-2.5"><span class="font-label text-label-sm text-on-surface-variant">Order number</span><span class="font-mono text-mono-sm text-primary text-[14px]">${o.id}</span><button type="button" data-copy="${o.id}" class="icon-btn w-8 h-8" aria-label="Copy order number">${icon('content_copy', 'text-[16px]')}</button></div>
      </div>

      <ol class="card p-5 md:p-6 grid grid-cols-1 sm:grid-cols-4 gap-5">
        ${steps.map(([ic, t1, t2, done], i) => `<li class="flex sm:flex-col items-start gap-3 sm:text-left"><span class="step-dot ${done ? 'is-done' : i === 1 ? 'is-current' : ''}">${icon(ic, 'text-[16px]')}</span><div><p class="font-title text-title-md">${t1}</p><p class="font-body text-body-md text-on-surface-variant">${t2}</p></div></li>`).join('')}
      </ol>

      <div class="grid grid-cols-1 md:grid-cols-5 gap-6 items-start">
        <section class="md:col-span-3 panel !p-5 md:!p-6 flex flex-col gap-4">
          <h2 class="font-headline text-headline-md">Order Summary</h2>
          <ul class="flex flex-col gap-3 border-b border-outline pb-4">${o.items.map((i) => { const p = product(i.id); return `<li class="flex items-center justify-between gap-3"><div class="flex items-center gap-3"><img src="${p.images[0]}" alt="" class="w-14 h-16 object-cover rounded-sm border border-outline"><div><p class="font-title text-title-md">${esc(p.name)}</p><p class="font-label text-label-sm text-on-surface-variant">${esc(i.variant)} • Qty ${i.qty}</p></div></div><span class="font-title text-title-md tabular-nums">${inr(i.price * i.qty)}</span></li>`; }).join('')}</ul>
          <dl class="flex flex-col gap-2">
            <div class="flex justify-between font-body text-body-md"><dt class="text-on-surface-variant">Subtotal</dt><dd class="tabular-nums">${inr(t.subtotal)}</dd></div>
            ${o.discount ? `<div class="flex justify-between font-body text-body-md text-primary"><dt>Discount</dt><dd class="tabular-nums">−${inr(o.discount)}</dd></div>` : ''}
            <div class="flex justify-between font-body text-body-md"><dt class="text-on-surface-variant">Shipping</dt><dd class="tabular-nums">${o.shipping ? inr(o.shipping) : 'Free'}</dd></div>
            <div class="flex justify-between items-baseline border-t border-outline pt-3"><dt class="font-title text-title-lg">Total paid</dt><dd class="font-headline text-headline-md tabular-nums">${inr(t.total)}</dd></div>
          </dl>
        </section>
        <section class="md:col-span-2 flex flex-col gap-4">
          <div class="card p-5 flex flex-col gap-1"><p class="font-label text-label-sm text-on-surface-variant flex items-center gap-1.5">${icon('location_on', 'text-[16px] text-primary')}Delivering to</p><p class="font-title text-title-md">${esc(o.address.name)}</p><p class="font-body text-body-md text-on-surface-variant">${esc(o.address.line1)}${o.address.line2 ? ', ' + esc(o.address.line2) : ''}<br>${esc(o.address.city)}, ${esc(o.address.state)} ${esc(o.address.pin)}</p></div>
          <div class="card p-5 flex flex-col gap-1"><p class="font-label text-label-sm text-on-surface-variant flex items-center gap-1.5">${icon('payments', 'text-[16px] text-primary')}Payment</p><p class="font-title text-title-md">${esc(o.payment)}</p><p class="font-body text-body-md text-on-surface-variant">${esc(o.delivery)}</p></div>
          ${o.giftNote ? `<div class="card p-5 flex flex-col gap-1"><p class="font-label text-label-sm text-on-surface-variant flex items-center gap-1.5">${icon('redeem', 'text-[16px] text-primary')}Gift note</p><p class="font-headline italic text-title-lg">“${esc(o.giftNote)}”</p></div>` : ''}
        </section>
      </div>

      <div class="flex flex-col sm:flex-row gap-3 justify-center">
        <a href="track-order.html?id=${o.id}" class="btn-primary btn-lg">${icon('local_shipping', 'text-[18px]')}Track Order</a>
        <a href="order-details.html?id=${o.id}" class="btn-secondary btn-lg">View Order Details</a>
        <a href="shop.html" class="btn-ghost btn-lg">Continue Shopping</a>
      </div>`;
  };

  /* ------------------------------------------------------------ login */
  P.login = () => {
    const next = param('next') || 'account.html';
    if (auth.user()) { location.replace(next); return; }
    const f = $('#login-form');
    const signIn = (email, name) => {
      const btn = $('button[type="submit"]', f); N.busy(btn, true, 'Signing in…'); $('#login-alert').hidden = true;
      setTimeout(() => {
        if (email.toLowerCase() === 'wrong@nova.in') { N.busy(btn, false); const a = $('#login-alert'); a.hidden = false; a.innerHTML = `${icon('error', 'text-[18px]')}The email or password you entered is incorrect.`; return; }
        const u = auth.login(email, name); toast(`Welcome back, ${u.name.split(' ')[0]}!`, { icon: 'waving_hand' });
        setTimeout(() => location.replace(next), 400);
      }, 800);
    };
    f.addEventListener('submit', (e) => { e.preventDefault(); if (N.validate(f)) signIn($('#login-email').value.trim()); });
    $('#demo-login').addEventListener('click', () => { $('#login-email').value = 'ananya@novabotanicals.in'; $('#login-password').value = 'nova1234'; signIn('ananya@novabotanicals.in', 'Ananya Deshmukh'); });
    $$('[data-social]').forEach((b) => b.addEventListener('click', () => toast('Social sign-in connects once a backend is added. Use the demo account for now.', { icon: 'info', duration: 4200 })));
    $('#forgot-link').addEventListener('click', () => { $('#login-view').hidden = true; $('#forgot-view').hidden = false; $('#forgot-email').value = $('#login-email').value; $('#forgot-email').focus(); });
    $('#back-to-login').addEventListener('click', () => { $('#login-view').hidden = false; $('#forgot-view').hidden = true; });
    $('#forgot-form').addEventListener('submit', (e) => {
      e.preventDefault(); if (!N.validate(e.target)) return; const btn = $('button', e.target); N.busy(btn, true, 'Sending…');
      setTimeout(() => { e.target.hidden = true; $('#forgot-email-echo').textContent = $('#forgot-email').value; $('#forgot-success').hidden = false; }, 800);
    });
  };

  /* ------------------------------------------------------------ register */
  P.register = () => {
    if (auth.user()) { location.replace('account.html'); return; }
    const pw = $('#reg-password');
    pw.addEventListener('input', () => {
      const v = pw.value; let s = 0;
      if (v.length >= 8) s++; if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^\w\s]/.test(v)) s++;
      if (v && s === 0) s = 1;
      const colors = ['bg-outline', 'bg-error', 'bg-warning', 'bg-accent', 'bg-primary'];
      $$('#pw-meter span').forEach((b, i) => (b.className = `h-1 rounded-full transition-colors ${i < s ? colors[s] : 'bg-outline'}`));
      $('#pw-label').textContent = v ? ['', 'Weak', 'Fair', 'Good', 'Strong'][s] : '';
    });
    const f = $('#register-form');
    f.addEventListener('submit', (e) => {
      e.preventDefault(); if (!N.validate(f)) return;
      const btn = $('button[type="submit"]', f); N.busy(btn, true, 'Creating account…');
      setTimeout(() => { auth.login($('#reg-email').value.trim(), `${$('#reg-first').value.trim()} ${$('#reg-last').value.trim()}`); location.replace('account.html?welcome=1'); }, 900);
    });
  };

  /* ------------------------------------------------------------ account dashboard */
  P.account = () => {
    if (!auth.require()) return;
    const tab = param('tab') || 'overview';
    accountNav(tab);
    const u = auth.user(); const root = $('#account-content'); const first = u.name.split(' ')[0];
    const addrs = () => N.store.get('addresses', [{ ...D.defaultAddress, label: 'Home', default: true }, { name: u.name, line1: 'NOVA Studio, 3rd Floor, Rampart Row', line2: 'Kala Ghoda, Fort', city: 'Mumbai', state: 'Maharashtra', pin: '400001', phone: D.defaultAddress.phone, label: 'Work' }]);
    const addrCard = (a, i) => `<div class="card p-5 flex flex-col gap-2 ${a.default ? 'ring-1 ring-primary border-primary' : ''}">
        <div class="flex items-center justify-between gap-2"><span class="chip-neutral">${icon(a.label === 'Work' ? 'work' : 'home', 'text-[14px]')}${esc(a.label || 'Other')}</span>${a.default ? '<span class="chip-primary">Default</span>' : ''}</div>
        <p class="font-title text-title-md mt-1">${esc(a.name)}</p>
        <p class="font-body text-body-md text-on-surface-variant">${esc(a.line1)}${a.line2 ? ', ' + esc(a.line2) : ''}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.pin)}<br><span class="font-mono text-mono-sm">${esc(a.phone)}</span></p>
        ${i != null ? `<div class="flex gap-4 pt-2 mt-auto border-t border-outline"><button type="button" data-edit-addr="${i}" class="btn-link">Edit</button>${a.default ? '' : `<button type="button" data-default-addr="${i}" class="btn-link">Set as default</button><button type="button" data-del-addr="${i}" class="font-label text-label-sm text-error underline underline-offset-4">Remove</button>`}</div>` : ''}
      </div>`;

    if (tab === 'overview') {
      const all = orders.all(); const active = all.filter((o) => ['processing', 'shipped', 'out'].includes(o.status));
      const stat = (ic, label, value, href, sub) => `<a href="${href}" class="card p-4 md:p-5 flex flex-col gap-2 hover:border-primary transition-colors"><span class="w-9 h-9 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">${icon(ic, 'text-[18px]')}</span><span class="font-headline text-headline-md tabular-nums">${value}</span><span class="font-label text-label-sm text-on-surface-variant">${label}${sub ? ` · <span class="text-primary">${sub}</span>` : ''}</span></a>`;
      root.innerHTML = `
        ${param('welcome') ? `<div class="flex items-start gap-3 p-4 rounded-md bg-primary-container text-on-primary-container animate-fade-up">${icon('celebration', 'text-[22px]', true)}<div><p class="font-title text-title-md">Welcome to the NOVA Circle, ${esc(first)}!</p><p class="font-body text-body-md">Your 10% welcome code is <b class="font-mono">NOVA10</b> — it’s ready to use at checkout.</p></div></div>` : ''}
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div><h1 class="h-page">Hello, ${esc(first)}</h1><p class="font-body text-body-md text-on-surface-variant">Member since ${fmtDate(u.since, { month: 'long', year: 'numeric' })} · NOVA Circle <b class="text-accent-text">Silver</b></p></div>
          <a href="shop.html" class="btn-outline btn-sm self-start sm:self-auto">${icon('storefront', 'text-[18px]')}Shop new arrivals</a>
        </div>
        <div class="grid grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4">
          ${stat('package_2', 'Total orders', all.length, 'orders.html', active.length ? `${active.length} active` : '')}
          ${stat('favorite', 'Wishlist', wishlist.ids().length, 'wishlist.html')}
          ${stat('shopping_bag', 'In your bag', cart.count(), 'cart.html')}
          ${stat('loyalty', 'Reward points', '1,240', '#rewards', '')}
        </div>
        <div id="rewards" class="bg-secondary text-on-secondary rounded-lg p-5 md:p-6 flex flex-col md:flex-row md:items-center gap-4 justify-between">
          <div class="flex flex-col gap-2 flex-1"><p class="font-title text-title-lg">You’re 760 points from Gold</p><div class="h-2 rounded-full bg-primary overflow-hidden max-w-md"><div class="h-full bg-accent rounded-full" style="width:62%"></div></div><p class="font-label text-label-sm text-primary-container">Gold members get free express shipping and early access to new batches.</p></div>
          <span class="chip-accent self-start md:self-center">1,240 pts = ₹124 off</span>
        </div>
        <section class="flex flex-col gap-4">
          <div class="flex items-center justify-between"><h2 class="h-section">Recent orders</h2><a href="orders.html" class="btn-link">View all</a></div>
          ${all.slice(0, 2).map(orderCard).join('')}
        </section>
        <section class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="flex flex-col gap-3"><div class="flex items-center justify-between"><h2 class="font-title text-title-lg">Default address</h2><a href="account.html?tab=addresses" class="btn-link">Manage</a></div>${addrCard(addrs().find((a) => a.default) || addrs()[0])}</div>
          <div class="flex flex-col gap-3"><div class="flex items-center justify-between"><h2 class="font-title text-title-lg">Need help?</h2></div>
            <div class="card p-5 flex flex-col gap-3 h-full"><a href="track-order.html" class="flex items-center gap-3 hover:text-primary font-title text-title-md">${icon('local_shipping', 'text-[20px] text-primary')}Track a package</a><a href="faq.html" class="flex items-center gap-3 hover:text-primary font-title text-title-md">${icon('autorenew', 'text-[20px] text-primary')}Start a return</a><a href="contact.html" class="flex items-center gap-3 hover:text-primary font-title text-title-md">${icon('support_agent', 'text-[20px] text-primary')}Chat with our team</a></div>
          </div>
        </section>
        <section class="flex flex-col gap-4"><h2 class="h-section">Picked for you</h2><div id="acct-recs" class="grid grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4"></div></section>`;
      renderGrid($('#acct-recs'), D.products.filter((p) => !wishlist.has(p.id) && p.stock > 0).slice(0, 4), { hideRating: true });
    }

    if (tab === 'addresses') {
      const render = (editIdx = null) => {
        const list = addrs(); const a = editIdx != null && editIdx >= 0 ? list[editIdx] : {};
        root.innerHTML = `
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3"><div><h1 class="h-page">Saved Addresses</h1><p class="font-body text-body-md text-on-surface-variant">Manage where we deliver your orders.</p></div>${editIdx == null ? `<button type="button" id="add-addr" class="btn-primary btn-sm self-start">${icon('add', 'text-[18px]')}Add new address</button>` : ''}</div>
          ${editIdx != null ? `<form id="addr-form" class="panel !p-5 md:!p-6 grid grid-cols-1 sm:grid-cols-2 gap-4" novalidate>
            <h2 class="sm:col-span-2 font-headline text-headline-md">${editIdx >= 0 ? 'Edit address' : 'New address'}</h2>
            <div class="field"><label class="field-label" for="ad-name">Full name</label><input id="ad-name" required class="input" value="${esc(a.name || u.name)}"></div>
            <div class="field"><label class="field-label" for="ad-phone">Phone</label><input id="ad-phone" type="tel" required pattern="^(\\+91[\\s-]?)?[6-9]\\d{4}[\\s-]?\\d{5}$" data-pattern="Enter a 10-digit Indian mobile number." class="input" value="${esc(a.phone || '')}"></div>
            <div class="field sm:col-span-2"><label class="field-label" for="ad-line1">Street address</label><input id="ad-line1" required class="input" value="${esc(a.line1 || '')}"></div>
            <div class="field sm:col-span-2"><label class="field-label" for="ad-line2">Area / landmark (optional)</label><input id="ad-line2" class="input" value="${esc(a.line2 || '')}"></div>
            <div class="field"><label class="field-label" for="ad-city">City</label><input id="ad-city" required class="input" value="${esc(a.city || '')}"></div>
            <div class="field"><label class="field-label" for="ad-pin">PIN code</label><input id="ad-pin" required pattern="^[1-9]\\d{5}$" data-pattern="Enter a valid 6-digit PIN code." maxlength="6" class="input" value="${esc(a.pin || '')}"></div>
            <div class="field"><label class="field-label" for="ad-state">State</label><input id="ad-state" required class="input" value="${esc(a.state || '')}"></div>
            <div class="field"><span class="field-label">Label</span><div class="flex gap-2">${['Home', 'Work', 'Other'].map((l) => `<label class="pill-toggle cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary-container"><input type="radio" name="ad-label" value="${l}" class="sr-only" ${(a.label || 'Home') === l ? 'checked' : ''}>${l}</label>`).join('')}</div></div>
            <div class="sm:col-span-2 flex gap-3 justify-end"><button type="button" id="cancel-addr" class="btn-ghost">Cancel</button><button type="submit" class="btn-primary">Save address</button></div>
          </form>` : ''}
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">${list.map(addrCard).join('')}</div>`;
        $('#add-addr')?.addEventListener('click', () => render(-1));
        $('#cancel-addr')?.addEventListener('click', () => render());
        $('#addr-form')?.addEventListener('submit', (e) => {
          e.preventDefault(); if (!N.validate(e.target)) return;
          const v = (id) => $('#' + id).value.trim();
          const rec = { name: v('ad-name'), phone: v('ad-phone'), line1: v('ad-line1'), line2: v('ad-line2'), city: v('ad-city'), pin: v('ad-pin'), state: v('ad-state'), label: $('[name="ad-label"]:checked').value };
          const l = addrs(); if (editIdx >= 0) l[editIdx] = { ...l[editIdx], ...rec }; else l.push({ ...rec, default: !l.length });
          N.store.set('addresses', l); toast('Address saved', { icon: 'home_pin' }); render();
        });
      };
      root.addEventListener('click', (e) => {
        const ed = e.target.closest('[data-edit-addr]'); if (ed) render(+ed.dataset.editAddr);
        const df = e.target.closest('[data-default-addr]'); if (df) { const l = addrs().map((a, i) => ({ ...a, default: i === +df.dataset.defaultAddr })); N.store.set('addresses', l); toast('Default address updated'); render(); }
        const dl = e.target.closest('[data-del-addr]'); if (dl) { const l = addrs(); l.splice(+dl.dataset.delAddr, 1); N.store.set('addresses', l); toast('Address removed', { icon: 'delete' }); render(); }
      });
      render();
    }

    if (tab === 'profile') {
      const toggle = (id, label, sub, on) => `<label class="flex items-center justify-between gap-4 py-3 border-b border-outline last:border-0 cursor-pointer"><span><span class="block font-title text-title-md">${label}</span><span class="font-body text-body-md text-on-surface-variant">${sub}</span></span><span class="relative shrink-0"><input type="checkbox" id="${id}" class="peer sr-only" ${on ? 'checked' : ''}><span class="block w-11 h-6 rounded-full bg-outline peer-checked:bg-primary transition-colors"></span><span class="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5"></span></span></label>`;
      root.innerHTML = `
        <div><h1 class="h-page">Profile &amp; Security</h1><p class="font-body text-body-md text-on-surface-variant">Update your personal details, password and communication preferences.</p></div>
        <form id="profile-form" class="panel !p-5 md:!p-6 grid grid-cols-1 sm:grid-cols-2 gap-4" novalidate>
          <h2 class="sm:col-span-2 font-title text-title-lg">Personal details</h2>
          <div class="field"><label class="field-label" for="pf-name">Full name</label><input id="pf-name" required class="input" value="${esc(u.name)}"></div>
          <div class="field"><label class="field-label" for="pf-email">Email</label><input id="pf-email" type="email" required class="input" value="${esc(u.email)}"></div>
          <div class="field"><label class="field-label" for="pf-phone">Phone</label><input id="pf-phone" type="tel" class="input" value="${esc(u.phone || '')}"></div>
          <div class="field"><label class="field-label" for="pf-bday">Birthday <span class="text-on-surface-variant">(for a gift 🎁)</span></label><input id="pf-bday" type="date" class="input"></div>
          <div class="sm:col-span-2 flex justify-end"><button type="submit" class="btn-primary">Save changes</button></div>
        </form>
        <form id="password-form" class="panel !p-5 md:!p-6 grid grid-cols-1 sm:grid-cols-3 gap-4" novalidate>
          <h2 class="sm:col-span-3 font-title text-title-lg">Change password</h2>
          <div class="field"><label class="field-label" for="pw-cur">Current password</label><input id="pw-cur" type="password" required class="input"></div>
          <div class="field"><label class="field-label" for="pw-new">New password</label><input id="pw-new" type="password" required minlength="8" class="input"></div>
          <div class="field"><label class="field-label" for="pw-conf">Confirm new</label><input id="pw-conf" type="password" required data-match="#pw-new" class="input"></div>
          <div class="sm:col-span-3 flex justify-end"><button type="submit" class="btn-outline">Update password</button></div>
        </form>
        <section class="panel !p-5 md:!p-6 flex flex-col">
          <h2 class="font-title text-title-lg mb-2">Notifications</h2>
          ${toggle('n-wa', 'Order updates on WhatsApp', 'Dispatch, delivery and return updates.', true)}
          ${toggle('n-email', 'NOVA Circle newsletter', 'New batches and slow-living notes, twice a month.', true)}
          ${toggle('n-sms', 'Offers by SMS', 'Occasional sale alerts. No spam, ever.', false)}
        </section>
        <section class="card border-error/40 p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div><h2 class="font-title text-title-lg text-error">Delete account</h2><p class="font-body text-body-md text-on-surface-variant">Permanently remove your account and order history.</p></div>
          <button type="button" id="delete-acct" class="btn bg-surface border border-error text-error hover:bg-error-container btn-sm">Delete account</button>
        </section>
        <dialog id="confirm-dialog" class="rounded-lg p-0 backdrop:bg-dark-brown/50 max-w-sm w-[calc(100%-2rem)]">
          <div class="p-6 flex flex-col gap-4 bg-surface"><span class="w-12 h-12 rounded-full bg-error-container text-error flex items-center justify-center">${icon('warning', 'text-[24px]')}</span><h3 class="font-headline text-headline-md">Delete your account?</h3><p class="font-body text-body-md text-on-surface-variant">This can’t be undone. Your orders, addresses and reward points will be permanently removed.</p><div class="flex gap-3 justify-end"><button type="button" value="cancel" class="btn-ghost" onclick="this.closest('dialog').close()">Keep account</button><button type="button" id="confirm-delete" class="btn bg-error text-on-error hover:brightness-95">Delete</button></div></div>
        </dialog>`;
      $('#profile-form').addEventListener('submit', (e) => {
        e.preventDefault(); if (!N.validate(e.target)) return;
        N.store.set('user', { ...u, name: $('#pf-name').value.trim(), email: $('#pf-email').value.trim(), phone: $('#pf-phone').value.trim() });
        toast('Profile updated', { icon: 'check_circle' }); setTimeout(() => location.reload(), 700);
      });
      $('#password-form').addEventListener('submit', (e) => { e.preventDefault(); if (!N.validate(e.target)) return; e.target.reset(); toast('Password updated', { icon: 'lock' }); });
      $$('[id^="n-"]').forEach((t) => t.addEventListener('change', () => toast(`${t.closest('label').querySelector('.font-title').textContent} ${t.checked ? 'on' : 'off'}`, { icon: t.checked ? 'notifications_active' : 'notifications_off' })));
      $('#delete-acct').addEventListener('click', () => $('#confirm-dialog').showModal());
      $('#confirm-delete').addEventListener('click', () => { auth.logout(); location.href = 'index.html'; });
    }
  };

  /* ------------------------------------------------------------ my orders */
  P.orders = () => {
    if (!auth.require()) return;
    accountNav('orders');
    const root = $('#account-content'); let filter = 'all'; let q = '';
    const all = orders.all();
    const tabs = [['all', 'All'], ['processing', 'Processing'], ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];
    root.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3"><div><h1 class="h-page">My Orders</h1><p class="font-body text-body-md text-on-surface-variant">${all.length} orders placed</p></div>
        <div class="relative sm:w-72"><span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant">${icon('search', 'text-[18px]')}</span><input id="order-search" type="search" placeholder="Search order # or product" class="input rounded-full pl-10 !py-2" aria-label="Search orders"></div>
      </div>
      <div id="order-tabs" role="tablist" class="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 border-b border-outline pb-4"></div>
      <div id="order-list" class="flex flex-col gap-4"></div>`;
    const render = () => {
      $('#order-tabs').innerHTML = tabs.map(([k, l]) => { const n = k === 'all' ? all.length : all.filter((o) => o.status === k).length; return `<button type="button" role="tab" data-tab="${k}" aria-selected="${filter === k}" aria-pressed="${filter === k}" class="pill-toggle shrink-0">${l} <span class="tabular-nums opacity-70">${n}</span></button>`; }).join('');
      const list = all.filter((o) => (filter === 'all' || o.status === filter) && (!q || o.id.toLowerCase().includes(q) || o.items.some((i) => product(i.id).name.toLowerCase().includes(q))));
      $('#order-list').innerHTML = list.length ? list.map(orderCard).join('') : emptyState({ icon: 'package_2', title: q ? 'No matching orders' : 'No orders here yet', body: q ? `Nothing matches “${q}”. Try an order number like NV-2026-5127.` : 'When you place an order with this status, it will appear here.', cta: 'Continue Shopping', href: 'shop.html' });
    };
    $('#order-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { filter = b.dataset.tab; render(); } });
    $('#order-search').addEventListener('input', N.debounce((e) => { q = e.target.value.trim().toLowerCase(); render(); }, 150));
    render();
  };

  /* ------------------------------------------------------------ order details */
  P.order = () => {
    if (!auth.require()) return;
    accountNav('orders');
    const root = $('#account-content');
    const render = () => {
      const o = orders.find(param('id'));
      if (!o) { root.innerHTML = emptyState({ icon: 'receipt_long', title: 'Order not found', body: 'We couldn’t find that order on your account.', cta: 'Back to My Orders', href: 'orders.html' }); return; }
      document.title = `Order ${o.id} — NOVA Botanicals`;
      const s = orders.status[o.status]; const t = orders.totals(o); const ev = trackingEvents(o);
      const steps = [['Placed', 0], ['Packed', 1], ['Shipped', 2], ['Out for delivery', 4], ['Delivered', 5]];
      const stepState = o.status === 'cancelled' ? [] : steps.map(([label, k]) => ({ label, date: ev[k].date, done: ev[k].done, current: ev[k].current || (k === 4 && ev[3].current) }));
      const doneCount = stepState.filter((x) => x.done).length;
      const progressWidth = Math.max(0, Math.min(80, (doneCount - 1) * 20 + (stepState.some((x) => x.current) ? 10 : 0)));
      root.innerHTML = `
        <a href="orders.html" class="btn-link self-start inline-flex items-center gap-1 no-underline">${icon('arrow_back', 'text-[16px]')}All orders</a>
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div class="flex flex-col gap-1"><div class="flex items-center gap-3 flex-wrap"><h1 class="h-page">Order ${o.id}</h1><span class="${s.chip}">${s.label}</span></div><p class="font-body text-body-md text-on-surface-variant">Placed on ${fmtDate(o.date, { day: 'numeric', month: 'long', year: 'numeric' })} · ${o.items.reduce((n, i) => n + i.qty, 0)} items</p></div>
          <div class="flex gap-2 flex-wrap">
            <button type="button" onclick="window.print()" class="btn-outline btn-sm">${icon('download', 'text-[18px]')}Invoice</button>
            <a href="contact.html?order=${o.id}" class="btn-outline btn-sm">${icon('support_agent', 'text-[18px]')}Get help</a>
            ${o.status === 'processing' ? `<button type="button" id="cancel-order" class="btn bg-surface border border-error text-error hover:bg-error-container btn-sm">Cancel order</button>` : ''}
          </div>
        </div>
        ${o.status === 'cancelled' ? `<div class="flex items-start gap-3 p-4 rounded-md bg-error-container text-error">${icon('cancel', 'text-[22px]', true)}<div><p class="font-title text-title-md">This order was cancelled</p><p class="font-body text-body-md">A refund of ${inr(t.total)} has been initiated to ${esc(o.payment)}. It usually reflects in 5–7 business days.</p></div></div>` : `
        <section class="card p-5 md:p-6 flex flex-col gap-5">
          <div class="flex flex-wrap items-center justify-between gap-2">${orderStatusLine(o)}<span class="font-label text-label-sm text-on-surface-variant">${esc(o.courier)} · <span class="font-mono">${esc(o.awb)}</span></span></div>
          <ol class="grid grid-cols-5 relative" aria-label="Order progress">
            <span class="absolute top-4 left-[10%] right-[10%] h-0.5 bg-outline" aria-hidden="true"></span>
            <span class="absolute top-4 left-[10%] h-0.5 bg-primary transition-all" style="width:${progressWidth}%" aria-hidden="true"></span>
            ${stepState.map((st) => `<li class="relative flex flex-col items-center text-center gap-2"><span class="step-dot ${st.done ? 'is-done' : st.current ? 'is-current' : ''}">${st.done ? icon('check', 'text-[16px]') : ''}</span><span class="font-label text-label-sm ${st.done ? 'text-on-surface' : 'text-on-surface-variant'}">${st.label}</span><span class="font-label text-[11px] text-on-surface-variant hidden sm:block">${st.done ? fmtDate(st.date, { day: 'numeric', month: 'short' }) : ''}</span></li>`).join('')}
          </ol>
          <a href="track-order.html?id=${o.id}" class="btn-link self-start">See detailed tracking</a>
        </section>`}
        <div class="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <section class="xl:col-span-2 card divide-y divide-outline">
            <h2 class="font-title text-title-lg p-5">Items</h2>
            ${o.items.map((i) => { const p = product(i.id); return `<div class="p-5 flex gap-4"><a href="product.html?id=${p.id}"><img src="${p.images[0]}" alt="" class="w-20 h-24 object-cover rounded-sm border border-outline"></a><div class="flex-1 flex flex-col gap-1"><a href="product.html?id=${p.id}" class="font-title text-title-md hover:text-primary">${esc(p.name)}</a><p class="font-label text-label-sm text-on-surface-variant">${esc(i.variant)} · Qty ${i.qty} · ${inr(i.price)} each</p><div class="flex gap-4 mt-auto pt-2">${p.stock > 0 ? `<button type="button" data-add="${p.id}" data-variant="${esc(i.variant)}" class="btn-link">Buy again</button>` : ''}${o.status === 'delivered' ? `<a href="product.html?id=${p.id}#reviews" class="btn-link">Write a review</a><a href="contact.html?order=${o.id}" class="btn-link">Return item</a>` : ''}</div></div><span class="font-title text-title-md tabular-nums">${inr(i.price * i.qty)}</span></div>`; }).join('')}
          </section>
          <div class="flex flex-col gap-4">
            <section class="card p-5 flex flex-col gap-2"><h2 class="font-label text-label-sm text-on-surface-variant flex items-center gap-1.5">${icon('location_on', 'text-[16px] text-primary')}Delivery address</h2><p class="font-title text-title-md">${esc(o.address.name)}</p><p class="font-body text-body-md text-on-surface-variant">${esc(o.address.line1)}${o.address.line2 ? ', ' + esc(o.address.line2) : ''}<br>${esc(o.address.city)}, ${esc(o.address.state)} ${esc(o.address.pin)}<br><span class="font-mono text-mono-sm">${esc(o.address.phone)}</span></p></section>
            <section class="card p-5 flex flex-col gap-2"><h2 class="font-label text-label-sm text-on-surface-variant flex items-center gap-1.5">${icon('payments', 'text-[16px] text-primary')}Payment &amp; delivery</h2><p class="font-title text-title-md">${esc(o.payment)}</p><p class="font-body text-body-md text-on-surface-variant">${esc(o.delivery)}</p></section>
            <section class="card p-5 flex flex-col gap-2.5"><h2 class="font-title text-title-lg">Summary</h2>
              <div class="flex justify-between font-body text-body-md"><span class="text-on-surface-variant">Subtotal</span><span class="tabular-nums">${inr(t.subtotal)}</span></div>
              ${o.discount ? `<div class="flex justify-between font-body text-body-md text-primary"><span>Discount</span><span class="tabular-nums">−${inr(o.discount)}</span></div>` : ''}
              <div class="flex justify-between font-body text-body-md"><span class="text-on-surface-variant">Shipping</span><span class="tabular-nums">${o.shipping ? inr(o.shipping) : 'Free'}</span></div>
              <div class="flex justify-between items-baseline border-t border-outline pt-3"><span class="font-title text-title-lg">Total</span><span class="font-headline text-headline-md tabular-nums">${inr(t.total)}</span></div>
            </section>
          </div>
        </div>
        <dialog id="cancel-dialog" class="rounded-lg p-0 backdrop:bg-dark-brown/50 max-w-sm w-[calc(100%-2rem)]">
          <form method="dialog" class="p-6 flex flex-col gap-4 bg-surface">
            <h3 class="font-headline text-headline-md">Cancel this order?</h3>
            <div class="field"><label for="cancel-reason" class="field-label">Reason (optional)</label><select id="cancel-reason" class="input"><option>Ordered by mistake</option><option>Found a better price</option><option>Delivery is too slow</option><option>Other</option></select></div>
            <p class="font-body text-body-md text-on-surface-variant">You’ll get a full refund of <b>${inr(t.total)}</b> within 5–7 business days.</p>
            <div class="flex gap-3 justify-end"><button value="keep" class="btn-ghost">Keep order</button><button value="cancel" class="btn bg-error text-on-error hover:brightness-95">Cancel order</button></div>
          </form>
        </dialog>`;
      const dlg = $('#cancel-dialog');
      $('#cancel-order')?.addEventListener('click', () => dlg.showModal());
      dlg.addEventListener('close', () => { if (dlg.returnValue === 'cancel') { orders.setStatus(o.id, 'cancelled'); toast('Order cancelled — refund initiated', { icon: 'cancel' }); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
    };
    render();
  };

  /* ------------------------------------------------------------ order tracking */
  P.track = () => {
    const f = $('#track-form'); const out = $('#track-result');
    const show = (o) => {
      if (!o) { out.innerHTML = `<div class="card p-6 flex items-start gap-3 border-error/50 bg-error-container/40 animate-fade-up">${icon('error', 'text-[22px] text-error')}<div><p class="font-title text-title-md text-error">We couldn’t find that order</p><p class="font-body text-body-md text-on-surface-variant">Double-check the order number in your confirmation email, or <a href="contact.html" class="text-primary underline underline-offset-4">contact us</a> and we’ll look it up.</p></div></div>`; return; }
      const s = orders.status[o.status]; const ev = trackingEvents(o);
      const pct = o.status === 'cancelled' ? 100 : Math.round((ev.filter((e) => e.done).length / ev.length) * 100);
      out.innerHTML = `<article class="card overflow-hidden animate-fade-up">
        <header class="p-5 md:p-6 bg-surface-container-low border-b border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div><p class="font-label text-label-sm text-on-surface-variant">Order <span class="font-mono">${o.id}</span></p><p class="font-headline text-headline-md">${o.status === 'delivered' ? 'Delivered' : o.status === 'cancelled' ? 'Cancelled' : 'Arriving ' + fmtDate(o.eta, { weekday: 'long', day: 'numeric', month: 'short' })}</p></div>
          <span class="${s.chip} self-start sm:self-auto">${icon(s.icon, 'text-[14px]')}${s.label}</span>
        </header>
        <div class="p-5 md:p-6 flex flex-col gap-6">
          <div class="h-2 rounded-full bg-surface-container-high overflow-hidden"><div class="h-full rounded-full ${o.status === 'cancelled' ? 'bg-error' : 'bg-primary'}" style="width:${pct}%"></div></div>
          <dl class="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div><dt class="font-label text-label-sm text-on-surface-variant">Courier</dt><dd class="font-title text-title-md">${esc(o.courier)}</dd></div>
            <div><dt class="font-label text-label-sm text-on-surface-variant">Tracking (AWB)</dt><dd class="font-mono text-mono-sm flex items-center gap-1">${esc(o.awb)}${o.awb !== '—' ? `<button type="button" data-copy="${esc(o.awb)}" class="icon-btn w-7 h-7" aria-label="Copy tracking number">${icon('content_copy', 'text-[14px]')}</button>` : ''}</dd></div>
            <div><dt class="font-label text-label-sm text-on-surface-variant">Delivering to</dt><dd class="font-title text-title-md">${esc(o.address.city)} ${esc(o.address.pin)}</dd></div>
          </dl>
          <ol class="relative flex flex-col" aria-label="Tracking history">
            ${[...ev].reverse().map((e, i, arr) => `<li class="relative flex gap-4 pb-6 last:pb-0">
              ${i < arr.length - 1 ? `<span class="absolute left-[15px] top-8 bottom-0 w-0.5 ${e.done && arr[i + 1].done ? 'bg-primary' : 'bg-outline'}" aria-hidden="true"></span>` : ''}
              <span class="step-dot ${e.error ? '!bg-error !border-error text-on-error' : e.done ? 'is-done' : e.current ? 'is-current' : ''}">${e.done ? icon(e.error ? 'close' : 'check', 'text-[16px]') : e.current ? '<span class="w-2 h-2 rounded-full bg-primary animate-pulse"></span>' : ''}</span>
              <div class="flex-1 flex flex-col sm:flex-row sm:justify-between gap-0.5 pt-1"><div><p class="font-title text-title-md ${e.done || e.current ? '' : 'text-on-surface-variant'}">${esc(e.title)}${e.current ? ' <span class="chip-primary ml-1 !py-0.5">Now</span>' : ''}</p><p class="font-body text-body-md text-on-surface-variant">${esc(e.place)}</p></div><p class="font-label text-label-sm text-on-surface-variant tabular-nums">${e.done ? fmtDate(e.date, { day: 'numeric', month: 'short' }) + ', ' + e.time : e.current ? 'Expected soon' : 'Pending'}</p></div>
            </li>`).join('')}
          </ol>
          <div class="flex flex-wrap gap-3 border-t border-outline pt-5"><a href="order-details.html?id=${o.id}" class="btn-primary btn-sm">View order details</a><a href="contact.html?order=${o.id}" class="btn-outline btn-sm">Report an issue</a></div>
        </div>
      </article>`;
    };
    const run = () => { const btn = $('button[type="submit"]', f); N.busy(btn, true, ''); out.innerHTML = '<div class="skeleton h-64 w-full rounded-md"></div>'; setTimeout(() => { N.busy(btn, false); show(orders.find($('#track-id').value)); }, 700); };
    f.addEventListener('submit', (e) => { e.preventDefault(); if (N.validate(f)) run(); });
    $$('[data-demo-track]').forEach((b) => b.addEventListener('click', () => { $('#track-id').value = b.dataset.demoTrack; $('#track-contact').value = 'ananya.d@domain.in'; run(); }));
    const id = param('id'); if (id) { $('#track-id').value = id; $('#track-contact').value = auth.user()?.email || 'ananya.d@domain.in'; run(); }
  };

  /* ------------------------------------------------------------ wishlist */
  P.wishlist = () => {
    const render = () => {
      const items = wishlist.ids().map(product).filter(Boolean);
      $('#wish-count').textContent = items.length ? `(${items.length})` : '';
      $('#wish-actions').hidden = !items.length;
      $('#wishlist-empty').hidden = !!items.length;
      $('#wishlist-grid').hidden = !items.length;
      if (!items.length) $('#wishlist-empty').innerHTML = emptyState({ icon: 'favorite', title: 'Your wishlist is empty', body: 'Tap the heart on any product to save it here for later.', cta: 'Discover Products', href: 'shop.html' });
      renderGrid($('#wishlist-grid'), items);
      renderGrid($('#wish-recs-grid'), D.products.filter((p) => !wishlist.has(p.id) && p.stock > 0).slice(0, 4), { hideRating: true });
    };
    $('#add-all').addEventListener('click', () => {
      const n = wishlist.ids().filter((id) => cart.add(id)).length;
      n ? (toast(`${n} item${n > 1 ? 's' : ''} added to your bag`, { icon: 'shopping_bag' }), N.openCart()) : toast('These items are out of stock', { tone: 'error' });
    });
    $('#share-wishlist').addEventListener('click', () => { const url = location.href.split('?')[0] + '?items=' + wishlist.ids().join(','); navigator.share ? navigator.share({ title: 'My NOVA wishlist', url }).catch(() => {}) : copy(url, 'Wishlist link copied'); });
    document.addEventListener('nova:wishlist', () => setTimeout(render, 250));
    render();
  };

  /* ------------------------------------------------------------ contact */
  P.contact = () => {
    const f = $('#contact-form'); const msg = $('#ct-message');
    msg.addEventListener('input', () => ($('#ct-count').textContent = msg.value.length));
    if (param('order')) { $('#ct-order').value = param('order'); $('#ct-topic').value = 'Order or delivery'; }
    const u = auth.user(); if (u) { $('#ct-name').value = u.name; $('#ct-email').value = u.email; }
    f.addEventListener('submit', (e) => {
      e.preventDefault(); if (!N.validate(f)) return;
      const btn = $('button[type="submit"]', f); N.busy(btn, true, 'Sending…');
      setTimeout(() => { f.hidden = true; $('#ct-echo-name').textContent = $('#ct-name').value.split(' ')[0]; $('#ct-ticket').textContent = '#NV-T-' + Math.floor(10000 + Math.random() * 89999); $('#contact-success').hidden = false; }, 900);
    });
    $('#contact-again').addEventListener('click', () => { f.reset(); N.busy($('button[type="submit"]', f), false); f.hidden = false; $('#contact-success').hidden = true; $('#ct-count').textContent = '0'; });
  };

  /* ------------------------------------------------------------ FAQ */
  P.faq = () => {
    const groups = [...new Set(D.faqs.map((f) => f.group))]; let active = 'all'; let q = '';
    const icons = { 'Orders & Shipping': 'local_shipping', 'Returns & Refunds': 'autorenew', Products: 'spa', Payments: 'payments' };
    const hl = (s) => (q ? esc(s).replace(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'), '<mark class="bg-primary-container text-on-primary-container rounded-sm px-0.5">$1</mark>') : esc(s));
    const render = () => {
      $('#faq-groups').innerHTML = [['all', 'All topics', 'apps'], ...groups.map((g) => [g, g, icons[g]])].map(([k, l, ic]) => `<button type="button" data-group="${esc(k)}" aria-pressed="${active === k}" class="pill-toggle shrink-0 lg:rounded lg:text-left lg:flex lg:items-center lg:gap-2 lg:py-2.5">${icon(ic, 'text-[18px] hidden lg:inline-block')}${esc(l)}</button>`).join('');
      const list = D.faqs.filter((f) => (active === 'all' || f.group === active) && (!q || (f.q + ' ' + f.a).toLowerCase().includes(q.toLowerCase())));
      $('#faq-empty').hidden = !!list.length;
      $('#faq-list').innerHTML = groups.filter((g) => list.some((f) => f.group === g)).map((g) => `
        <section class="flex flex-col gap-3"><h2 class="font-title text-title-lg flex items-center gap-2">${icon(icons[g], 'text-[20px] text-primary')}${esc(g)}</h2>
          ${list.filter((f) => f.group === g).map((f) => `<details class="card group" ${q ? 'open' : ''}><summary class="flex items-center justify-between gap-4 px-5 py-4 cursor-pointer font-title text-title-md hover:text-primary">${hl(f.q)}${icon('expand_more', 'chev text-[22px] text-on-surface-variant')}</summary><p class="px-5 pb-5 -mt-1 font-body text-body-md text-on-surface-variant text-pretty">${hl(f.a)}</p></details>`).join('')}
        </section>`).join('');
    };
    $('#faq-groups').addEventListener('click', (e) => { const b = e.target.closest('[data-group]'); if (b) { active = b.dataset.group; render(); } });
    $('#faq-search').addEventListener('input', N.debounce((e) => { q = e.target.value.trim(); render(); }, 150));
    render();
  };

  /* ------------------------------------------------------------ legal (privacy / terms) */
  P.legal = () => {
    if (window.innerWidth < 1024) $('[data-toc-wrap]').removeAttribute('open');
    const links = $$('[data-toc]');
    const obs = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      links.forEach((l) => { const on = l.getAttribute('href') === '#' + en.target.id; l.classList.toggle('text-primary', on); l.classList.toggle('border-primary', on); l.classList.toggle('bg-surface-container-high', on); l.classList.toggle('border-transparent', !on); });
    }), { rootMargin: '-20% 0px -70% 0px' });
    $$('.prose-nova h2').forEach((h) => obs.observe(h));
  };

  /* ------------------------------------------------------------ all pages index */
  P.pages = () => {
    $('#reset-demo').addEventListener('click', () => { Object.keys(localStorage).filter((k) => k.startsWith('nova:')).forEach((k) => localStorage.removeItem(k)); sessionStorage.clear(); toast('Demo data reset', { icon: 'restart_alt' }); setTimeout(() => location.reload(), 600); });
  };

  window.NOVA_PAGES = P;
  window.NOVA_SHARED = { accountNav, orderCard, orderStatusLine, trackingEvents, sortProducts, renderGrid, addDays, todayISO, copy, setParams };
})();
