// app.js — ڕووکاری دوکانم (شاشەکان و دوگمەکان)
// داتاکان لە store.js ـن، مێشکەکە لە brain.js ـە، دەقەکان لە i18n.js ـن.

var ui = {
  tab: 'home',
  sellSearch: '',
  sellCategory: '',
  cart: [],               // [{productId, qty}]
  discount: 0,
  paid: '',
  payMode: 'cash',        // 'cash' یان 'debt'
  customerId: '',
  brainResult: null,
  productSearch: '',
  reportRange: 'today',
  purchaseLines: []
};

var modalCallback = null;

// ---------- ئامرازەکان ----------

function esc(text) {
  return String(text == null ? '' : text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// بڕێک بە دینارەوە دەردەخات: 100,000 د.ع
function money(amount) {
  return '<span class="num">' + fmtMoney(amount) + '</span> ' + t('currency');
}

// قازانج دەشاردرێتەوە ئەگەر هەڵبژاردنەکە لە ڕێکخستنەکاندا کرابێتەوە
function profitMoney(amount) {
  if (state.settings.hideProfit) return '•••';
  return money(amount);
}

function unitLabel(unit) {
  if (unit === 'kg') return t('unitKg');
  if (unit === 'box') return t('unitBox');
  return t('unitPiece');
}

function fmtDate(timestamp) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Baghdad', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  }).format(new Date(timestamp));
}

function fmtDay(timestamp) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Baghdad', weekday: 'short', day: '2-digit', month: '2-digit'
  }).format(new Date(timestamp));
}

