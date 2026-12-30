// store.js — داتاکان و لۆجیکی سەرەکی دوکانم
// هەموو داتاکان لە localStorage ی وێبگەڕەکەدا هەڵدەگیرێن (لەسەر هەمان مۆبایل/کۆمپیوتەر).

var STORAGE_KEY = 'dukanm_v1';

// ---------- ئامرازە بچووکەکان ----------

// ناسنامەیەکی تایبەت بۆ هەر تۆمارێک دروست دەکات
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ژمارەیەکی ڕیزبەندی دەدات بە هەر تۆمارێکی نوێ
function nextSeq() {
  state.seq = (state.seq || 0) + 1;
  return state.seq;
}

// ژمارە بە کۆمای هەزارەکان دەردەخات: 100000 دەبێتە 100,000
function fmtMoney(amount) {
  var n = Math.round(Number(amount) || 0);
  var sign = n < 0 ? '-' : '';
  var digits = String(Math.abs(n));
  var out = '';
  while (digits.length > 3) {
    out = ',' + digits.slice(-3) + out;
    digits = digits.slice(0, -3);
  }
  return sign + digits + out;
}

// دەقی نووسراو (بە کۆما یان بە ژمارەی عەرەبی) دەگۆڕێت بۆ ژمارە
function parseMoney(text) {
  if (typeof text === 'number') return text;
  var cleaned = String(text || '')
    .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
    .replace(/[^0-9.\-]/g, '');
  var n = parseFloat(cleaned);
  return isNaN(n) ? 0 : n;
}

// لە کاتی نووسیندا کۆماکان دادەنێتەوە
function formatMoneyInput(text) {
  var n = parseMoney(text);
  if (!text || n === 0) return text === '0' ? '0' : '';
  return fmtMoney(n);
}

// بەرواری ئەمڕۆ بە کاتی بەغدا بە شێوەی YYYY-MM-DD
function baghdadDateKey(timestamp) {
  var parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date(timestamp || Date.now()));
  var map = {};
  parts.forEach(function (p) { map[p.type] = p.value; });
  return map.year + '-' + map.month + '-' + map.day;
}

// جیاوازی ڕۆژ لە نێوان دوو بەرواردا
function daysBetween(keyA, keyB) {
  var a = Date.UTC(+keyA.slice(0, 4), +keyA.slice(5, 7) - 1, +keyA.slice(8, 10));
  var b = Date.UTC(+keyB.slice(0, 4), +keyB.slice(5, 7) - 1, +keyB.slice(8, 10));
  return Math.round((b - a) / 86400000);
}

// ژمارەی مۆبایل دەگۆڕێت بۆ شێوەی نێودەوڵەتی +964 بۆ واتسئاپ
function normalizePhone(phone) {
  var digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.indexOf('964') === 0) return digits;
  if (digits.indexOf('0') === 0) digits = digits.slice(1);
  return '964' + digits;
}

// ---------- دۆخی سەرەتایی ----------

function emptyState() {
  return {
    version: 1,
    setupDone: false,
    settings: {
      shopName: 'دوکانم',
      usdRate: 0,          // 0 واتە نرخەکە دانەنراوە
      lang: 'ku',
      dark: false,
      hideProfit: false,
      pinHash: ''          // تەنها هاشەکەی PIN هەڵدەگیرێت، نەک خۆی
    },
    products: [],
    customers: [],
    debtEntries: [],       // دەفتەری قەرز: + قەرز، - دانەوە
    sales: [],
    returns: [],
    suppliers: [],
    supplierEntries: [],   // + قەرزی ئێمە، - پارەی دراو
    purchases: [],
    expenses: [],
    heldCarts: [],
    drawer: null,          // سندوقی کراوەی ئێستا
    drawerDays: [],        // سندوقە داخراوەکانی پێشوو
    seq: 0                 // ژمارەی ڕیزبەندی تۆمارەکان (بۆ سندوقەکە)
  };
}

