/* =====================================================================
   NOVA — demo catalogue & content.
   This is the ONLY file you need to edit to change products, prices,
   categories, FAQs or demo orders. When a real backend is connected,
   replace these arrays with API responses of the same shape.
===================================================================== */
window.NOVA_DATA = (function () {
  const img = (slug, kind) => `assets/images/${slug}${kind ? '-' + kind : ''}.jpg`;

  const categories = [
    { slug: 'skin', name: 'Skin Rituals', blurb: 'Gentle cleansers, hydrosols and serums that respect your skin barrier.', banner: 'assets/images/banner-skin.jpg' },
    { slug: 'body', name: 'Body & Bath', blurb: 'Cold-pressed oils and whipped butters for slow, restorative self-care.', banner: 'assets/images/banner-body.jpg' },
    { slug: 'home', name: 'Home Scents', blurb: 'Hand-poured soy candles that turn evenings into rituals.', banner: 'assets/images/banner-home.jpg' },
    { slug: 'gifting', name: 'Gifting & Sets', blurb: 'Thoughtfully boxed edits, wrapped by hand in our Mumbai studio.', banner: 'assets/images/banner-studio.jpg' },
  ];

  const collections = [
    { slug: 'everyday', name: 'Everyday Essentials', blurb: 'Cleansers & daily mists', image: img('rosewater-oat-cleanser') },
    { slug: 'signature', name: 'Signature Collection', blurb: 'Restorative body oils', image: img('vetiver-neroli-body-oil') },
    { slug: 'new', name: 'New Discoveries', blurb: 'Fresh from the studio', image: img('chamomile-clay-candle') },
  ];

  const products = [
    {
      id: 'vetiver-neroli-body-oil', name: 'Vetiver & Neroli Body Oil', category: 'body', collection: 'signature',
      subtitle: 'Dry body oil', tagline: 'Cold-pressed sweet almond, wild Kannauj vetiver and Moroccan neroli for supple, calm skin.',
      badge: { label: 'Bestseller', tone: 'accent' }, rating: 4.9, reviews: 142, stock: 24, bestseller: true, createdAt: '2026-03-02',
      variants: [
        { label: '50 ml', price: 1050, compareAt: 1250 },
        { label: '100 ml', price: 1650, compareAt: 1950, default: true },
        { label: '200 ml', price: 2750, compareAt: 3200 },
      ],
      images: [img('vetiver-neroli-body-oil'), img('vetiver-neroli-body-oil', 'detail'), img('vetiver-neroli-body-oil', 'mood')],
      ingredients: 'Cold-pressed Sweet Almond, Jojoba, Kannauj Vetiver Root and steam-distilled Neroli. Deeply hydrates without a greasy residue.',
      howTo: 'Warm 4–6 drops between palms and press onto damp skin right after a warm shower.',
      notes: ['Vegan', 'Cruelty-free', 'Fragrance from essential oils'],
    },
    {
      id: 'rosewater-oat-cleanser', name: 'Rosewater & Oat Cleanser', category: 'skin', collection: 'everyday',
      subtitle: 'Daily gel', tagline: 'A low-foam gel cleanser with Kannauj rose water and colloidal oat that leaves skin soft, never tight.',
      badge: { label: 'Gentle', tone: 'primary' }, rating: 4.8, reviews: 96, stock: 40, bestseller: true, createdAt: '2026-05-14',
      variants: [{ label: '150 ml', price: 1190, compareAt: 1390, default: true }, { label: '300 ml', price: 1990, compareAt: 2290 }],
      images: [img('rosewater-oat-cleanser'), img('rosewater-oat-cleanser', 'detail'), img('rosewater-oat-cleanser', 'mood')],
      ingredients: 'Rose Hydrosol, Colloidal Oat, Aloe Leaf Juice and Jasmine. pH-balanced at 5.5.',
      howTo: 'Massage a pea-sized amount onto damp skin morning and night. Rinse with lukewarm water.',
      notes: ['pH 5.5', 'Sulphate-free', 'Suitable for sensitive skin'],
    },
    {
      id: 'sandalwood-chamomile-mist', name: 'Sandalwood & Chamomile Mist', category: 'skin', collection: 'everyday',
      subtitle: 'Hydrosol', tagline: 'A cooling facial mist that sets makeup, refreshes mid-day and calms redness.',
      badge: null, rating: 4.7, reviews: 88, stock: 31, bestseller: false, createdAt: '2026-06-20',
      variants: [{ label: '100 ml', price: 950, default: true }],
      images: [img('sandalwood-chamomile-mist'), img('sandalwood-chamomile-mist', 'detail'), img('sandalwood-chamomile-mist', 'mood')],
      ingredients: 'Sandalwood Hydrosol, Chamomile Flower Water, Aloe Vera and Hyaluronic Acid.',
      howTo: 'Hold 20 cm from face, close eyes and mist 3–4 times. Use after cleansing or over makeup.',
      notes: ['Alcohol-free', 'Vegan', 'Recyclable glass'],
    },
    {
      id: 'shea-kokum-butter-balm', name: 'Shea & Kokum Butter Balm', category: 'body', collection: 'everyday',
      subtitle: 'Ceramic pot', tagline: 'A rich, multi-use balm for elbows, heels, cuticles and wind-dry cheeks.',
      badge: null, rating: 4.8, reviews: 64, stock: 18, bestseller: false, createdAt: '2026-04-11',
      variants: [{ label: '25 g', price: 790, default: true }, { label: '50 g', price: 1290 }],
      images: [img('shea-kokum-butter-balm'), img('shea-kokum-butter-balm', 'detail'), img('shea-kokum-butter-balm', 'mood')],
      ingredients: 'Unrefined Shea Butter, Konkan Kokum Butter, Calendula and Lavender.',
      howTo: 'Warm a small amount between fingertips and press into dry areas as often as needed.',
      notes: ['Multi-use', 'Refillable pot', 'Palm-oil free'],
    },
    {
      id: 'hinoki-cedarwood-candle', name: 'Hinoki & Cedarwood Candle', category: 'home', collection: 'signature',
      subtitle: 'Soy wax', tagline: 'Forest-floor notes of hinoki, cedarwood and a whisper of smoked vetiver. 45-hour burn.',
      badge: { label: 'Spotlight', tone: 'accent' }, rating: 4.9, reviews: 51, stock: 12, bestseller: true, createdAt: '2026-08-01',
      variants: [{ label: '220 g', price: 2250, default: true }],
      images: [img('hinoki-cedarwood-candle'), img('hinoki-cedarwood-candle', 'detail'), img('hinoki-cedarwood-candle', 'mood')],
      ingredients: 'Natural soy wax, cotton wick, hinoki, Himalayan cedarwood and vetiver essential oils.',
      howTo: 'Burn for 2–3 hours at a time. Trim wick to 5 mm before each use.',
      notes: ['45-hour burn', 'Cotton wick', 'Reusable vessel'],
    },
    {
      id: 'chamomile-clay-candle', name: 'Chamomile & Clay Candle', category: 'home', collection: 'new',
      subtitle: 'Terracotta jar', tagline: 'Soft chamomile, honeyed hay and warm clay, poured into a hand-thrown terracotta jar.',
      badge: { label: 'New Arrival', tone: 'primary' }, rating: 4.6, reviews: 23, stock: 3, bestseller: false, createdAt: '2026-11-28',
      variants: [{ label: '180 g', price: 1850, default: true }],
      images: [img('chamomile-clay-candle'), img('chamomile-clay-candle', 'detail'), img('chamomile-clay-candle', 'mood')],
      ingredients: 'Natural soy wax, cotton wick, chamomile, hay absolute and cedar essential oils.',
      howTo: 'Burn for 2–3 hours at a time. Once finished, the terracotta jar makes a lovely planter.',
      notes: ['Hand-thrown jar', '38-hour burn', 'Small batch'],
    },
    {
      id: 'ritual-edit-gift-box', name: 'The Ritual Edit Gift Box', category: 'gifting', collection: 'signature',
      subtitle: 'Four full sizes', tagline: 'Our four most-loved skin and body essentials in a hand-wrapped keepsake box.',
      badge: { label: 'Save ₹380', tone: 'accent' }, rating: 4.9, reviews: 37, stock: 9, bestseller: true, createdAt: '2026-10-15',
      variants: [{ label: 'Gift box', price: 4200, compareAt: 4580, default: true }],
      images: [img('ritual-edit-gift-box'), img('vetiver-neroli-body-oil'), img('rosewater-oat-cleanser')],
      ingredients: 'Includes Vetiver & Neroli Body Oil (100 ml), Rosewater & Oat Cleanser (150 ml), Shea & Kokum Butter Balm (25 g) and Sandalwood & Chamomile Mist (100 ml).',
      howTo: 'Add a handwritten note at checkout. Ships in plastic-free packaging.',
      notes: ['Free gift note', 'Plastic-free', 'Ready to gift'],
    },
    {
      id: 'home-scent-duo', name: 'Home Scent Duo', category: 'gifting', collection: 'new',
      subtitle: 'Two candles', tagline: 'Hinoki & Cedarwood plus Chamomile & Clay — a calming pairing for living and sleeping spaces.',
      badge: null, rating: 4.8, reviews: 19, stock: 0, bestseller: false, createdAt: '2026-12-05',
      variants: [{ label: 'Duo set', price: 3690, compareAt: 4100, default: true }],
      images: [img('home-scent-duo'), img('hinoki-cedarwood-candle'), img('chamomile-clay-candle')],
      ingredients: 'Includes Hinoki & Cedarwood Candle (220 g) and Chamomile & Clay Candle (180 g).',
      howTo: 'Burn for 2–3 hours at a time. Trim wicks to 5 mm before each use.',
      notes: ['Gift wrapped', '83 hours total burn', 'Limited batch'],
    },
  ];

  const reviews = [
    { name: 'Ananya D.', city: 'Mumbai', rating: 5, title: 'My evening ritual', body: 'Absorbs in seconds and the vetiver is grounding without being heavy. My skin feels nourished all night.', date: '2026-12-02', verified: true },
    { name: 'Rohan K.', city: 'Bengaluru', rating: 5, title: 'Beautifully made', body: 'Packaging is gorgeous and plastic-free. Bought a second bottle as a gift.', date: '2026-11-18', verified: true },
    { name: 'Meera S.', city: 'Pune', rating: 4, title: 'Lovely scent', body: 'The scent is calming and lasts a couple of hours. Would love a travel size.', date: '2026-10-30', verified: true },
  ];

  const faqs = [
    { group: 'Orders & Shipping', q: 'How long does delivery take?', a: 'Orders are dispatched from our Mumbai studio within 24 hours. Standard delivery takes 3–5 business days; Express Air takes 1–2 business days in metro cities.' },
    { group: 'Orders & Shipping', q: 'Do you offer free shipping?', a: 'Yes — standard shipping is complimentary on all orders above ₹1,499. Below that, a flat ₹99 applies.' },
    { group: 'Orders & Shipping', q: 'Can I change or cancel my order?', a: 'You can cancel or edit an order from My Orders until it is packed (usually within 4 hours). After that, please contact us and we will do our best to help.' },
    { group: 'Orders & Shipping', q: 'Do you ship outside India?', a: 'We currently ship within India only. International shipping is planned for 2027 — join our newsletter to hear first.' },
    { group: 'Returns & Refunds', q: 'What is your return policy?', a: 'Unopened products can be returned within 30 days. If something arrives damaged, send us a photo within 48 hours and we will replace it free of charge.' },
    { group: 'Returns & Refunds', q: 'When will I receive my refund?', a: 'Refunds are issued to the original payment method within 5–7 business days of the return reaching our studio. COD orders are refunded via UPI or bank transfer.' },
    { group: 'Products', q: 'Are your products vegan and cruelty-free?', a: 'All NOVA formulations are cruelty-free and 95% are vegan. Our butter balm contains no animal ingredients; product pages list every ingredient.' },
    { group: 'Products', q: 'Are your products suitable for sensitive skin?', a: 'Our Everyday Essentials are formulated without sulphates, synthetic fragrance or drying alcohols. We still recommend a patch test 24 hours before first use.' },
    { group: 'Products', q: 'What is the shelf life?', a: 'Unopened products last 24 months. Once opened, use within 12 months (6 months for the cleanser). The batch date is printed on every label.' },
    { group: 'Payments', q: 'Which payment methods do you accept?', a: 'UPI (GPay, PhonePe, Paytm), all major credit and debit cards, net banking and Cash on Delivery for orders under ₹5,000.' },
    { group: 'Payments', q: 'Is it safe to pay on NOVA?', a: 'Payments are processed by an RBI-compliant, PCI-DSS certified gateway. We never store your card details.' },
  ];

  const addr = { name: 'Ananya Deshmukh', line1: '402 Sea Breeze, Pali Hill', line2: 'Bandra West', city: 'Mumbai', state: 'Maharashtra', pin: '400050', phone: '+91 98204 51920' };

  const demoOrders = [
    {
      id: 'NV-2026-5390', date: '2026-12-21', status: 'processing', payment: 'UPI', delivery: 'Standard Delivery',
      items: [{ id: 'hinoki-cedarwood-candle', variant: '220 g', qty: 1, price: 2250 }, { id: 'shea-kokum-butter-balm', variant: '25 g', qty: 2, price: 790 }],
      shipping: 0, discount: 0, address: addr, eta: '2026-12-26', courier: 'Delhivery', awb: 'DL7781204590',
    },
    {
      id: 'NV-2026-5127', date: '2026-12-17', status: 'shipped', payment: 'Credit Card •••• 4021', delivery: 'Express Air',
      items: [{ id: 'vetiver-neroli-body-oil', variant: '100 ml', qty: 1, price: 1650 }, { id: 'rosewater-oat-cleanser', variant: '150 ml', qty: 1, price: 1190 }],
      shipping: 150, discount: 0, address: addr, eta: '2026-12-24', courier: 'Blue Dart', awb: 'BD90412377IN',
    },
    {
      id: 'NV-2026-4812', date: '2026-11-29', status: 'delivered', payment: 'UPI', delivery: 'Standard Delivery',
      items: [{ id: 'ritual-edit-gift-box', variant: 'Gift box', qty: 1, price: 4200 }],
      shipping: 0, discount: 420, address: addr, eta: '2026-12-03', deliveredOn: '2026-12-02', courier: 'Delhivery', awb: 'DL7712093341',
    },
    {
      id: 'NV-2026-3301', date: '2026-10-08', status: 'cancelled', payment: 'Cash on Delivery', delivery: 'Standard Delivery',
      items: [{ id: 'sandalwood-chamomile-mist', variant: '100 ml', qty: 1, price: 950 }],
      shipping: 99, discount: 0, address: addr, eta: '2026-10-13', courier: '—', awb: '—',
    },
  ];

  const coupons = { NOVA10: { type: 'percent', value: 10, label: '10% off your order' }, WELCOME200: { type: 'flat', value: 200, min: 1499, label: '₹200 off above ₹1,499' } };

  return { categories, collections, products, reviews, faqs, demoOrders, defaultAddress: addr, coupons, FREE_SHIP_THRESHOLD: 1499, STANDARD_SHIP: 99, EXPRESS_SHIP: 150 };
})();