var toastTimer = null;
function toast(message) {
  var el = document.getElementById('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
}

// فایلێک دادەگرێت (بۆ CSV و JSON)
function downloadFile(filename, content, type) {
  var blob = new Blob([content], { type: type || 'text/plain;charset=utf-8' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

// ---------- مۆداڵ (پەنجەرە) ----------

function openModal(title, bodyHtml) {
  document.getElementById('modalRoot').innerHTML =
    '<div class="modal-backdrop" data-action="modal-backdrop">' +
      '<div class="modal-sheet">' +
        '<div class="modal-head">' +
          '<div class="modal-title">' + esc(title) + '</div>' +
          '<button class="modal-close" type="button" data-action="close-modal">✕</button>' +
        '</div>' + bodyHtml +
      '</div>' +
    '</div>';
}

function closeModal() {
  document.getElementById('modalRoot').innerHTML = '';
  modalCallback = null;
  stopCamera();
}

// پەنجەرەی پشتڕاستکردنەوە
function confirmModal(message, onYes) {
  modalCallback = onYes;
  openModal(message,
    '<div class="row">' +
      '<button class="btn btn-danger grow" type="button" data-action="confirm-yes">' + t('yes') + '</button>' +
      '<button class="btn btn-ghost grow" type="button" data-action="close-modal">' + t('no') + '</button>' +
    '</div>');
}

// خانەیەکی فۆرم دروست دەکات
function field(label, inputHtml) {
  return '<div class="field"><label>' + esc(label) + '</label>' + inputHtml + '</div>';
}
function textInput(id, value, placeholder) {
  return '<input class="input" id="' + id + '" type="text" value="' + esc(value || '') +
    '" placeholder="' + esc(placeholder || '') + '">';
}
function moneyInput(id, value) {
  return '<input class="input money-input" id="' + id + '" type="text" inputmode="numeric" value="' +
    (value ? fmtMoney(value) : '') + '" placeholder="0">';
}
function numberInput(id, value, step) {
  return '<input class="input" id="' + id + '" type="number" inputmode="decimal" step="' +
    (step || '1') + '" value="' + esc(value == null ? '' : value) + '">';
}
function val(id) {
  var el = document.getElementById(id);
  return el ? el.value.trim() : '';
}

// ---------- ڕێندەرکردنی گشتی ----------

var TABS = [
  { id: 'home', icon: '🏠' },
  { id: 'sell', icon: '🛒' },
  { id: 'products', icon: '📦' },
  { id: 'debts', icon: '📒' },
  { id: 'manage', icon: '🧾' },
  { id: 'reports', icon: '📊' }
];

function render() {
  currentLang = state.settings.lang || 'ku';
  document.documentElement.lang = currentLang === 'ku' ? 'ckb' : currentLang;
  document.documentElement.dir = I18N[currentLang].dir;
  document.body.classList.toggle('dark', !!state.settings.dark);
  document.getElementById('shopNameLabel').textContent = state.settings.shopName || t('appName');
  document.getElementById('headerDate').textContent = fmtDay(Date.now());

  var nav = document.getElementById('bottomNav');
  var view = document.getElementById('view');

  // شاشەی بەخێرهاتن بۆ یەکەم جار
  if (!state.setupDone) {
    nav.innerHTML = '';
    view.innerHTML = welcomeHtml();
    return;
  }
  // قوفڵی PIN
  if (state.settings.pinHash && sessionStorage.getItem('dukanm_unlocked') !== '1') {
    nav.innerHTML = '';
    view.innerHTML = pinLockHtml();
    return;
  }

  nav.innerHTML = TABS.map(function (tab) {
    return '<button type="button" data-action="tab" data-tab="' + tab.id + '"' +
      (ui.tab === tab.id ? ' class="active"' : '') + '>' +
      '<span class="nav-icon">' + tab.icon + '</span>' + t(tab.id) + '</button>';
  }).join('');

  if (ui.tab === 'home') view.innerHTML = homeHtml();
  else if (ui.tab === 'sell') view.innerHTML = sellHtml();
  else if (ui.tab === 'products') view.innerHTML = productsHtml();
  else if (ui.tab === 'debts') view.innerHTML = debtsHtml();
  else if (ui.tab === 'manage') view.innerHTML = manageHtml();
  else if (ui.tab === 'reports') view.innerHTML = reportsHtml();
  else if (ui.tab === 'settings') view.innerHTML = settingsHtml();
}

function welcomeHtml() {
  return '<div class="welcome">' +
    '<div class="big-icon">🏪</div>' +
    '<h1>' + t('welcomeTitle') + '</h1>' +
    '<p class="muted">' + t('welcomeText') + '</p>' +
    '<div class="card mt" style="text-align:start">' +
      field(t('yourShopName'), textInput('welcomeShopName', '', 'دوکانم')) +
      '<button class="btn btn-amber btn-block" type="button" data-action="welcome-sample">🧺 ' + t('loadSample') + '</button>' +
      '<button class="btn btn-ghost btn-block mt" type="button" data-action="welcome-empty">' + t('startEmpty') + '</button>' +
    '</div></div>';
}

// ---------- شاشەی سەرەتا ----------

function homeHtml() {
  var today = reportForRange('today');
  var low = lowStockProducts();
  var expiring = expiringProducts();
  var usd = state.settings.usdRate > 0
    ? '<div class="stat-sub">' + t('approxUsd') + ' <span class="num">$' +
      fmtMoney(Math.round(today.salesTotal / state.settings.usdRate)) + '</span></div>'
    : '';

  var html = '<h1 class="page-title">' + t('home') + '</h1>' +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-label">🛒 ' + t('todaySales') + '</div>' +
        '<div class="stat-value">' + money(today.salesTotal) + '</div>' + usd + '</div>' +
      '<div class="stat-card"><div class="stat-label">💰 ' + t('todayProfit') + '</div>' +
        '<div class="stat-value">' + profitMoney(today.netProfit) + '</div>' +
        '<div class="stat-sub">' + t('grossProfit') + ': ' + profitMoney(today.grossProfit) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">📒 ' + t('outstandingDebt') + '</div>' +
        '<div class="stat-value">' + money(totalCustomerDebt()) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">⚠️ ' + t('lowStock') + '</div>' +
        '<div class="stat-value"><span class="num">' + low.length + '</span></div></div>' +
    '</div>';

  if (expiring.length) {
    html += '<div class="card alert-card mt"><strong>⏰ ' + t('expiringSoon') + '</strong>' +
      expiring.map(function (p) {
        var days = daysBetween(baghdadDateKey(), p.expiry);
        return '<div class="list-item"><div class="grow"><div class="title">' + esc(p.name) + '</div>' +
          '<div class="muted small">' + esc(p.expiry) + '</div></div>' +
          (days < 0
            ? '<span class="badge badge-danger">' + t('expired') + '</span>'
            : '<span class="badge">' + days + ' ' + t('today').slice(0, 0) + 'ڕۆژ</span>') +
          '</div>';
      }).join('') + '</div>';
  }

  if (low.length) {
    html += '<h2 class="section-title">⚠️ ' + t('lowStock') + '</h2><div class="card">' +
      low.map(function (p) {
        return '<div class="list-item"><div class="grow"><div class="title">' + esc(p.name) + '</div></div>' +
          '<span class="badge">' + p.stock + ' ' + unitLabel(p.unit) + '</span>' +
          '<button class="btn btn-sm" type="button" data-action="restock" data-id="' + p.id + '">' + t('restock') + '</button></div>';
      }).join('') + '</div>';
  }

  html += '<div class="row mt">' +
    '<button class="btn btn-primary grow" type="button" data-action="tab" data-tab="sell">🛒 ' + t('quickSell') + '</button>' +
    '<button class="btn btn-amber grow" type="button" data-action="product-form">➕ ' + t('addProduct') + '</button>' +
    '</div>';
  return html;
}

// ---------- شاشەی فرۆشتن ----------

function sellCategories() {
  var cats = [];
  state.products.forEach(function (p) {
    if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category);
  });
  return cats;
}

function sellHtml() {
  var html = '<h1 class="page-title">' + t('sell') + '</h1>';

  // سندووقی مێشکەکە
  html += '<div class="brain-box">' +
    '<div class="brain-title">' + t('brainTitle') + '</div>' +
    '<div class="row">' +
      '<input class="input grow" id="brainInput" type="text" placeholder="' + esc(t('brainPlaceholder')) + '">' +
      '<button class="btn btn-amber" type="button" data-action="brain-run">' + t('brainGo') + '</button>' +
    '</div>' +
    '<div class="brain-examples">' + esc(t('brainExamples')) + '</div>' +
    brainResultHtml() +
    '</div>';

  // گەڕان و بارکۆد
  html += '<div class="field-row">' +
    '<input class="input" id="sellSearch" type="search" placeholder="🔍 ' + esc(t('search')) + '" value="' + esc(ui.sellSearch) + '">' +
    '<input class="input" id="barcodeInput" type="text" inputmode="numeric" placeholder="▦ ' + esc(t('barcodePlaceholder')) + '">' +
    '</div>' +
    '<button class="btn btn-ghost btn-block" type="button" data-action="scan-camera">📷 ' + t('scanCamera') + '</button>';

  // جۆرەکان
  var cats = sellCategories();
  if (cats.length) {
    html += '<div class="chip-row mt">' +
      '<button class="chip' + (!ui.sellCategory ? ' active' : '') + '" type="button" data-action="sell-category" data-cat="">' + t('all') + '</button>' +
      cats.map(function (c) {
        return '<button class="chip' + (ui.sellCategory === c ? ' active' : '') +
          '" type="button" data-action="sell-category" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('') + '</div>';
  }

  // تۆڕی کاڵاکان — دڵخوازەکان لە پێشەوە
  var list = state.products.filter(function (p) {
    if (ui.sellCategory && p.category !== ui.sellCategory) return false;
    if (ui.sellSearch && p.name.indexOf(ui.sellSearch) === -1) return false;
    return true;
  }).sort(function (a, b) {
    return (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0);
  });

  if (!list.length) {
    html += '<div class="empty-state"><div class="big">📦</div>' + t('noProducts') + '</div>';
  } else {
    html += '<div class="product-grid">' + list.map(function (p) {
      return '<button class="product-tile' + (p.stock <= 0 ? ' out' : '') + '" type="button" data-action="add-to-cart" data-id="' + p.id + '">' +
        '<span class="p-name">' + (p.favorite ? '<span class="fav-star">★</span> ' : '') + esc(p.name) + '</span>' +
        '<span class="p-price">' + money(p.sell) + (p.unit === 'kg' ? ' / ' + t('unitKg') : '') + '</span>' +
        '<span class="p-stock">' + (p.stock <= 0 ? t('outOfStock') : p.stock + ' ' + unitLabel(p.unit)) + '</span>' +
        '</button>';
    }).join('') + '</div>';
  }

  html += cartHtml();
  html += heldCartsHtml();
  return html;
}

function brainResultHtml() {
  var r = ui.brainResult;
  if (!r) return '';
  var inner = '';
  if (r.type === 'cart') {
    inner = '<strong>' + t('brainCartReady') + ':</strong><br>' +
      r.items.map(function (i) { return '• ' + i.qty + ' × ' + esc(i.name); }).join('<br>') +
      '<br>' + (r.payment === 'debt'
        ? '📒 ' + t('debt') + (r.customerName ? ' — ' + esc(r.customerName) : '')
        : '💵 ' + t('cash'));
    if (r.unmatched.length) {
      inner += '<br>⚠️ ' + t('brainUnmatched') + ': ' + esc(r.unmatched.join('، '));
    }
    inner += '<div class="row mt">' +
      '<button class="btn btn-amber grow" type="button" data-action="brain-confirm">✅ ' + t('brainConfirm') + '</button>' +
      '<button class="btn btn-ghost grow" type="button" data-action="brain-cancel">' + t('brainCancel') + '</button></div>';
  } else if (r.type === 'debt-question') {
    inner = r.customerId
      ? (customerBalance(r.customerId) > 0
        ? '📒 ' + t('brainDebtAnswer', { name: esc(r.customerName), amount: fmtMoney(customerBalance(r.customerId)) + ' ' + t('currency') })
        : '✅ ' + t('brainNoDebt', { name: esc(r.customerName) }))
      : t('brainNotUnderstood');
  } else if (r.type === 'low-stock') {
    var low = lowStockProducts();
    inner = low.length
      ? '⚠️ ' + t('brainLowStock') + ':<br>' + low.map(function (p) {
          return '• ' + esc(p.name) + ' (' + p.stock + ' ' + unitLabel(p.unit) + ')';
        }).join('<br>')
      : t('brainNoLowStock');
  } else {
    inner = t('brainNotUnderstood');
  }
  return '<div class="brain-result">' + inner + '</div>';
}

function cartHtml() {
  if (!ui.cart.length) {
    return '<div class="card mt center muted">🛒 ' + t('cartEmpty') + '</div>';
  }
  var subtotal = cartTotal(ui.cart);
  var total = Math.max(0, subtotal - (ui.discount || 0));
  var paid = parseMoney(ui.paid);
  var change = paid - total;

  var lines = ui.cart.map(function (line) {
    var p = findProduct(line.productId);
    if (!p) return '';
    return '<div class="cart-line">' +
      '<div class="grow"><div class="title"><strong>' + esc(p.name) + '</strong></div>' +
      '<div class="muted small">' + money(p.sell) + ' / ' + unitLabel(p.unit) + '</div></div>' +
      '<div class="qty-controls">' +
        '<button class="qty-btn" type="button" data-action="cart-minus" data-id="' + p.id + '">−</button>' +
        '<input class="input qty-input" type="number" inputmode="decimal" step="' + (p.unit === 'kg' ? '0.1' : '1') +
          '" value="' + line.qty + '" data-cart-qty="' + p.id + '">' +
        '<button class="qty-btn" type="button" data-action="cart-plus" data-id="' + p.id + '">+</button>' +
      '</div>' +
      '<div class="num" style="min-width:76px;text-align:end"><strong>' + fmtMoney(line.qty * p.sell) + '</strong></div>' +
      '</div>';
  }).join('');

  var customerSelect = '';
  if (ui.payMode === 'debt') {
    customerSelect = field(t('chooseCustomer'),
      '<select class="input" id="cartCustomer">' +
      '<option value="">—</option>' +
      state.customers.map(function (c) {
        return '<option value="' + c.id + '"' + (ui.customerId === c.id ? ' selected' : '') + '>' +
          esc(c.name) + ' (' + fmtMoney(customerBalance(c.id)) + ')</option>';
      }).join('') + '</select>');
  }

  return '<div class="cart-bar"><div class="card cart-card">' +
    '<div class="row-between"><strong>🛒 ' + t('cart') + '</strong>' +
      '<button class="btn btn-sm btn-ghost" type="button" data-action="hold-cart">⏸ ' + t('holdCart') + '</button></div>' +
    lines +
    '<div class="field-row mt">' +
      field(t('discount'), '<input class="input money-input" id="cartDiscount" type="text" inputmode="numeric" value="' +
        (ui.discount ? fmtMoney(ui.discount) : '') + '" placeholder="0">') +
      field(t('paid'), '<input class="input money-input" id="cartPaid" type="text" inputmode="numeric" value="' +
        esc(ui.paid) + '" placeholder="0">') +
    '</div>' +
    '<div class="total-line"><span>' + t('subtotal') + '</span><span>' + money(subtotal) + '</span></div>' +
    '<div class="total-line grand"><span>' + t('total') + '</span><span>' + money(total) + '</span></div>' +
    (paid > 0
      ? '<div class="total-line"><span>' + (change >= 0 ? t('change') : t('remaining')) + '</span>' +
        '<span class="' + (change >= 0 ? 'positive' : 'negative') + '">' + money(Math.abs(change)) + '</span></div>'
      : '') +
    '<div class="chip-row mt">' +
      '<button class="chip' + (ui.payMode === 'cash' ? ' active' : '') + '" type="button" data-action="pay-mode" data-mode="cash">💵 ' + t('payCash') + '</button>' +
      '<button class="chip' + (ui.payMode === 'debt' ? ' active' : '') + '" type="button" data-action="pay-mode" data-mode="debt">📒 ' + t('payDebt') + '</button>' +
    '</div>' +
    customerSelect +
    '<button class="btn btn-primary btn-block" type="button" data-action="complete-sale">✅ ' + t('completeSale') + ' — ' + money(total) + '</button>' +
    '<button class="btn btn-ghost btn-block mt" type="button" data-action="clear-cart">' + t('clearCart') + '</button>' +
    '</div></div>';
}

function heldCartsHtml() {
  if (!state.heldCarts.length) return '';
  return '<h2 class="section-title">⏸ ' + t('heldCarts') + '</h2><div class="card">' +
    state.heldCarts.map(function (held) {
      var names = held.items.map(function (line) {
        var p = findProduct(line.productId);
        return line.qty + ' × ' + (p ? p.name : '?');
      }).join('، ');
      return '<div class="list-item"><div class="grow"><div class="title">' + esc(held.label) + '</div>' +
        '<div class="muted small">' + esc(names) + '</div></div>' +
        '<button class="btn btn-sm btn-primary" type="button" data-action="resume-cart" data-id="' + held.id + '">' + t('resume') + '</button>' +
        '<button class="btn btn-sm btn-ghost" type="button" data-action="discard-cart" data-id="' + held.id + '">' + t('discard') + '</button></div>';
    }).join('') + '</div>';
}

// پسوولەی فرۆشتنێک دەردەخات
function receiptHtml(sale) {
  return '<div class="receipt" id="receiptBox">' +
    '<div class="r-shop">🏪 ' + esc(state.settings.shopName) + '</div>' +
    '<div class="center small">' + fmtDate(sale.at) + '</div><hr>' +
    sale.items.map(function (i) {
      return '<div class="r-line"><span>' + esc(i.name) + ' × ' + i.qty + '</span>' +
        '<span class="num">' + fmtMoney(i.qty * i.price) + '</span></div>';
    }).join('') + '<hr>' +
    (sale.discount ? '<div class="r-line"><span>' + t('discount') + '</span><span class="num">-' + fmtMoney(sale.discount) + '</span></div>' : '') +
    '<div class="r-line"><strong>' + t('total') + '</strong><strong class="num">' + fmtMoney(sale.total) + ' ' + t('currency') + '</strong></div>' +
    '<div class="r-line"><span>' + t('paid') + '</span><span class="num">' + fmtMoney(sale.paid) + '</span></div>' +
    (sale.change ? '<div class="r-line"><span>' + t('change') + '</span><span class="num">' + fmtMoney(sale.change) + '</span></div>' : '') +
    (sale.payment === 'debt'
      ? '<div class="r-line"><span>📒 ' + t('debt') + ' — ' + esc(sale.customerName) + '</span><span class="num">' + fmtMoney(sale.debtAmount) + '</span></div>'
      : '') +
    '<hr><div class="center">' + t('thanks') + '</div></div>' +
    '<div class="row mt">' +
      '<button class="btn btn-primary grow" type="button" data-action="print-receipt">🖨 ' + t('print') + '</button>' +
      '<button class="btn btn-amber grow" type="button" data-action="share-receipt" data-id="' + sale.id + '">📤 ' + t('share') + '</button>' +
    '</div>';
}

// ---------- شاشەی کاڵاکان ----------

function productsHtml() {
  var list = state.products.filter(function (p) {
    return !ui.productSearch || p.name.indexOf(ui.productSearch) !== -1 ||
      (p.barcode && p.barcode.indexOf(ui.productSearch) !== -1);
  });
  var html = '<h1 class="page-title">' + t('products') + '</h1>' +
    '<input class="input" id="productSearch" type="search" placeholder="🔍 ' + esc(t('search')) +
      '" value="' + esc(ui.productSearch) + '">' +
    '<button class="btn btn-primary btn-block mt" type="button" data-action="product-form">➕ ' + t('addProduct') + '</button>';

  if (!list.length) return html + '<div class="empty-state"><div class="big">📦</div>' + t('noProducts') + '</div>';

  html += '<div class="card mt">' + list.map(function (p) {
    var low = p.stock <= (p.lowThreshold || 0);
    var expDays = p.expiry ? daysBetween(baghdadDateKey(), p.expiry) : null;
    return '<div class="list-item">' +
      '<div class="avatar">' + esc(p.name.slice(0, 1)) + '</div>' +
      '<div class="grow"><div class="title">' + (p.favorite ? '<span class="fav-star">★</span> ' : '') + esc(p.name) + '</div>' +
      '<div class="muted small">' + esc(p.category || '') + ' • ' + t('costPrice') + ' ' + fmtMoney(p.cost) +
        ' • ' + t('sellPrice') + ' ' + fmtMoney(p.sell) + '</div>' +
      '<div>' +
        (low ? '<span class="badge">⚠️ ' + t('lowStock') + '</span> ' : '') +
        (expDays !== null && expDays <= 7
          ? '<span class="badge ' + (expDays < 0 ? 'badge-danger' : '') + '">⏰ ' + esc(p.expiry) + '</span>'
          : '') +
      '</div></div>' +
      '<div style="text-align:end"><strong class="num">' + p.stock + '</strong> ' + unitLabel(p.unit) + '<br>' +
        '<button class="btn btn-sm" type="button" data-action="restock" data-id="' + p.id + '">➕</button> ' +
        '<button class="btn btn-sm btn-ghost" type="button" data-action="product-form" data-id="' + p.id + '">✏️</button>' +
      '</div></div>';
  }).join('') + '</div>';
  return html;
}

function productFormHtml(p) {
  p = p || { name: '', category: '', cost: '', sell: '', stock: '', unit: 'piece', barcode: '', favorite: false, lowThreshold: 5, expiry: '' };
  return '<form id="productForm" data-id="' + (p.id || '') + '">' +
    field(t('productName') + ' *', textInput('pfName', p.name)) +
    '<div class="field-row">' +
      field(t('category'), textInput('pfCategory', p.category)) +
      field(t('unit'), '<select class="input" id="pfUnit">' +
        ['piece', 'box', 'kg'].map(function (u) {
          return '<option value="' + u + '"' + (p.unit === u ? ' selected' : '') + '>' + unitLabel(u) + '</option>';
        }).join('') + '</select>') +
    '</div>' +
    '<div class="field-row">' +
      field(t('costPrice'), moneyInput('pfCost', p.cost)) +
      field(t('sellPrice'), moneyInput('pfSell', p.sell)) +
    '</div>' +
    '<div class="field-row">' +
      field(t('stock'), numberInput('pfStock', p.stock, '0.1')) +
      field(t('lowThreshold'), numberInput('pfLow', p.lowThreshold, '0.1')) +
    '</div>' +
    '<div class="field-row">' +
      field(t('barcode'), textInput('pfBarcode', p.barcode)) +
      field(t('expiryDate'), '<input class="input" id="pfExpiry" type="date" value="' + esc(p.expiry || '') + '">') +
    '</div>' +
    '<div class="switch-row"><span>★ ' + t('favorite') + '</span>' +
      '<label class="switch"><input type="checkbox" id="pfFavorite"' + (p.favorite ? ' checked' : '') +
      '><span class="track"></span></label></div>' +
    '<button class="btn btn-primary btn-block mt" type="submit">💾 ' + t('save') + '</button>' +
    (p.id ? '<button class="btn btn-danger btn-block mt" type="button" data-action="product-delete" data-id="' + p.id + '">🗑 ' + t('delete') + '</button>' : '') +
    '</form>';
}

// ---------- شاشەی قەرزەکان ----------

function debtsHtml() {
  var today = baghdadDateKey();
  var list = state.customers.slice().sort(function (a, b) {
    return customerBalance(b.id) - customerBalance(a.id);
  });
  var html = '<h1 class="page-title">' + t('debts') + '</h1>' +
    '<div class="stat-card"><div class="stat-label">📒 ' + t('outstandingDebt') + '</div>' +
    '<div class="stat-value">' + money(totalCustomerDebt()) + '</div></div>' +
    '<button class="btn btn-primary btn-block mt" type="button" data-action="customer-form">➕ ' + t('addCustomer') + '</button>';

  if (!list.length) return html + '<div class="empty-state"><div class="big">👥</div>' + t('noCustomers') + '</div>';

  html += '<div class="card mt">' + list.map(function (c) {
    var balance = customerBalance(c.id);
    var overdue = balance > 0 && c.dueDate && c.dueDate < today;
    return '<div class="list-item">' +
      '<div class="avatar">' + esc(c.name.slice(0, 1)) + '</div>' +
      '<div class="grow"><div class="title">' + esc(c.name) + '</div>' +
      '<div class="muted small">' + esc(c.phone || '') +
        (c.dueDate ? ' • ' + t('dueDate') + ': ' + esc(c.dueDate) : '') + '</div>' +
      (overdue ? '<span class="badge badge-danger">⏰ ' + t('overdue') + '</span>' : '') +
      '</div>' +
      '<div style="text-align:end">' +
        (balance > 0 ? '<strong class="negative">' + money(balance) + '</strong>' : '<span class="badge badge-ok">' + t('noDebt') + '</span>') +
        '<br><button class="btn btn-sm mt" type="button" data-action="customer-history" data-id="' + c.id + '">' + t('history') + '</button>' +
      '</div></div>';
  }).join('') + '</div>';
  return html;
}

function customerFormHtml(c) {
  c = c || { name: '', phone: '', creditLimit: '', dueDate: '' };
  return '<form id="customerForm" data-id="' + (c.id || '') + '">' +
    field(t('customerName') + ' *', textInput('cfName', c.name)) +
    field(t('phone'), '<input class="input" id="cfPhone" type="tel" inputmode="tel" value="' + esc(c.phone || '') + '" placeholder="0750…">') +
    '<div class="field-row">' +
      field(t('creditLimit'), moneyInput('cfLimit', c.creditLimit)) +
      field(t('dueDate'), '<input class="input" id="cfDue" type="date" value="' + esc(c.dueDate || '') + '">') +
    '</div>' +
    '<button class="btn btn-primary btn-block" type="submit">💾 ' + t('save') + '</button></form>';
}

function entryLabel(type) {
  if (type === 'debt-sale') return t('debtSaleEntry');
  if (type === 'repayment') return t('repaymentEntry');
  if (type === 'return') return t('returnEntry');
  return t('manualDebtEntry');
}

function customerHistoryHtml(c) {
  var balance = customerBalance(c.id);
  var entries = state.debtEntries
    .filter(function (e) { return e.customerId === c.id; })
    .sort(function (a, b) { return b.at - a.at; });
  var whatsapp = c.phone
    ? '<a class="btn btn-amber btn-block mt" target="_blank" rel="noopener" href="https://wa.me/' +
      normalizePhone(c.phone) + '?text=' + encodeURIComponent(
        'سڵاو ' + c.name + '، لە ' + state.settings.shopName + ' ـەوە بیرت دەخەینەوە کە قەرزەکەت ' +
        fmtMoney(balance) + ' دینارە. سوپاس 🌹') + '">💬 ' + t('whatsappReminder') + '</a>'
    : '';
  return '<div class="stat-card"><div class="stat-label">' + t('balance') + '</div>' +
    '<div class="stat-value">' + money(balance) + '</div></div>' +
    '<div class="row mt">' +
      '<button class="btn btn-primary grow" type="button" data-action="repay-form" data-id="' + c.id + '">💵 ' + t('repay') + '</button>' +
      '<button class="btn grow" type="button" data-action="manual-debt-form" data-id="' + c.id + '">➕ ' + t('addDebt') + '</button>' +
      '<button class="btn btn-ghost" type="button" data-action="customer-form" data-id="' + c.id + '">✏️</button>' +
    '</div>' + whatsapp +
    '<h2 class="section-title">' + t('history') + '</h2><div class="card">' +
    (entries.length ? entries.map(function (e) {
      return '<div class="list-item"><div class="grow"><div class="title">' + entryLabel(e.type) + '</div>' +
        '<div class="muted small">' + fmtDate(e.at) + (e.note ? ' • ' + esc(e.note) : '') + '</div></div>' +
        '<strong class="' + (e.amount > 0 ? 'negative' : 'positive') + '">' +
        (e.amount > 0 ? '+' : '') + fmtMoney(e.amount) + '</strong></div>';
    }).join('') : '<div class="empty-state">' + t('noDebt') + '</div>') +
    '</div>';
}

// ---------- شاشەی بەڕێوەبردن ----------

function manageHtml() {
  var html = '<h1 class="page-title">' + t('manage') + '</h1>';

  // سندوقی ڕۆژ
  html += '<h2 class="section-title">💵 ' + t('drawer') + '</h2><div class="card">';
  if (state.drawer) {
    var calc = drawerExpected();
    html += '<div class="total-line"><span>' + t('startingCash') + '</span><span>' + money(calc.starting) + '</span></div>' +
      '<div class="total-line"><span>➕ ' + t('cash') + '</span><span class="positive">' + money(calc.cashIn) + '</span></div>' +
      '<div class="total-line"><span>➖ ' + t('expenses') + '</span><span class="negative">' + money(calc.cashOut) + '</span></div>' +
      '<div class="total-line grand"><span>' + t('expectedCash') + '</span><span>' + money(calc.expected) + '</span></div>' +
      '<button class="btn btn-amber btn-block mt" type="button" data-action="drawer-close-form">🔒 ' + t('closeDrawer') + '</button>';
  } else {
    html += '<button class="btn btn-primary btn-block" type="button" data-action="drawer-open-form">🔓 ' + t('openDrawer') + '</button>';
  }
  if (state.drawerDays.length) {
    var last = state.drawerDays[state.drawerDays.length - 1];
    html += '<div class="muted small mt">' + fmtDay(last.closedAt) + ' • ' + t('difference') + ': ' +
      '<strong class="' + (last.difference >= 0 ? 'positive' : 'negative') + '">' + fmtMoney(last.difference) + '</strong></div>';
  }
  html += '</div>';

  // دابینکەرەکان
  html += '<h2 class="section-title">🚚 ' + t('suppliers') + '</h2>' +
    '<button class="btn btn-primary btn-block" type="button" data-action="supplier-form">➕ ' + t('addSupplier') + '</button>';
  if (state.suppliers.length) {
    html += '<div class="card mt">' + state.suppliers.map(function (s) {
      var balance = supplierBalance(s.id);
      return '<div class="list-item"><div class="avatar">🚚</div>' +
        '<div class="grow"><div class="title">' + esc(s.name) + '</div>' +
        '<div class="muted small">' + t('owedToSupplier') + ': ' + money(balance) + '</div></div>' +
        '<div style="text-align:end">' +
          '<button class="btn btn-sm btn-primary" type="button" data-action="purchase-form" data-id="' + s.id + '">' + t('newPurchase') + '</button><br>' +
          '<button class="btn btn-sm mt" type="button" data-action="pay-supplier-form" data-id="' + s.id + '">' + t('paySupplier') + '</button>' +
        '</div></div>';
    }).join('') + '</div>';
  }

  // خەرجییەکان
  var recentExpenses = state.expenses.slice().sort(function (a, b) { return b.at - a.at; }).slice(0, 8);
  html += '<h2 class="section-title">🧾 ' + t('expenses') + '</h2>' +
    '<button class="btn btn-primary btn-block" type="button" data-action="expense-form">➕ ' + t('addExpense') + '</button>';
  if (recentExpenses.length) {
    html += '<div class="card mt">' + recentExpenses.map(function (e) {
      return '<div class="list-item"><div class="grow"><div class="title">' + expenseLabel(e.category) + '</div>' +
        '<div class="muted small">' + fmtDate(e.at) + (e.note ? ' • ' + esc(e.note) : '') + '</div></div>' +
        '<strong class="negative">' + fmtMoney(e.amount) + '</strong>' +
        '<button class="btn btn-sm btn-ghost" type="button" data-action="expense-delete" data-id="' + e.id + '">🗑</button></div>';
    }).join('') + '</div>';
  }

  // لیستی کڕینی خۆکار
  var list = shoppingList();
  html += '<h2 class="section-title">🛍 ' + t('shoppingList') + '</h2><div class="card">';
  if (list.length) {
    html += list.map(function (item) {
      return '<div class="list-item"><div class="grow"><div class="title">' + esc(item.name) + '</div>' +
        '<div class="muted small">' + t('stock') + ': ' + item.stock + ' ' + unitLabel(item.unit) + '</div></div>' +
        '<span class="badge">+ ' + item.need + ' ' + unitLabel(item.unit) + '</span></div>';
    }).join('') +
    '<div class="row mt">' +
      '<button class="btn btn-amber grow" type="button" data-action="shopping-whatsapp">💬 ' + t('sendWhatsapp') + '</button>' +
      '<button class="btn grow" type="button" data-action="shopping-copy">📋 ' + t('copy') + '</button>' +
    '</div>';
  } else {
    html += '<div class="empty-state">✅ ' + t('brainNoLowStock') + '</div>';
  }
  html += '</div>';
  return html;
}

function expenseLabel(category) {
  var map = { rent: 'expRent', electricity: 'expElectricity', salary: 'expSalary', transport: 'expTransport', other: 'expOther' };
  return t(map[category] || 'expOther');
}

function shoppingListText() {
  return '🛍 ' + t('shoppingList') + ' — ' + state.settings.shopName + '\n' +
    shoppingList().map(function (item) {
      return '• ' + item.name + ': ' + item.need + ' ' + unitLabel(item.unit);
    }).join('\n');
}

function purchaseFormHtml(supplierId) {
  var supplier = findSupplier(supplierId);
  var lines = ui.purchaseLines;
  var total = lines.reduce(function (sum, l) { return sum + l.qty * l.cost; }, 0);
  return '<form id="purchaseForm" data-id="' + supplierId + '">' +
    '<p class="muted">' + esc(supplier ? supplier.name : '') + '</p>' +
    field(t('products'), '<select class="input" id="puProduct">' +
      state.products.map(function (p) {
        return '<option value="' + p.id + '">' + esc(p.name) + ' (' + p.stock + ' ' + unitLabel(p.unit) + ')</option>';
      }).join('') + '</select>') +
    '<div class="field-row">' +
      field(t('qty'), numberInput('puQty', 1, '0.1')) +
      field(t('costPrice'), moneyInput('puCost', '')) +
    '</div>' +
    '<button class="btn btn-block" type="button" data-action="purchase-add-line">➕ ' + t('add') + '</button>' +
    (lines.length
      ? '<div class="card mt">' + lines.map(function (l, i) {
          var p = findProduct(l.productId);
          return '<div class="list-item"><div class="grow"><div class="title">' + esc(p ? p.name : '?') + '</div>' +
            '<div class="muted small">' + l.qty + ' × ' + fmtMoney(l.cost) + '</div></div>' +
            '<strong class="num">' + fmtMoney(l.qty * l.cost) + '</strong>' +
            '<button class="btn btn-sm btn-ghost" type="button" data-action="purchase-remove-line" data-index="' + i + '">✕</button></div>';
        }).join('') +
        '<div class="total-line grand"><span>' + t('total') + '</span><span>' + money(total) + '</span></div></div>'
      : '') +
    field(t('purchasePaid'), moneyInput('puPaid', '')) +
    '<button class="btn btn-primary btn-block" type="submit">💾 ' + t('save') + '</button></form>';
}

// ---------- شاشەی ڕاپۆرت ----------

function reportsHtml() {
  var report = reportForRange(ui.reportRange);
  var inventory = inventoryValue();
  var days = last7DaysSales();
  var maxDay = Math.max.apply(null, days.map(function (d) { return d.total; }).concat([1]));

  var html = '<h1 class="page-title">' + t('reports') + '</h1>' +
    '<div class="chip-row">' +
      ['today', 'week', 'month'].map(function (range) {
        var label = range === 'today' ? t('today') : range === 'week' ? t('thisWeek') : t('thisMonth');
        return '<button class="chip' + (ui.reportRange === range ? ' active' : '') +
          '" type="button" data-action="report-range" data-range="' + range + '">' + label + '</button>';
      }).join('') + '</div>' +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-label">🛒 ' + t('todaySales').replace(t('today'), '').trim() + '</div>' +
        '<div class="stat-value">' + money(report.salesTotal) + '</div>' +
        '<div class="stat-sub">' + report.salesCount + ' ' + t('salesCount') + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">💰 ' + t('netProfit') + '</div>' +
        '<div class="stat-value">' + profitMoney(report.netProfit) + '</div>' +
        '<div class="stat-sub">' + t('grossProfit') + ': ' + profitMoney(report.grossProfit) +
        ' • ' + t('expenses') + ': ' + money(report.expensesTotal) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">💵 ' + t('cashSales') + '</div>' +
        '<div class="stat-value">' + money(report.cashTotal) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">📒 ' + t('debtSales') + '</div>' +
        '<div class="stat-value">' + money(report.debtTotal) + '</div></div>' +
    '</div>';

  // چارتی ٧ ڕۆژ
  html += '<h2 class="section-title">📊 ' + t('last7days') + '</h2><div class="card"><div class="chart">' +
    days.map(function (d) {
      var height = Math.max(3, Math.round(d.total / maxDay * 88));
      return '<div class="chart-col">' +
        '<div class="chart-value num">' + (d.total ? fmtMoney(d.total) : '') + '</div>' +
        '<div class="chart-bar" style="height:' + height + 'px' + (d.isToday ? ';background:var(--teal)' : '') + '"></div>' +
        '<div class="chart-label">' + d.key.slice(5) + '</div></div>';
    }).join('') + '</div></div>';

  if (report.topProducts.length) {
    html += '<h2 class="section-title">🏆 ' + t('topProducts') + '</h2><div class="card">' +
      report.topProducts.map(function (p, i) {
        return '<div class="list-item"><div class="avatar">' + (i + 1) + '</div>' +
          '<div class="grow"><div class="title">' + esc(p.name) + '</div>' +
          '<div class="muted small">' + p.qty + ' ×</div></div>' +
          '<strong>' + money(p.amount) + '</strong></div>';
      }).join('') + '</div>';
  }

  html += '<h2 class="section-title">📦 ' + t('inventoryValue') + '</h2><div class="card">' +
    '<div class="total-line"><span>' + t('inventoryCost') + '</span><span>' + money(inventory.cost) + '</span></div>' +
    '<div class="total-line"><span>' + t('inventorySell') + '</span><span>' + money(inventory.sell) + '</span></div></div>';

  // مێژووی فرۆشتنەکان
  var sales = state.sales.slice().sort(function (a, b) { return b.at - a.at; }).slice(0, 30);
  html += '<h2 class="section-title">🧾 ' + t('salesHistory') + '</h2>';
  if (!sales.length) {
    html += '<div class="empty-state"><div class="big">🧾</div>' + t('noSales') + '</div>';
  } else {
    html += '<div class="card">' + sales.map(function (sale) {
      return '<div class="list-item"><div class="grow">' +
        '<div class="title">' + money(sale.total) + ' ' +
          (sale.payment === 'debt'
            ? '<span class="badge">📒 ' + esc(sale.customerName) + '</span>'
            : '<span class="badge badge-ok">💵 ' + t('cash') + '</span>') + '</div>' +
        '<div class="muted small">' + fmtDate(sale.at) + ' • ' +
          sale.items.map(function (i) { return i.qty + '×' + esc(i.name); }).join('، ') + '</div></div>' +
        '<button class="btn btn-sm" type="button" data-action="sale-view" data-id="' + sale.id + '">' + t('viewItems') + '</button>' +
        '</div>';
    }).join('') + '</div>';
  }
  return html;
}

function saleDetailHtml(sale) {
  return receiptHtml(sale) +
    '<div class="row mt">' +
      '<button class="btn grow" type="button" data-action="return-form" data-id="' + sale.id + '">↩️ ' + t('returnItems') + '</button>' +
      '<button class="btn btn-danger grow" type="button" data-action="sale-delete" data-id="' + sale.id + '">🗑 ' + t('deleteSale') + '</button>' +
    '</div>';
}

function returnFormHtml(sale) {
  return '<form id="returnForm" data-id="' + sale.id + '">' +
    sale.items.map(function (item) {
      return '<div class="list-item"><div class="grow"><div class="title">' + esc(item.name) + '</div>' +
        '<div class="muted small">' + item.qty + ' × ' + fmtMoney(item.price) + '</div></div>' +
        '<input class="input qty-input" type="number" inputmode="decimal" step="0.1" min="0" max="' + item.qty +
          '" value="0" data-return-qty="' + item.productId + '"></div>';
    }).join('') +
    '<button class="btn btn-primary btn-block mt" type="submit">↩️ ' + t('returnItems') + '</button></form>';
}

// ---------- شاشەی ڕێکخستنەکان ----------

function settingsHtml() {
  var s = state.settings;
  return '<h1 class="page-title">' + t('settings') + '</h1>' +
    '<div class="card">' +
      field(t('shopName'), '<input class="input" id="setShopName" type="text" value="' + esc(s.shopName) + '">') +
      field(t('usdRate'), moneyInput('setUsdRate', s.usdRate)) +
      field(t('language'), '<select class="input" id="setLang">' +
        Object.keys(I18N).map(function (code) {
          return '<option value="' + code + '"' + (s.lang === code ? ' selected' : '') + '>' + I18N[code].langName + '</option>';
        }).join('') + '</select>') +
      '<div class="switch-row"><span>🌙 ' + t('darkMode') + '</span>' +
        '<label class="switch"><input type="checkbox" id="setDark"' + (s.dark ? ' checked' : '') + '><span class="track"></span></label></div>' +
      '<div class="switch-row"><span>🙈 ' + t('hideProfit') + '</span>' +
        '<label class="switch"><input type="checkbox" id="setHideProfit"' + (s.hideProfit ? ' checked' : '') + '><span class="track"></span></label></div>' +
      '<div class="switch-row"><span>🔐 ' + t('pinLock') + '</span>' +
        (s.pinHash
          ? '<span><button class="btn btn-sm" type="button" data-action="pin-set-form">' + t('changePin') + '</button> ' +
            '<button class="btn btn-sm btn-ghost" type="button" data-action="pin-remove">' + t('removePin') + '</button></span>'
          : '<button class="btn btn-sm btn-primary" type="button" data-action="pin-set-form">' + t('setPin') + '</button>') +
      '</div>' +
    '</div>' +
    '<div class="card">' +
      '<strong>📊 ' + t('exportCsv') + '</strong>' +
      '<div class="chip-row mt">' +
        '<button class="chip" type="button" data-action="csv" data-kind="sales">' + t('salesHistory') + '</button>' +
        '<button class="chip" type="button" data-action="csv" data-kind="products">' + t('products') + '</button>' +
        '<button class="chip" type="button" data-action="csv" data-kind="debts">' + t('debts') + '</button>' +
        '<button class="chip" type="button" data-action="csv" data-kind="expenses">' + t('expenses') + '</button>' +
      '</div>' +
      '<button class="btn btn-block" type="button" data-action="json-export">💾 ' + t('exportJson') + '</button>' +
      '<button class="btn btn-block mt" type="button" data-action="json-import">📂 ' + t('importJson') + '</button>' +
      '<input type="file" id="jsonFile" accept=".json,application/json" hidden>' +
    '</div>' +
    '<button class="btn btn-danger btn-block" type="button" data-action="reset-data">🗑 ' + t('resetData') + '</button>' +
    '<p class="muted small center mt">دوکانم — Dukanm POS • Rebin Coder</p>';
}

// ---------- قوفڵی PIN ----------

var pinEntry = '';
function pinLockHtml() {
  var dots = '';
  for (var i = 0; i < 4; i++) {
    dots += '<div class="pin-dot' + (pinEntry.length > i ? ' filled' : '') + '"></div>';
  }
  var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
  return '<div class="welcome"><div class="big-icon">🔐</div>' +
    '<h1>' + esc(state.settings.shopName) + '</h1>' +
    '<p class="muted">' + t('enterPin') + '</p>' +
    '<div class="pin-dots">' + dots + '</div>' +
    '<div class="pin-pad">' + keys.map(function (k) {
      return k === ''
        ? '<span></span>'
        : '<button class="pin-key" type="button" data-action="pin-key" data-key="' + k + '">' + k + '</button>';
    }).join('') + '</div></div>';
}

// PIN بە SHA-256 هاش دەکرێت؛ ئەگەر وێبگەڕەکە پشتگیری نەکرد، هاشێکی سادە بەکاردێت
function hashPin(pin) {
  if (window.crypto && crypto.subtle && crypto.subtle.digest) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('dukanm:' + pin))
      .then(function (buffer) {
        return Array.from(new Uint8Array(buffer)).map(function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('');
      });
  }
  var hash = 0;
  var text = 'dukanm:' + pin;
  for (var i = 0; i < text.length; i++) hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
  return Promise.resolve('simple:' + hash);
}

// ---------- CSV ----------

function csvCell(value) {
  var text = String(value == null ? '' : value);
  return '"' + text.replace(/"/g, '""') + '"';
}
function makeCsv(rows) {
  // BOM دادەنرێت تا Excel دەقی کوردییەکە بە دروستی نیشان بدات
  return '\uFEFF' + rows.map(function (row) { return row.map(csvCell).join(','); }).join('\r\n');
}
function exportCsv(kind) {
  var rows;
  if (kind === 'sales') {
    rows = [[t('date'), t('total'), t('cash') + '/' + t('debt'), t('customerName'), t('items')]];
    state.sales.forEach(function (s) {
      rows.push([fmtDate(s.at), s.total, s.payment, s.customerName,
        s.items.map(function (i) { return i.qty + 'x' + i.name; }).join(' + ')]);
    });
  } else if (kind === 'products') {
    rows = [[t('productName'), t('category'), t('costPrice'), t('sellPrice'), t('stock'), t('unit'), t('barcode')]];
    state.products.forEach(function (p) {
      rows.push([p.name, p.category, p.cost, p.sell, p.stock, p.unit, p.barcode]);
    });
  } else if (kind === 'debts') {
    rows = [[t('customerName'), t('phone'), t('balance'), t('creditLimit'), t('dueDate')]];
    state.customers.forEach(function (c) {
      rows.push([c.name, c.phone, customerBalance(c.id), c.creditLimit, c.dueDate]);
    });
  } else {
    rows = [[t('date'), t('expenses'), t('expenseAmount'), t('note')]];
    state.expenses.forEach(function (e) {
      rows.push([fmtDate(e.at), expenseLabel(e.category), e.amount, e.note]);
    });
  }
  downloadFile('dukanm-' + kind + '.csv', makeCsv(rows), 'text/csv;charset=utf-8');
}

// ---------- کامێرای بارکۆد ----------

var cameraStream = null;
var cameraTimer = null;
function stopCamera() {
  if (cameraTimer) { clearInterval(cameraTimer); cameraTimer = null; }
  if (cameraStream) {
    cameraStream.getTracks().forEach(function (track) { track.stop(); });
    cameraStream = null;
  }
}
function scanWithCamera() {
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    toast(t('cameraNotSupported'));
    return;
  }
  openModal(t('scanCamera'),
    '<video id="cameraVideo" autoplay playsinline style="width:100%;border-radius:12px"></video>' +
    '<p class="muted center">' + t('barcode') + '…</p>');
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
    .then(function (stream) {
      cameraStream = stream;
      var video = document.getElementById('cameraVideo');
      if (!video) { stopCamera(); return; }
      video.srcObject = stream;
      var detector = new BarcodeDetector();
      cameraTimer = setInterval(function () {
        detector.detect(video).then(function (codes) {
          if (codes.length) {
            closeModal();
            addByBarcode(codes[0].rawValue);
          }
        }).catch(function () { /* هێشتا بارکۆد نەبینراوە */ });
      }, 400);
    })
    .catch(function () {
      closeModal();
      toast(t('cameraNotSupported'));
    });
}

function addByBarcode(code) {
  var product = state.products.filter(function (p) { return p.barcode && p.barcode === String(code).trim(); })[0];
  if (!product) { toast(t('barcodeNotFound')); return; }
  addToCart(product.id, 1);
}

// ---------- سەبەتە ----------

function addToCart(productId, qty) {
  var line = ui.cart.filter(function (l) { return l.productId === productId; })[0];
  if (line) line.qty += qty;
  else ui.cart.push({ productId: productId, qty: qty });
  render();
}

function resetCart() {
  ui.cart = [];
  ui.discount = 0;
  ui.paid = '';
  ui.payMode = 'cash';
  ui.customerId = '';
  ui.brainResult = null;
}

function doCompleteSale() {
  var customer = ui.customerId ? findCustomer(ui.customerId) : null;
  var total = Math.max(0, cartTotal(ui.cart) - (ui.discount || 0));
  var paid = parseMoney(ui.paid);

  function finish() {
    try {
      var sale = completeSale(ui.cart, {
        discount: ui.discount,
        paid: paid,
        payment: ui.payMode,
        customerId: ui.customerId
      });
      resetCart();
      render();
      toast(t('saleDone'));
      openModal(t('receipt'), receiptHtml(sale));
    } catch (err) {
      if (err && err.code === 'oversell') toast(t('oversell', { name: err.name, stock: err.stock }));
      else if (err && err.code === 'no-customer') toast(t('chooseCustomer'));
      else toast(t('brainNotUnderstood'));
    }
  }

  // ئاگاداری سنووری قەرز
  if (ui.payMode === 'debt' && customer && customer.creditLimit > 0 &&
      customerBalance(customer.id) + Math.max(0, total - paid) > customer.creditLimit) {
    confirmModal(t('creditLimitWarn', { name: customer.name, limit: fmtMoney(customer.creditLimit) }), finish);
    return;
  }
  finish();
}

// ڕێندەر دەکاتەوە بەبێ لەدەستدانی شوێنی نووسینەکە
function renderKeepFocus(id) {
  var el = document.getElementById(id);
  var start = el ? el.selectionStart : null;
  render();
  var next = document.getElementById(id);
  if (next) {
    next.focus();
    if (start !== null && next.setSelectionRange) {
      try { next.setSelectionRange(start, start); } catch (e) { /* ژمارە خانەکان */ }
    }
  }
}

// ---------- کردارەکان (کرتەکان) ----------

document.addEventListener('click', function (event) {
  var target = event.target.closest('[data-action]');
  if (!target) return;
  var action = target.getAttribute('data-action');
  var id = target.getAttribute('data-id');

  if (action === 'tab') { ui.tab = target.getAttribute('data-tab'); render(); window.scrollTo(0, 0); }
  else if (action === 'close-modal') closeModal();
  else if (action === 'modal-backdrop' && event.target === target) closeModal();
  else if (action === 'confirm-yes') { var cb = modalCallback; closeModal(); if (cb) cb(); }

  else if (action === 'welcome-sample' || action === 'welcome-empty') {
    var shopName = val('welcomeShopName');
    state = action === 'welcome-sample' ? sampleState(shopName) : emptyState();
    state.setupDone = true;
    if (shopName) state.settings.shopName = shopName;
    saveState();
    ui.tab = 'home';
    render();
  }

  // مێشکەکە
  else if (action === 'brain-run') {
    ui.brainResult = parseCommand(val('brainInput'), state.products, state.customers);
    render();
  }
  else if (action === 'brain-confirm') {
    var r = ui.brainResult;
    if (r) {
      r.items.forEach(function (item) {
        var line = ui.cart.filter(function (l) { return l.productId === item.productId; })[0];
        if (line) line.qty += item.qty;
        else ui.cart.push({ productId: item.productId, qty: item.qty });
      });
      ui.payMode = r.payment;
      ui.customerId = r.customerId || '';
    }
    ui.brainResult = null;
    render();
  }
  else if (action === 'brain-cancel') { ui.brainResult = null; render(); }

  // فرۆشتن
  else if (action === 'sell-category') { ui.sellCategory = target.getAttribute('data-cat'); render(); }
  else if (action === 'add-to-cart') addToCart(id, 1);
  else if (action === 'scan-camera') scanWithCamera();
  else if (action === 'cart-plus' || action === 'cart-minus') {
    var line2 = ui.cart.filter(function (l) { return l.productId === id; })[0];
    var product = findProduct(id);
    if (line2 && product) {
      var step = product.unit === 'kg' ? 0.5 : 1;
      line2.qty = Math.round((line2.qty + (action === 'cart-plus' ? step : -step)) * 10) / 10;
      if (line2.qty <= 0) ui.cart = ui.cart.filter(function (l) { return l.productId !== id; });
    }
    render();
  }
  else if (action === 'pay-mode') { ui.payMode = target.getAttribute('data-mode'); render(); }
  else if (action === 'complete-sale') doCompleteSale();
  else if (action === 'clear-cart') { resetCart(); render(); }
  else if (action === 'hold-cart') {
    if (ui.cart.length) {
      state.heldCarts.push({
        id: uid(),
        label: t('cart') + ' ' + fmtDate(Date.now()),
        items: ui.cart.slice()
      });
      saveState();
      resetCart();
      render();
    }
  }
  else if (action === 'resume-cart') {
    var held = state.heldCarts.filter(function (h) { return h.id === id; })[0];
    if (held) {
      ui.cart = held.items.slice();
      state.heldCarts = state.heldCarts.filter(function (h) { return h.id !== id; });
      saveState();
      render();
    }
  }
  else if (action === 'discard-cart') {
    state.heldCarts = state.heldCarts.filter(function (h) { return h.id !== id; });
    saveState();
    render();
  }
  else if (action === 'print-receipt') window.print();
  else if (action === 'share-receipt') {
    var sale = state.sales.filter(function (s) { return s.id === id; })[0];
    if (sale) {
      var text = '🏪 ' + state.settings.shopName + '\n' +
        sale.items.map(function (i) { return i.name + ' × ' + i.qty + ' = ' + fmtMoney(i.qty * i.price); }).join('\n') +
        '\n' + t('total') + ': ' + fmtMoney(sale.total) + ' ' + t('currency');
      if (navigator.share) navigator.share({ title: t('receipt'), text: text }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast(t('copied')); });
    }
  }

  // کاڵاکان
  else if (action === 'product-form') {
    openModal(id ? t('edit') : t('addProduct'), productFormHtml(id ? findProduct(id) : null));
  }
  else if (action === 'product-delete') {
    confirmModal(t('confirmDelete'), function () {
      state.products = state.products.filter(function (p) { return p.id !== id; });
      saveState();
      render();
      toast(t('deleted'));
    });
  }
  else if (action === 'restock') {
    var rp = findProduct(id);
    openModal(t('restock') + ' — ' + (rp ? rp.name : ''),
      '<form id="restockForm" data-id="' + id + '">' +
      field(t('restockQty'), numberInput('restockQty', '', '0.1')) +
      '<button class="btn btn-primary btn-block" type="submit">💾 ' + t('save') + '</button></form>');
  }

  // کڕیار و قەرز
  else if (action === 'customer-form') {
    openModal(id ? t('edit') : t('addCustomer'), customerFormHtml(id ? findCustomer(id) : null));
  }
  else if (action === 'customer-history') {
    var cust = findCustomer(id);
    if (cust) openModal(cust.name, customerHistoryHtml(cust));
  }
  else if (action === 'repay-form' || action === 'manual-debt-form') {
    var isRepay = action === 'repay-form';
    openModal(isRepay ? t('repay') : t('addDebt'),
      '<form id="debtForm" data-id="' + id + '" data-mode="' + (isRepay ? 'repay' : 'add') + '">' +
      field(isRepay ? t('repayAmount') : t('debtAmount'), moneyInput('debtAmount', '')) +
      field(t('note'), textInput('debtNote', '')) +
      '<button class="btn btn-primary btn-block" type="submit">💾 ' + t('save') + '</button></form>');
  }

  // بەڕێوەبردن
  else if (action === 'supplier-form') {
    openModal(t('addSupplier'),
      '<form id="supplierForm">' +
      field(t('supplierName') + ' *', textInput('sfName', '')) +
      field(t('phone'), '<input class="input" id="sfPhone" type="tel" inputmode="tel">') +
      '<button class="btn btn-primary btn-block" type="submit">💾 ' + t('save') + '</button></form>');
  }
  else if (action === 'purchase-form') {
    ui.purchaseLines = [];
    openModal(t('newPurchase'), purchaseFormHtml(id));
  }
  else if (action === 'purchase-add-line') {
    var productId = val('puProduct');
    var qty = parseFloat(val('puQty')) || 0;
    var cost = parseMoney(val('puCost'));
    if (productId && qty > 0) {
      ui.purchaseLines.push({ productId: productId, qty: qty, cost: cost });
      var form = document.getElementById('purchaseForm');
      openModal(t('newPurchase'), purchaseFormHtml(form.getAttribute('data-id')));
    }
  }
  else if (action === 'purchase-remove-line') {
    ui.purchaseLines.splice(+target.getAttribute('data-index'), 1);
    var form2 = document.getElementById('purchaseForm');
    openModal(t('newPurchase'), purchaseFormHtml(form2.getAttribute('data-id')));
  }
  else if (action === 'pay-supplier-form') {
    openModal(t('paySupplier'),
      '<form id="paySupplierForm" data-id="' + id + '">' +
      field(t('paid'), moneyInput('psAmount', '')) +
      '<button class="btn btn-primary btn-block" type="submit">💾 ' + t('save') + '</button></form>');
  }
  else if (action === 'expense-form') {
    openModal(t('addExpense'),
      '<form id="expenseForm">' +
      field(t('category'), '<select class="input" id="exCategory">' +
        ['rent', 'electricity', 'salary', 'transport', 'other'].map(function (c) {
          return '<option value="' + c + '">' + expenseLabel(c) + '</option>';
        }).join('') + '</select>') +
      field(t('expenseAmount'), moneyInput('exAmount', '')) +
      field(t('note'), textInput('exNote', '')) +
      '<button class="btn btn-primary btn-block" type="submit">💾 ' + t('save') + '</button></form>');
  }
  else if (action === 'expense-delete') {
    state.expenses = state.expenses.filter(function (e) { return e.id !== id; });
    saveState();
    render();
  }
  else if (action === 'drawer-open-form') {
    openModal(t('openDrawer'),
      '<form id="drawerOpenForm">' + field(t('startingCash'), moneyInput('drawerStart', '')) +
      '<button class="btn btn-primary btn-block" type="submit">🔓 ' + t('openDrawer') + '</button></form>');
  }
  else if (action === 'drawer-close-form') {
    var calc = drawerExpected();
    openModal(t('closeDrawer'),
      '<div class="total-line grand"><span>' + t('expectedCash') + '</span><span>' + money(calc.expected) + '</span></div>' +
      '<form id="drawerCloseForm" class="mt">' + field(t('countedCash'), moneyInput('drawerCounted', '')) +
      '<button class="btn btn-amber btn-block" type="submit">🔒 ' + t('closeDrawer') + '</button></form>');
  }
  else if (action === 'shopping-whatsapp') {
    window.open('https://wa.me/?text=' + encodeURIComponent(shoppingListText()), '_blank');
  }
  else if (action === 'shopping-copy') {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shoppingListText()).then(function () { toast(t('copied')); });
    }
  }

  // ڕاپۆرت
  else if (action === 'report-range') { ui.reportRange = target.getAttribute('data-range'); render(); }
  else if (action === 'sale-view') {
    var sale2 = state.sales.filter(function (s) { return s.id === id; })[0];
    if (sale2) openModal(t('receipt'), saleDetailHtml(sale2));
  }
  else if (action === 'sale-delete') {
    confirmModal(t('confirmDelete'), function () {
      deleteSale(id);
      render();
      toast(t('deleted'));
    });
  }
  else if (action === 'return-form') {
    var sale3 = state.sales.filter(function (s) { return s.id === id; })[0];
    if (sale3) openModal(t('returnItems'), returnFormHtml(sale3));
  }

  // ڕێکخستنەکان
  else if (action === 'csv') exportCsv(target.getAttribute('data-kind'));
  else if (action === 'json-export') {
    downloadFile('dukanm-backup.json', JSON.stringify(state, null, 2), 'application/json');
  }
  else if (action === 'json-import') document.getElementById('jsonFile').click();
  else if (action === 'reset-data') {
    confirmModal(t('resetConfirm'), function () {
      state = emptyState();
      saveState();
      resetCart();
      ui.tab = 'home';
      render();
    });
  }
  else if (action === 'pin-set-form') {
    openModal(t('pinLock'),
      '<form id="pinForm">' + field(t('newPin'),
        '<input class="input" id="pinNew" type="password" inputmode="numeric" maxlength="4" autocomplete="off">') +
      '<button class="btn btn-primary btn-block" type="submit">💾 ' + t('save') + '</button></form>');
  }
  else if (action === 'pin-remove') {
    state.settings.pinHash = '';
    saveState();
    render();
    toast(t('saved'));
  }
  else if (action === 'pin-key') {
    var key = target.getAttribute('data-key');
    if (key === '⌫') pinEntry = pinEntry.slice(0, -1);
    else if (pinEntry.length < 4) pinEntry += key;
    if (pinEntry.length === 4) {
      var entered = pinEntry;
      pinEntry = '';
      hashPin(entered).then(function (hash) {
        if (hash === state.settings.pinHash) {
          sessionStorage.setItem('dukanm_unlocked', '1');
          render();
        } else {
          toast(t('wrongPin'));
          render();
        }
      });
    } else {
      render();
    }
  }
});

// دوگمەی ڕێکخستنەکان لە سەرپەڕەکەدا
document.getElementById('settingsBtn').addEventListener('click', function () {
  ui.tab = 'settings';
  render();
  window.scrollTo(0, 0);
});

// ---------- نووسین لە خانەکاندا ----------

document.addEventListener('input', function (event) {
  var el = event.target;
  // خانەکانی پارە: کۆماکان لە کاتی نووسیندا دادەنرێن
  if (el.classList && el.classList.contains('money-input')) {
    var formatted = formatMoneyInput(el.value);
    if (formatted !== el.value) el.value = formatted;
  }
  if (el.id === 'sellSearch') { ui.sellSearch = el.value; renderKeepFocus('sellSearch'); }
  else if (el.id === 'productSearch') { ui.productSearch = el.value; renderKeepFocus('productSearch'); }
  else if (el.id === 'cartDiscount') { ui.discount = parseMoney(el.value); renderKeepFocus('cartDiscount'); }
  else if (el.id === 'cartPaid') { ui.paid = el.value; renderKeepFocus('cartPaid'); }
});

document.addEventListener('change', function (event) {
  var el = event.target;
  if (el.hasAttribute && el.hasAttribute('data-cart-qty')) {
    var productId = el.getAttribute('data-cart-qty');
    var qty = parseFloat(el.value) || 0;
    if (qty <= 0) ui.cart = ui.cart.filter(function (l) { return l.productId !== productId; });
    else {
      var line = ui.cart.filter(function (l) { return l.productId === productId; })[0];
      if (line) line.qty = qty;
    }
    render();
  }
  else if (el.id === 'cartCustomer') { ui.customerId = el.value; }
  else if (el.id === 'setShopName') { state.settings.shopName = el.value.trim() || t('appName'); saveState(); render(); }
  else if (el.id === 'setUsdRate') { state.settings.usdRate = parseMoney(el.value); saveState(); toast(t('saved')); }
  else if (el.id === 'setLang') { state.settings.lang = el.value; saveState(); render(); }
  else if (el.id === 'setDark') { state.settings.dark = el.checked; saveState(); render(); }
  else if (el.id === 'setHideProfit') { state.settings.hideProfit = el.checked; saveState(); toast(t('saved')); }
  else if (el.id === 'jsonFile' && el.files && el.files[0]) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        if (!parsed || !Array.isArray(parsed.products) || !Array.isArray(parsed.sales)) throw new Error('bad');
        var base = emptyState();
        Object.keys(base).forEach(function (k) { if (parsed[k] === undefined) parsed[k] = base[k]; });
        state = parsed;
        state.setupDone = true;
        saveState();
        ui.tab = 'home';
        render();
        toast(t('importDone'));
      } catch (e) {
        toast(t('importError'));
      }
    };
    reader.readAsText(el.files[0]);
  }
});