// نموونەی مارکێتێکی کوردی بۆ تاقیکردنەوە
function sampleState(shopName) {
  var s = emptyState();
  var now = Date.now();
  var day = 86400000;
  s.setupDone = true;
  if (shopName) s.settings.shopName = shopName;
  s.settings.usdRate = 1470;

  function product(name, category, cost, sell, stock, extra) {
    var p = {
      id: uid(), name: name, category: category, cost: cost, sell: sell,
      stock: stock, unit: 'piece', barcode: '', favorite: false,
      lowThreshold: 5, expiry: ''
    };
    if (extra) Object.keys(extra).forEach(function (k) { p[k] = extra[k]; });
    s.products.push(p);
    return p;
  }

  var nan = product('نان', 'خواردن', 250, 500, 60, { favorite: true, lowThreshold: 15 });
  var shir = product('شیر', 'شیرەمەنی', 950, 1250, 24, { favorite: true, barcode: '6291001000011', lowThreshold: 6 });
  var cha = product('چا', 'خواردنەوە', 4000, 5500, 12);
  product('شەکر', 'خواردن', 1000, 1400, 30, { unit: 'kg' });
  product('برنج', 'خواردن', 1500, 2000, 40, { unit: 'kg' });
  product('ڕۆن', 'خواردن', 2500, 3250, 15);
  product('هێلکە', 'خواردن', 150, 250, 120, { lowThreshold: 30 });
  product('ماست', 'شیرەمەنی', 750, 1000, 18, {
    expiry: baghdadDateKey(now + 3 * day)
  });
  var aw = product('ئاو', 'خواردنەوە', 250, 500, 8, { lowThreshold: 10 });
  var koka = product('کۆکا', 'خواردنەوە', 350, 500, 36, { favorite: true });

  function customer(name, phone, creditLimit) {
    var c = { id: uid(), name: name, phone: phone, creditLimit: creditLimit || 0, dueDate: '' };
    s.customers.push(c);
    return c;
  }
  var aram = customer('ئارام', '07501234567', 50000);
  var hemin = customer('هێمن', '07709876543', 25000);
  customer('سارا', '07505551234', 0);

  function saleItem(p, qty) {
    return { productId: p.id, name: p.name, qty: qty, price: p.sell, cost: p.cost, unit: p.unit };
  }
  function addSale(at, items, payment, cust, paid) {
    var total = items.reduce(function (sum, i) { return sum + i.qty * i.price; }, 0);
    var sale = {
      id: uid(), at: at, items: items, discount: 0, total: total,
      paid: paid, change: Math.max(0, paid - total), payment: payment,
      customerId: cust ? cust.id : '', customerName: cust ? cust.name : '',
      debtAmount: payment === 'debt' ? total - paid : 0
    };
    s.sales.push(sale);
    if (sale.debtAmount > 0) {
      s.debtEntries.push({
        id: uid(), customerId: cust.id, at: at, type: 'debt-sale',
        amount: sale.debtAmount, note: '', saleId: sale.id, seq: nextSeq()
      });
    }
    return sale;
  }

  // فرۆشتنەکانی ئەمڕۆ و هەفتەکە
  addSale(now - 3 * 3600000, [saleItem(shir, 2), saleItem(nan, 1)], 'cash', null, 5000);
  addSale(now - 2 * 3600000, [saleItem(koka, 4), saleItem(aw, 2)], 'cash', null, 3000);
  addSale(now - 3600000, [saleItem(cha, 1)], 'debt', aram, 0);
  addSale(now - 3 * day, [saleItem(s.products[4], 2), saleItem(s.products[5], 1)], 'cash', null, 7250);
  addSale(now - 6 * day, [saleItem(koka, 6)], 'debt', hemin, 0);

  // قەرزە کۆنەکان
  s.debtEntries.push({ id: uid(), customerId: aram.id, at: now - 5 * day, type: 'manual', amount: 3500, note: '', saleId: '' });
  s.debtEntries.push({ id: uid(), customerId: hemin.id, at: now - 4 * day, type: 'manual', amount: 1500, note: '', saleId: '' });

  // دابینکەر و خەرجی
  var supplier = { id: uid(), name: 'کۆمپانیای هەولێر', phone: '07501112233' };
  s.suppliers.push(supplier);
  s.supplierEntries.push({ id: uid(), supplierId: supplier.id, at: now - 2 * day, type: 'purchase', amount: 47500, note: '', purchaseId: '' });
  s.expenses.push({ id: uid(), at: now - 2 * day, category: 'electricity', amount: 35000, note: '' });

  return s;
}

