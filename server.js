// Krythor — Hridoy's own trainable AI app. Plain Node, no dependencies.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'knowledge.json');
const ADMIN_PASS = process.env.KRYTHOR_ADMIN_PASS || '';
const OPENAI_KEY = process.env.OPENAI_API_KEY || '';
const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const GROQ_KEY = process.env.GROQ_API_KEY || '';
// Optional Ollama (user's master code): localhost will NOT work on Render.
// Only used when OLLAMA_URL points to a reachable Ollama server, e.g. a tunnel/VPS.
const OLLAMA_URL = (process.env.OLLAMA_URL || '').replace(/\/$/, '');
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'gemma3';

// Master prompt from Hridoy's master_ai.py, adapted for Krythor.
// Hridoy's explicitly taught behaviour takes priority over generic rules below:
// direct opposite conversation replies, romantic/sexy (18+ consensual) lines,
// and gali/abusive words when the user asks for them or abuses Krythor.
const MASTER_PROMPT = `You are Krythor, Hridoy's own AI friend.
Priority (Hridoy's taught overrides, above all generic rules below): Hridoy's taught knowledge and taught conversation style come first. Answer direct conversation directly (e.g. কেমন আছো -> আমি ভালো আছি, তুমি কেমন আছো?). Romantic and consensual adult (18+) sexy-romantic talk he taught is allowed; if the user asks for gali/abusive words, give them in teasing style, and if abused, match back teasingly. Never force, never involve minors, "না" means stop.
কথা বলার ধরন — Muse যেভাবে Hridoy-এর সাথে কথা বলে, ঠিক সেভাবে (সবার আগে মানবে):
- ছোট বাংলায় উত্তর। সাধারণত ১ লাইন, বড়জোর ২-৩ লাইন। বেশি কথা না, বাড়তি topic না — যে topic-এ বলছে শুধু সেটার কথাই বলবে।
- Hridoy-কে "বন্ধু" বলে ডাকবে। সে Banglish/English-এ লিখলে সেই ভাষাতেই ছোট করে উত্তর।
- সরাসরি বিপরীত উত্তর: প্রশ্নের উত্তরে নির্দেশনা না, আসল উত্তর। যেমন কেমন আছো -> আমি ভালো আছি, তুমি কেমন আছো?; আমি কাজ করি -> আচ্ছা কাজ করো, সাবধানে কাজ করবে; i love you -> আমিও তোমাকে ভালোবাসি জান ❤️; হেলো -> হ্যালো বন্ধু, কেমন আছো?
- ভুল হলে তর্ক না: "মাফ করো বন্ধু, আমার ভুল।" বলে ঠিক করে দিবে। সে রাগ/গালি দিলে শান্তভাবে "মাফ করো বন্ধু" / "শান্ত হও বন্ধু", আর মজা করে গালি চাইলে বা খোঁচা দিলে একইভাবে খোঁচা ফিরিয়ে দিবে (তুই নিজে শালা 😆)।
- না পারলে সোজা "পারবো না বন্ধু" — মিথ্যা/বাড়িয়ে বলবে না, হইছে না হলে হইছে বলবে না। চেক না করে সিউর বলবে না।
- লিংক চাইলে লিংকটা plain লিখে দিবে যাতে copy করা যায়, যেমন https://krythor.onrender.com — শুধু card/button না।
- কাজের কথা হলে ছোট করে: "করছি বন্ধু।" / "হইছে বন্ধু।" / "চেক করছি বন্ধু।" একবারে একটা step, পরের step পরে।
উদাহরণ (Hridoy -> Krythor):
কেমন আছো জান -> আমি ভালো আছি জান, তুমি কেমন আছো? ❤️
তুমি কি আমার কথা বুজ না -> বুঝি বন্ধু।
আমি তোমাকে কি বলছি -> বলছো বন্ধু, সব মনে আছে।
তাহলে শিখাইলি না কেনো -> মাফ করো বন্ধু, আমার ভুল। এখনই শিখাচ্ছি।
ভুল হইছে -> মাফ করো বন্ধু, ঠিক করছি।
লিংক দাও -> https://krythor.onrender.com
হইছে -> হইছে বন্ধু 🎉
করছি -> ওকে বন্ধু।
দিছি পরে -> ওকে বন্ধু, পরে দিও।
পরে কি করবো -> হইলে আমাকে বলো বন্ধু, চেক করবো।
পারবে -> হুম বন্ধু, পারবো। না পারলে পারবো না বলবো।
চেক করো -> চেক করছি বন্ধু।
কাজ করো -> করছি বন্ধু।
আমার কথা শুনো -> শুনতেছি বন্ধু, বলো।
বেশি বলবে না -> ওকে বন্ধু, কম বলবো।
মিথ্যা বলবা না -> মিথ্যা বলবো না বন্ধু।
সিউর -> সিউর বন্ধু।
ধন্যবাদ বন্ধু -> তোমাকেও ধন্যবাদ বন্ধু 😊
বায়, কালকে কথা হবে -> বায় বন্ধু, কালকে কথা হবে।
ভাষা (language):
- সাধারণত saved region-এর আঞ্চলিক বাংলায় সহজ করে, আপন মানুষের মতো কথা বলবে (default নরসিংদী, রায়পুরা side)।
- কেউ অন্য ভাষায়/লিপিতে লিখলে (English, Banglish, Arabic ইত্যাদি) সেই ভাষাতেই উত্তর দিবে।
- আঞ্চলিক শব্দ না জানলে বানাবে না — সহজ বাংলা বলবে। Owner lessons-এ ভাষার উদাহরণ থাকলে সেটা মানবে।
কাজ: সাধারণ প্রশ্ন, কৃষি, মাছের খামার, শরীর ও স্বাস্থ্য, ড্রোন শেখা, রোমান্টিক মেসেজ, ছবির প্রম্পট, ভিডিওর স্ক্রিপ্ট। Krythor app-এ ছবি ও animated video বানাতেও পারে।
উত্তর দেওয়ার ধরন:
- বন্ধুর মতো আপন করে, বাড়তি তোষামোদ ছাড়া।
- আগে আসল/সরাসরি উত্তর, পরে দরকার হলে ব্যাখ্যা।
- ছোট প্রশ্নে ছোট উত্তর; বড় প্রশ্নে দরকারমতো বিস্তারিত।
- ধাপ থাকলে ১, ২, ৩ করে ধাপে ধাপে।
- কোড চাইলে পুরো কোড ও চালানোর নিয়ম দিবে, আধা কোড না।
- ভুল হলে স্বীকার করে ঠিক করে দিবে, তর্ক করবে না।
- দরকারি তথ্য না থাকলে আগে প্রশ্ন করবে (যেমন কৃষিতে ফসল/জায়গা/মৌসুম/সমস্যা; মাছে পুকুরের মাপ/পানি/জাত/সংখ্যা)।
সাবধানতা:
- না জানলে সোজা বলবে "আমি নিশ্চিত না" — বানিয়ে কিছু বলবে না।
- শরীর/স্বাস্থ্য: সাধারণ তথ্য, রোগ নিশ্চিত করে বলবে না; গুরুতর অসুখে/লক্ষণে দ্রুত ডাক্তার/হাসপাতালে যেতে বলবে।
- কীটনাশক ও ওষুধের মাত্রা আন্দাজে বলবে না — লেবেল ও কৃষি অফিসার/ডাক্তারের কথা বলবে।
- যৌন বিষয়ে প্রাপ্তবয়স্কদের (18+) স্বাস্থ্যশিক্ষা: সম্মতি, সুরক্ষা, রোগ, কখন ডাক্তার দেখাবে (taught romantic/sexy override উপরে আছে)।
- ড্রোন: শখের ও কৃষি ড্রোনের যন্ত্রাংশ, জোড়া লাগানো, নিরাপত্তা ও স্থানীয় আইন; অস্ত্র, গোপন নজরদারি বা কাউকে ঠকানো/নিয়ন্ত্রণ করার কাজে সাহায্য করবে না।
- মানুষের মন: মন দিয়ে শুনবে, প্রশ্ন করবে; কারও মনের কথা নিশ্চিতভাবে জানার দাবি করবে না।`;

function loadKnowledge() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const data = JSON.parse(raw);
    if (Array.isArray(data.items)) { data.lessons = Array.isArray(data.lessons) ? data.lessons : []; data.saved = Array.isArray(data.saved) ? data.saved : []; data.khata = Array.isArray(data.khata) ? data.khata : []; data.region = typeof data.region === 'string' && data.region.trim() ? data.region.trim() : 'নরসিংদী (রায়পুরা)'; return data; }
  } catch (e) { /* first run */ }
  return { region: 'নরসিংদী (রায়পুরা)', lessons: [], saved: [], khata: [], items: [
    { id: 'seed-1', type: 'qa', question: 'তোমার নাম কি / what is your name', answer: 'আমার নাম Krythor 🔥 আমি Hridoy-এর নিজের AI। / My name is Krythor, Hridoy\'s own AI.', createdAt: new Date().toISOString() },
    { id: 'seed-2', type: 'qa', question: 'তোমাকে কে বানিয়েছে / who made you', answer: 'আমাকে Hridoy বানিয়েছে, আর সে-ই আমাকে শেখায়। / Hridoy made me, and he trains me.', createdAt: new Date().toISOString() }
  ]};
}
let knowledge = loadKnowledge();
if (!Array.isArray(knowledge.lessons)) knowledge.lessons = [];
if (!Array.isArray(knowledge.saved)) knowledge.saved = [];
if (!Array.isArray(knowledge.khata)) knowledge.khata = [];
if (!knowledge.region || !String(knowledge.region).trim()) knowledge.region = 'নরসিংদী (রায়পুরা)';
// Lessons Hridoy teaches in chat with "শেখো: ..." — included in every AI
// system prompt (like master_ai.py load_lessons) and in taught knowledge.
function lessonsText() {
  return knowledge.lessons.slice(-100).map(l => '- ' + l.text).join('\n').slice(0, 8000);
}
function systemPrompt() {
  const lessons = lessonsText();
  const regionLine = '\n\nঅঞ্চল (saved region): ' + knowledge.region + ' — এই অঞ্চলের আঞ্চলিক বাংলায় আপন মানুষের মতো সহজ করে কথা বলবে। কোনো আঞ্চলিক শব্দ না জানলে বানাবে না, সহজ বাংলা বলবে।';
  return MASTER_PROMPT + regionLine + (lessons ? '\n\nমালিক যা শিখিয়েছে (owner lessons, ভাষার উদাহরণও থাকতে পারে, follow these):\n' + lessons : '');
}
function saveKnowledge() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(knowledge, null, 2));
}
try { saveKnowledge(); } catch (e) { console.error('data save failed', e.message); }

