'use strict';

const products = [
  {id: 1, title:'دستبند زنجیری مینیمال طلا ۱۸ عیار', price:18500000, category:'bracelet', sampleWeight: 1.75, karat:18},
  {id: 2, title:'انگشتر سولیتر ظریف نوآنس', price:14200000, category:'ring', sampleWeight: 1.2, karat:18},
  {id: 3, title:'گردنبند مروارید و طلای زرد', price:22800000, category:'necklace', sampleWeight: 2.35, karat:18},
  {id: 4, title:'نیم‌ست مدرن هندسی ۱۸ عیار', price:36500000, category:'halfset', sampleWeight: 3.6, karat:18},
  {id: 5, title:'آویز قلب توخالی مینیمال', price:9800000, category:'pendant', sampleWeight: 0.85, karat:18},
  {id: 6, title:'ست کامل مجلسی نوآنس', price:58000000, category:'set', sampleWeight: 5.9, karat:18}
];
const number = new Intl.NumberFormat('fa-IR');
const price = n => number.format(n) + ' تومان';
const weight = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const productMeta = p => `${number.format(p.karat)} عیار · ${weight.format(p.sampleWeight)} گرم (نمونه)`;
const budgetMatch = (p, value) => value === 'low' ? p.price <= 15000000 : value === 'mid' ? p.price > 15000000 && p.price <= 30000000 : value === 'high' ? p.price > 30000000 : true;
const byId = id => products.find(p => p.id === Number(id));
const $ = id => document.getElementById(id);
const category = $('category-filter');
const sort = $('sort-filter');
const budget = $('budget-filter');
const panels = Object.fromEntries(['search','cart','menu','detail','account','checkout'].map(name => [name, $(name + '-panel')]));
const overlay = $('overlay');
let activePanel = null;
let returnFocus = null;
let toastTimer;
let cart = {};
const storageKey = 'nuance-pages-preview-cart-v1';
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
  if (saved && typeof saved === 'object') {
    for (const p of products) {
      const quantity = Number(saved[p.id]);
      if (Number.isInteger(quantity) && quantity > 0) cart[p.id] = Math.min(quantity,99);
    }
  }
} catch (_) {}