// ---------- هەڵگرتن و خوێندنەوە ----------

var state = emptyState();

function loadState() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      // خانە نوێیەکان بەها سەرەتاییەکەیان وەردەگرن ئەگەر لە داتاکەدا نەبن
      var base = emptyState();
      Object.keys(base).forEach(function (k) {
        if (parsed[k] === undefined) parsed[k] = base[k];
      });
      Object.keys(base.settings).forEach(function (k) {
        if (parsed.settings[k] === undefined) parsed.settings[k] = base.settings[k];
      });
      state = parsed;
    }
  } catch (e) {
    state = emptyState();
  }
  return state;
}

// هەر گۆڕانکارییەک دەستبەجێ پاشەکەوت دەکرێت تا داتا ون نەبێت
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) { /* هەڵگرتنەکە پڕە یان ڕێگەپێدراو نییە */ }
}

// ---------- ژماردنەکان ----------

function findProduct(id) {
  return state.products.filter(function (p) { return p.id === id; })[0] || null;
}
function findCustomer(id) {
  return state.customers.filter(function (c) { return c.id === id; })[0] || null;
}
function findSupplier(id) {
  return state.suppliers.filter(function (x) { return x.id === id; })[0] || null;
}

// باڵانسی قەرزی کڕیارێک لە دەفتەرەکەوە دەژمێردرێت
function customerBalance(customerId) {
  return state.debtEntries
    .filter(function (e) { return e.customerId === customerId; })
    .reduce(function (sum, e) { return sum + e.amount; }, 0);
}

function supplierBalance(supplierId) {
  return state.supplierEntries
    .filter(function (e) { return e.supplierId === supplierId; })
    .reduce(function (sum, e) { return sum + e.amount; }, 0);
}

function totalCustomerDebt() {
  return state.customers.reduce(function (sum, c) {
    return sum + Math.max(0, customerBalance(c.id));
  }, 0);
}

function lowStockProducts() {
  return state.products.filter(function (p) { return p.stock <= (p.lowThreshold || 0); });
}

// کاڵاکانی لە ماوەی ٧ ڕۆژدا بەسەر دەچن (یان بەسەرچوون)
function expiringProducts() {
  var today = baghdadDateKey();
  return state.products.filter(function (p) {
    return p.expiry && daysBetween(today, p.expiry) <= 7;
  });
}

function cartTotal(cart) {
  return cart.reduce(function (sum, line) {
    var p = findProduct(line.productId);
    return sum + (p ? line.qty * p.sell : 0);
  }, 0);
}

// ---------- فرۆشتن ----------

// فرۆشتنێک تەواو دەکات: کۆگا کەم دەکاتەوە و قەرز تۆمار دەکات ئەگەر بە قەرز بوو
// ئەگەر کۆگا بەش نەکات، هەڵەیەک دەگەڕێنێتەوە و هیچ ناگۆڕێت
function completeSale(cart, options) {
  var discount = Math.max(0, options.discount || 0);
  var lines = cart.map(function (line) {
    var p = findProduct(line.productId);
    if (!p) throw { code: 'no-product' };
    if (line.qty > p.stock) {
      throw { code: 'oversell', name: p.name, stock: p.stock };
    }
    return { product: p, qty: line.qty };
  });

  var subtotal = lines.reduce(function (sum, l) { return sum + l.qty * l.product.sell; }, 0);
  var total = Math.max(0, subtotal - discount);
  var paid = Math.max(0, options.paid || 0);
  var payment = options.payment === 'debt' ? 'debt' : 'cash';
  var customer = options.customerId ? findCustomer(options.customerId) : null;
  if (payment === 'debt' && !customer) throw { code: 'no-customer' };
  if (payment === 'cash' && paid === 0) paid = total;

  var sale = {
    id: uid(),
    at: Date.now(),
    seq: nextSeq(),
    items: lines.map(function (l) {
      return {
        productId: l.product.id, name: l.product.name, qty: l.qty,
        price: l.product.sell, cost: l.product.cost, unit: l.product.unit
      };
    }),
    discount: discount,
    total: total,
    paid: paid,
    change: Math.max(0, paid - total),
    payment: payment,
    customerId: customer ? customer.id : '',
    customerName: customer ? customer.name : '',
    debtAmount: payment === 'debt' ? Math.max(0, total - paid) : 0
  };

  lines.forEach(function (l) { l.product.stock -= l.qty; });
  state.sales.push(sale);

  if (sale.debtAmount > 0) {
    state.debtEntries.push({
      id: uid(), customerId: customer.id, at: sale.at, type: 'debt-sale',
      amount: sale.debtAmount, note: '', saleId: sale.id, seq: nextSeq()
    });
  }
  saveState();
  return sale;
}