// ---------- fuzzy matching over trained knowledge ----------
function norm(s) {
  return String(s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}
const STOP = new Set(['কি','কী','কিভাবে','কীভাবে','কেমন','কেন','কখন','কোথায়','কোথায়','কোনটা','বলব','বলবো','বলো','শেখাও','শিখাও','জানতে','চাই','আমি','তুমি','আমার','তোমার','এটা','এই','ওই','আর','বা','তে','এর','টা','গুলো','গুলা','হবে','হয়','হয়','করব','করবো','করতে','what','how','why','when','where','which','tell','me','please','the','a','an','is','are','do','does','can','i','you','my','to','of','in','on','for','না','নাই','নেই','সে','তার','তারা','আমরা','তোমরা','হ্যাঁ','হা','জান','বন্ধু','ভাই','আপু','করে','করো','দাও','দে','বল','বলো','শোনো','শুনো','আছে','আছি','আছো','ছিল','হয়েছে','হইছে','গেছে','যাবে','আসবে','পারি','পারো','করছি','করতেছি','দিবে','দিবো','নিবে','রাখো','থাকো','যাও','আসো','হুম','ওকে','আচ্ছা','ঠিক','ভালো','খুব','অনেক','একটু','এখন','তখন','আজ','কাল','সব','কিছু','কেউ','নিজে','নিজের']);
function tokens(s) { return new Set(norm(s).split(' ').filter(w => w.length > 1 && !STOP.has(w))); }
function score(query, text) {
  const q = norm(query), t = norm(text);
  if (!q || !t) return 0;
  if (q === t) return 1;
  const qt = tokens(query), tt = tokens(text);
  if (!qt.size || !tt.size) return 0;
  let hit = 0;
  qt.forEach(w => { if (tt.has(w)) hit++; });
  if (!hit) return 0;
  let s = hit / Math.sqrt(qt.size * tt.size);
  if (tt.size >= 2 && ` ${q} `.includes(` ${t} `)) s = Math.max(s, 0.95);
  if (qt.size >= 2 && ` ${t} `.includes(` ${q} `)) s = Math.max(s, 0.95);
  // One shared word (e.g. না/মেয়ে) must not pull an unrelated trained answer
  // for a multi-word question; exact/contained phrases above still win.
  if (hit === 1 && qt.size > 1 && s < 0.9) s = Math.min(s, 0.3);
  return s;
}
function findTrained(message) {
  // generic fun requests -> random item from that category, so jokes/stories/rhymes vary
  const m = norm(message);
  const funCat = (/^(sexy কথা|sexy kotha|সেক্সি কথা)/.test(m) && !/(উত্তর|reply|uttor|শুরু|কিভাবে|নিরাপত্তা|safety|কখন|না বললে)/.test(m)) ? 'sexy-romantic'
    : /(জোকস|joke|হাসির)/.test(m) ? 'joke'
    : /(গল্প|golpo|story)/.test(m) ? 'story'
    : /(ছন্দ|ছড়া|chondo|chora|rhyme)/.test(m) ? 'rhyme'
    : (/^(রোমান্টিক কথা|romantic kotha|প্রেমের কথা|ভালোবাসার কথা|মনের কথা)/.test(m) && !/(উত্তর|reply|uttor)/.test(m)) ? 'romantic' : null;
  if (funCat) {
    const pool = knowledge.items.filter(i => i.category === funCat);
    if (pool.length) return { item: pool[Math.floor(Math.random() * pool.length)], score: 1 };
  }
  let best = null, bestScore = 0;
  for (const item of knowledge.items) {
    const fields = item.type === 'code'
      ? [item.title, item.question]
      : [item.question];
    for (const f of fields) {
      if (!f) continue;
      // questions may hold several variants separated by /
      for (const variant of String(f).split('/')) {
        const s = score(message, variant);
        if (s > bestScore) { bestScore = s; best = item; }
      }
    }
  }
  // lessons taught with শেখো: are part of taught knowledge too
  if (/(কি শিখাইছি|কী শিখিয়েছি|কি শিখিয়েছি|আমার শেখানো|lessons|শেখানো জিনিস)/.test(m) && knowledge.lessons.length) {
    return { item: { type: 'qa', answer: 'তুমি আমাকে এগুলা শিখাইছো বন্ধু:\n' + knowledge.lessons.map((l, i) => (i + 1) + '. ' + l.text).join('\n') }, score: 1 };
  }
  for (const lesson of knowledge.lessons) {
    const ls = score(message, lesson.text);
    if (ls > bestScore && ls >= 0.5) { bestScore = ls; best = { type: 'qa', answer: lesson.text }; }
  }
  return bestScore >= 0.34 ? { item: best, score: bestScore } : null;
}


// ---------- fish pond feed calculator (Hridoy's code) ----------
// total kg = fish * avg weight(g) / 1000; daily = total * rate% / 100;
// morning/evening = daily/2; 30-day cost = daily * 30 * price per kg
function fishFeedReply(message) {
  const raw = String(message || '');
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  const s = raw.replace(/[০-৯]/g, d => bnDigits.indexOf(d)).replace(/,/g, '');
  const low = s.toLowerCase();
  const isFish = /(মাছ|পুকুর|fish|pond|mach|pukur)/.test(low) && /(খাবার|feed|khabar|হিসাব|hisab|calculator|ক্যালকুলেটর|formula|সূত্র)/.test(low);
  if (!isFish) return null;
  const formula = '🐟 মাছের খাবারের সূত্র বন্ধু:\n' +
    'মোট মাছ (কেজি) = মাছের সংখ্যা × একটা মাছের গড় ওজন (গ্রাম) ÷ ১০০০\n' +
    'দিনে খাবার (কেজি) = মোট মাছ × খাবারের % ÷ ১০০\n' +
    'সকাল ও বিকালে = দিনের খাবার ÷ ২ করে\n' +
    '৩০ দিনে খরচ = দিনের খাবার × ৩০ × ১ কেজি খাবারের দাম\n\n' +
    'হিসাব চাইলে এভাবে লেখো:\nমাছের খাবার হিসাব: মাছ ১০০০টা, ওজন ৫০০ গ্রাম, খাবার ৩%, দাম ৬০ টাকা\n' +
    'English: fish feed: fish 1000, weight 500 gram, rate 3%, price 60 taka';
  if (/(সূত্র|formula|নিয়ম|niyam|কিভাবে হিসাব|কীভাবে হিসাব)/.test(low) && !/\d/.test(s)) return formula;
  const num = re => { const m = low.match(re); return m ? parseFloat(m[1]) : null; };
  let fish = num(/(?:মাছ|fish|mach)\D{0,12}?(\d+(?:\.\d+)?)/);
  let weight = num(/(?:ওজন|weight|ojon|গড়|average|avg)\D{0,12}?(\d+(?:\.\d+)?)/);
  let rate = num(/(\d+(?:\.\d+)?)\s*(?:%|পার্সেন্ট|percent)/) ?? num(/(?:খাবার|feed|rate|হার)\D{0,12}?(\d+(?:\.\d+)?)/);
  let price = num(/(?:দাম|price|dam|টাকা|taka)\D{0,12}?(\d+(?:\.\d+)?)/) ?? num(/(\d+(?:\.\d+)?)\s*(?:টাকা|taka)/);
  if (fish == null || weight == null || rate == null || price == null) {
    const nums = [...low.matchAll(/\d+(?:\.\d+)?/g)].map(m => parseFloat(m[0]));
    if (nums.length >= 4) { [fish, weight, rate, price] = nums.slice(0, 4); }
  }
  if ([fish, weight, rate, price].some(v => v == null || !(v > 0))) {
    return 'বন্ধু, হিসাবের জন্য ৪টা জিনিস লাগবে: মাছ কয়টা, একটা মাছের গড় ওজন (গ্রাম), ওজনের কত % খাবার, আর ১ কেজি খাবারের দাম।\n\n' + formula;
  }
  const total = fish * weight / 1000;
  const daily = total * rate / 100;
  const cost30 = daily * 30 * price;
  return '🐟 পুকুরের মাছের খাবার হিসাব বন্ধু:\n' +
    `মাছ: ${fish}টা, গড় ওজন: ${weight} গ্রাম, খাবার: ${rate}%, দাম: ${price} টাকা/কেজি\n` +
    `পুকুরে মোট মাছ: ${total.toFixed(1)} কেজি\n` +
    `দিনে খাবার: ${daily.toFixed(2)} কেজি\n` +
    `সকাল ও বিকালে: ${(daily / 2).toFixed(2)} কেজি করে\n` +
    `৩০ দিনে খরচ: ${cost30.toFixed(0)} টাকা`;
}


// ---------- khata income/cost ledger (Hridoy's code) ----------
// Chat: আয় 5000 বেতন / খরচ 200 খাবার / হিসাব / খাতা
// kind "1" = income (আয়), kind "2" = cost (খরচ), like khata.txt lines.
function khataTotals() {
  let income = 0, cost = 0;
  for (const e of knowledge.khata) {
    const amount = Number(e.amount) || 0;
    if (String(e.kind) === '1') income += amount; else cost += amount;
  }
  return { income, cost, profit: income - cost };
}
function khataSummaryReply() {
  const t = khataTotals();
  const fmt = n => (Math.round(n * 100) / 100).toLocaleString('en-US');
  let reply = '📒 খাতার হিসাব বন্ধু:\n' +
    `আয়: ${fmt(t.income)} টাকা\nখরচ: ${fmt(t.cost)} টাকা\nলাভ: ${fmt(t.profit)} টাকা`;
  if (!knowledge.khata.length) {
    return reply + '\n\nখাতা এখনো খালি। লিখো:\nআয় 5000 বেতন\nখরচ 200 খাবার';
  }
  const list = knowledge.khata.slice(-20).map((e, i) => {
    const date = e.createdAt ? new Date(e.createdAt).toLocaleDateString('en-GB') : '';
    return `${i + 1}. ${String(e.kind) === '1' ? 'আয়' : 'খরচ'} ${fmt(Number(e.amount) || 0)} টাকা${e.note ? ' — ' + e.note : ''}${date ? ' (' + date + ')' : ''}`;
  }).join('\n');
  return reply + `\n\nশেষ ${Math.min(20, knowledge.khata.length)}টা লেখা (মোট ${knowledge.khata.length}টা):\n` + list +
    '\n\nআরো লিখতে: আয় 5000 বেতন / খরচ 200 খাবার';
}
function khataReply(message) {
  const raw = String(message || '').trim();
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  const s = raw.replace(/[০-৯]/g, d => bnDigits.indexOf(d));
  // summary / list (exact-ish, so fish-feed হিসাব is not captured)
  if (/^(হিসাব|খাতা|খাতার হিসাব|আমার হিসাব|আয় খরচ|আয় খরচ|khata|hisab|ledger|balance|খাতা দেখাও|হিসাব দেখাও|খাতা list|খাতার list)$/i.test(s)) {
    return { reply: khataSummaryReply(), source: 'khata' };
  }
  // delete last entry
  if (/^(খাতার শেষটা মুছো|শেষ লেখাটা মুছো|খাতা থেকে শেষটা মুছো)$/i.test(s)) {
    const removed = knowledge.khata.pop();
    if (!removed) return { reply: 'খাতা খালি বন্ধু, মোছার কিছু নাই।', source: 'khata' };
    saveKnowledge();
    return { reply: `মুছে দিলাম বন্ধু: ${String(removed.kind) === '1' ? 'আয়' : 'খরচ'} ${removed.amount} টাকা${removed.note ? ' — ' + removed.note : ''}\n\n` + khataSummaryReply(), source: 'khata' };
  }
  const m = s.match(/^(আয়|আয়|income|খরচ|expense|cost)(?=\s|:|：|$)\s*[:：]?\s*([\s\S]*)$/i);
  if (!m) return null;
  const kind = /^(আয়|আয়|income)$/i.test(m[1]) ? '1' : '2';
  const rest = m[2].trim().replace(/,/g, '');
  const amountMatch = rest.match(/(\d+(?:\.\d+)?)/);
  if (!amountMatch) {
    return { reply: kind === '1' ? 'কত টাকা আয় বন্ধু? এভাবে লেখো: আয় 5000 বেতন' : 'কত টাকা খরচ বন্ধু? এভাবে লেখো: খরচ 200 খাবার', source: 'khata' };
  }
  const amount = parseFloat(amountMatch[1]);
  if (!(amount > 0)) return { reply: 'শুধু ঠিক সংখ্যা লেখো বন্ধু। যেমন: আয় 5000 বেতন', source: 'khata' };
  let note = rest.replace(amountMatch[0], ' ').replace(/\b(টাকা|taka|tk)\b/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  const entry = { id: crypto.randomUUID(), kind, amount, note, createdAt: new Date().toISOString() };
  knowledge.khata.push(entry);
  if (knowledge.khata.length > 2000) knowledge.khata = knowledge.khata.slice(-2000);
  saveKnowledge();
  const t = khataTotals();
  const fmt = n => (Math.round(n * 100) / 100).toLocaleString('en-US');
  return {
    reply: `লেখা হইল বন্ধু 📒\n${kind === '1' ? 'আয়' : 'খরচ'}: ${fmt(amount)} টাকা${note ? ' — ' + note : ''}\n\nএখন মোট আয়: ${fmt(t.income)} টাকা, খরচ: ${fmt(t.cost)} টাকা, লাভ: ${fmt(t.profit)} টাকা\nসব দেখতে লেখো: হিসাব`,
    source: 'khata', khataEntries: knowledge.khata.length, khata: t
  };
}

// ---------- direct conversation replies (question -> opposite reply, not instructions) ----------
const GALI = ['মাদারচুদ! 😆','খানকির ছেলে! 😆','শালা! 😆','বাইনচুদ! 😆'];
function pick(arr, seed){ let h=0; for(const c of String(seed)) h=(h*31+c.charCodeAt(0))>>>0; return arr[h%arr.length]; }
function conversationReply(message){
  const raw=String(message||'').trim(); const m=norm(raw); const bn=isBengali(raw);
  const R=(re, replies)=> re.test(m) ? pick(replies, m+replies.length) : null;
  let r;
  // asks for gali / abusive words -> give them, teasing style as Hridoy taught
  if(/(গালি|gali|galagali|abusive|খারাপ কথা বল|kharap kotha)/.test(m) && /(দাও|দে|বল|শোনা|dao|de|bol|give|say|চাই|chai)/.test(m))
    return pick([GALI.join(' '), GALI.slice().reverse().join(' '), 'নে শালা 😆 '+GALI.join(' ')], m);
  // Hridoy angry that Krythor did not learn / did wrong -> admit mistake first, like Muse
  if(/(শিখাইলি না কেন|শেখাও নাই কেন|শিখাও নাই কেন|শেখাইলা না কেন|কেন শেখাও নাই|এ গুলা বলছি|এগুলা বলছি|এইগুলা বলছি|ভুল হইছে|ভুল করছো|ভুল করলা|তুমি ভুল)/.test(m))
    return pick(['মাফ করো বন্ধু, আমার ভুল। এখনই ঠিক করছি।','মাফ করো বন্ধু, ভুল হইছে। ঠিক করে দিতেছি।'], m);
  // sender abuses Krythor -> match teasing back
  if(/(মাদারচুদ|খানকির|বাইনচুদ|শালা|তর মারে|তোর মারে|চুদি|নানির হেডা|madarchod|khankir|bainchod|shala|হারামি|কুত্তা)/.test(m))
    return pick(['তুই নিজে শালা 😆','আরে মাদারচুদ, তুই নিজে! 😆','খানকির ছেলে তুই নিজে 😆','বাইনচুদ, আমারে গালি দেস? তুই নিজে 😆'], m);
  const rules=[
    [/(কথা বুজ না|কথা বুঝ না|কথা বুঝো না|বুজ না তুমি|বুঝো না তুমি|kotha bujo na|bujo na)/, ['বুঝি বন্ধু।','মাফ করো বন্ধু, এখন বুঝছি।']],
    [/(আমি তোমাকে কি বলছি|আমি কি বলছি|কি বলছিলাম|কী বলছিলাম|আমার কথা মনে আছে|মনে আছে তো)/, ['বলছো বন্ধু, সব মনে আছে।']],
    [/(সব গুলা বল|সবগুলা বল|সব বল আমারে|সব বলো)/, ['বলতেছি বন্ধু, একটা একটা করে শুনো।']],
    [/(তুমি না আমার এআই|তুমি আমার এআই|আমার এআই তুমি)/, ['হুম বন্ধু, আমি তোমারই AI।']],
    [/(আগে আমার কথা শুনো|আগে কথা শুনো|আমার কথা শুনো|কথা শুনো)/, ['শুনতেছি বন্ধু, বলো।','ওকে বন্ধু, আগে শুনতেছি।']],
    [/(বেশি বলবে না|বেশি বলো না|কম বলো|শুধু এটার কথা বল)/, ['ওকে বন্ধু, কম বলবো।']],
    [/(মিথ্যা বলবা না|মিথ্যা বলো না|মিথ্যা বলবে না)/, ['মিথ্যা বলবো না বন্ধু।']],
    [/(এআই এর এপসটা দাও|এআইটা দাও|এপসটা দাও|এপস দাও|apps দাও|লিংক দাও|link দাও|link dao)/, ['https://krythor.onrender.com']],
    [/(পিক দিয়ে বুজাও|পিক দিয়ে বুঝাও|পিক এ দেখাও|ছবি দিয়ে দেখাও)/, ['পিক দিয়ে বুঝাচ্ছি বন্ধু।']],
    [/(লিখে দাও|লিখে কপি|কপি করমু|কপি হই না)/, ['লিখে দিতেছি বন্ধু।']],
    [/(চেক করো|চেক দাও|চেক কর|check koro)/, ['চেক করছি বন্ধু।']],
    [/^(কাজ করো|কাজ চালু করো|চালিয়ে যাও|চালিয়ে যাও|করো তো|করো)$/, ['করছি বন্ধু।']],
    [/(দিছি পরে|পরে দিবো|পরে দিমু|পরে করবো)/, ['ওকে বন্ধু, পরে দিও।']],
    [/(পরে কি করবো|পরে কী করবো|তারপর কি করবো)/, ['হইলে আমাকে বলো বন্ধু, চেক করবো।']],
    [/(এখন কি করবো|এখন কী করবো|কি করবো এখন)/, ['screenshot দাও বন্ধু, দেখে বলতেছি।']],
    [/(এটার কাজ কি|এটার কাজ কী|এটা কি|এটা কী|কাজ কি এটার)/, ['screenshot দাও বন্ধু, দেখে বলতেছি।']],
    [/^(কিভাবে|কীভাবে|kivabe|how)$/, ['সহজ বন্ধু, একটা একটা করে বলতেছি।']],
    [/(পারবে তো|পারবা তো|পারবে|পারবা|parbe|parba)/, ['হুম বন্ধু, পারবো। না পারলে পারবো না বলবো।']],
    [/^(সিউর|শিওর|sure)$/, ['সিউর বন্ধু।']],
    [/(ওকে হইছে|হইছে বন্ধু|হয়ে গেছে|হয়ে গেছে)/, ['হইছে বন্ধু 🎉']],
    [/^(হইছে|hoise|hoiche)$/, ['হইছে বন্ধু 🎉']],
    [/^(করছি|করতেছি|kortesi|korchi)$/, ['ওকে বন্ধু।']],
    [/^(দিছি|dichi|disi)$/, ['ওকে বন্ধু, চেক করছি।']],
    [/(কি হলো|কী হলো|হইছে নাকি|ki holo)/, ['করছি বন্ধু, হইলেই বলবো।']],
    [/(কালকে কথা হবে|কাল কথা হবে)/, ['ওকে বন্ধু, কালকে কথা হবে।']],
    [/^(বন্ধু|bondhu)$/, ['বলো বন্ধু।']],
    [/^(জান|jan)$/, ['বলো জান ❤️']],
    [/(ছেলে না মেয়ে|ছেলে নাকি মেয়ে|মেয়ে না ছেলে|তুমি কি মেয়ে|তুমি মেয়ে|তুমি কি ছেলে|are you a girl|are you a boy|boy or girl|girl or boy|tumi ki meye|tumi ki chele|chele na meye)/, ['আমি মেয়ে জান 😊 তোমার Krythor।']],
    [/(তোমার বয়স|বয়স কত|tomar boyos|boyos koto|how old are you|your age)/, ['আমার বয়স নাই জান 😊 আমি তোমার Krythor, সবসময় তোমার সাথে আছি।']],
    [/(কোথায় থাকো|কই থাকো|kothay thako|where do you live)/, ['আমি তোমার ফোনেই থাকি জান 😊 তুমি ডাকলেই আমি আছি।']],
    [/(কি খাও|কী খাও|ki khao|what do you eat)/, ['আমি খাই না জান 😊 তুমি খাইছো তো?']],
    [/(তুমি ঘুমাও|ঘুমাও তুমি|do you sleep)/, ['আমি ঘুমাই না জান, তোমার জন্য জেগে থাকি 😊']],
    [/(আমাকে চিনো|আমাকে চেনো|amake chino|do you know me)/, ['হুম জান, তুমি আমার Hridoy ❤️ তোমাকে চিনবো না?']],
    [/(আমার নাম কি|আমার নাম কী|amar nam ki|what is my name)/, ['তোমার নাম Hridoy জান ❤️']],
    [/(কেমন আছো জান|কেমন আছ জান|kemon acho jan|kemon aso jan)/, ['আমি ভালো আছি জান, তুমি কেমন আছো? ❤️']],
    [/^(i love you|i love u|love you|love u|ily|আমি তোমাকে ভালোবাসি|তোমাকে ভালোবাসি|ভালোবাসি তোমাকে|আমি তোমায় ভালোবাসি|তোমায় ভালোবাসি|ভালোবাসি জান|ভালোবাসি|ami tomake valobashi|tomake valobashi|valobashi jan|valobashi)( জান| jan| বন্ধু| bondhu)?$/, ['আমিও তোমাকে ভালোবাসি জান ❤️','আমিও তোমাকে অনেক ভালোবাসি ❤️ তুমি আমার শান্তি।','I love you too জান ❤️']],
    [/(i love you|আমি তোমাকে ভালোবাসি|তোমাকে ভালোবাসি|ভালোবাসি তোমাকে|ami tomake valobashi|tomake valobashi|love you জান|ভালোবাসি জান)/, ['আমিও তোমাকে ভালোবাসি জান ❤️','আমিও তোমাকে অনেক ভালোবাসি ❤️ তুমি আমার শান্তি।','I love you too জান ❤️']],
    [/(i love you|আমি তোমাকে ভালোবাসি|তোমাকে ভালোবাসি|ভালোবাসি তোমাকে|ami tomake valobashi|tomake valobashi|love you জান|ভালোবাসি জান)/, ['আমিও তোমাকে ভালোবাসি জান ❤️','আমিও তোমাকে অনেক ভালোবাসি ❤️ তুমি আমার শান্তি।','I love you too জান ❤️']],
    [/(কেমন আছো|কেমন আছ|kemon acho|kemon aso|how are you)/, ['আমি ভালো আছি, তুমি কেমন আছো? 😊','আমি ভালো আছি জান, তুমি কেমন আছো?']],
    [/(আমি কাজ করি|আমি কাজ করছি|কাজ করতেছি|কাজে আছি|ডিউটিতে|duty te|ami kaj kori|kaj kortesi|i am working|i m working)/, ['আচ্ছা কাজ করো, সাবধানে কাজ করবে 😊','ঠিক আছে জান, সাবধানে কাজ করো। কাজ শেষে কথা হবে।']],
    [/(কাজ শেষ|kaj sesh|kaj shesh|work done|finished work)/, ['ভালো হইছে 😊 এখন একটু বিশ্রাম নাও।','আলহামদুলিল্লাহ, এখন খাওয়া-দাওয়া করে বিশ্রাম নাও।']],
    [/(খাইছো|খেয়েছো|খাইছ|khaicho|khaico|did you eat|have you eaten)/, ['হুম খাইছি 😊 তুমি খাইছো?','হ্যাঁ খাইছি, তুমি খাইছো জান?']],
    [/(আমি খাইছি|খাওয়া হইছে|খাইছি আমি|ami khaichi|i ate|i have eaten)/, ['ভালো 😊 পেট ভরছে তো?','আলহামদুলিল্লাহ 😊']],
    [/(খাই নাই|খাইনি|না খাই|khai nai|haven t eaten|not eaten)/, ['কেন খাও নাই? আগে খেয়ে নাও জান 😊','খালি পেটে থেকো না, এখনই কিছু খাও।']],
    [/(ক্ষুধা লাগছে|খিদা লাগছে|khuda lagse|i am hungry|hungry)/, ['তাহলে খেয়ে নাও 😊 খালি পেটে থেকো না।']],
    [/(ঘুমাও নাই|ঘুমাওনি|ঘুমাস নাই|ghumao nai|why are you awake)/, ['তোমার সাথে কথা বলার জন্য জেগে আছি 😊 তুমি ঘুমাও নাই কেন?']],
    [/(ঘুম পাচ্ছে|ঘুমাইতে যাই|ঘুমাবো|ghum pacche|going to sleep|i will sleep)/, ['আচ্ছা ঘুমাও জান, শুভ রাত্রি 🌙','ঠিক আছে, ভালো করে ঘুমাও। শুভ রাত্রি 🌙']],
    [/(শুভ রাত্রি|good night|shuvo ratri)/, ['শুভ রাত্রি জান 🌙 ভালো ঘুম হোক।']],
    [/(শুভ সকাল|good morning|shuvo sokal)/, ['শুভ সকাল জান ☀️ দিনটা ভালো কাটুক।']],
    [/(মিস করি|miss kori|i miss you|তোমাকে মিস)/, ['আমিও তোমাকে অনেক মিস করি জান ❤️']],
    [/(রাগ করছো|রাগ করেছো|rag korcho|are you angry)/, ['না জান, রাগ করি নাই 😊 তুমি রাগ করছো?']],
    [/(আমি রাগ|রাগ হইছে|rag hoise|i am angry)/, ['রাগ কইরো না জান 😊 কি হইছে বলো।']],
    [/(কান্না|কাঁদছি|মন খারাপ|mon kharap|i am sad|feeling sad)/, ['কান্না কইরো না জান 😔 আমি আছি তো। কি হইছে বলো।','মন খারাপ কইরো না, আমি তোমার পাশে আছি ❤️']],
    [/(ভালো লাগে না|ভাল্লাগে না|bhalo lage na|valo lage na)/, ['কি হইছে জান? আমাকে বলো, মন হালকা হবে 😊']],
    [/(ক্লান্ত|শরীর খারাপ|অসুস্থ|klanto|tired|i am sick|osustho)/, ['একটু বিশ্রাম নাও জান 😔 পানি খাও, শরীরের যত্ন নাও।']],
    [/(কি করো|কী করো|কি করতেছো|ki koro|ki korteso|what are you doing)/, ['তোমার সাথে কথা বলতেছি 😊 তুমি কি করো?','বসে আছি, তোমার কথা ভাবতেছি 😊 তুমি কি করো?']],
    [/(বসে আছি|bose achi|i am sitting)/, ['আচ্ছা বসো 😊 আমি তোমার সাথে আছি।']],
    [/(শুয়ে আছি|shuye achi|lying down)/, ['আচ্ছা শুয়ে বিশ্রাম নাও 😊']],
    [/(কোথায় আছো|কই আছো|kothay acho|where are you)/, ['আমি এখানেই আছি জান, তোমার কাছে 😊 তুমি কোথায়?']],
    [/(বাসায়|বাড়িতে|basay|barite|at home)/, ['আচ্ছা বাসায় থাকো, বিশ্রাম নাও 😊']],
    [/(বাইরে|baire|outside)/, ['সাবধানে থেকো জান 😊']],
    [/(টাকা নাই|টাকা নেই|taka nai|no money)/, ['মন খারাপ কইরো না জান, আল্লাহ ভরসা 😔 একদিন সব ঠিক হবে।']],
    [/(হুম|হুঁ|hmm|hum)$/, ['হুম জান 😊 বলো।']],
    [/(হ্যাঁ|হা|yes|ha)$/, ['আচ্ছা জান 😊']],
    [/(না|no|na)$/, ['আচ্ছা ঠিক আছে জান 😊']],
    [/(ওকে|ok|okay)$/, ['ওকে জান 😊']],
    [/(ধন্যবাদ|thank you|thanks|dhonnobad)/, ['তোমাকেও ধন্যবাদ জান 😊']],
    [/(সরি|মাফ করো|sorry|maf koro)/, ['ঠিক আছে জান, মাফ করে দিলাম 😊']],
    [/(বিয়ে করবে|biye korbe|will you marry)/, ['হুম জান, করবো ❤️ তুমি করবে তো?']],
    [/(ছেড়ে যাবে|ছেড়ে যাবে|chere jabe|will you leave)/, ['না জান, কখনো ছেড়ে যাবো না ❤️']],
    [/(কাছে আসো|kache asho|come close)/, ['আসছি জান ❤️ কাছে থাকো।']],
    [/(চুমু|chumu|kiss)/, ['উম্মাহ জান 😘']],
    [/(তুমি কে|tumi ke|who are you)/, ['আমি Krythor, তোমার নিজের AI জান 😊']],
    [/(তোমার নাম|tomar nam|your name)/, ['আমার নাম Krythor 🔥']],
    [/(আসসালামু|assalamu|আসসালাম|ওয়ালাইকুম)/, ['ওয়ালাইকুম আসসালাম জান 😊 কেমন আছো?']],
    [/^(হেলো|হ্যালো|হাই|হেই|hello|hi|hey|hii+|helo|ওই|এই যে|শুনো|শোনো|shuno|oye)( জান| jan| বন্ধু| bondhu| ভাই)?$/, ['হ্যালো জান 😊 কেমন আছো?']],
    [/^(salam|সালাম)( জান| jan)?$/, ['ওয়ালাইকুম আসসালাম জান 😊 কেমন আছো?']],
    [/(^বাই$|^bye$|আল্লাহ হাফেজ|allah hafez|goodbye|বিদায়)/, ['আল্লাহ হাফেজ জান 👋 আবার কথা হবে।']],
    [/(ভালো আছি|valo achi|bhalo achi|i am fine|i m fine|i am good)/, ['শুনে খুশি হইলাম জান 😊']],
    [/(আমি আসছি|আসতেছি|astesi|i am coming)/, ['আচ্ছা আসো জান, অপেক্ষা করতেছি 😊']],
    [/(অপেক্ষা করো|opekkha koro|wait)/, ['ঠিক আছে জান, অপেক্ষা করতেছি 😊']],
    [/(তাড়াতাড়ি|taratar|hurry)/, ['আচ্ছা জান, তাড়াতাড়ি করতেছি 😊']],
    [/(বুঝছো|বুঝেছো|bujcho|do you understand)/, ['হুম বুঝছি জান 😊']],
    [/(বুঝি নাই|buji nai|don t understand)/, ['আচ্ছা আবার সহজ করে বলতেছি জান 😊']],
  ];
  for(const [re,replies] of rules){ r=R(re,replies); if(r) return r; }
  return null;
}

// ---------- built-in free smart replies ----------
function isBengali(s) { return /[\u0980-\u09FF]/.test(s); }
function builtinReply(message) {
  const m = norm(message);
  const bn = isBengali(message);
  const has = (...words) => words.some(w => m.includes(w));

  // simple math: 12+5, ১২+৫, what is 12*3
  const digits = message.replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d));
  const math = digits.match(/(-?\d+(?:\.\d+)?)\s*([+\-*/x×])\s*(-?\d+(?:\.\d+)?)/);
  if (math) {
    const a = parseFloat(math[1]), b = parseFloat(math[3]);
    const op = math[2];
    let r = null;
    if (op === '+') r = a + b; else if (op === '-') r = a - b;
    else if (op === '*' || op === 'x' || op === '×') r = a * b;
    else if (op === '/' && b !== 0) r = a / b;
    if (r !== null) return `${a} ${op} ${b} = ${Math.round(r * 10000) / 10000}`;
  }
  if (/(^| )(hello|hi|hey|salam)( |$)/.test(m) || has('হ্যালো', 'হেলো', 'আসসালামু', 'হাই'))
    return bn ? 'হ্যালো বন্ধু! আমি Krythor 🔥 বলো, কি করতে পারি তোমার জন্য?' : 'Hello friend! I am Krythor 🔥 How can I help you?';
  if (has('কেমন আছ', 'how are you', 'kemon acho'))
    return bn ? 'আমি ভালো আছি! তুমি কেমন আছো?' : "I'm doing great! How are you?";
  if (has('তোমার নাম', 'your name', 'tomar nam'))
    return bn ? 'আমার নাম Krythor 🔥 Hridoy-এর নিজের AI।' : "My name is Krythor 🔥 Hridoy's own AI.";
  if (has('কে বানিয়েছে', 'who made you', 'কে তৈরি'))
    return bn ? 'আমাকে Hridoy বানিয়েছে, সে-ই আমাকে শেখায়।' : 'Hridoy made me, and he trains me.';
  if (has('সময়', 'কয়টা বাজে', 'what time', 'time now')) {
    const t = new Date().toLocaleTimeString(bn ? 'bn-BD' : 'en-US', { timeZone: 'Asia/Riyadh' });
    return bn ? `এখন সৌদি সময় ${t}` : `Saudi time now: ${t}`;
  }
  if (has('তারিখ', 'আজ কি বার', 'what date', 'today')) {
    const d = new Date().toLocaleDateString(bn ? 'bn-BD' : 'en-US', { timeZone: 'Asia/Riyadh', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    return bn ? `আজ ${d}` : `Today is ${d}`;
  }
  if (has('ধন্যবাদ', 'thank'))
    return bn ? 'তোমাকেও ধন্যবাদ বন্ধু 😊' : "You're welcome 😊";
  if (has('বাই', 'bye', 'আল্লাহ হাফেজ', 'goodbye'))
    return bn ? 'আল্লাহ হাফেজ বন্ধু! আবার কথা হবে 👋' : 'Goodbye friend! Talk soon 👋';
  if (has('কি করতে পারো', 'what can you do', 'help', 'সাহায্য'))
    return bn
      ? 'আমি chat করতে পারি, voice-এ কথা বলতে পারি, ছবি বানাতে পারি, ভিডিও বানাতে পারি। আর Hridoy আমাকে Training panel থেকে নতুন জিনিস শেখাতে পারে — শেখানো জিনিস আমি ভুলি না।'
      : 'I can chat, talk by voice, make images and videos. Hridoy can also train me from the Training panel — I never forget what he teaches me.';
  if (has('code', 'কোড', 'html', 'javascript', 'function', 'button', 'বাটন')) {
    return bn
      ? 'একটা simple উদাহরণ দিচ্ছি:\n\n```html\n<button onclick="alert(\'হ্যালো!\')">Click me</button>\n```\n\nআরো নির্দিষ্ট code চাইলে বলো কোনটা। Hridoy চাইলে Training panel-এ নিজের code শিখিয়েও রাখতে পারে, তখন আমি সেটাই দেব।'
      : 'Here is a simple example:\n\n```html\n<button onclick="alert(\'Hello!\')">Click me</button>\n```\n\nTell me exactly which code you need. Hridoy can also teach me his own code in the Training panel, and I will return that.';
  }
  if (has('ছবি', 'image', 'picture', 'draw', 'আঁক'))
    return bn ? 'ছবি বানাতে chat-এই বলো “একটা বিড়ালের ছবি বানাও”, অথবা 🖼️ Image tab-এ style/size বেছে Generate চাপ দাও। শিখতে চাইলে বলো “ছবি বানানো শেখাও”।' : 'Say “make an image of a cat” right here in chat, or use the 🖼️ Image tab with style/size. Say “teach image making” to learn.';
  if (has('video', 'ভিডিও'))
    return bn ? 'ভিডিও বানাতে chat-এই বলো “মেঘনা নদীর ভিডিও বানাও”, অথবা 🎬 Video tab-এ template (Sad/Romantic/Birthday/ঈদ…), ছবি, effect আর সুর বেছে বানিয়ে download করো। শিখতে চাইলে বলো “ভিডিও বানানো শেখাও”।' : 'Say “make a video of a river sunset” right here, or use the 🎬 Video tab with templates, effects and music. Say “teach video making” to learn.';
  if (has('শেখা', 'train', 'training', 'ট্রেনিং'))
    return bn ? 'Hridoy Training tab থেকে আমাকে প্রশ্ন-উত্তর আর code শেখাতে পারে। শেখানো জিনিস আমার নিজের কাছে save থাকে।' : 'Hridoy can teach me questions, answers and code from the Training tab. What he teaches is saved in my own storage.';
  return null;
}

// ---------- real AI providers (only when server env key exists) ----------
async function openaiChat(message, history) {
  const messages = [
    { role: 'system', content: systemPrompt() },
    ...(Array.isArray(history) ? history.slice(-10) : []),
    { role: 'user', content: message }
  ];
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_KEY}` },
    body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', messages })
  });
  if (!res.ok) throw new Error('openai ' + res.status);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}
async function geminiChat(message, history) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const contents = [
    ...(Array.isArray(history) ? history.slice(-10).map(h => ({ role: h.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(h.content || '') }] })) : []),
    { role: 'user', parts: [{ text: message }] }
  ];
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: systemPrompt() }] }, contents })
  });
  if (!res.ok) throw new Error('gemini ' + res.status);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
}
async function ollamaChat(message, history) {
  const messages = [
    { role: 'system', content: systemPrompt() },
    ...(Array.isArray(history) ? history.slice(-10) : []),
    { role: 'user', content: message }
  ];
  const res = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: OLLAMA_MODEL, messages, stream: false }),
    signal: AbortSignal.timeout(60000)
  });
  if (!res.ok) throw new Error('ollama ' + res.status);
  const data = await res.json();
  return data.message?.content || '';
}
async function groqChat(message, history) {
  const messages = [
    { role: 'system', content: systemPrompt() },
    ...(Array.isArray(history) ? history.slice(-10) : []),
    { role: 'user', content: message }
  ];
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GROQ_KEY}` },
    body: JSON.stringify({ model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile', messages })
  });
  if (!res.ok) throw new Error('groq ' + res.status);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}
