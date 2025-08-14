/* ========= Theme (dark/light) ========= */
const storedTheme = localStorage.getItem('theme');
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
if (storedTheme === 'dark' || (!storedTheme && prefersDark)) {
  document.documentElement.classList.add('dark');
}
document.querySelectorAll('#themeToggle').forEach(btn => {
  btn.addEventListener('click', ()=>{
    const dark = document.documentElement.classList.toggle('dark');
    btn.setAttribute('aria-pressed', String(dark));
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  });
});

/* ========= Mobile nav (hamburger) ========= */
const navToggle = document.getElementById('navToggle');
const siteNav   = document.getElementById('siteNav');
if (navToggle && siteNav){
  navToggle.addEventListener('click', () => {
    const isOpen = siteNav.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
    navToggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
  });
  siteNav.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => {
      siteNav.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
      navToggle.setAttribute('aria-label', 'Open menu');
    });
  });
}

/* ========= Inject cart button into nav ========= */
(function injectCartButton(){
  const ul = document.querySelector('#siteNav ul');
  if (!ul || document.getElementById('cartButton')) return;
  const li = document.createElement('li');
  li.innerHTML = `
    <button id="cartButton" class="cart-btn" aria-label="Open cart" title="Cart">
      🛒<span id="cartCount" class="cart-badge" hidden>0</span>
    </button>`;
  ul.appendChild(li);
})();