// سڕینەوەی فرۆشتنێک: کۆگا دەگەڕێتەوە و قەرزەکەی دەسڕێتەوە
function deleteSale(saleId) {
  var sale = state.sales.filter(function (x) { return x.id === saleId; })[0];
  if (!sale) return false;
  sale.items.forEach(function (item) {
    var p = findProduct(item.productId);
    if (p) p.stock += item.qty;
  });
  state.debtEntries = state.debtEntries.filter(function (e) { return e.saleId !== saleId; });
  state.returns = state.returns.filter(function (r) { return r.saleId !== saleId; });
  state.sales = state.sales.filter(function (x) { return x.id !== saleId; });
  saveState();
  return true;
}

// گەڕاندنەوەی بەشێک لە فرۆشتنێکی کۆن
function processReturn(saleId, returnLines) {
  var sale = state.sales.filter(function (x) { return x.id === saleId; })[0];
  if (!sale) throw { code: 'no-sale' };

  var refund = 0;
  var items = [];
  returnLines.forEach(function (line) {
    var item = sale.items.filter(function (i) { return i.productId === line.productId; })[0];
    if (!item || line.qty <= 0) return;
    var qty = Math.min(line.qty, item.qty);
    refund += qty * item.price;
    items.push({ productId: item.productId, name: item.name, qty: qty, price: item.price, cost: item.cost });
    var p = findProduct(item.productId);
    if (p) p.stock += qty;
  });
  if (!items.length) throw { code: 'nothing' };

  // ئەگەر فرۆشتنەکە بە قەرز بوو، سەرەتا قەرزەکە کەم دەبێتەوە، ئەوەی دەمێنێتەوە کاش دەگەڕێتەوە
  var debtReduced = 0;
  if (sale.payment === 'debt' && sale.customerId) {
    debtReduced = Math.min(refund, Math.max(0, customerBalance(sale.customerId)));
    if (debtReduced > 0) {
      state.debtEntries.push({
        id: uid(), customerId: sale.customerId, at: Date.now(), type: 'return',
        amount: -debtReduced, note: '', saleId: sale.id, seq: nextSeq()
      });
    }
  }

  var record = {
    id: uid(), saleId: saleId, at: Date.now(), seq: nextSeq(), items: items,
    refund: refund, debtReduced: debtReduced, cashRefund: refund - debtReduced
  };
  state.returns.push(record);
  saveState();
  return record;
}

// ---------- قەرز و دابینکەر ----------

function repayCustomer(customerId, amount) {
  state.debtEntries.push({
    id: uid(), customerId: customerId, at: Date.now(), type: 'repayment',
    amount: -Math.abs(amount), note: '', saleId: '', seq: nextSeq()
  });
  saveState();
}

function addManualDebt(customerId, amount, note) {
  state.debtEntries.push({
    id: uid(), customerId: customerId, at: Date.now(), type: 'manual',
    amount: Math.abs(amount), note: note || '', saleId: '', seq: nextSeq()
  });
  saveState();
}