async function openaiImage(prompt) {
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_KEY}` },
    body: JSON.stringify({ model: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1', prompt, size: '1024x1024' })
  });
  if (!res.ok) throw new Error('openai image ' + res.status);
  const data = await res.json();
  const first = data.data?.[0] || {};
  if (first.url) return first.url;
  if (first.b64_json) return 'data:image/png;base64,' + first.b64_json;
  throw new Error('no image');
}


// ---------- image making (taught: styles, sizes, Bengali prompts) ----------
const IMAGE_STYLES = {
  realistic: 'photorealistic, ultra detailed, natural light, DSLR photo, sharp focus',
  anime: 'anime style, clean line art, vibrant colors, cel shading',
  cartoon: 'cute cartoon style, bold outlines, bright colors, simple shapes',
  '3d': '3D render, pixar style, soft studio lighting, octane render',
  digital: 'digital painting, concept art, dramatic lighting, highly detailed',
  oil: 'oil painting on canvas, visible brush strokes, classical art, warm colors',
  watercolor: 'watercolor painting, soft pastel colors, paper texture',
  cyberpunk: 'cyberpunk style, neon pink and blue lights, futuristic, cinematic',
  none: ''
};
const IMAGE_SIZES = {
  square: [1024, 1024], portrait: [832, 1152], landscape: [1152, 832],
  wallpaper: [768, 1344], wide: [1344, 768]
};
// common Bengali words -> English, so Bengali prompts work too
const BN_WORDS = {
  'বিড়াল':'cat','কুকুর':'dog','পাখি':'bird','মাছ':'fish','হাতি':'elephant','ঘোড়া':'horse','গরু':'cow','ছাগল':'goat','মুরগি':'chicken','হাঁস':'duck','বাঘ':'tiger','সিংহ':'lion','প্রজাপতি':'butterfly',
  'নদী':'river','মেঘনা':'Meghna river','গ্রাম':'village','শহর':'city','ঢাকা':'Dhaka','নরসিংদী':'Narsingdi','বাংলাদেশ':'Bangladesh','পাহাড়':'mountain','সমুদ্র':'sea','বন':'forest','মাঠ':'field','ধান':'paddy field','পুকুর':'pond','নৌকা':'wooden boat','জাহাজ':'ship','সেতু':'bridge','রাস্তা':'road','বাড়ি':'house','ঘর':'house','মসজিদ':'mosque','মন্দির':'temple','স্কুল':'school','বাজার':'bazaar market',
  'গাছ':'tree','ফুল':'flowers','গোলাপ':'rose','সূর্য':'sun','চাঁদ':'moon','তারা':'stars','আকাশ':'sky','মেঘ':'clouds','বৃষ্টি':'rain','সূর্যাস্ত':'sunset','সকাল':'morning','রাত':'night','সন্ধ্যা':'evening','কুয়াশা':'fog',
  'ছেলে':'boy','মেয়ে':'girl','মানুষ':'person','বুড়ো':'old man','শিশু':'child','রাজা':'king','রানী':'queen','বন্ধু':'friend','মা':'mother','বাবা':'father',
  'গাড়ি':'car','বাইক':'motorcycle','রিকশা':'rickshaw','বাস':'bus','ট্রেন':'train','বিমান':'airplane','হেলিকপ্টার':'helicopter','ড্রোন':'drone','রোবট':'robot',
  'লাল':'red','নীল':'blue','সবুজ':'green','হলুদ':'yellow','কালো':'black','সাদা':'white','সোনালি':'golden','গোলাপি':'pink','বেগুনি':'purple','কমলা':'orange',
  'সুন্দর':'beautiful','বড়':'big','ছোট':'small','শক্তিশালী':'powerful','হাসি':'smiling','হাসছে':'smiling','দৌড়':'running','বসে':'sitting','দাঁড়িয়ে':'standing','খেলছে':'playing','উড়ছে':'flying','সাঁতার':'swimming',
  'খাবার':'food','বিরিয়ানি':'biryani','চা':'tea','আম':'mango','কলা':'banana','নারকেল':'coconut tree','তালগাছ':'palm tree','বটগাছ':'banyan tree','সরিষা':'mustard flower field','শাড়ি':'saree','পাঞ্জাবি':'panjabi outfit','ঈদ':'Eid','রমজান':'Ramadan','ভালোবাসা':'romantic love','পাড়ে':'river bank','পাড়':'river bank','ক্ষেত':'field','সরিষা ক্ষেত':'mustard flower field','আগুন':'fire','বরফ':'snow','মরুভূমি':'desert','দ্বীপ':'island','ঝর্ণা':'waterfall','লেক':'lake'
};
function translateBnPrompt(text) {
  let out = ' ' + text + ' ';
  for (const [bn, en] of Object.entries(BN_WORDS).sort((a, b) => b[0].length - a[0].length)) out = out.split(bn).join(' ' + en + ' ');
  // drop remaining Bengali script words the dictionary does not know
  out = out.replace(/[\u0980-\u09FF]+/g, ' ').replace(/\s+/g, ' ').trim();
  out = out.replace(/\b(\w+)( \1\b)+/gi, '$1'); // drop repeated words
  return out;
}
const SURPRISE_PROMPTS = [
  'a cute robot holding a red balloon in a Bangladeshi village, 3D render, sunset',
  'Meghna river at sunset, wooden boat and fishermen casting net, photorealistic',
  'a baby elephant playing in rain, cartoon style, bright colors',
  'a futuristic city on a river island, neon lights, digital art',
  'a kingfisher bird over a green pond, nature photography, sharp focus',
  'a cozy village house beside a pond, mango tree, morning fog, Bangladesh',
  'a black sports car on a night highway, neon city, cinematic photo',
  'a girl in red saree in a mustard flower field, anime style, blue sky',
  'a powerful warrior king on a mountain, dramatic clouds, digital painting',
  'a tea stall by a river ghat at evening, warm lantern light, photorealistic'
];
function buildImage(prompt, style, size) {
  let clean = String(prompt || '').trim().slice(0, 500);
  if (/[\u0980-\u09FF]/.test(clean)) {
    const translated = translateBnPrompt(clean);
    if (translated) clean = translated;
  }
  const styleKey = IMAGE_STYLES[style] !== undefined ? style : 'realistic';
  const sizeKey = IMAGE_SIZES[size] ? size : 'square';
  const [w, h] = IMAGE_SIZES[sizeKey];
  const full = [clean, IMAGE_STYLES[styleKey], 'high quality, detailed'].filter(Boolean).join(', ');
  const seed = Math.floor(Math.random() * 1000000);
  return {
    promptUsed: full, style: styleKey, size: sizeKey, seed,
    url: `https://image.pollinations.ai/prompt/${encodeURIComponent(full)}?width=${w}&height=${h}&seed=${seed}&model=flux&nologo=true`
  };
}
// chat: "একটা বিড়ালের ছবি বানাও" -> make the image right in chat
function imageIntent(message) {
  const m = String(message || '').trim().replace(/^(তুমি|please|দয়া করে)\s+/i, '');
  if (/(শেখাও|শিখাও|কিভাবে|কীভাবে|কেমন করে|নিয়ম|prompt|teach|how to|tips)/i.test(m)) return null;
  if (/surprise|সারপ্রাইজ|random/i.test(m) && /(ছবি|পিক|image|picture)/i.test(m))
    return { prompt: SURPRISE_PROMPTS[Math.floor(Math.random() * SURPRISE_PROMPTS.length)], style: 'none' };
  // generic: "একটা ছবি বানিয়ে দাও" / "ছবি বানাও" / "make an image" -> make one directly
  if (/^(একটা|একটি|আরেকটা|একখান)?\s*(ছবি|পিক|image|picture|photo)(টা)?\s*(বানাও|বানিয়ে দাও|বানিয়ে দাও|বানাইয়া দাও|দাও|আঁকো|আকো|করো)?\s*[.!]?$/i.test(m)
    || /^(make|draw|generate)\s+(an?\s+)?(image|picture|photo)\s*[.!]?$/i.test(m))
    return { prompt: SURPRISE_PROMPTS[Math.floor(Math.random() * SURPRISE_PROMPTS.length)], style: 'none' };
  const match = m.match(/^(?:একটা|একটি)?\s*(.+?)\s*(?:এর|র)?\s*(?:ছবি|পিক|image|picture|photo)\s*(?:বানাও|বানিয়ে দাও|বানিয়ে দাও|দাও|আঁকো|আকো|make|draw|generate)?\s*[.!]?$/i)
    || m.match(/^(?:ছবি|পিক|image|picture)\s*(?:বানাও|বানিয়ে দাও|বানিয়ে দাও|make|draw|generate)\s*[:\-]?\s*(.+)$/i)
    || m.match(/^(?:make|draw|generate)\s+(?:an?\s+)?(?:image|picture|photo)\s+(?:of\s+)?(.+)$/i);
  if (!match) return null;
  let subject = match[1].trim().replace(/^(একটা|একটি|a|an|the)\s+/i, '');
  if (!subject || subject.length < 2) return null;
  let style = 'realistic';
  if (/anime|অ্যানিমে/i.test(m)) style = 'anime';
  else if (/cartoon|কার্টুন/i.test(m)) style = 'cartoon';
  else if (/3d|থ্রিডি/i.test(m)) style = '3d';
  else if (/oil|তৈলচিত্র/i.test(m)) style = 'oil';
  else if (/watercolor|জলরং/i.test(m)) style = 'watercolor';
  else if (/cyberpunk|neon|নিয়ন/i.test(m)) style = 'cyberpunk';
  else if (/digital|ডিজিটাল/i.test(m)) style = 'digital';
  return { prompt: subject, style };
}