// Enter لە خانەی بارکۆد و مێشکەکەدا
document.addEventListener('keydown', function (event) {
  if (event.key !== 'Enter') return;
  if (event.target.id === 'barcodeInput') {
    event.preventDefault();
    addByBarcode(event.target.value);
  } else if (event.target.id === 'brainInput') {
    event.preventDefault();
    ui.brainResult = parseCommand(event.target.value, state.products, state.customers);
    render();
  }
});

// ---------- ناردنی فۆرمەکان ----------

document.addEventListener('submit', function (event) {
  event.preventDefault();
  var form = event.target;
  var id = form.getAttribute('data-id');

  if (form.id === 'productForm') {
    var name = val('pfName');
    if (!name) { toast(t('required')); return; }
    var data = {
      name: name,
      category: val('pfCategory'),
      unit: val('pfUnit'),
      cost: parseMoney(val('pfCost')),
      sell: parseMoney(val('pfSell')),
      stock: parseFloat(val('pfStock')) || 0,
      lowThreshold: parseFloat(val('pfLow')) || 0,
      barcode: val('pfBarcode'),
      expiry: val('pfExpiry'),
      favorite: document.getElementById('pfFavorite').checked
    };
    if (id) {
      var existing = findProduct(id);
      Object.keys(data).forEach(function (k) { existing[k] = data[k]; });
    } else {
      data.id = uid();
      state.products.push(data);
    }
    saveState();
    closeModal();
    render();
    toast(t('saved'));
  }
  else if (form.id === 'restockForm') {
    var p = findProduct(id);
    if (p) p.stock += parseFloat(val('restockQty')) || 0;
    saveState();
    closeModal();
    render();
    toast(t('saved'));
  }
  else if (form.id === 'customerForm') {
    var cname = val('cfName');
    if (!cname) { toast(t('required')); return; }
    var cdata = {
      name: cname, phone: val('cfPhone'),
      creditLimit: parseMoney(val('cfLimit')), dueDate: val('cfDue')
    };
    if (id) {
      var existingC = findCustomer(id);
      Object.keys(cdata).forEach(function (k) { existingC[k] = cdata[k]; });
    } else {
      cdata.id = uid();
      state.customers.push(cdata);
    }
    saveState();
    closeModal();
    render();
    toast(t('saved'));
  }
  else if (form.id === 'debtForm') {
    var amount = parseMoney(val('debtAmount'));
    if (amount <= 0) { toast(t('required')); return; }
    if (form.getAttribute('data-mode') === 'repay') repayCustomer(id, amount);
    else addManualDebt(id, amount, val('debtNote'));
    closeModal();
    render();
    toast(t('saved'));
  }
  else if (form.id === 'supplierForm') {
    var sname = val('sfName');
    if (!sname) { toast(t('required')); return; }
    state.suppliers.push({ id: uid(), name: sname, phone: val('sfPhone') });
    saveState();
    closeModal();
    render();
    toast(t('saved'));
  }
  else if (form.id === 'purchaseForm') {
    if (!ui.purchaseLines.length) { toast(t('required')); return; }
    addPurchase(id, ui.purchaseLines, parseMoney(val('puPaid')));
    ui.purchaseLines = [];
    closeModal();
    render();
    toast(t('saved'));
  }
  else if (form.id === 'paySupplierForm') {
    var payAmount = parseMoney(val('psAmount'));
    if (payAmount > 0) paySupplier(id, payAmount);
    closeModal();
    render();
    toast(t('saved'));
  }
  else if (form.id === 'expenseForm') {
    var exAmount = parseMoney(val('exAmount'));
    if (exAmount <= 0) { toast(t('required')); return; }
    state.expenses.push({
      id: uid(), at: Date.now(), seq: nextSeq(), category: val('exCategory'),
      amount: exAmount, note: val('exNote')
    });
    saveState();
    closeModal();
    render();
    toast(t('saved'));
  }
  else if (form.id === 'drawerOpenForm') {
    openDrawer(parseMoney(val('drawerStart')));
    closeModal();
    render();
    toast(t('drawerOpened'));
  }
  else if (form.id === 'drawerCloseForm') {
    var record = closeDrawer(parseMoney(val('drawerCounted')));
    closeModal();
    render();
    toast(t('drawerClosed') + ' • ' + t('difference') + ': ' + fmtMoney(record.difference));
  }
  else if (form.id === 'returnForm') {
    var lines = [];
    form.querySelectorAll('[data-return-qty]').forEach(function (input) {
      var qty = parseFloat(input.value) || 0;
      if (qty > 0) lines.push({ productId: input.getAttribute('data-return-qty'), qty: qty });
    });
    try {
      var ret = processReturn(id, lines);
      closeModal();
      render();
      toast(t('returnDone') + ' ' + t('refund') + ': ' + fmtMoney(ret.refund));
    } catch (e) {
      toast(t('required'));
    }
  }
  else if (form.id === 'pinForm') {
    var pin = val('pinNew');
    if (!/^[0-9]{4}$/.test(pin)) { toast(t('newPin')); return; }
    hashPin(pin).then(function (hash) {
      state.settings.pinHash = hash;
      sessionStorage.setItem('dukanm_unlocked', '1');
      saveState();
      closeModal();
      render();
      toast(t('saved'));
    });
  }
});

// ---------- دەستپێکردن ----------

loadState();
render();

// service worker بۆ کارکردنی ئۆفلاین (تەنها لەسەر HTTPS یان localhost)
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
  navigator.serviceWorker.register('sw.js').catch(function () { /* ئۆفلاین کار ناکات، ئەپەکە هەر کاردەکات */ });
}
