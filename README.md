# دوکانم — Dukanm POS 🏪

ئەپێکی فرۆشتن (POS) بۆ دوکانە بچووکەکانی کوردستان، بە کوردیی سۆرانی.
کاڵا و کۆگا، فرۆشتن بە کاش یان بە قەرز، دەفتەری قەرزی کڕیارەکان،
قازانجی ڕۆژانە و پسوولە — هەمووی لەسەر مۆبایلەکەت و بەبێ ئینتەرنێت.

*A point-of-sale app for small shops in Kurdistan, in Sorani Kurdish (RTL),
with English and Arabic interfaces. Products and stock, cash or debt
selling, a customer debt ledger, daily profit and receipts — on your
phone, fully offline.*

## تایبەتمەندییەکان — Features

- 🛒 **فرۆشتن** — سەبەتە، داشکاندن، پارەی وەرگیراو و گەڕاوە، فرۆشتن بە کاش یان بە قەرز
- 🧠 **مێشکی ناوخۆیی** — بنووسە «٢ شیر و ١ نان بە قەرز بۆ ئارام» و سەبەتەکە خۆی دروست دەبێت (بەبێ ئینتەرنێت)
- ▦ **بارکۆد** — بە دەست یان بە کامێرا (ئەگەر وێبگەڕەکە پشتگیری بکات)
- 📦 **کاڵاکان** — نرخی کڕین/فرۆشتن، کۆگا، ئاگاداری کەمبوون و بەسەرچوون، فرۆشتن بە کیلۆ
- 📒 **دەفتەری قەرز** — باڵانس و مێژووی هەر کڕیارێک، دانەوەی بەشەکی، بیرخستنەوە بە واتسئاپ
- 🚚 **دابینکەرەکان** — کڕین، قەرزی دوکان بۆ دابینکەر، خەرجیی دوکان و قازانجی پاک
- 💵 **سندوقی ڕۆژ** — کردنەوە و داخستنی ڕۆژ بە جیاوازییەکەیەوە
- 📊 **ڕاپۆرت** — فرۆشتن و قازانجی ئەمڕۆ/هەفتە/مانگ، چارتی ٧ ڕۆژ، پڕفرۆشترین کاڵاکان
- 🧾 **پسوولە** — چاپکردن و هاوبەشکردن
- 🌐 **سێ زمان** — کوردی (RTL)، English (LTR)، العربية (RTL)
- 🌙 دۆخی تاریک، قوفڵی PIN، شاردنەوەی قازانج، هەناردەکردنی CSV بۆ Excel
- 📱 **PWA** — لەسەر مۆبایل دادەمەزرێت و ئۆفلاین کاردەکات

## وێنەکان — Screenshots

<!-- وێنەی شاشەکان لێرە دابنێ: ![Home](screenshots/home.png) -->

## چۆن کاری پێ بکەیت — How to run

هیچ دامەزراندن و build ـێکی ناوێت:

1. **ڕاستەوخۆ:** فایلی `index.html` بکەرەوە لە وێبگەڕەکەتدا.
2. **GitHub Pages:** لە ڕێکخستنەکانی ڕێپۆکەدا Pages چالاک بکە لەسەر لقەکەی `main`.
3. **Netlify:** فۆڵدەرەکە (یان zip ـەکە) فڕێ بدە ناو Netlify Drop.

بۆ دامەزراندن وەک ئەپ لەسەر مۆبایل، لە وێبگەڕەکەدا «Add to Home Screen» هەڵبژێرە.

## تەکنەلۆژیا — Tech

- **JavaScript ی سادە (vanilla)** + HTML + CSS — بەبێ framework و بەبێ build
- **PWA** بە manifest و service worker بۆ کارکردنی ئۆفلاین
- **localStorage** بۆ هەڵگرتنی داتاکان لەسەر هەمان ئامێر

## پێکهاتەی پرۆژەکە — Project structure

```
dukanm-pos/
├── index.html            پەڕە سەرەکییەکە
├── manifest.webmanifest  ڕێکخستنی PWA (ناو و ئایکۆن)
├── sw.js                 service worker بۆ ئۆفلاین
├── css/
│   └── style.css         هەموو شێواز و ڕەنگەکان
├── js/
│   ├── i18n.js           دەقەکان بە کوردی، English، العربية
│   ├── store.js          داتاکان و لۆجیکی فرۆشتن/قەرز/ڕاپۆرت
│   ├── brain.js          مێشکەکە: خوێندنەوەی فەرمانی کوردی
│   └── app.js            شاشەکان و دوگمەکان
└── icons/                ئایکۆنەکانی ئەپەکە
```

## داتاکان — Data & backup

داتاکان تەنها لەناو وێبگەڕی هەمان ئامێردا هەڵدەگیرێن (localStorage) و
بۆ هیچ سێرڤەرێک نانێردرێن. ئەگەر وێبگەڕەکە بسڕیتەوە، داتاکانیش دەڕۆن —
بۆیە جار جارە لە ڕێکخستنەکاندا **پاشەکەوتی JSON** دابگرە وەک باکئەپ.

قوفڵی PIN تەنها قوفڵێکی ناوخۆییە لەسەر ئامێرەکە (هاشەکەی هەڵدەگیرێت)،
نەک پاراستنێکی سێرڤەر.

*Data lives only in this browser's localStorage and is never sent to a
server. Export the JSON backup from Settings regularly. The PIN is a
local device lock (only its hash is stored), not server security.*

## نووسەر — Author

**Rebin Coder** — [github.com/rebin-coder](https://github.com/rebin-coder)

## مۆڵەت — License

MIT — سەیری فایلی [LICENSE](LICENSE) بکە.