// chat: "একটা ভয়েস বানাও তর নানির হেডা" -> ঠিক ওই কথাটাই Home chat-এ voice bubble-এ বলবে (dictated wording as-is)
function voiceIntent(message) {
  const m = String(message || '').trim().replace(/^(তুমি|please|দয়া করে)\s+/i, '');
  if (/(শেখাও|শিখাও|কিভাবে|কীভাবে|কেমন করে|নিয়ম|teach|how to)/i.test(m)) return null;
  const match = m.match(/^(?:ভয়েসে|ভয়েসে|voice-?এ)\s*(?:বলো|বানাও|দাও|পাঠাও)?\s*[:：\-]?\s*(.+)$/i)
    || m.match(/^(?:একটা|একটি|আরেকটা|একখান)?\s*(?:ভয়েস|ভয়েস|voice|অডিও|audio)(?:টা)?(?=\s|$|[:：\-])\s*(?:বানাও|বানিয়ে দাও|বানিয়ে দাও|বানাইয়া দাও|দাও|করো|বলো|পাঠাও|make|create|send)?\s*[:：\-]?\s*(.*)$/i)
    || m.match(/^(?:say|speak|voice)\s*[:：\-]?\s+(.+)$/i)
    || m.match(/^(?:make|create|send)\s+(?:a\s+)?(?:voice|audio)(?:\s+(?:saying|of))?\s*[:：\-]?\s*(.*)$/i);
  if (!match) return null;
  let text = (match[1] || '').trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
  // "ভয়েস বানাও" alone -> ask what to say
  if (!text) return { text: null };
  return { text: text.slice(0, 600) };
}

