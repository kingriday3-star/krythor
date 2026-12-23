# ⚡ Krythor — Hridoy-এর নিজের AI

Krythor হলো Hridoy-এর নিজের trainable AI app। Web-এ চলবে, phone-এ install করেও চালানো যাবে (PWA)।

## কি কি আছে

- 💬 **Chat** — Bengali + English। Free mode-এ built-in উত্তর + শেখানো জ্ঞান থেকে উত্তর দেয়।
- 🧠 **Training panel** — Hridoy প্রশ্ন→উত্তর, code, correction শেখাতে পারে। শেখানো জিনিস server-এ save থাকে, chat-এ সবার আগে সেটা থেকেই উত্তর আসে। Export/Import JSON backup আছে।
- 🎤 **Voice** — মুখে বললে লিখে নেয় (Chrome-এ ভালো চলে), উত্তর voice-এ শোনাও যায়।
- 🎨 **Image** — prompt লিখলে free ছবি বানায় (Pollinations)। OpenAI key থাকলে OpenAI দিয়ে বানায়।
- 🎬 **Video preview** — ছবি + লেখা দিয়ে animated video বানিয়ে download (webm)। সত্যি কথা: এটা আসল AI video না; আসল AI video-র জন্য পরে API key লাগবে।
- 📲 **Install** — browser-এ খুলে Install বাটন / "Add to Home screen" দিলে apps-এর মতো চলবে।
- 🧠 **আগে থেকে শেখানো জ্ঞান (৫৭টা)** — 🚁 ড্রোন বানানো (পার্টস, কোনটা কোথায়, ভালো brand, battery, safety), 🎮 গেম বানানো (Godot, code, GTA নিয়ে সত্যি কথা), 📱 ফোন সেটিং, 😂 জোকস, 📖 মজার গল্প, 🎵 ছন্দ, 📚 স্কুলের প্রশ্ন, 🫀 শরীর পার্ট বাই পার্ট ও রোগ, 🐔 হাঁস-মুরগি-গরু-ছাগল-পাখি পালন ও রোগ। Chat-এর উপরে topic button আছে, চাপ দিলেই উত্তর। রোগের ব্যাপারে Krythor ডাক্তার/পশু চিকিৎসক দেখাতে বলে, ওষুধের ডোজ আন্দাজে দেয় না।

## Free vs API key (সত্যি কথা)

| জিনিস | Free (key ছাড়া) | Key বসালে |
|---|---|---|
| Chat | Built-in উত্তর + শেখানো জ্ঞান | ChatGPT (OpenAI) বা Gemini-র আসল AI উত্তর |
| Training | ✅ পুরোপুরি | ✅ |
| Voice | ✅ browser-এর voice | ✅ |
| Image | ✅ free service (মাঝে মাঝে ব্যস্ত থাকতে পারে) | OpenAI image |
| Video | Animated preview download | আসল AI video পরে update-এ |

## Deploy (GitHub → Render, free)

1. GitHub-এ নতুন repository বানাও, নাম দাও `krythor`।
2. এই folder-এর সব file upload করো (`server.js`, `package.json`, `README.md`, `public/` folder, `data/` folder)। File-এর নাম যেন ঠিক থাকে।
3. Render-এ যাও → **+ New → Web Service** → ওই GitHub repo বেছে নাও।
   - Name: `krythor` (link হবে `krythor.onrender.com` জাতীয়, Render যেটা দেয় সেটাই আসল)
   - Runtime: Node, Build command: খালি / `npm install`, Start command: `npm start`
   - Instance: **Free** ($0) — Upgrade বাটনে চাপ দিও না, ওটা টাকার।
4. Render → তোমার service → **Environment** → **+ Add variable**:
   - `KRYTHOR_ADMIN_PASS` = নিজের গোপন password (Training panel-এর জন্য)। **কাউকে পাঠিও না, screenshot-এ দেখিও না।**
   - (Optional, পরে) `OPENAI_API_KEY`, `GEMINI_API_KEY` অথবা `GROQ_API_KEY` (Groq free পাওয়া যায়) — আসল AI chat-এর জন্য। একটা fail করলে পরেরটা চেষ্টা করে। Key নিজে বসাবে, chat-এ পাঠাবে না।
5. **Save, rebuild, and deploy** → Live হলে link খুলে test করো।

## সতর্কতা (মন দিয়ে পড়ো)

- Render **free** service-এর disk মাঝে মাঝে reset হতে পারে — তখন শেখানো জিনিস মুছে যেতে পারে। তাই মাঝে মাঝে Training panel থেকে **Export backup** download করে রাখো। সমস্যা হলে Import দিয়ে ফিরিয়ে আনা যাবে।
- Free service কিছুক্ষণ ব্যবহার না হলে ঘুমিয়ে যায়, প্রথম খুলতে ৫০ সেকেন্ড মতো লাগতে পারে। এটা স্বাভাবিক।
- API key আর admin password কখনো chat-এ বা screenshot-এ দিও না।

## Local-এ চালানো

```bash
KRYTHOR_ADMIN_PASS=yourpassword npm start
# তারপর browser-এ http://localhost:3000
```

## Master prompt + Ollama (Hridoy-এর master code)

- Hridoy-এর দেওয়া master prompt-এর নিয়মগুলো (সরাসরি উত্তর, ড্রোন, কৃষি, মাছের খামার, স্বাস্থ্য, মনের কথা ইত্যাদি) Krythor-এর system prompt-এ যোগ করা আছে — OpenAI / Gemini / Groq / Ollama, যেটাই চলুক। Hridoy-এর শেখানো direct উত্তর, romantic/sexy আর গালি চাইলে গালি — এগুলো আগের মতোই থাকবে, সবার আগে।
- **Ollama Render-এ সরাসরি চলবে না** — `localhost:11434` মানে নিজের computer, Render-এর server-এ Ollama নেই। Ollama চালাতে চাইলে নিজের computer/VPS-এ Ollama চালিয়ে তার reachable URL Render Environment-এ বসাতে হবে: `OLLAMA_URL` (যেমন tunnel URL) আর চাইলে `OLLAMA_MODEL=gemma3`। না বসালে Krythor আগের মতোই চলবে।
- Local computer-এ master code চালাতে: ollama.com থেকে Ollama install → `ollama pull gemma3` → `python master_ai.py`
