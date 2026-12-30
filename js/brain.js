// brain.js — مێشکی ناوخۆیی دوکانم
// دەقی کوردی دەخوێنێتەوە و سەبەتە دروست دەکات، بەبێ ئینتەرنێت و بەبێ AI ی دەرەکی.
// نموونە: «٢ شیر و ١ نان بە قەرز بۆ ئارام»

// وشە ژمارەکان بە کوردی
var KURDISH_NUMBERS = {
  'یەک': 1, 'دوو': 2, 'سێ': 3, 'چوار': 4, 'پێنج': 5,
  'شەش': 6, 'حەوت': 7, 'هەشت': 8, 'نۆ': 9, 'دە': 10,
  'نیو': 0.5
};

// دەقەکە پاک دەکاتەوە: ژمارە عەرەبییەکان دەبنە ئینگلیزی، پیتەکان یەکدەخرێن
function normalizeText(text) {
  return String(text || '')
    .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ە')
    .replace(/[؟?.,،!؛:«»"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ناوێک لە دەقەکەدا دەدۆزێتەوە (کاڵا یان کڕیار)
function findNameInText(normalized, names) {
  var found = null;
  names.forEach(function (entry) {
    var name = normalizeText(entry.name);
    if (name && normalized.indexOf(name) !== -1) {
      // ناوە درێژترەکە هەڵدەبژێردرێت ئەگەر دوو ناو بەیەکەوە بچن
      if (!found || name.length > normalizeText(found.name).length) found = entry;
    }
  });
  return found;
}

// فەرمانەکە دەخوێنێتەوە و ئەنجامەکە دەگەڕێنێتەوە:
// { type: 'cart'|'debt-question'|'low-stock'|'unknown', items, payment, customerId, unmatched }
function parseCommand(rawText, products, customers) {
  var text = normalizeText(rawText);
  var result = {
    type: 'unknown', items: [], payment: 'cash',
    customerId: '', customerName: '', unmatched: []
  };
  if (!text) return result;

  // پرسیار: «قەرزی ئارام چەندە؟»
  if (text.indexOf('قەرز') !== -1 && text.indexOf('چەند') !== -1) {
    var askedCustomer = findNameInText(text, customers);
    result.type = 'debt-question';
    if (askedCustomer) {
      result.customerId = askedCustomer.id;
      result.customerName = askedCustomer.name;
    }
    return result;
  }

  // پرسیار: «کاڵا کەمەکان»
  if (text.indexOf('کەمەکان') !== -1 || text.indexOf('کاڵا کەم') !== -1) {
    result.type = 'low-stock';
    return result;
  }

  // فرۆشتن بە قەرزە یان کاش؟
  var isDebt = text.indexOf('بە قەرز') !== -1 || /(^|\s)قەرز(\s|$)/.test(text);
  if (isDebt) result.payment = 'debt';

  // کڕیارەکە دوای «بۆ» دێت: «بە قەرز بۆ ئارام»
  var customer = findNameInText(text, customers);
  if (customer) {
    result.customerId = customer.id;
    result.customerName = customer.name;
  }

  // وشە زیادەکان لادەبرێن تا تەنها ژمارە و ناوی کاڵا بمێننەوە
  var cleaned = text
    .replace(/بە قەرز/g, ' ')
    .replace(/(^|\s)قەرز(\s|$)/g, ' ')
    .replace(/(^|\s)(کاش|نەقد|بۆ)(\s|$)/g, ' ');
  if (customer) cleaned = cleaned.split(normalizeText(customer.name)).join(' ');
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  var tokens = cleaned ? cleaned.split(' ') : [];
  var pendingQty = null;

  for (var i = 0; i < tokens.length; i++) {
    var token = tokens[i];
    if (token === 'و') continue;

    // ژمارەیە؟ (2 یان 1.5 یان «دوو»)
    var numeric = parseFloat(token);
    if (!isNaN(numeric) && /^[0-9.]+$/.test(token)) {
      pendingQty = numeric;
      continue;
    }
    if (KURDISH_NUMBERS[token] !== undefined) {
      pendingQty = KURDISH_NUMBERS[token];
      continue;
    }
    // یەکەکان دەپەڕێنرێن: «نیو کیلۆ شەکر»
    if (token === 'کیلۆ' || token === 'دانە' || token === 'کارتۆن') continue;

    // ناوی کاڵایە؟ ناوە چەند وشەییەکانیش دەپشکنرێن
    var matched = null;
    var matchedWords = 0;
    products.forEach(function (p) {
      var nameWords = normalizeText(p.name).split(' ');
      var slice = tokens.slice(i, i + nameWords.length).join(' ');
      if (slice === nameWords.join(' ') && nameWords.length > matchedWords) {
        matched = p;
        matchedWords = nameWords.length;
      }
    });
    // ئەگەر بە تەواوی نەدۆزرایەوە، بەشێک لە ناوەکەش قبووڵ دەکرێت
    if (!matched) {
      products.forEach(function (p) {
        var name = normalizeText(p.name);
        if (name.indexOf(token) === 0 || token.indexOf(name) === 0) {
          if (!matched) { matched = p; matchedWords = 1; }
        }
      });
    }

    if (matched) {
      var qty = pendingQty === null ? 1 : pendingQty;
      var existing = result.items.filter(function (x) { return x.productId === matched.id; })[0];
      if (existing) existing.qty += qty;
      else result.items.push({ productId: matched.id, name: matched.name, qty: qty });
      pendingQty = null;
      i += matchedWords - 1;
    } else {
      result.unmatched.push(token);
      pendingQty = null;
    }
  }

  if (result.items.length) result.type = 'cart';
  return result;
}

// بۆ تاقیکردنەوە لە Node
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { parseCommand: parseCommand, normalizeText: normalizeText };
}