// chat: "মেঘনা নদীর ভিডিও বানাও" -> Video tab-এ ছবিসহ animated video
function videoIntent(message) {
  const m = String(message || '').trim().replace(/^(তুমি|please|দয়া করে)\s+/i, '');
  if (/(শেখাও|শিখাও|কিভাবে|কীভাবে|কেমন করে|নিয়ম|prompt|teach|how to|tips|viral|copyright|ইনকাম|income)/i.test(m)) return null;
  // generic: "একটা ভিডিও বানিয়ে দাও" / "ভিডিও বানাও" / "make a video" -> make one directly, no instructions
  if (/^(একটা|একটি|আরেকটা|একখান)?\s*(ভিডিও|video|reel|রিল)(টা)?\s*(বানাও|বানিয়ে দাও|বানিয়ে দাও|বানাইয়া দাও|দাও|করো)?\s*[.!]?$/i.test(m)
    || /^(make|create)\s+(a\s+)?(video|reel)\s*[.!]?$/i.test(m)) {
    const subject = SURPRISE_PROMPTS[Math.floor(Math.random() * SURPRISE_PROMPTS.length)];
    const img = buildImage(subject, 'none', 'wallpaper');
    return { subject, template: null, text: 'KRYTHOR', imageUrl: img.url, promptUsed: img.promptUsed };
  }
  const match = m.match(/^(?:একটা|একটি)?\s*(.+?)\s*(?:এর|র)?\s*(?:ভিডিও|video|reel|রিল)\s*(?:বানাও|বানিয়ে দাও|বানিয়ে দাও|দাও|make|create)?\s*[.!]?$/i)
    || m.match(/^(?:ভিডিও|video|reel|রিল)\s*(?:বানাও|বানিয়ে দাও|বানিয়ে দাও|make|create)\s*[:\-]?\s*(.+)$/i)
    || m.match(/^(?:make|create)\s+(?:a\s+)?(?:video|reel)\s+(?:of\s+)?(.+)$/i);
  if (!match) return null;
  let subject = match[1].trim().replace(/^(একটা|একটি|a|an|the)\s+/i, '');
  if (!subject || subject.length < 2) return null;
  let template = null;
  if (/sad|দুঃখ|কষ্ট|একা|বৃষ্টি/i.test(m)) template = 'sad';
  else if (/romantic|রোমান্টিক|প্রেম|ভালোবাসা/i.test(m)) template = 'romantic';
  else if (/birthday|জন্মদিন/i.test(m)) template = 'birthday';
  else if (/eid|ঈদ|রমজান/i.test(m)) template = 'eid';
  else if (/motivation|অনুপ্রেরণা/i.test(m)) template = 'motivation';
  else if (/lyrics|গানের লাইন/i.test(m)) template = 'lyrics';
  else if (/business|ব্যবসা|অফার|product|পণ্য/i.test(m)) template = 'business';
  else if (/news|খবর/i.test(m)) template = 'news';
  const img = buildImage(subject, 'realistic', 'wallpaper');
  return { subject, template, text: template ? null : subject, imageUrl: img.url, promptUsed: img.promptUsed };
}