/* ========= Active nav state (a11y) ========= */
(function markActiveNav(){
  const here = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('#siteNav a[href]').forEach(a => {
    const isActive = a.getAttribute('href') === here;
    a.classList.toggle('active', isActive);
    if (isActive) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
})();

/* ========= Footer year ========= */
const y = document.getElementById('year');
if (y) y.textContent = new Date().getFullYear();

/* ========= Contact form (demo) ========= */
const form = document.getElementById('contactForm');
const statusEl = document.getElementById('formStatus');
if (form && statusEl){
  form.addEventListener('submit', (e)=>{
    e.preventDefault();
    const name = new FormData(form).get('name') || 'there';
    statusEl.textContent = `Thanks, ${name}! We received your message. (Demo)`;
    statusEl.classList.remove('visually-hidden');
    setTimeout(()=>statusEl.classList.add('visually-hidden'), 5000);
    form.reset();
  });
}

/* ========= Cart helpers (localStorage) ========= */
const CART_KEY = 'offlac_cart_v1';
function getCart(){ try{return JSON.parse(localStorage.getItem(CART_KEY))||[]}catch{return[]}}
function saveCart(items){ localStorage.setItem(CART_KEY, JSON.stringify(items)); updateCartBadge(); }
function addToCart(p){
  const cart = getCart();
  const idx = cart.findIndex(i => i.title === p.title); // simple key by title
  if (idx >= 0) cart[idx].qty += 1;
  else cart.push({ title:p.title, price:p.price, image:p.image, qty:1 });
  saveCart(cart);
}
function updateCartBadge(){
  const countEl = document.getElementById('cartCount');
  if (!countEl) return;
  const total = getCart().reduce((n,i)=>n+i.qty,0);
  countEl.textContent = String(total);
  countEl.hidden = total === 0;
}
updateCartBadge();

/* ========= Products: fetch + render + search + quick view ========= */
const productsEl = document.getElementById('products');
let PRODUCTS_ALL = [];

function cardHTML(p){
  const payload = btoa(JSON.stringify(p));
  return `
    <article class="card product">
      <img src="${p.image}" alt="${p.alt}" loading="lazy" width="600" height="400">
      <h3>${p.title}</h3>
      <p>${p.description}</p>
      <p class="price">${p.price}</p>
      <div class="actions" style="margin: 0 .75rem 1rem;">
        <button class="btn btn-outline quick-view" data-product="${payload}">Quick view</button>
      </div>
    </article>
  `;
}
function renderProducts(items){
  if (!productsEl) return;
  productsEl.innerHTML = items.map(cardHTML).join('');
  addRevealAnimations();
}
async function loadProducts(){
  if (!productsEl) return;
  try{
    const res = await fetch('products.json', { cache:'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    PRODUCTS_ALL = await res.json();
  }catch(err){
    const inline = document.getElementById('productData');
    if (inline && inline.textContent.trim().length){
      try { PRODUCTS_ALL = JSON.parse(inline.textContent); }
      catch(e){ console.warn('Inline JSON parse failed'); }
    }
  }
  if (PRODUCTS_ALL.length) renderProducts(PRODUCTS_ALL);
  else productsEl.innerHTML = '<p role="status">Could not load products.</p>';
}
if (productsEl) loadProducts();

/* ---- Live search filter ---- */
(function initSearch(){
  const input = document.getElementById('productSearch');
  if (!input) return;
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    if (!q) return renderProducts(PRODUCTS_ALL);
    const filtered = PRODUCTS_ALL.filter(p =>
      (p.title||'').toLowerCase().includes(q) ||
      (p.description||'').toLowerCase().includes(q)
    );
    renderProducts(filtered);
  });
})();

/* ========= Modal (product quick view) ========= */
function ensureProductModal(){
  let root = document.getElementById('modalRoot');
  if (!root){
    root = document.createElement('div');
    root.id = 'modalRoot';
    document.body.appendChild(root);
  }
  if (!root.firstElementChild){
    root.innerHTML = `
      <div class="modal-overlay" role="dialog" aria-modal="true" aria-label="Product details" hidden>
        <div class="modal" role="document">
          <div class="modal-grid">
            <div class="media"><img alt=""></div>
            <div class="content">
              <h3></h3>
              <p class="price"></p>
              <p class="desc"></p>
              <div class="actions">
                <button class="btn add">Add to bag</button>
                <button class="btn btn-outline close" aria-label="Close">Close</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }
  const overlay = root.querySelector('.modal-overlay');
  if (!overlay.__wired){
    overlay.addEventListener('click', (e)=>{ if (e.target === overlay) closeProductModal(); });
    overlay.querySelector('.close').addEventListener('click', closeProductModal);
    document.addEventListener('keydown', (e)=>{ if (e.key==='Escape' && !overlay.hidden) closeProductModal(); });
    overlay.querySelector('.add').addEventListener('click', ()=>{
      const img = overlay.querySelector('.media img');
      const title = overlay.querySelector('h3').textContent;
      const price = overlay.querySelector('.price').textContent;
      addToCart({ title, price, image: img.src });
      alert('Item added to your bag!');
    });
    overlay.__wired = true;
  }
  return overlay;
}
function openProductModal(p){
  const overlay = ensureProductModal();
  const img = overlay.querySelector('.media img');
  const title = overlay.querySelector('h3');
  const price = overlay.querySelector('.price');
  const desc = overlay.querySelector('.desc');

  img.src = p.image; img.alt = p.alt || p.title || 'Product image';
  title.textContent = p.title || 'Product';
  price.textContent = p.price || '';
  desc.textContent = p.description || '';

  overlay.hidden = false;
  requestAnimationFrame(()=>overlay.classList.add('open'));
}
function closeProductModal(){
  const overlay = document.querySelector('#modalRoot .modal-overlay');
  if (!overlay || overlay.hidden) return;
  overlay.classList.remove('open');
  const onEnd = ()=>{ overlay.hidden = true; overlay.removeEventListener('transitionend', onEnd); };
  overlay.addEventListener('transitionend', onEnd);
}
if (productsEl){
  productsEl.addEventListener('click', (e)=>{
    const btn = e.target.closest('.quick-view');
    if (!btn) return;
    try{
      const p = JSON.parse(atob(btn.dataset.product || ''));
      openProductModal(p);
    }catch(err){ console.warn('Bad product payload', err); }
  });
}

/* ========= Cart modal ========= */
function ensureCartModal(){
  let cartOverlay = document.getElementById('cartOverlay');
  if (!cartOverlay){
    cartOverlay = document.createElement('div');
    cartOverlay.id = 'cartOverlay';
    cartOverlay.className = 'modal-overlay';
    cartOverlay.setAttribute('role','dialog');
    cartOverlay.setAttribute('aria-modal','true');
    cartOverlay.setAttribute('aria-label','Your bag');
    cartOverlay.hidden = true;
    cartOverlay.innerHTML = `
      <div class="modal" role="document">
        <div style="padding:1rem 1.25rem; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center">
          <h3 style="margin:0">Your bag</h3>
          <button class="btn btn-outline close">Close</button>
        </div>
        <div class="modal-grid" style="grid-template-columns:1fr; padding-top:.75rem">
          <div class="cart-list" id="cartList"></div>
          <div class="cart-total"><span>Total</span><strong id="cartTotal">$0.00</strong></div>
          <div class="actions" style="display:flex; gap:.5rem; margin-top:.5rem">
            <button class="btn" id="checkoutBtn">Checkout</button>
            <button class="btn btn-outline" id="clearCartBtn">Clear</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(cartOverlay);

    // Close behaviors
    cartOverlay.addEventListener('click', (e)=>{ if (e.target === cartOverlay) closeCart(); });
    cartOverlay.querySelector('.close').addEventListener('click', closeCart);
    document.addEventListener('keydown', (e)=>{ if (e.key==='Escape' && !cartOverlay.hidden) closeCart(); });

    // Actions
    cartOverlay.addEventListener('click', (e)=>{
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const idx = Number(btn.dataset.index);
      const cart = getCart();

      if (action === 'inc'){ cart[idx].qty += 1; }
      if (action === 'dec'){ cart[idx].qty = Math.max(1, cart[idx].qty - 1); }
      if (action === 'remove'){ cart.splice(idx,1); }
      saveCart(cart);
      renderCart();
    });

    cartOverlay.querySelector('#clearCartBtn').addEventListener('click', ()=>{
      saveCart([]); renderCart();
    });
    cartOverlay.querySelector('#checkoutBtn').addEventListener('click', ()=>{
      alert('This is a demo checkout. Implement real checkout later.');
    });
  }
  return cartOverlay;
}
function priceToNumber(str){
  // expects "$59.99" style
  return Number(String(str).replace(/[^0-9.]/g,'') || 0);
}
function numberToPrice(n){ return `$${n.toFixed(2)}`; }

function renderCart(){
  const overlay = ensureCartModal();
  const list = overlay.querySelector('#cartList');
  const totalEl = overlay.querySelector('#cartTotal');
  const cart = getCart();

  if (!cart.length){
    list.innerHTML = `<p class="muted">Your bag is empty.</p>`;
    totalEl.textContent = '$0.00';
    updateCartBadge();
    return;
  }

  list.innerHTML = cart.map((item, i)=>`
    <div class="cart-item">
      <img src="${item.image}" alt="${item.title}">
      <div>
        <h4>${item.title}</h4>
        <div class="muted">${item.price}</div>
        <div class="qty" aria-label="Quantity">
          <button data-action="dec" data-index="${i}" aria-label="Decrease">−</button>
          <span>${item.qty}</span>
          <button data-action="inc" data-index="${i}" aria-label="Increase">+</button>
        </div>
      </div>
      <div>
        <button class="btn btn-outline" data-action="remove" data-index="${i}">Remove</button>
      </div>
    </div>
  `).join('');

  const total = cart.reduce((sum,it)=> sum + priceToNumber(it.price)*it.qty, 0);
  totalEl.textContent = numberToPrice(total);
  updateCartBadge();
}
function openCart(){
  const overlay = ensureCartModal();
  renderCart();
  overlay.hidden = false;
  requestAnimationFrame(()=>overlay.classList.add('open'));
}
function closeCart(){
  const overlay = document.getElementById('cartOverlay');
  if (!overlay || overlay.hidden) return;
  overlay.classList.remove('open');
  const onEnd = ()=>{ overlay.hidden = true; overlay.removeEventListener('transitionend', onEnd); };
  overlay.addEventListener('transitionend', onEnd);
}

// Cart button click
document.addEventListener('click', (e)=>{
  const btn = e.target.closest('#cartButton');
  if (btn) openCart();
});

/* ========= Reveal-on-scroll animations ========= */
function addRevealAnimations(){
  const cards = document.querySelectorAll('.product.card');
  if (!cards.length) return;
  cards.forEach(el => el.classList.add('reveal'));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce){ cards.forEach(el => el.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting){
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.2 });
  cards.forEach(el => io.observe(el));
}

/* ========= Back to Top button ========= */
(function initToTop(){
  const btn = document.createElement('button');
  btn.className = 'to-top';
  btn.type = 'button';
  btn.title = 'Back to top';
  btn.setAttribute('aria-label','Back to top');
  btn.innerHTML = '↑';
  document.body.appendChild(btn);

  function onScroll(){
    const y = window.scrollY || document.documentElement.scrollTop;
    btn.classList.toggle('show', y > 400);
  }
  window.addEventListener('scroll', onScroll, { passive:true });
  onScroll();

  btn.addEventListener('click', ()=>{
    window.scrollTo({ top:0, behavior:'smooth' });
  });
})();