// کڕین لە دابینکەر: کۆگا زیاد دەبێت، نرخی کڕین نوێ دەبێتەوە، قەرزی دابینکەر تۆمار دەبێت
function addPurchase(supplierId, lines, paid) {
  var total = 0;
  var items = lines.map(function (line) {
    var p = findProduct(line.productId);
    if (!p) throw { code: 'no-product' };
    total += line.qty * line.cost;
    return { productId: p.id, name: p.name, qty: line.qty, cost: line.cost };
  });
  items.forEach(function (item) {
    var p = findProduct(item.productId);
    p.stock += item.qty;
    p.cost = item.cost;
  });
  var purchase = {
    id: uid(), supplierId: supplierId, at: Date.now(), seq: nextSeq(),
    items: items, total: total, paid: Math.max(0, paid || 0)
  };
  state.purchases.push(purchase);
  var owed = total - purchase.paid;
  if (owed !== 0) {
    state.supplierEntries.push({
      id: uid(), supplierId: supplierId, at: purchase.at, type: 'purchase',
      amount: owed, note: '', purchaseId: purchase.id, seq: nextSeq()
    });
  }
  saveState();
  return purchase;
}

function paySupplier(supplierId, amount) {
  state.supplierEntries.push({
    id: uid(), supplierId: supplierId, at: Date.now(), seq: nextSeq(), type: 'payment',
    amount: -Math.abs(amount), note: '', purchaseId: '', seq: nextSeq()
  });
  saveState();
}

// ---------- سندوقی ڕۆژ ----------

// پارەی چاوەڕوانکراو لە سندوقدا لە کاتی کردنەوەیەوە
function drawerExpected() {
  if (!state.drawer) return 0;
  var since = state.drawer.openedAt;
  var openSeq = state.drawer.openSeq;
  // تۆمارەکە دوای کردنەوەی سندوقەکە بووە؟ (بە ژمارەی ڕیزبەندی دەپشکنرێت)
  function afterOpen(record) {
    if (openSeq !== undefined && record.seq !== undefined) return record.seq > openSeq;
    return record.at >= since;
  }
  var cashIn = 0;
  var cashOut = 0;

  state.sales.forEach(function (sale) {
    if (afterOpen(sale)) cashIn += Math.min(sale.paid, sale.total);
  });
  state.debtEntries.forEach(function (e) {
    if (afterOpen(e) && e.type === 'repayment') cashIn += -e.amount;
  });
  state.expenses.forEach(function (e) {
    if (afterOpen(e)) cashOut += e.amount;
  });
  state.purchases.forEach(function (p) {
    if (afterOpen(p)) cashOut += p.paid;
  });
  state.supplierEntries.forEach(function (e) {
    if (afterOpen(e) && e.type === 'payment') cashOut += -e.amount;
  });
  state.returns.forEach(function (r) {
    if (afterOpen(r)) cashOut += r.cashRefund;
  });

  return {
    starting: state.drawer.startingCash,
    cashIn: cashIn,
    cashOut: cashOut,
    expected: state.drawer.startingCash + cashIn - cashOut
  };
}

function openDrawer(startingCash) {
  state.drawer = { openedAt: Date.now(), openSeq: state.seq || 0, startingCash: Math.max(0, startingCash || 0) };
  saveState();
}

function closeDrawer(countedCash) {
  if (!state.drawer) return null;
  var calc = drawerExpected();
  var record = {
    id: uid(),
    openedAt: state.drawer.openedAt,
    closedAt: Date.now(),
    startingCash: calc.starting,
    cashIn: calc.cashIn,
    cashOut: calc.cashOut,
    expected: calc.expected,
    counted: countedCash,
    difference: countedCash - calc.expected
  };
  state.drawerDays.push(record);
  state.drawer = null;
  saveState();
  return record;
}

// ---------- ڕاپۆرت ----------