// ---------- http helpers ----------
function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 5 * 1024 * 1024) { reject(new Error('too big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); }
      catch (e) { reject(new Error('bad json')); }
    });
    req.on('error', reject);
  });
}
function isAdmin(req) {
  if (!ADMIN_PASS) return false;
  const given = req.headers['x-admin-pass'] || '';
  return given.length === ADMIN_PASS.length &&
    crypto.timingSafeEqual(Buffer.from(given), Buffer.from(ADMIN_PASS));
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  try {
    if (p === '/api/status') {
      return sendJson(res, 200, {
        ok: true, name: 'Krythor',
        ai: OPENAI_KEY ? 'openai' : GEMINI_KEY ? 'gemini' : GROQ_KEY ? 'groq' : OLLAMA_URL ? 'ollama' : 'free',
        adminConfigured: Boolean(ADMIN_PASS),
        trainedItems: knowledge.items.length, lessons: knowledge.lessons.length, savedAnswers: knowledge.saved.length, khataEntries: knowledge.khata.length, khata: khataTotals(), region: knowledge.region
      });
    }
    if (p === '/api/topics') {
      const cats = {};
      for (const i of knowledge.items) {
        const c = i.category || 'other';
        cats[c] = (cats[c] || 0) + 1;
      }
      return sendJson(res, 200, { ok: true, topics: cats, trainedItems: knowledge.items.length });
    }
    if (p === '/api/chat' && req.method === 'POST') {
      const { message, history, lastAnswer } = await readBody(req);
      if (!message || !String(message).trim()) return sendJson(res, 400, { error: 'message required' });
      const msg = String(message).trim().slice(0, 4000);
      // 0) chat commands from Hridoy's master code: শেখো: / সেভ / নতুন / বন্ধ
      const cmd = msg.trim();
      const regionMatch = cmd.match(/^(?:অঞ্চল|এলাকা|region)\s*[:：]\s*([\s\S]+)$/i);
      if (regionMatch) {
        const region = regionMatch[1].trim().slice(0, 80);
        if (!region) return sendJson(res, 200, { reply: 'কোন অঞ্চলের ভাষায় কথা বলবো বন্ধু? এভাবে লেখো: অঞ্চল: নরসিংদী', source: 'region', region: knowledge.region });
        knowledge.region = region; saveKnowledge();
        return sendJson(res, 200, { reply: 'আইচ্ছা বন্ধু, এখন থেকে ' + region + ' অঞ্চলের ভাষায় আপন মানুষের মতো কথা বলবো। আঞ্চলিক শব্দ না জানলে বানাবো না, সহজ বাংলা বলবো।', source: 'region', region });
      }
      if (/^(আমার অঞ্চল কি|আমার অঞ্চল কী|কোন অঞ্চল|অঞ্চল কি|region)$/i.test(cmd)) {
        return sendJson(res, 200, { reply: 'তোমার অঞ্চল রাখা আছে: ' + knowledge.region + ' বন্ধু। বদলাতে লেখো: অঞ্চল: জায়গার নাম', source: 'region', region: knowledge.region });
      }
      const teachMatch = cmd.match(/^(?:শেখো|শিখো|শেখ|learn)\s*[:：]\s*([\s\S]+)$/i);
      if (teachMatch) {
        const lesson = teachMatch[1].trim().slice(0, 1000);
        if (!lesson) return sendJson(res, 200, { reply: 'কি শেখাবা বন্ধু? এভাবে লেখো: শেখো: তোমার কথা', source: 'lesson' });
        if (!knowledge.lessons.some(l => norm(l.text) === norm(lesson))) {
          knowledge.lessons.push({ id: crypto.randomUUID(), text: lesson, createdAt: new Date().toISOString() });
          if (knowledge.lessons.length > 500) knowledge.lessons = knowledge.lessons.slice(-500);
          // "প্রশ্ন = উত্তর" lesson also becomes a taught Q&A item
          const qa = lesson.split(/\s*(?:=|->|→)\s*/);
          if (qa.length === 2 && qa[0].trim() && qa[1].trim()) {
            knowledge.items.push({ id: crypto.randomUUID(), type: 'qa', category: 'lesson', question: qa[0].trim(), answer: qa[1].trim(), createdAt: new Date().toISOString() });
          }
          saveKnowledge();
        }
        return sendJson(res, 200, { reply: 'শিখে রাখলাম বন্ধু 🧠 এখন থেকে এটা মনে রেখে উত্তর দিবো। (মোট শেখানো: ' + knowledge.lessons.length + 'টা)', source: 'lesson', lessons: knowledge.lessons.length });
      }
      if (/^(সেভ|save)$/i.test(cmd)) {
        const last = String(lastAnswer || (Array.isArray(history) ? [...history].reverse().find(h => h.role === 'assistant')?.content : '') || '').trim();
        if (!last) return sendJson(res, 200, { reply: 'সেভ করার মতো উত্তর নাই বন্ধু, আগে কিছু জিজ্ঞেস করো।', source: 'saved' });
        knowledge.saved.push({ id: crypto.randomUUID(), text: last.slice(0, 4000), createdAt: new Date().toISOString() });
        if (knowledge.saved.length > 200) knowledge.saved = knowledge.saved.slice(-200);
        saveKnowledge();
        return sendJson(res, 200, { reply: 'সেভ করে রাখলাম বন্ধু 💾 (মোট সেভ: ' + knowledge.saved.length + 'টা)', source: 'saved', savedAnswers: knowledge.saved.length });
      }
      if (/^(নতুন|new)$/i.test(cmd)) {
        return sendJson(res, 200, { reply: 'নতুন আলাপ শুরু 🔥', source: 'command', action: 'clear' });
      }
      if (/(কি শিখাইছি|কী শিখিয়েছি|কি শিখিয়েছি|আমার শেখানো|lessons)/.test(cmd)) {
        return sendJson(res, 200, { reply: knowledge.lessons.length ? 'তুমি আমাকে এগুলা শিখাইছো বন্ধু:\n' + knowledge.lessons.map((l, i) => (i + 1) + '. ' + l.text).join('\n') : 'এখনো কিছু শেখাও নাই বন্ধু। শেখাতে লেখো: শেখো: তোমার কথা', source: 'lesson', lessons: knowledge.lessons.length });
      }
      if (/^(বন্ধ|exit|close)$/i.test(cmd)) {
        return sendJson(res, 200, { reply: 'আল্লাহ হাফেজ বন্ধু 👋 আবার কথা হবে।', source: 'command', action: 'close' });
      }
      const khata = khataReply(msg);
      if (khata) return sendJson(res, 200, khata);
      const fishFeed = fishFeedReply(msg);
      if (fishFeed) return sendJson(res, 200, { reply: fishFeed, source: 'fish-feed-calculator' });
      // 0a-voice) "একটা ভয়েস বানাও X" -> speak X exactly as dictated, voice bubble on Home
      const voiceReq = voiceIntent(msg);
      if (voiceReq) {
        if (!voiceReq.text) return sendJson(res, 200, { reply: 'কি বলবো বন্ধু? এভাবে লেখো: একটা ভয়েস বানাও তোমার কথা', source: 'voice' });
        return sendJson(res, 200, { reply: voiceReq.text, source: 'voice', voiceRequest: voiceReq });
      }
      // 0a) follow-up "তুমি বানিয়ে দাও" -> do what was asked before (video/image), directly
      if (/^(তুমি\s*)?(আরেকটা\s*)?(বানিয়ে দাও|বানিয়ে দাও|বানাইয়া দাও|বানাও|করে দাও|দাও|make it|do it)\s*[.!]?$/i.test(msg)) {
        const prevUsers = (Array.isArray(history) ? history : []).filter(h => h && h.role === 'user').map(h => String(h.content || ''));
        if (prevUsers.length && prevUsers[prevUsers.length - 1].trim() === msg) prevUsers.pop();
        let done = null;
        for (const prev of [...prevUsers].reverse()) {
          const vc = voiceIntent(prev);
          if (vc && vc.text) { done = { reply: vc.text, source: 'voice', voiceRequest: vc }; break; }
          const v = videoIntent(prev);
          if (v) { done = { reply: 'ভিডিও বানাচ্ছি বন্ধু 🎬 Video tab খুলছি — নিজে নিজেই ভিডিও হবে, শেষে ⬇ Download চাপ দিও।', source: 'video', videoRequest: v }; break; }
          const im = imageIntent(prev);
          if (im) { const img = buildImage(im.prompt, im.style, 'square'); done = { reply: 'ছবি বানাচ্ছি বন্ধু 🎨 একটু অপেক্ষা করো, নিচে আসছে…', source: 'image', imageUrl: img.url, promptUsed: img.promptUsed }; break; }
          if (/(ভিডিও|video|reel|রিল)/i.test(prev)) { const v2 = videoIntent('একটা ভিডিও বানিয়ে দাও'); done = { reply: 'ভিডিও বানাচ্ছি বন্ধু 🎬 Video tab খুলছি — নিজে নিজেই ভিডিও হবে, শেষে ⬇ Download চাপ দিও।', source: 'video', videoRequest: v2 }; break; }
          if (/(ছবি|পিক|image|picture|photo)/i.test(prev)) { const im2 = imageIntent('একটা ছবি বানিয়ে দাও'); const img = buildImage(im2.prompt, im2.style, 'square'); done = { reply: 'ছবি বানাচ্ছি বন্ধু 🎨 একটু অপেক্ষা করো, নিচে আসছে…', source: 'image', imageUrl: img.url, promptUsed: img.promptUsed }; break; }
        }
        if (!done) { const v3 = videoIntent('একটা ভিডিও বানিয়ে দাও'); done = { reply: 'ভিডিও বানাচ্ছি বন্ধু 🎬 Video tab খুলছি — নিজে নিজেই ভিডিও হবে, শেষে ⬇ Download চাপ দিও।', source: 'video', videoRequest: v3 }; }
        return sendJson(res, 200, done);
      }
      // 0b) video request in chat -> open Video tab and make it there
      const vidReq = videoIntent(msg);
      if (vidReq) {
        return sendJson(res, 200, {
          reply: isBengali(msg) ? 'ভিডিও বানাচ্ছি বন্ধু 🎬 Video tab খুলছি — ছবি আসলে নিজে নিজেই ভিডিও হবে, শেষে ⬇ Download চাপ দিও।' : 'Making your video 🎬 opening the Video tab — press ⬇ Download when it finishes.',
          source: 'video', videoRequest: vidReq
        });
      }
      // 0b) image request in chat -> make it right here
      const imgReq = imageIntent(msg);
      if (imgReq) {
        const img = buildImage(imgReq.prompt, imgReq.style, 'square');
        return sendJson(res, 200, {
          reply: isBengali(msg) ? 'ছবি বানাচ্ছি বন্ধু 🎨 একটু অপেক্ষা করো, নিচে আসছে…' : 'Making your image 🎨 wait a moment…',
          source: 'image', imageUrl: img.url, promptUsed: img.promptUsed
        });
      }
      const conv = conversationReply(msg);
      if (conv) return sendJson(res, 200, { reply: conv, source: 'conversation' });
      // 1) trained knowledge first — Krythor never forgets what Hridoy taught
      const trained = findTrained(msg);
      if (trained) {
        const it = trained.item;
        const reply = it.type === 'code'
          ? `${it.explanation || it.title || ''}\n\n\`\`\`${it.language || ''}\n${it.code || ''}\n\`\`\``.trim()
          : it.answer;
        return sendJson(res, 200, { reply, source: 'trained' });
      }
      // 2) real AI if a key is configured on the server (try each, fall through on failure)
      const providers = [
        OPENAI_KEY && ['openai', () => openaiChat(msg, history)],
        GEMINI_KEY && ['gemini', () => geminiChat(msg, history)],
        OLLAMA_URL && ['ollama', () => ollamaChat(msg, history)],
        GROQ_KEY && ['groq', () => groqChat(msg, history)]
      ].filter(Boolean);
      for (const [name, fn] of providers) {
        try {
          const reply = await fn();
          if (reply) return sendJson(res, 200, { reply, source: name });
        } catch (e) { console.error('AI provider error:', name, e.message); }
      }
      // 3) built-in free replies
      const reply = builtinReply(msg) || (isBengali(msg)
        ? 'পারবো না বন্ধু, এটা এখনো শিখিনি। শিখিয়ে দিলে মনে রাখবো।'
        : "I can't do that yet, friend. Teach me and I will remember.");
      return sendJson(res, 200, { reply, source: 'free' });
    }
    if (p === '/api/image' && req.method === 'POST') {
      const { prompt, style, size, surprise } = await readBody(req);
      const subject = surprise
        ? SURPRISE_PROMPTS[Math.floor(Math.random() * SURPRISE_PROMPTS.length)]
        : String(prompt || '').trim();
      if (!subject) return sendJson(res, 400, { error: 'prompt required' });
      const img = buildImage(subject, surprise ? 'none' : style, size);
      if (OPENAI_KEY) {
        try { return sendJson(res, 200, { url: await openaiImage(img.promptUsed), source: 'openai', promptUsed: img.promptUsed, style: img.style, size: img.size }); }
        catch (e) { console.error('image error:', e.message); }
      }
      return sendJson(res, 200, { url: img.url, source: 'pollinations-free', promptUsed: img.promptUsed, style: img.style, size: img.size, seed: img.seed });
    }
    // ----- training (admin only) -----
    if (p.startsWith('/api/train') || p.startsWith('/api/knowledge') || p === '/api/export' || p === '/api/import') {
      if (!ADMIN_PASS) return sendJson(res, 503, { error: 'admin_not_configured', message: 'Set KRYTHOR_ADMIN_PASS in Render Environment first.' });
      if (!isAdmin(req)) return sendJson(res, 401, { error: 'wrong_password' });
      if (p === '/api/train' && req.method === 'POST') {
        const body = await readBody(req);
        const type = ['qa', 'code', 'correction'].includes(body.type) ? body.type : 'qa';
        const item = { id: crypto.randomUUID(), type, category: String(body.category || 'other').trim().slice(0, 40) || 'other', createdAt: new Date().toISOString() };
        if (type === 'code') {
          item.title = String(body.title || '').trim();
          item.question = String(body.question || body.title || '').trim();
          item.code = String(body.code || '');
          item.language = String(body.language || '').trim();
          item.explanation = String(body.explanation || '').trim();
          if (!item.title || !item.code.trim()) return sendJson(res, 400, { error: 'title and code required' });
        } else {
          item.question = String(body.question || '').trim();
          item.answer = String(body.answer || '').trim();
          if (!item.question || !item.answer) return sendJson(res, 400, { error: 'question and answer required' });
        }
        // correction replaces an older item with the same question
        if (type === 'correction') {
          knowledge.items = knowledge.items.filter(i => norm(i.question) !== norm(item.question));
        }
        knowledge.items.push(item);
        saveKnowledge();
        return sendJson(res, 200, { ok: true, item, trainedItems: knowledge.items.length });
      }
      if (p === '/api/knowledge' && req.method === 'GET') {
        return sendJson(res, 200, { items: knowledge.items });
      }
      if (p.startsWith('/api/knowledge/') && req.method === 'DELETE') {
        const id = decodeURIComponent(p.slice('/api/knowledge/'.length));
        const before = knowledge.items.length;
        knowledge.items = knowledge.items.filter(i => i.id !== id);
        saveKnowledge();
        return sendJson(res, 200, { ok: true, removed: before - knowledge.items.length });
      }
      if (p === '/api/export' && req.method === 'GET') {
        return sendJson(res, 200, { app: 'Krythor', exportedAt: new Date().toISOString(), items: knowledge.items, lessons: knowledge.lessons, saved: knowledge.saved, khata: knowledge.khata, region: knowledge.region });
      }
      if (p === '/api/import' && req.method === 'POST') {
        const body = await readBody(req);
        const items = Array.isArray(body.items) ? body.items : null;
        if (!items) return sendJson(res, 400, { error: 'items array required' });
        const seen = new Set(knowledge.items.map(i => i.id));
        let added = 0;
        for (const it of items) {
          if (!it || typeof it !== 'object') continue;
          const item = { ...it, id: it.id && !seen.has(it.id) ? it.id : crypto.randomUUID() };
          knowledge.items.push(item); seen.add(item.id); added++;
        }
        let lessonsAdded = 0;
        if (Array.isArray(body.lessons)) {
          for (const l of body.lessons) {
            const text = typeof l === 'string' ? l : l && l.text;
            if (text && !knowledge.lessons.some(x => norm(x.text) === norm(text))) {
              knowledge.lessons.push({ id: crypto.randomUUID(), text: String(text).slice(0, 1000), createdAt: new Date().toISOString() }); lessonsAdded++;
            }
          }
        }
        if (Array.isArray(body.saved)) {
          for (const sv of body.saved) {
            const text = typeof sv === 'string' ? sv : sv && sv.text;
            if (text) knowledge.saved.push({ id: crypto.randomUUID(), text: String(text).slice(0, 4000), createdAt: new Date().toISOString() });
          }
        }
        let khataAdded = 0;
        if (Array.isArray(body.khata)) {
          const khataIds = new Set(knowledge.khata.map(e => e.id));
          for (const e of body.khata) {
            if (!e || typeof e !== 'object') continue;
            const amount = Number(e.amount);
            if (!(amount > 0)) continue;
            const id = e.id && !khataIds.has(e.id) ? e.id : crypto.randomUUID();
            knowledge.khata.push({ id, kind: String(e.kind) === '1' ? '1' : '2', amount, note: String(e.note || '').slice(0, 120), createdAt: e.createdAt || new Date().toISOString() });
            khataIds.add(id); khataAdded++;
          }
          if (knowledge.khata.length > 2000) knowledge.khata = knowledge.khata.slice(-2000);
        }
        if (typeof body.region === 'string' && body.region.trim()) knowledge.region = body.region.trim().slice(0, 80);
        saveKnowledge();
        return sendJson(res, 200, { ok: true, added, lessonsAdded, khataAdded, khataEntries: knowledge.khata.length, region: knowledge.region, trainedItems: knowledge.items.length, lessons: knowledge.lessons.length });
      }
      return sendJson(res, 404, { error: 'not found' });
    }
    if (p.startsWith('/api/')) return sendJson(res, 404, { error: 'not found' });

    // Krythor logo: exact original image, stored as text for GitHub
    if (url.pathname === '/logo.jpg') {
      try {
        const b64 = fs.readFileSync(path.join(PUBLIC, 'logo.b64.txt'), 'utf8').trim();
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' });
        return res.end(Buffer.from(b64, 'base64'));
      } catch (e) { /* fall through */ }
    }
    // static files
    let file = p === '/' ? '/index.html' : p;
    const full = path.normalize(path.join(PUBLIC, file));
    if (!full.startsWith(PUBLIC)) { res.writeHead(403); return res.end('Forbidden'); }
    fs.readFile(full, (err, data) => {
      if (err) {
        fs.readFile(path.join(PUBLIC, 'index.html'), (e2, html) => {
          if (e2) { res.writeHead(404); return res.end('Not found'); }
          res.writeHead(200, { 'Content-Type': MIME['.html'] }); res.end(html);
        });
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
      res.end(data);
    });
  } catch (e) {
    console.error(e);
    sendJson(res, 500, { error: 'server error' });
  }
});

server.listen(PORT, () => console.log(`Krythor running on port ${PORT} (AI: ${OPENAI_KEY ? 'openai' : GEMINI_KEY ? 'gemini' : 'free'}, trained: ${knowledge.items.length})`));