function productCard(p) {
  return `<article class="nuance-product-card">
    <button class="product-thumb" data-product="${p.id}" type="button" aria-label="مشاهده ${p.title}"><span class="product-placeholder">تصویر موجود نیست</span></button>
    <div class="product-info">
      <button class="product-title" type="button" data-product="${p.id}">${p.title}</button>
      <p class="product-meta">${productMeta(p)}</p>
      <div class="product-price">${price(p.price)}</div>
      <button class="btn btn-primary" type="button" data-add="${p.id}">افزودن به سبد خرید</button>
    </div>
  </article>`;
}
function renderShop() {
  let visible = products.filter(p => (!category.value || p.category === category.value) && budgetMatch(p, budget.value));
  visible = [...visible];
  if (sort.value === 'title') visible.sort((a,b) => a.title.localeCompare(b.title,'fa'));
  else if (sort.value === 'cheap') visible.sort((a,b) => a.price - b.price);
  else if (sort.value === 'expensive') visible.sort((a,b) => b.price - a.price);
  else if (sort.value === 'light') visible.sort((a,b) => a.sampleWeight - b.sampleWeight);
  else visible.sort((a,b) => b.id - a.id);
  $('shop-products').innerHTML = visible.map(productCard).join('') || '<p class="empty-message">محصولی با این فیلترها پیدا نشد. بازه بودجه یا دسته‌بندی را تغییر دهید.</p>';
  $('results-count').textContent = number.format(visible.length) + ' محصول';
  $('reset-filters').hidden = !category.value && !budget.value && sort.value === 'latest';
}
function normalize(value) {
  return value.toLocaleLowerCase('fa').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c\u200d-]+/g,'');
}
function renderSearch() {
  const q = normalize($('search-input').value);
  if (!q) {
    $('nuance-search-results').innerHTML = '<p class="empty-message">نام محصول موردنظر را جستجو کنید.</p>';
    return;
  }
  const matches = products.filter(p => normalize(p.title).includes(q));
  $('nuance-search-results').innerHTML = matches.map(p =>
    `<button class="search-result" data-product="${p.id}" type="button"><div><strong>${p.title}</strong><span class="product-meta">${productMeta(p)}</span><span>${price(p.price)}</span></div></button>`
  ).join('') || '<p class="empty-message">محصولی با این عبارت یافت نشد.</p>';
}
function showToast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('active');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('active'),2600);
}
function total() { return products.reduce((sum,p) => sum+p.price*(cart[p.id] || 0),0); }
function persistCart() {
  try { localStorage.setItem(storageKey,JSON.stringify(cart)); } catch (_) {}
}
function renderCart() {
  const selected = products.filter(p => cart[p.id]);
  $('cart-count').textContent = number.format(selected.reduce((sum,p) => sum+cart[p.id],0));
  $('cart-total').textContent = price(total());
  $('checkout-total').textContent = price(total());
  $('cart-items').innerHTML = selected.map(p =>
    `<div class="cart-item">
      <div class="cart-item-thumb" aria-hidden="true"></div><div>
      <h4>${p.title}</h4><p class="product-meta">${productMeta(p)}</p><div class="cart-item-price">${price(p.price * cart[p.id])}</div>
      <div class="qty-control"><button type="button" data-quantity="${p.id}" data-change="-1" aria-label="کاهش تعداد ${p.title}">−</button><span>${number.format(cart[p.id])}</span><button type="button" data-quantity="${p.id}" data-change="1" aria-label="افزایش تعداد ${p.title}">+</button><button type="button" class="remove" data-remove="${p.id}">حذف</button></div>
      </div></div>`
  ).join('') || '<p class="empty-message">سبد خرید شما خالی است.</p>';
  $('cart-footer').hidden = !selected.length;
}
function addToCart(id) {
  if (!byId(id)) return;
  cart[id] = Math.min((cart[id] || 0) + 1,99);
  persistCart();
  renderCart();
  showToast('محصول به سبد خرید اضافه شد.');
}
function closePanel(restore = true) {
  if (!activePanel) return;
  const panel = panels[activePanel];
  panel.classList.remove('active');
  panel.setAttribute('aria-hidden','true');
  panel.inert = true;
  overlay.classList.remove('active');
  document.body.style.overflow = '';
  document.querySelector('.mobile-menu-btn').setAttribute('aria-expanded','false');
  activePanel = null;
  if (restore && returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
  if (restore) returnFocus = null;
}
function openPanel(name, trigger) {
  if (!panels[name]) return;
  if (!activePanel) returnFocus = trigger || document.activeElement;
  if (activePanel) closePanel(false);
  activePanel = name;
  const panel = panels[name];
  panel.inert = false;
  panel.removeAttribute('aria-hidden');
  panel.classList.add('active');
  overlay.classList.add('active');
  document.body.style.overflow = 'hidden';
  if(name === 'menu') document.querySelector('.mobile-menu-btn').setAttribute('aria-expanded','true');
  const focus = name === 'search' ? $('search-input') : panel.querySelector('button, a, input');
  focus?.focus({preventScroll:true});
}
function showDetail(id, trigger) {
  const p = byId(id);
  if (!p) return;
  const guides = {
    ring: 'قطر داخلی انگشتر مناسب خود را به میلی‌متر اندازه بگیرید. سایز قابل سفارش باید با جدول اندازه‌های واقعی همان محصول مطابقت داده شود.',
    bracelet: 'دور مچ را با متر نرم به سانتی‌متر اندازه بگیرید. طول نهایی، با توجه به مدل و اندازه آزاد دلخواه، باید پیش از خرید تأیید شود.',
    necklace: 'طول گردنبند دلخواه را با یک زنجیر مشابه یا متر نرم اندازه بگیرید. طول و قفل محصول باید در مشخصات واقعی بررسی شوند.',
    halfset: 'طول زنجیر و ابعاد اجزای نیم‌ست را پیش از خرید از مشخصات واقعی محصول بررسی کنید.',
    set: 'طول و اندازه هر قطعه از ست باید جداگانه با مشخصات واقعی محصول بررسی شود.',
    pendant: 'ابعاد آویز و سازگاری حلقه آن با زنجیر دلخواه را در مشخصات واقعی محصول بررسی کنید.'
  };
  $('product-detail').innerHTML = `<div class="detail-layout">
    <div class="product-thumb"><span class="product-placeholder">تصویر موجود نیست</span></div>
    <div class="detail-info"><h3>${p.title}</h3><div class="product-price detail-price">${price(p.price)}</div>
      <p class="demo-hint">وزن، عیار و قیمت درج‌شده نمونه‌اند؛ خرید واقعی فعال نیست.</p>
      <dl class="gold-specs"><div><dt>عیار (نمونه)</dt><dd>${number.format(p.karat)} عیار</dd></div><div><dt>وزن (نمونه)</dt><dd>${weight.format(p.sampleWeight)} گرم</dd></div></dl>
      <button class="btn btn-primary" data-add="${p.id}" type="button">افزودن به سبد خرید</button>
      <details class="detail-disclosure"><summary>جزئیات قیمت</summary><p>قیمت نمایش داده‌شده صرفاً نمونه است. در فروشگاه واقعی نرخ روز طلا، وزن، اجرت و سایر هزینه‌های نهایی باید بر اساس اطلاعات همان محصول تعیین شوند.</p></details>
      <details class="detail-disclosure"><summary>راهنمای اندازه</summary><p>${guides[p.category]}</p></details>
    </div></div>`;
  openPanel('detail', trigger);
}
document.addEventListener('click', event => {
  const add = event.target.closest('[data-add]');
  if (add) {
    addToCart(Number(add.dataset.add));
    openPanel('cart',add);
    return;
  }
  const details = event.target.closest('[data-product]');
  if (details) { showDetail(details.dataset.product,details); return; }
  const opening = event.target.closest('[data-open]');
  if (opening) { openPanel(opening.dataset.open,opening); return; }
  if (event.target.closest('[data-close]') || event.target === overlay) { closePanel(); return; }
  const change = event.target.closest('[data-quantity]');
  const remove = event.target.closest('[data-remove]');
  if (change || remove) {
    const id = Number(change?.dataset.quantity || remove.dataset.remove);
    if (!byId(id)) return;
    if (remove) delete cart[id];
    else {
      cart[id] = Math.min(99,Math.max(0,(cart[id] || 0) + Number(change.dataset.change)));
      if (!cart[id]) delete cart[id];
    }
    persistCart(); renderCart();
    const replacement = change ? $('cart-items').querySelector('[data-quantity="'+id+'"][data-change="'+change.dataset.change+'"]') : null;
    (replacement || panels.cart.querySelector('[data-close]'))?.focus({preventScroll:true});
    return;
  }
  const link = event.target.closest('a[data-category]');
  if (link) {
    category.value = link.dataset.category;
    budget.value = '';
    renderShop();
    if (activePanel) closePanel(false);
  } else if (activePanel === 'menu' && event.target.closest('a[href^="#"]')) closePanel(false);
});
$('checkout-button').addEventListener('click',() => openPanel('checkout',$('checkout-button')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closePanel();
  if (event.key === 'Tab' && activePanel) {
    const focusables = Array.from(panels[activePanel].querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), summary')).filter(el => el.getClientRects().length && !el.closest('[hidden]'));
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length-1];
    if (event.shiftKey && (document.activeElement === first || !panels[activePanel].contains(document.activeElement))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !panels[activePanel].contains(document.activeElement))) { event.preventDefault(); first.focus(); }
  }
});
$('search-input').addEventListener('input',renderSearch);
category.addEventListener('change',renderShop);
sort.addEventListener('change',renderShop);
budget.addEventListener('change',renderShop);
$('reset-filters').addEventListener('click', () => {
  category.value = ''; budget.value = ''; sort.value = 'latest'; renderShop(); category.focus({preventScroll:true});
});
$('current-year').textContent = number.format(new Date().getFullYear()).replace(/٬/g,'');
$('latest-products').innerHTML = [...products].reverse().slice(0,4).map(productCard).join('');
renderSearch(); renderShop(); renderCart();