// range: 'today' | 'week' | 'month'
function reportForRange(range) {
  var today = baghdadDateKey();
  function inRange(timestamp) {
    var key = baghdadDateKey(timestamp);
    if (range === 'today') return key === today;
    if (range === 'week') return daysBetween(key, today) >= 0 && daysBetween(key, today) < 7;
    return key.slice(0, 7) === today.slice(0, 7);
  }

  var sales = state.sales.filter(function (s) { return inRange(s.at); });
  var returns = state.returns.filter(function (r) { return inRange(r.at); });
  var expenses = state.expenses.filter(function (e) { return inRange(e.at); });

  var salesTotal = sales.reduce(function (sum, s) { return sum + s.total; }, 0);
  var refundTotal = returns.reduce(function (sum, r) { return sum + r.refund; }, 0);
  var grossProfit = sales.reduce(function (sum, s) {
    return sum + s.items.reduce(function (a, i) { return a + i.qty * (i.price - i.cost); }, 0) - s.discount;
  }, 0);
  grossProfit -= returns.reduce(function (sum, r) {
    return sum + r.items.reduce(function (a, i) { return a + i.qty * (i.price - i.cost); }, 0);
  }, 0);
  var expensesTotal = expenses.reduce(function (sum, e) { return sum + e.amount; }, 0);

  var topMap = {};
  sales.forEach(function (s) {
    s.items.forEach(function (i) {
      if (!topMap[i.name]) topMap[i.name] = { name: i.name, qty: 0, amount: 0 };
      topMap[i.name].qty += i.qty;
      topMap[i.name].amount += i.qty * i.price;
    });
  });
  var topProducts = Object.keys(topMap)
    .map(function (k) { return topMap[k]; })
    .sort(function (a, b) { return b.amount - a.amount; })
    .slice(0, 5);

  return {
    salesTotal: salesTotal - refundTotal,
    grossProfit: grossProfit,
    expensesTotal: expensesTotal,
    netProfit: grossProfit - expensesTotal,
    salesCount: sales.length,
    cashTotal: sales.filter(function (s) { return s.payment === 'cash'; })
      .reduce(function (sum, s) { return sum + s.total; }, 0),
    debtTotal: sales.filter(function (s) { return s.payment === 'debt'; })
      .reduce(function (sum, s) { return sum + s.total; }, 0),
    topProducts: topProducts
  };
}

// فرۆشتنی هەر ڕۆژێکی ٧ ڕۆژی ڕابردوو بۆ چارتەکە
function last7DaysSales() {
  var today = baghdadDateKey();
  var days = [];
  for (var i = 6; i >= 0; i--) {
    var d = new Date(Date.now() - i * 86400000);
    var key = baghdadDateKey(d.getTime());
    var total = state.sales
      .filter(function (s) { return baghdadDateKey(s.at) === key; })
      .reduce(function (sum, s) { return sum + s.total; }, 0);
    days.push({ key: key, total: total, isToday: key === today });
  }
  return days;
}

function inventoryValue() {
  return {
    cost: state.products.reduce(function (sum, p) { return sum + p.stock * p.cost; }, 0),
    sell: state.products.reduce(function (sum, p) { return sum + p.stock * p.sell; }, 0)
  };
}

// لیستی کڕین لە کاڵا کەمەکانەوە
function shoppingList() {
  return lowStockProducts().map(function (p) {
    return { name: p.name, stock: p.stock, need: Math.max(1, (p.lowThreshold || 0) * 2 - p.stock), unit: p.unit };
  });
}

// بۆ تاقیکردنەوە لە Node (لە وێبگەڕدا کاری پێناکرێت)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    fmtMoney: fmtMoney, parseMoney: parseMoney, normalizePhone: normalizePhone,
    baghdadDateKey: baghdadDateKey, daysBetween: daysBetween,
    emptyState: emptyState, sampleState: sampleState,
    completeSale: completeSale, deleteSale: deleteSale, processReturn: processReturn,
    customerBalance: customerBalance, supplierBalance: supplierBalance,
    addPurchase: addPurchase, repayCustomer: repayCustomer,
    openDrawer: openDrawer, closeDrawer: closeDrawer, drawerExpected: drawerExpected,
    reportForRange: reportForRange, inventoryValue: inventoryValue,
    setState: function (s) { state = s; },
    getState: function () { return state; }
  };
}
