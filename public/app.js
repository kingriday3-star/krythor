// Krythor frontend
const $ = s => document.querySelector(s);
const messagesEl = $('#messages');
let history = [];
try { history = JSON.parse(localStorage.getItem('krythor-history') || '[]'); } catch (e) { history = []; }
let adminPass = sessionStorage.getItem('krythor-admin') || '';
// Chat ৩০ মিনিট পর Home থেকে মুছে যাবে, কিন্তু History-তে থাকবে — History থেকে চাপ দিয়ে continue করা যাবে
const CHAT_CLEAR_MS = 30 * 60 * 1000;
let currentChatId = localStorage.getItem('krythor-current-chat') || '';
let lastChatActivity = Number(localStorage.getItem('krythor-last-activity') || 0);
function touchChat() {
  lastChatActivity = Date.now();
  try { localStorage.setItem('krythor-last-activity', String(lastChatActivity)); } catch (e) {}
}
function setCurrentChat(id) {
  currentChatId = id || '';
  try { currentChatId ? localStorage.setItem('krythor-current-chat', currentChatId) : localStorage.removeItem('krythor-current-chat'); } catch (e) {}
}
function scrollChat() {
  requestAnimationFrame(() => { messagesEl.scrollTop = messagesEl.scrollHeight; });
}
function saveHistory() {
  history = history.slice(-60);
  localStorage.setItem('krythor-history', JSON.stringify(history));
  if (history.length) touchChat();
}
function escapeHtml(s) { return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function renderText(text) {
  // render ```code``` blocks safely
  return escapeHtml(text).replace(/```(\w*)\n([\s\S]*?)```/g, (m, lang, code) => `<pre>${code}</pre>`);
}
function addMsg(role, text, source) {
  const div = document.createElement('div');
  div.className = 'msg ' + (role === 'user' ? 'user' : 'bot');
  div.innerHTML = renderText(text) +
    (role === 'bot' ? `<button class="copy" title="Copy">⧉</button>` : '') +
    (source ? `<div class="src">${source === 'trained' || source === 'lesson' ? '🧠 From trained knowledge' : source === 'saved' ? '💾 Saved' : source === 'free' || source === 'command' || source === 'conversation' ? '⚡ Krythor free' : '🤖 ' + source}</div>` : '');
  if(role==='bot'&&text&&!/is thinking/.test(text)) addVoiceButton(div,text);
  const copyBtn = div.querySelector('.copy');
  if (copyBtn) copyBtn.onclick = () => { navigator.clipboard?.writeText(text); copyBtn.textContent = '✓'; setTimeout(() => copyBtn.textContent = '⧉', 1200); };
  messagesEl.appendChild(div);
  scrollChat();
  return div;
}
// Krythor character logo: শুধু মেয়েটার ছবি, কোনো lighting ring নেই
const avatarBtn = $('#avatarBtn');
const avatarState = $('#avatarState');
let talkTimer = null;
function setAvatar(mode, label) {
  avatarBtn.classList.remove('talking', 'listening', 'thinking');
  if (mode) avatarBtn.classList.add(mode);
  avatarState.textContent='';
}
// Muse-এর মতো: কাজ চললে logo-র কাছে progress দেখাবে
let workTimer=null;
function showWork(label,pct){
  const box=$('#workProgress'); if(!box)return;
  box.classList.remove('hidden');
  $('#workLabel').textContent=label||'Working…';
  const hasPct=typeof pct==='number'&&isFinite(pct);
  $('#workPct').textContent=hasPct?Math.round(Math.min(100,Math.max(0,pct)))+'%':'';
  $('#workBarFill').style.width=(hasPct?Math.min(100,Math.max(2,pct)):18)+'%';
  clearTimeout(workTimer);
}
function hideWork(delay){
  clearTimeout(workTimer);
  workTimer=setTimeout(()=>{const b=$('#workProgress'); if(b)b.classList.add('hidden');},delay||0);
}
function chatProgress(botDiv,label){
  const wrap=document.createElement('div'); wrap.className='chat-progress';
  wrap.innerHTML='<span class="cp-label"></span><div class="work-bar"><i style="width:8%"></i></div>';
  wrap.querySelector('.cp-label').textContent=label;
  botDiv.appendChild(wrap); scrollChat();
  return {
    set(text,pct){ wrap.querySelector('.cp-label').textContent=text;
      if(typeof pct==='number')wrap.querySelector('i').style.width=Math.min(100,Math.max(2,pct))+'%'; },
    done(){ wrap.remove(); }
  };
}
function addVoiceButton(botDiv,text){
  if(!botDiv||!text)return;
  const b=document.createElement('button'); b.className='voice-play'; b.type='button';
  b.textContent='🔊 Voice'; b.title='Play voice';
  b.onclick=()=>speak(text,true);
  botDiv.appendChild(b);
}
function startTalking() { clearTimeout(talkTimer); setAvatar('talking', '🗣️ Krythor is speaking…'); }
function stopTalking() { clearTimeout(talkTimer); setAvatar('', ''); }
// Voice-এ পাঠানোর আগে emoji/markdown মুছে ফেলো — নাহলে phone emoji-র নাম পড়ে শোনায়
// (যেমন ❤️ = "red heart")। Chat-এ লেখা আগের মতোই emoji সহ দেখাবে, শুধু voice পরিষ্কার।
function cleanForSpeech(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{E0100}-\u{E01EF}\u{200D}\u{20E3}\u00A9\u00AE\u2122]/gu, ' ')
    .replace(/[#*_`~>|]/g, ' ')
    .replace(/^\s*[-+]\s+/gm, ' ')
    .replace(/\s+([।.!?,;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
}
function speak(text, force) {
  if ((!force && !$('#speakToggle').checked)) return;
  const clean = cleanForSpeech(text);
  if (!clean) return;
  if (!('speechSynthesis' in window)) {
    // voice না থাকলেও talking state লেখাটা কিছুক্ষণ থাকবে
    startTalking();
    talkTimer = setTimeout(stopTalking, Math.min(9000, 900 + clean.length * 55));
    return;
  }
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = /[\u0980-\u09FF]/.test(clean) ? 'bn-BD' : 'en-US';
  u.rate = 1; u.pitch = 1.1;
  const voices = speechSynthesis.getVoices();
  const v = voices.find(x => x.lang && x.lang.toLowerCase().startsWith(u.lang.slice(0, 2)));
  if (v) u.voice = v;
  u.onstart = startTalking;
  u.onend = stopTalking;
  u.onerror = stopTalking;
  speechSynthesis.cancel();
  startTalking(); // কিছু phone-এ onstart দেরি করে, তাই আগেই talking state চালু
  speechSynthesis.speak(u);
  // safety: voice শেষের খবর না এলে নিজে থামবে
  talkTimer = setTimeout(stopTalking, Math.min(30000, 1500 + clean.length * 110));
}
avatarBtn.onclick = () => {
  const greeting = 'হ্যালো বন্ধু! আমি Krythor। আমাকে কিছু বলো।';
  if ($('#speakToggle').checked) speak(greeting, true);
  else addMsg('bot', greeting);
};

async function sendChat() {
  const input = $('#chatInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  addMsg('user', text);
  history.push({ role: 'user', content: text }); saveHistory();
  const typing = addMsg('bot', 'Krythor is thinking… ⚡');
  setAvatar('thinking', '💭 Krythor is thinking…');
  showWork('Krythor is thinking…');
  try {
    const res = await fetch('/api/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, history: history.slice(-10), lastAnswer: ([...history].reverse().find(h => h.role === 'assistant') || {}).content || '' })
    });
    const data = await res.json();
    typing.remove(); setAvatar('', '');
    if(!data.imageUrl&&!data.videoRequest&&!data.voiceRequest)hideWork(400);
    const reply = data.reply || 'দুঃখিত, উত্তর পাইনি।';
    if (data.action === 'clear') { // নতুন command: আগের chat History-তে রেখে clear
      archiveCurrentChat();
      history = []; setCurrentChat(''); localStorage.setItem('krythor-history','[]'); messagesEl.innerHTML = '';
      addMsg('bot', reply, data.source); speak(reply); return;
    }
    if (/^(সেভ|save)$/i.test(text)) { // keep a copy on this phone too
      try {
        const last = ([...history].reverse().find(h => h.role === 'assistant') || {}).content;
        if (last) { const saved = JSON.parse(localStorage.getItem('krythor-saved') || '[]'); saved.push(last); localStorage.setItem('krythor-saved', JSON.stringify(saved.slice(-200))); }
      } catch (e) {}
    }
    const botDiv = addMsg('bot', reply, data.source);
    if (data.imageUrl) {
      showWork('Making image… 🎨');
      const cp=chatProgress(botDiv,'Making image… 🎨');
      let fake=8; const fakeTimer=setInterval(()=>{fake=Math.min(92,fake+4);showWork('Making image… 🎨',fake);cp.set('Making image… 🎨',fake);},700);
      const img = document.createElement('img');
      img.className = 'chat-image'; img.alt = data.promptUsed || 'Krythor image';
      img.onerror = () => { clearInterval(fakeTimer); cp.done(); hideWork(); img.replaceWith(document.createTextNode('ছবি বানানো গেল না বন্ধু 😔 Free service ব্যস্ত, আবার বলো।')); };
      img.onload = () => {
        clearInterval(fakeTimer); showWork('Image ready ✅',100); cp.done(); hideWork(1200);
        const dl = document.createElement('a');
        dl.href = data.imageUrl; dl.download = 'krythor-image.png'; dl.target = '_blank';
        dl.textContent = '⬇ Download / open image'; dl.className = 'media-download';
        botDiv.appendChild(dl); scrollChat();
      };
      img.src = data.imageUrl;
      botDiv.appendChild(img);
    }
    if (data.videoRequest) makeVideoFromChat(data.videoRequest, botDiv);
    if (data.voiceRequest && data.voiceRequest.text) {
      // Home chat-এই voice bubble: logo-র কাছে progress, তারপর ঠিক ওই কথাটা voice-এ বলবে
      botDiv.classList.add('voice-bubble');
      showWork('Making voice… 🎙️', 60);
      const cp = chatProgress(botDiv, 'Making voice… 🎙️');
      setTimeout(() => {
        cp.done(); showWork('Voice ready ✅', 100); hideWork(1200);
        speak(data.voiceRequest.text, true); // explicit voice request: voice OFF থাকলেও বলবে
      }, 350);
    }
    history.push({ role: 'assistant', content: reply }); saveHistory();
    if (!data.voiceRequest) speak(reply);
  } catch (e) {
    typing.remove(); setAvatar('', ''); hideWork();
    addMsg('bot', 'Network সমস্যা বন্ধু, আবার চেষ্টা করো।');
  }
}
document.querySelectorAll('#topicChips button').forEach(btn => {
  btn.onclick = () => { $('#chatInput').value = btn.dataset.q; sendChat(); };
});
$('#sendBtn').onclick = sendChat;
$('#chatInput').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); } });
$('#newChatBtn').onclick = () => {
  archiveCurrentChat();
  history = []; setCurrentChat(''); localStorage.setItem('krythor-history','[]'); messagesEl.innerHTML = '';
};

// restore history — ৩০ মিনিটের বেশি পুরানো হলে Home খালি থাকবে, chat History-তে যাবে
// (archiveCurrentChat নিচে define করা, তাই এই check-টা setTimeout-এ পরে চলে)
setTimeout(() => {
  if (history.length && lastChatActivity && Date.now() - lastChatActivity >= CHAT_CLEAR_MS) {
    archiveCurrentChat();
    history = []; setCurrentChat(''); localStorage.setItem('krythor-history','[]'); messagesEl.innerHTML = '';
  } else if (history.length && !messagesEl.children.length) {
    history.forEach(h => addMsg(h.role === 'user' ? 'user' : 'bot', h.content));
    scrollChat();
  }
}, 0);
// খোলা থাকা অবস্থায়ও প্রতি ৩০ সেকেন্ডে check: ৩০ মিনিট idle হলে Home clear, History-তে save
setInterval(() => {
  if (history.length && lastChatActivity && Date.now() - lastChatActivity >= CHAT_CLEAR_MS) {
    archiveCurrentChat();
    history = []; setCurrentChat(''); localStorage.setItem('krythor-history','[]'); messagesEl.innerHTML = '';
  }
}, 30000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && history.length && lastChatActivity && Date.now() - lastChatActivity >= CHAT_CLEAR_MS) {
    archiveCurrentChat();
    history = []; setCurrentChat(''); localStorage.setItem('krythor-history','[]'); messagesEl.innerHTML = '';
  }
});

// tabs
document.querySelectorAll('.tab').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    $('#tab-' + btn.dataset.tab).classList.add('active');
  };
});

// voice input
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
$('#micBtn').onclick = () => {
  if (!SR) { addMsg('bot', 'দুঃখিত বন্ধু, এই browser-এ voice input চলবে না। Chrome-এ খুলে চেষ্টা করো।'); return; }
  const rec = new SR();
  rec.lang = 'bn-BD'; rec.interimResults = true;
  const btn = $('#micBtn'); btn.classList.add('listening');
  setAvatar('listening', '🎤 Krythor is listening…');
  rec.onresult = e => { const r = e.results[e.results.length - 1]; $('#chatInput').value = r[0].transcript; if (r.isFinal) { setAvatar('', ''); sendChat(); } };
  rec.onend = () => { btn.classList.remove('listening'); if (avatarBtn.classList.contains('listening')) setAvatar('', ''); };
  rec.onerror = () => { btn.classList.remove('listening'); setAvatar('', ''); addMsg('bot', 'Voice শুনতে পারিনি, আবার বলো 🎤'); };
  rec.start();
};

// image
let lastImageRequest = null;
async function generateImage(req) {
  const box = $('#imageResult');
  box.textContent = 'Making image… 🎨 It can take 10–40 seconds, please wait';
  try {
    const res = await fetch('/api/image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(req) });
    const data = await res.json();
    if (!data.url) throw new Error('no url');
    lastImageRequest = req;
    $('#imageAgain').classList.remove('hidden');
    box.innerHTML = '';
    const img = document.createElement('img');
    img.alt = data.promptUsed || req.prompt || 'Krythor image';
    img.onerror = () => { box.textContent = 'Could not make the image 😔 The free service may be busy, try again in a moment.'; };
    img.onload = () => {
      const a = document.createElement('a');
      a.href = data.url; a.download = 'krythor-image.png'; a.target = '_blank';
      a.textContent = '⬇ Download / open image';
      a.className = 'image-download';
      box.appendChild(a);
      if (data.promptUsed) {
        const p = document.createElement('div');
        p.className = 'src'; p.textContent = 'Prompt: ' + data.promptUsed;
        box.appendChild(p);
      }
    };
    img.src = data.url;
    box.appendChild(img);
  } catch (e) { box.textContent = 'Could not make the image 😔 Please try again.'; }
}
$('#imageBtn').onclick = () => {
  const prompt = $('#imagePrompt').value.trim();
  if (!prompt) { $('#imageResult').textContent = 'First write what image you want.'; return; }
  generateImage({ prompt, style: $('#imageStyle').value, size: $('#imageSize').value });
};
$('#imagePrompt').addEventListener('keydown', e => { if (e.key === 'Enter') $('#imageBtn').click(); });
$('#imageSurprise').onclick = () => generateImage({ surprise: true, size: $('#imageSize').value });
$('#imageAgain').onclick = () => { if (lastImageRequest) generateImage(lastImageRequest); };
document.querySelectorAll('#imageExamples button').forEach(btn => {
  btn.onclick = () => { $('#imagePrompt').value = btn.dataset.p; $('#imageBtn').click(); };
});

// video making (canvas animation + generated music + MediaRecorder download)
// সৎ কথা: ছবি নড়ানো animated video, আসল AI video না।
let videoImgs = [], lastVideoUrl = null, videoTheme = { bg1: '#1e1b4b', bg2: '#070812', accent: '#22d3ee' };
const VIDEO_TEMPLATES = {
  sad:        { text: 'একা যত শান্তি তত 💔', sub: 'কিছু কথা না বলাই ভালো…', effect: 'rain', music: 'sad', theme: { bg1: '#111827', bg2: '#030712', accent: '#93c5fd' } },
  romantic:   { text: 'তুমি আমার মনের কথা 💕', sub: 'ভালোবাসি, শুধু তোমাকেই', effect: 'stars', music: 'romantic', theme: { bg1: '#4a1030', bg2: '#170510', accent: '#f9a8d4' } },
  birthday:   { text: 'শুভ জন্মদিন 🎉', sub: 'তোমার দিনটা হোক হাসিতে ভরা', effect: 'confetti', music: 'happy', theme: { bg1: '#3b0764', bg2: '#12041f', accent: '#fbbf24' } },
  eid:        { text: 'ঈদ মোবারক 🌙', sub: 'সবার জীবনে শান্তি আসুক', effect: 'stars', music: 'romantic', theme: { bg1: '#052e22', bg2: '#02120d', accent: '#fbbf24' } },
  motivation: { text: 'থামিস না, তুই পারবি 🔥', sub: 'আজ থেকেই শুরু কর', effect: 'zoomin', music: 'beat', theme: { bg1: '#431407', bg2: '#160803', accent: '#fb923c' } },
  lyrics:     { text: '🎵 গানের লাইন এখানে', sub: 'পরের লাইন এখানে…', effect: 'zoomin', music: 'romantic', theme: { bg1: '#0f172a', bg2: '#020617', accent: '#e2e8f0' } },
  business:   { text: '🛒 আজকের অফার!', sub: 'Order করতে message দাও', effect: 'pan', music: 'happy', theme: { bg1: '#082f2e', bg2: '#02120f', accent: '#2dd4bf' } },
  news:       { text: '📰 আজকের খবর', sub: 'বিস্তারিত জানতে সাথে থাকুন', effect: 'pan', music: 'beat', theme: { bg1: '#450a0a', bg2: '#170303', accent: '#f87171' } },
  none:       { text: 'KRYTHOR 🔥', sub: '', effect: 'zoomin', music: 'romantic', theme: { bg1: '#1e1b4b', bg2: '#070812', accent: '#22d3ee' } }
};
const VIDEO_SIZES = { reel: [720, 1280], square: [720, 720], wide: [1280, 720] };
function applyVideoSize() {
  const [w, h] = VIDEO_SIZES[$('#videoSize').value] || VIDEO_SIZES.reel;
  const c = $('#videoCanvas'); c.width = w; c.height = h;
  c.style.aspectRatio = w + ' / ' + h;
  c.style.maxWidth = w > h ? '640px' : '380px';
  drawFrame(0);
}
document.querySelectorAll('#videoTemplates button').forEach(btn => {
  btn.onclick = () => {
    const t = VIDEO_TEMPLATES[btn.dataset.t]; if (!t) return;
    $('#videoText').value = t.text; $('#videoSub').value = t.sub;
    $('#videoEffect').value = t.effect; $('#videoMusic').value = t.music;
    videoTheme = t.theme; drawFrame(0);
    $('#videoResult').textContent = 'Template বসানো হইছে ✅ এখন ছবি বেছে ▶ Make video চাপ দাও।';
  };
});
$('#videoImage').onchange = e => {
  const files = [...e.target.files]; if (!files.length) return;
  videoImgs = [];
  files.forEach(file => {
    const img = new Image();
    img.onload = () => { videoImgs.push(img); drawFrame(0); };
    img.src = URL.createObjectURL(file);
  });
  $('#videoResult').textContent = files.length + ' image(s) selected 🖼️ ' + (files.length > 1 ? 'It will be a slideshow.' : '');
};
['videoText', 'videoSub'].forEach(id => $('#' + id).addEventListener('input', () => drawFrame(0)));
$('#videoSize').onchange = applyVideoSize;
$('#videoEffect').onchange = () => drawFrame(1200);
// particles for rain/stars/confetti/snow (fixed seeds so frames are stable)
const particles = Array.from({ length: 90 }, (_, i) => ({
  x: (i * 137.5) % 1, y: (i * 89.3) % 1, s: 0.4 + ((i * 37) % 10) / 10,
  hue: (i * 47) % 360, rot: (i * 61) % 360
}));
function drawParticles(ctx, W, H, t, effect) {
  particles.forEach(p => {
    if (effect === 'rain') {
      const y = ((p.y + t / 900 * p.s) % 1) * H, x = p.x * W;
      ctx.strokeStyle = 'rgba(147,197,253,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 26 * p.s); ctx.stroke();
    } else if (effect === 'stars') {
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t / 500 + p.rot));
      ctx.fillStyle = `rgba(255,240,180,${tw})`;
      ctx.beginPath(); ctx.arc(p.x * W, p.y * H, 2.6 * p.s, 0, 7); ctx.fill();
    } else if (effect === 'snow') {
      const y = ((p.y + t / 6000 * p.s) % 1) * H, x = p.x * W + Math.sin(t / 900 + p.rot) * 18;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(x, y, 3.4 * p.s, 0, 7); ctx.fill();
    } else if (effect === 'confetti') {
      const y = ((p.y + t / 2600 * p.s) % 1) * H, x = p.x * W + Math.sin(t / 700 + p.rot) * 14;
      ctx.save(); ctx.translate(x, y); ctx.rotate((t / 300 + p.rot) * p.s);
      ctx.fillStyle = `hsl(${p.hue},90%,65%)`; ctx.fillRect(-5, -3, 10, 6); ctx.restore();
    }
  });
}
function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = []; let line = '';
  words.forEach(w => {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
    else line = test;
  });
  if (line) lines.push(line);
  return lines.slice(0, 3);
}
function drawFrame(t, progress) {
  const c = $('#videoCanvas'), ctx = c.getContext('2d');
  const W = c.width, H = c.height;
  const p = progress === undefined ? Math.min(1, t / 6000) : progress;
  const effect = $('#videoEffect').value;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, videoTheme.bg1); g.addColorStop(1, videoTheme.bg2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (videoImgs.length) {
    // slideshow: each image gets an equal slice, crossfade at the edges
    const per = 1 / videoImgs.length;
    const idx = Math.min(videoImgs.length - 1, Math.floor(p / per));
    const local = videoImgs.length > 1 ? (p - idx * per) / per : p;
    const drawImg = (img, alpha) => {
      ctx.save(); ctx.globalAlpha = alpha;
      let scale = Math.max(W / img.width, H / img.height);
      let dx = 0;
      if (effect === 'zoomin' || effect === 'rain' || effect === 'stars' || effect === 'confetti' || effect === 'snow') scale *= 1 + 0.16 * local;
      else if (effect === 'zoomout') scale *= 1.16 - 0.16 * local;
      else if (effect === 'pan') { scale *= 1.18; dx = (local - 0.5) * W * 0.16; }
      const w = img.width * scale, h = img.height * scale;
      ctx.drawImage(img, (W - w) / 2 + dx, (H - h) / 2, w, h);
      ctx.restore();
    };
    drawImg(videoImgs[idx], 1);
    if (videoImgs.length > 1 && local > 0.85 && idx + 1 < videoImgs.length)
      drawImg(videoImgs[idx + 1], (local - 0.85) / 0.15);
    const shade = ctx.createLinearGradient(0, H * 0.55, 0, H);
    shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = shade; ctx.fillRect(0, H * 0.55, W, H * 0.45);
  }
  drawParticles(ctx, W, H, t, effect);
  const text = $('#videoText').value || 'KRYTHOR';
  const sub = $('#videoSub').value.trim();
  const fadeIn = Math.min(1, t / 700);
  ctx.save(); ctx.globalAlpha = fadeIn; ctx.textAlign = 'center';
  const fontSize = Math.round(W * 0.082);
  ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
  const lines = wrapText(ctx, text, W * 0.88);
  const lineH = fontSize * 1.18;
  let y = H - H * 0.16 - (lines.length - 1) * lineH + Math.sin(t / 500) * 4;
  ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 18; ctx.fillStyle = '#fff';
  lines.forEach(line => { ctx.fillText(line, W / 2, y, W * 0.92); y += lineH; });
  if (sub) {
    ctx.font = `600 ${Math.round(W * 0.042)}px system-ui, sans-serif`;
    ctx.fillStyle = videoTheme.accent;
    ctx.fillText(sub, W / 2, y + 6, W * 0.92); y += W * 0.055;
  }
  ctx.shadowBlur = 0;
  ctx.font = `700 ${Math.round(W * 0.036)}px system-ui, sans-serif`;
  ctx.fillStyle = videoTheme.accent;
  ctx.fillText('⚡ KRYTHOR', W / 2, H - H * 0.035);
  ctx.restore();
  // progress bar
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(0, H - 6, W, 6);
  ctx.fillStyle = videoTheme.accent; ctx.fillRect(0, H - 6, W * p, 6);
}
// generated music (নিজের সুর — copyright সমস্যা নাই), mixed into the recording
function startMusic(kind, durationMs) {
  if (kind === 'none' || !(window.AudioContext || window.webkitAudioContext)) return null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC();
    const dest = ac.createMediaStreamDestination();
    const master = ac.createGain(); master.gain.value = 0.5; master.connect(dest);
    const tunes = {
      sad:      { notes: [220, 261.6, 329.6, 261.6, 196, 246.9, 293.7, 246.9], step: 620, type: 'sine' },
      romantic: { notes: [261.6, 329.6, 392, 329.6, 293.7, 349.2, 440, 349.2], step: 540, type: 'triangle' },
      happy:    { notes: [261.6, 329.6, 392, 523.3, 392, 329.6, 440, 523.3], step: 340, type: 'triangle' },
      beat:     { notes: [130.8, 130.8, 196, 130.8, 146.8, 146.8, 220, 196], step: 300, type: 'square' }
    };
    const tune = tunes[kind] || tunes.romantic;
    const total = Math.ceil(durationMs / tune.step);
    for (let i = 0; i < total; i++) {
      const t0 = ac.currentTime + 0.05 + i * tune.step / 1000;
      const osc = ac.createOscillator(), gn = ac.createGain();
      osc.type = tune.type; osc.frequency.value = tune.notes[i % tune.notes.length];
      gn.gain.setValueAtTime(0, t0);
      gn.gain.linearRampToValueAtTime(kind === 'beat' ? 0.16 : 0.22, t0 + 0.04);
      gn.gain.exponentialRampToValueAtTime(0.001, t0 + tune.step / 1000 * 0.95);
      osc.connect(gn); gn.connect(master);
      osc.start(t0); osc.stop(t0 + tune.step / 1000);
      if (kind === 'beat' && i % 2 === 0) { // kick-ish thump
        const k = ac.createOscillator(), kg = ac.createGain();
        k.type = 'sine'; k.frequency.setValueAtTime(120, t0);
        k.frequency.exponentialRampToValueAtTime(45, t0 + 0.18);
        kg.gain.setValueAtTime(0.5, t0); kg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
        k.connect(kg); kg.connect(master); k.start(t0); k.stop(t0 + 0.22);
      }
    }
    return { stream: dest.stream, stop: () => setTimeout(() => ac.close().catch(() => {}), 300) };
  } catch (e) { return null; }
}
let videoBusy = false;
function makeVideo(opts) {
  opts=opts||{};
  if (videoBusy) return;
  videoBusy = true;
  const box = $('#videoResult');
  const c = $('#videoCanvas');
  const DURATION = parseInt($('#videoDuration').value, 10) || 6000;
  const start = performance.now();
  let recorder = null, chunks = [], music = null;
  if (c.captureStream && window.MediaRecorder) {
    try {
      const stream = c.captureStream(30);
      music = startMusic($('#videoMusic').value, DURATION);
      if (music) music.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
      const mime = ['video/webm;codecs=vp9,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        if (music) music.stop();
        if (lastVideoUrl) URL.revokeObjectURL(lastVideoUrl);
        lastVideoUrl = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
        $('#videoDownload').classList.remove('hidden');
        box.textContent = 'Video ready ✅ Press ⬇ Download. You can send it on Facebook/WhatsApp.';
        showWork('Video ready ✅',100); hideWork(1500);
        videoBusy = false;
        if(opts.onDone)opts.onDone(lastVideoUrl);
      };
      recorder.start(200);
    } catch (e) { recorder = null; if (music) music.stop(); }
  }
  box.textContent = recorder ? 'Making video… 🎬 Please wait until it finishes' : 'Preview playing (download is not available in this browser, open in Chrome).';
  showWork('Making video… 🎬',0);
  (function frame(now) {
    const t = now - start;
    const pct=Math.min(100,t/DURATION*100);
    drawFrame(t, Math.min(1, t / DURATION));
    showWork('Making video… 🎬',pct);
    if(opts.onProgress)opts.onProgress(pct);
    if (t < DURATION) requestAnimationFrame(frame);
    else if (recorder && recorder.state !== 'inactive') recorder.stop();
    else { videoBusy = false; hideWork(600); if(opts.onDone)opts.onDone(null); }
  })(start);
}
$('#videoBtn').onclick = () => makeVideo();
$('#videoDownload').onclick = () => {
  if (!lastVideoUrl) return;
  const a = document.createElement('a');
  a.href = lastVideoUrl; a.download = 'krythor-video.webm'; a.click();
};
// chat থেকে ভিডিও: Home chat-এই থাকবে, tab বদলাবে না।
// logo-র কাছে progress, শেষে video + download + voice এই chat-এই আসবে।
function makeVideoFromChat(req, botDiv) {
  // Home chat-এ থাকো (আগে Video tab-এ চলে যেত — এখন আর না)
  if (req.template && VIDEO_TEMPLATES[req.template]) {
    const t=VIDEO_TEMPLATES[req.template];
    $('#videoText').value=t.text; $('#videoSub').value=t.sub;
    $('#videoEffect').value=t.effect; $('#videoMusic').value=t.music; videoTheme=t.theme;
  }
  if (req.text) $('#videoText').value = req.text;
  drawFrame(0);
  const host = botDiv || addMsg('bot','ভিডিও বানাচ্ছি বন্ধু 🎬');
  const cp = chatProgress(host,'Making video… 🎬');
  showWork('Making video… 🎬',2);
  const finish=(url)=>{
    cp.done();
    if(url){
      const v=document.createElement('video');
      v.className='chat-video'; v.controls=true; v.playsInline=true; v.src=url;
      host.appendChild(v);
      const dl=document.createElement('a');
      dl.href=url; dl.download='krythor-video.webm';
      dl.textContent='⬇ Download video'; dl.className='media-download';
      host.appendChild(dl);
      const ready='ভিডিও হইছে বন্ধু 🎬';
      addVoiceButton(host,ready); speak(ready);
    } else {
      host.appendChild(document.createTextNode(' এই browser-এ video download হবে না বন্ধু, Chrome-এ খুলো।'));
    }
    scrollChat();
  };
  const startVideo=(withImg,img)=>{
    if(withImg&&img)videoImgs=[img]; else if(!withImg)videoImgs=[];
    drawFrame(0);
    makeVideo({onProgress:pct=>{cp.set('Making video… 🎬',pct);},onDone:finish});
  };
  if (!req.imageUrl) { startVideo(false); return; }
  cp.set('Making image… 🎨',5); showWork('Making image… 🎨',5);
  let fake=5; const fakeTimer=setInterval(()=>{fake=Math.min(60,fake+3);showWork('Making image… 🎨',fake);cp.set('Making image… 🎨',fake);},700);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  let started = false;
  const go=(withImg)=>{ if(started)return; started=true; clearInterval(fakeTimer); startVideo(withImg,img); };
  img.onload = () => go(true);
  img.onerror = () => go(false);
  setTimeout(() => go(false), 25000);
  img.src = req.imageUrl;
}
applyVideoSize();

// training
function adminHeaders() { return { 'Content-Type': 'application/json', 'x-admin-pass': adminPass }; }
function trainMsg(t) { $('#trainMsg').textContent = t; }
async function loadKnowledge() {
  const res = await fetch('/api/knowledge', { headers: adminHeaders() });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'failed');
  $('#trainedCount').textContent = data.items.length;
  const list = $('#knowledgeList'); list.innerHTML = '';
  data.items.slice().reverse().forEach(it => {
    const div = document.createElement('div'); div.className = 'kitem';
    const label = it.type === 'code' ? '💻 ' + (it.title || '') : '❓ ' + (it.question || '');
    const sub = it.type === 'code' ? (it.explanation || '') : (it.answer || '');
    div.innerHTML = `<div><b></b><small></small></div><button title="Delete">🗑</button>`;
    div.querySelector('b').textContent = label;
    div.querySelector('small').textContent = sub.slice(0, 140);
    div.querySelector('button').onclick = async () => {
      await fetch('/api/knowledge/' + encodeURIComponent(it.id), { method: 'DELETE', headers: adminHeaders() });
      loadKnowledge();
    };
    list.appendChild(div);
  });
}
$('#adminLoginBtn').onclick = async () => {
  adminPass = $('#adminPass').value;
  try {
    await loadKnowledge();
    sessionStorage.setItem('krythor-admin', adminPass);
    $('#trainArea').classList.remove('hidden');
    trainMsg('Unlocked ✅ Now teach Krythor.');
  } catch (e) {
    trainMsg(e.message === 'admin_not_configured'
      ? 'আগে Render-এ KRYTHOR_ADMIN_PASS বসাও।'
       : 'Wrong password, please check again.');
  }
};
async function teach(payload, okText) {
  const res = await fetch('/api/train', { method: 'POST', headers: adminHeaders(), body: JSON.stringify(payload) });
  const data = await res.json();
  if (!res.ok) { trainMsg('Failed: ' + (data.error || res.status)); return false; }
  trainMsg(okText + ' (total trained: ' + data.trainedItems + ')');
  loadKnowledge(); refreshStatus();
  return true;
}
$('#qaBtn').onclick = async () => {
  const q = $('#qaQuestion').value.trim(), a = $('#qaAnswer').value.trim();
  if (!q || !a) return trainMsg('Write both the question and the answer.');
  if (await teach({ type: 'qa', question: q, answer: a }, 'Taught 🧠 Krythor will remember it.')) {
    $('#qaQuestion').value = ''; $('#qaAnswer').value = '';
  }
};
$('#codeBtn').onclick = async () => {
  const title = $('#codeTitle').value.trim(), code = $('#codeBody').value;
  if (!title || !code.trim()) return trainMsg('Give both the code title and the code.');
  if (await teach({ type: 'code', title, question: title, code, language: $('#codeLang').value.trim(), explanation: $('#codeExplain').value.trim() }, 'Code taught 💻')) {
    $('#codeTitle').value = ''; $('#codeBody').value = ''; $('#codeExplain').value = '';
  }
};
$('#exportBtn').onclick = async () => {
  const res = await fetch('/api/export', { headers: adminHeaders() });
  const data = await res.json();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'krythor-backup.json'; a.click();
  trainMsg('Backup downloaded ⬇ Keep it safe.');
};
$('#importFile').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const res = await fetch('/api/import', { method: 'POST', headers: adminHeaders(), body: JSON.stringify(data) });
    const out = await res.json();
    trainMsg(res.ok ? `Imported ✅ ${out.added} item(s) added.` : 'Import failed: ' + out.error);
    loadKnowledge();
  } catch (err) { trainMsg('That file is not valid.'); }
};

// status + install + service worker
async function refreshStatus() {
  try {
    const s = await (await fetch('/api/status')).json();
    $('#statusBadge').textContent = (s.ai === 'free' ? '⚡ Free mode' : '🤖 ' + s.ai) + ' · 🧠 ' + s.trainedItems;
    const ss=$('#sideStatus'); if(ss) ss.textContent=(s.ai==='free'?'⚡ Free mode':'🤖 '+s.ai)+' · 🧠 '+s.trainedItems+' taught';
    if (!s.adminConfigured) $('#adminSetupNote').classList.remove('hidden');
  } catch (e) { $('#statusBadge').textContent = 'offline'; const ss=$('#sideStatus'); if(ss) ss.textContent='Offline'; }
}
refreshStatus();
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); deferredInstall = e;
  $('#installBtn').classList.remove('hidden');
});
$('#installBtn').onclick = async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice;
  deferredInstall = null; $('#installBtn').classList.add('hidden');
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

// Muse-style home controls
function openTab(name){document.querySelector(`.bottom-nav [data-tab="${name}"]`)?.click();}
// Sidebar drawer (screenshot items; logo unchanged)
const sidebar=$('#sidebar'),sidebarOverlay=$('#sidebarOverlay');
function openSidebar(){sidebar.classList.add('open');sidebar.setAttribute('aria-hidden','false');sidebarOverlay.classList.remove('hidden');}
function closeSidebar(){sidebar.classList.remove('open');sidebar.setAttribute('aria-hidden','true');sidebarOverlay.classList.add('hidden');}
$('#menuBtn').onclick=openSidebar;
sidebarOverlay.onclick=closeSidebar;
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSidebar();});
function askKrythor(q){openTab('chat');$('#chatInput').value=q;sendChat();}
const sideActions={
  main:()=>openTab('chat'),
  feed:()=>askKrythor('তুমি কি কি জানো'),
  ideas:()=>askKrythor('একটা মজার গল্প বলো'),
  goals:()=>openTab('train'),
  network:()=>{openTab('chat');addMsg('bot','Krythor Network এখনো চালু হয় নাই বন্ধু। এখন আমি একাই তোমার সাথে আছি।');},
  library:()=>openTab('train'),
  connectors:()=>{openTab('train');trainMsg('Connectors: API key Render-এর Environment-এ বসাতে হয়, chat-এ পাঠিও না।');},
  game:()=>askKrythor('গেম বানানো কিভাবে শুরু করবো'),
  space:()=>openTab('image'),
  messenger:()=>{openTab('chat');addMsg('bot','Messenger channel Krythor-এর সাথে এখনো connect করা নাই বন্ধু। এখানেই কথা বলো।');}
};
document.querySelectorAll('.side-item').forEach(btn=>{
  btn.onclick=()=>{
    document.querySelectorAll('.side-item').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');closeSidebar();
    (sideActions[btn.dataset.action]||(()=>openTab('chat')))();
  };
});
$('#sideSettings').onclick=()=>{closeSidebar();openTab('train');};
$('#sideNew').onclick=()=>{closeSidebar();openTab('chat');$('#newChatBtn').click();};
$('#sideSearch').addEventListener('input',e=>{
  const q=e.target.value.trim().toLowerCase();
  document.querySelectorAll('.side-item,.side-chat-item').forEach(b=>{b.style.display=!q||b.textContent.toLowerCase().includes(q)?'':'none';});
});
$('#plusBtn').onclick=()=>openTab('image');
function setVoiceReply(on, save) {
  const t=$('#speakToggle'); t.checked=!!on;
  $('#voiceNavBtn').classList.toggle('on',t.checked);
  $('#voiceNavBtn').classList.toggle('off',!t.checked);
  if (save) { try { localStorage.setItem('krythor-voice-reply', t.checked ? 'on' : 'off'); } catch (e) {} }
  if(!t.checked && 'speechSynthesis' in window) speechSynthesis.cancel();
}
// Voice reply default OFF — Settings / bottom speaker থেকে চালু করা যাবে, choice save থাকে
setVoiceReply((() => { try { return localStorage.getItem('krythor-voice-reply') === 'on'; } catch (e) { return false; } })(), false);
$('#voiceNavBtn').onclick=()=>{ setVoiceReply(!$('#speakToggle').checked, true); };
$('#chatInput').addEventListener('input',e=>{
  const has=!!e.target.value.trim();
  $('#sendBtn').classList.toggle('hidden',!has);
  $('#micBtn').classList.remove('hidden'); // voice icon সবসময় থাকবে
});

// ===== Inside features: Feed / Ideas / Goals / Library / Connectors / Network /
// Game / Space / Messenger / Settings / Side chats — সব local (এই phone/browser-এ save হয়) =====
const FKEY='krythor-features-v1';
let F={goals:[],ideas:[],library:[],contacts:[],spaces:[],drafts:[],feedSaved:[],sideChats:[],connectors:{}};
try{Object.assign(F,JSON.parse(localStorage.getItem(FKEY)||'{}'));}catch(e){}
if(!F.goals.length)F.goals=[
 {id:'g1',text:'Krythor online (GitHub + Render deploy)',done:true},
 {id:'g2',text:'Add real bKash/Nagad numbers to Market places',done:false},
 {id:'g3',text:'Teach Krythor one new thing every day',done:false}];
if(!F.ideas.length)F.ideas=[
 {id:'i1',text:'Learn drone building — buy parts and assemble it myself'},
 {id:'i2',text:'Next step of the City of Narsingdi game'},
 {id:'i3',text:'New offer idea for Market places'}];
if(!F.library.length)F.library=[
 {id:'l1',title:'Krythor taught knowledge',note:'Drone, games, phone, jokes, stories, school, body, poultry, health (18+) — just ask in chat'},
 {id:'l2',title:'Training backup',note:'Export a backup from Training and keep it safe. Import brings it back.'}];
function saveF(){localStorage.setItem(FKEY,JSON.stringify(F));}
saveF();
// English UI: replace the old Bengali default ideas already saved on this phone
(function(){const map={'ড্রোন বানানো শেখা — পার্টস কিনে নিজে assemble করা':'Learn drone building — buy parts and assemble it myself','City of Narsingdi game-এর পরের ধাপ':'Next step of the City of Narsingdi game','Market places-এর জন্য নতুন অফার আইডিয়া':'New offer idea for Market places','City of Narsingdi — নতুন আইডিয়া':'City of Narsingdi — new idea'};let changed=false;F.ideas.forEach(it=>{if(map[it.text]){it.text=map[it.text];changed=true;}});F.goals.forEach(g=>{const m={'Krythor online করা (GitHub + Render deploy)':'Krythor online (GitHub + Render deploy)','Market places-এ আসল bKash/Nagad number বসানো':'Add real bKash/Nagad numbers to Market places','প্রতিদিন Krythor-কে নতুন একটা জিনিস শেখানো':'Teach Krythor one new thing every day'};if(m[g.text]){g.text=m[g.text];changed=true;}});F.library.forEach(it=>{if(it.title==='Krythor শেখানো জ্ঞান'){it.title='Krythor taught knowledge';it.note='Drone, games, phone, jokes, stories, school, body, poultry, health (18+) — just ask in chat';changed=true;}if(it.note&&it.note.includes('Training tab থেকে')){it.note='Export a backup from Training and keep it safe. Import brings it back.';changed=true;}});if(changed)saveF();})();

const uid=()=>'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const fbody=$('#featureBody');
function openFeature(name){
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.bottom-nav .tab').forEach(b=>b.classList.remove('active'));
  $('#tab-feature').classList.add('active');
  window.scrollTo({top:0});
  (featureRender[name]||featureRender.feed)();
}
$('#featureBack').onclick=()=>openTab('chat');
function fHead(title,hint){$('#featureTitle').textContent=title;$('#featureHint').textContent=hint;fbody.innerHTML='';}
function fCard(html){const d=document.createElement('div');d.className='fcard';d.innerHTML=html;fbody.appendChild(d);return d;}
function fBtn(card,label,fn,primary){const b=document.createElement('button');b.className=primary?'primary':'ghost';b.textContent=label;b.onclick=fn;let r=card.querySelector('.frow');if(!r){r=document.createElement('div');r.className='frow';card.appendChild(r);}r.appendChild(b);return b;}
function fInput(ph){const i=document.createElement('input');i.type='text';i.placeholder=ph;return i;}

const FEED_POSTS=[
 ['🚁 Drone tips','ড্রোন বানাতে frame, motor, ESC, flight controller, battery আর transmitter লাগে। কোনটা কোথায় বসবে জানতে চাইলে Krythor-কে জিজ্ঞেস করো।','ড্রোন বানাতে কি কি পার্টস লাগবে'],
 ['📱 Phone tips','ফোন স্লো হলে আগে storage খালি করো, অদরকারি app বন্ধ করো, তারপর restart দাও।','ফোন স্লো হলে কি করবো'],
 ['🐔 Poultry','মুরগির রানীক্ষেত রোগে টিকা সবচেয়ে জরুরি। অসুস্থ হলে আলাদা রেখে পশু চিকিৎসক দেখাও।','মুরগির রানীক্ষেত রোগ হলে কি করবো'],
 ['🎮 Game making','Godot দিয়ে 3D game শুরু করা যায় free-তে। ছোট scene থেকে শুরু করে আস্তে আস্তে বড় করো।','গেম বানানো কিভাবে শুরু করবো'],
 ['😂 Joke of the day','একটা জোকস শুনতে চাও? Krythor প্রতিবার আলাদা একটা বলবে।','একটা জোকস বলো'],
 ['📖 Funny story','ঘুমানোর আগে একটা ছোট মজার গল্প শুনো।','একটা মজার গল্প বলো'],
 ['🫀 Body','হৃৎপিণ্ড সারা শরীরে রক্ত পাঠায়। শরীরের প্রতিটা অংশ নিয়ে Krythor জানে।','হৃৎপিণ্ডের কাজ কি'],
 ['📚 School','বাংলাদেশের স্বাধীনতা, পানির চক্র, গণিত — স্কুলের প্রশ্ন Krythor-কে করো।','বাংলাদেশের স্বাধীনতা কবে']];
let feedSeed=0;
function renderFeed(){
  fHead('🗞️ Feed','Daily tips and fun from Krythor. Tap ❤️ to save a post to your Library.');
  const day=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
  fCard(`<h3>Today — ${escapeHtml(day)}</h3><small>${FEED_POSTS.length} posts below</small>`);
  const posts=FEED_POSTS.map((p,i)=>FEED_POSTS[(i+feedSeed)%FEED_POSTS.length]);
  posts.forEach(([t,body,q])=>{
    const c=fCard(`<h3>${escapeHtml(t)}</h3><p>${escapeHtml(body)}</p>`);
    fBtn(c,'💬 Ask Krythor',()=>askKrythor(q),true);
    const saved=F.feedSaved.includes(t);
    fBtn(c,saved?'❤️ Saved to Library':'🤍 Save to Library',()=>{
      if(F.feedSaved.includes(t)){F.feedSaved=F.feedSaved.filter(x=>x!==t);}
      else{F.feedSaved.push(t);F.library.unshift({id:uid(),title:t,note:body});}
      saveF();renderFeed();
    });
  });
  const c=fCard('<h3>🔄 Shuffle</h3><p>See the posts in a different order.</p>');
  fBtn(c,'Shuffle',()=>{feedSeed=(feedSeed+3)%FEED_POSTS.length;renderFeed();});
}
function renderIdeas(){
  fHead('💡 Ideas','Keep your ideas here. They will not be lost — saved on this phone.');
  const add=fCard('<h3>➕ New idea</h3>');
  const inp=fInput('Write an idea…');add.appendChild(inp);
  fBtn(add,'Save',()=>{const v=inp.value.trim();if(!v)return;F.ideas.unshift({id:uid(),text:v});saveF();renderIdeas();},true);
  const rnd=fCard('<h3>🎲 Let Krythor suggest an idea</h3><p>Start talking with Krythor about a random topic.</p>');
  fBtn(rnd,'Give me an idea',()=>{
    const topics=['ড্রোন বানানো','গেম বানানো','ফোন সেটিং','মুরগি পালন','ছন্দ বানানো','মজার গল্প','শরীরের যত্ন'];
    askKrythor(topics[Math.floor(Math.random()*topics.length)]+' নিয়ে একটা নতুন আইডিয়া দাও');
  });
  if(!F.ideas.length)fbody.insertAdjacentHTML('beforeend','<div class="fempty">No ideas yet. Write one above and Save.</div>');
  F.ideas.forEach(it=>{
    const c=fCard(`<p>${escapeHtml(it.text)}</p>`);
    fBtn(c,'💬 Talk about this',()=>askKrythor(it.text+' — এটা নিয়ে আমাকে সাহায্য করো'),true);
    fBtn(c,'🗑 Delete',()=>{F.ideas=F.ideas.filter(x=>x.id!==it.id);saveF();renderIdeas();});
  });
}
function renderGoals(){
  fHead('☑️ Goals','Your goals — tick one when it is done. Progress is counted for you.');
  const done=F.goals.filter(g=>g.done).length,total=F.goals.length;
  const pct=total?Math.round(done/total*100):0;
  fCard(`<h3>${done}/${total} done (${pct}%)</h3><div class="fbar"><i style="width:${pct}%"></i></div>`);
  const add=fCard('<h3>➕ New goal</h3>');
  const inp=fInput('Write a goal…');add.appendChild(inp);
  fBtn(add,'Add goal',()=>{const v=inp.value.trim();if(!v)return;F.goals.push({id:uid(),text:v,done:false});saveF();renderGoals();},true);
  F.goals.forEach(g=>{
    const c=fCard(`<label class="fcheck"><input type="checkbox" ${g.done?'checked':''}><span class="${g.done?'fdone':''}">${escapeHtml(g.text)}</span></label>`);
    c.querySelector('input').onchange=e=>{g.done=e.target.checked;saveF();renderGoals();};
    fBtn(c,'💬 Ask Krythor for help',()=>askKrythor(g.text+' — কিভাবে করবো ধাপে ধাপে বলো'));
    fBtn(c,'🗑 Delete',()=>{F.goals=F.goals.filter(x=>x.id!==g.id);saveF();renderGoals();});
  });
}
function renderLibrary(){
  fHead('▦ Library','Saved items, notes and taught knowledge — all in one place.');
  const search=fCard('<h3>⌕ Search</h3>');
  const inp=fInput('Search your Library…');search.appendChild(inp);
  const list=document.createElement('div');fbody.appendChild(list);
  function draw(){
    const q=inp.value.trim().toLowerCase();list.innerHTML='';
    const items=F.library.filter(it=>!q||(it.title+' '+it.note).toLowerCase().includes(q));
    if(!items.length){list.innerHTML='<div class="fempty">Nothing found.</div>';return;}
    items.forEach(it=>{
      const d=document.createElement('div');d.className='fcard';
      d.innerHTML=`<h3>${escapeHtml(it.title)}</h3><p>${escapeHtml(it.note)}</p>`;
      const r=document.createElement('div');r.className='frow';d.appendChild(r);
      const ask=document.createElement('button');ask.className='primary';ask.textContent='💬 Ask Krythor';
      ask.onclick=()=>askKrythor(it.title+' নিয়ে বলো');r.appendChild(ask);
      const del=document.createElement('button');del.className='ghost';del.textContent='🗑 Delete';
      del.onclick=()=>{F.library=F.library.filter(x=>x.id!==it.id);saveF();draw();};r.appendChild(del);
      list.appendChild(d);
    });
  }
  inp.addEventListener('input',draw);draw();
  const add=fCard('<h3>➕ Add a note</h3>');
  const t=fInput('Title'),n=fInput('Write a note…');add.append(t,n);
  fBtn(add,'Save note',()=>{if(!t.value.trim())return;F.library.unshift({id:uid(),title:t.value.trim(),note:n.value.trim()});saveF();renderLibrary();},true);
  const train=fCard('<h3>🧠 Taught knowledge</h3><p>Teach Krythor new things in Training.</p>');
  fBtn(train,'Open Training',()=>openTab('train'),true);
}
const CONNECTORS=[
 ['🤖 AI brain (Gemma)','Krythor answers with Gemma when the key is set','Key lives in Render → Environment (GEMINI_API_KEY + GEMINI_MODEL). Never send a key in chat.','ai'],
 ['🐙 GitHub','Krythor code lives here','Connected — kingriday3-star/krythor. New code is pushed here.','on'],
 ['🚀 Render','Krythor online, free','Live at krythor.onrender.com. Manual Deploy → Deploy latest commit makes new code live.','on'],
 ['💬 Messenger','Chat with Krythor from Messenger','Not connected yet. Save drafts in the Messenger page and copy them over.','off'],
 ['📘 Facebook','Posts and Reels help','Not connected. Krythor can write captions and ideas; you post them yourself.','off'],
 ['✉️ Gmail','Read and write email','Not connected. Krythor can draft an email for you to copy and send.','off']];
function renderConnectors(){
  fHead('🔌 Connectors','What is connected and what is not — the honest state. Never send a password or key in chat.');
  const st=fCard('<h3>⚡ Krythor status</h3><p id="connStatus">Checking…</p>');
  fetch('/api/status').then(r=>r.json()).then(s=>{
    const el=document.getElementById('connStatus');
    if(el)el.innerHTML=`AI mode: <b>${escapeHtml(String(s.ai))}</b> · Taught items: <b>${s.trainedItems}</b> · Training: <b>${s.adminConfigured?'on ✅':'admin password not set'}</b>`;
    const aiBadge=document.getElementById('connAiBadge');
    if(aiBadge){const on=s.ai&&s.ai!=='free';aiBadge.className='fbadge '+(on?'on':'off');aiBadge.textContent=on?('Connected · '+s.ai):'Free mode — no AI key';}
  }).catch(()=>{const el=document.getElementById('connStatus');if(el)el.textContent='Server not reachable.';});
  CONNECTORS.forEach(([name,what,how,state])=>{
    const badge=state==='ai'?'<span class="fbadge off" id="connAiBadge">Checking…</span>'
      :`<span class="fbadge ${state}">${state==='on'?'Connected':'Not connected'}</span>`;
    const c=fCard(`<h3>${escapeHtml(name)}</h3><p>${escapeHtml(what)}</p><p><small>${escapeHtml(how)}</small></p>${badge}`);
    fBtn(c,'💬 Ask Krythor',()=>askKrythor(name+' কিভাবে connect করবো ধাপে ধাপে বলো'));
  });
}
function renderNetwork(){
  fHead('👥 Krythor Network','Your people and message drafts. Krythor writes, you send.');
  const add=fCard('<h3>➕ Add a person</h3>');
  const n=fInput('Name'),note=fInput('Who they are / note (optional)');add.append(n,note);
  fBtn(add,'Add person',()=>{if(!n.value.trim())return;F.contacts.unshift({id:uid(),name:n.value.trim(),note:note.value.trim()});saveF();renderNetwork();},true);
  if(!F.contacts.length)fbody.insertAdjacentHTML('beforeend','<div class="fempty">No one here yet. Add a name above.</div>');
  F.contacts.forEach(ct=>{
    const c=fCard(`<h3>${escapeHtml(ct.name)}</h3>${ct.note?`<p>${escapeHtml(ct.note)}</p>`:''}`);
    fBtn(c,'✉️ Write a message',()=>askKrythor(ct.name+'-কে একটা সুন্দর message লিখে দাও'),true);
    fBtn(c,'🗑 Delete',()=>{F.contacts=F.contacts.filter(x=>x.id!==ct.id);saveF();renderNetwork();});
  });
}
function renderGame(){
  fHead('🎮 Narsingdi Game','City of Narsingdi — 6 thanas, Raipura and the Meghna river.');
  const c=fCard('<h3>🏙️ City of Narsingdi</h3><p>GTA-style systems on a Narsingdi map: missions, cars, races, business and earning money, built step by step.</p><p><small>Honest note: graphics are still simple cartoon-like 3D, not realistic.</small></p>');
  fBtn(c,'💬 Talk about the game',()=>askKrythor('গেম বানানো কিভাবে শুরু করবো'),true);
  fBtn(c,'💡 Save a game idea',()=>{F.ideas.unshift({id:uid(),text:'City of Narsingdi — new idea'});saveF();openFeature('ideas');});
  const g=fCard('<h3>☑️ Game goal</h3><p>Keep your game goals in Goals.</p>');
  fBtn(g,'Open Goals',()=>openFeature('goals'));
}
function renderSpace(){
  fHead('⊞ Create a space','Make your own small space — give it a name, then chat, make images or save ideas there.');
  const add=fCard('<h3>➕ New space</h3>');
  const n=fInput('Space name (e.g. Drone project)');
  const sel=document.createElement('select');sel.className='fsel';
  sel.innerHTML='<option>💬 Chat</option><option>🖼️ Image</option><option>💡 Ideas</option><option>🎮 Game</option>';
  add.append(n,sel);
  fBtn(add,'Create space',()=>{if(!n.value.trim())return;F.spaces.unshift({id:uid(),name:n.value.trim(),type:sel.value});saveF();renderSpace();},true);
  if(!F.spaces.length)fbody.insertAdjacentHTML('beforeend','<div class="fempty">No spaces yet. Create one above.</div>');
  F.spaces.forEach(sp=>{
    const c=fCard(`<h3>${escapeHtml(sp.type)} ${escapeHtml(sp.name)}</h3>`);
    fBtn(c,'Open',()=>{
      if(sp.type.includes('Image')||sp.type.includes('ছবি'))openTab('image');
      else if(sp.type.includes('Ideas')||sp.type.includes('আইডিয়া'))openFeature('ideas');
      else askKrythor(sp.name+' নিয়ে কথা বলতে চাই');
    },true);
    fBtn(c,'🗑 Delete',()=>{F.spaces=F.spaces.filter(x=>x.id!==sp.id);saveF();renderSpace();});
  });
}
function renderMessenger(){
  fHead('◉ Messenger','Honest note: Messenger is not connected to Krythor yet. Save a draft here, copy it, and send it in Messenger.');
  const add=fCard('<h3>✉️ New draft</h3>');
  const to=fInput('Who is it for? (name)');
  const ta=document.createElement('textarea');ta.rows=3;ta.placeholder='Write the message…';
  add.append(to,ta);
  fBtn(add,'Save draft',()=>{if(!ta.value.trim())return;F.drafts.unshift({id:uid(),to:to.value.trim(),text:ta.value.trim()});saveF();renderMessenger();},true);
  fBtn(add,'💬 Let Krythor write it',()=>askKrythor((to.value.trim()||'বন্ধু')+'-কে একটা message লিখে দাও'));
  if(!F.drafts.length)fbody.insertAdjacentHTML('beforeend','<div class="fempty">No drafts yet.</div>');
  F.drafts.forEach(d=>{
    const c=fCard(`<h3>${escapeHtml(d.to||'Draft')}</h3><p>${escapeHtml(d.text)}</p>`);
    fBtn(c,'⧉ Copy',e=>{navigator.clipboard?.writeText(d.text);e.target.textContent='✓ Copied';},true);
    fBtn(c,'🗑 Delete',()=>{F.drafts=F.drafts.filter(x=>x.id!==d.id);saveF();renderMessenger();});
  });
}
function renderSettings(){
  fHead('⚙️ Settings','Krythor settings — voice, chat history, backup.');
  const v=fCard('<h3>🔊 Voice</h3><p>Whether Krythor replies by voice.</p>');
  fBtn(v,$('#speakToggle').checked?'Turn voice off':'Turn voice on',()=>{$('#voiceNavBtn').click();renderSettings();},true);
  const h=fCard(`<h3>💬 Chat history</h3><p>${history.length} message(s) in this chat · ${F.sideChats.length} chat(s) in History. Home clears after 30 minutes; History keeps them.</p>`);
  fBtn(h,'Start a new chat',()=>{openTab('chat');$('#newChatBtn').click();});
  fBtn(h,'Clear this chat',()=>{history=[];setCurrentChat('');localStorage.setItem('krythor-history','[]');messagesEl.innerHTML='';addMsg('bot','History মুছে দিছি বন্ধু। নতুন করে শুরু করি 🔥');renderSettings();});
  fBtn(h,'Clear all History',()=>{F.sideChats=[];saveF();renderSideChats();renderSettings();});
  const b=fCard('<h3>⬇ My data backup</h3><p>Goals, Ideas, Library, Spaces and Drafts — download them all in one file.</p>');
  fBtn(b,'Download backup',()=>{
    const blob=new Blob([JSON.stringify(F,null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='krythor-my-data.json';a.click();
  },true);
  const t=fCard('<h3>🧠 Training</h3><p>Teaching Krythor and knowledge backup are in Training.</p>');
  fBtn(t,'Open Training',()=>openTab('train'));
  const c=fCard('<h3>🔌 Connectors</h3><p>AI brain, GitHub, Render and what is not connected yet.</p>');
  fBtn(c,'Open Connectors',()=>openFeature('connectors'));
  const ab=fCard('<h3>ℹ️ About Krythor</h3><p>Hridoy\'s own AI — chat, voice, image, video and training.</p><p><small>https://krythor.onrender.com</small></p>');
  if(deferredInstall)fBtn(ab,'📲 Install app',()=>$('#installBtn').click(),true);
}
const featureRender={feed:renderFeed,ideas:renderIdeas,goals:renderGoals,library:renderLibrary,
  connectors:renderConnectors,network:renderNetwork,game:renderGame,space:renderSpace,
  messenger:renderMessenger,settings:renderSettings};
// Sidebar item গুলা এখন আসল feature page খুলবে
Object.assign(sideActions,{
  feed:()=>openFeature('feed'),ideas:()=>openFeature('ideas'),goals:()=>openFeature('goals'),
  network:()=>openFeature('network'),library:()=>openFeature('library'),
  connectors:()=>openFeature('connectors'),game:()=>openFeature('game'),
  space:()=>openFeature('space'),messenger:()=>openFeature('messenger'),settings:()=>openFeature('settings'),
  image:()=>openTab('image'),video:()=>openTab('video'),training:()=>openTab('train'),
  voice:()=>{openTab('chat');$('#chatInput').value='একটা ভয়েস বানাও হ্যালো বন্ধু';sendChat();},
  savechat:()=>{saveSideChat();}
});
$('#sideSettings').onclick=()=>{closeSidebar();openFeature('settings');};
// History: chat গুলা এখানে থাকে, চাপ দিলে Home-এ ফিরে continue করা যায়
function chatTitle(hist){
  const first=(hist||[]).find(h=>h.role==='user');
  return ((first?first.content:'New chat')||'New chat').slice(0,40);
}
function archiveCurrentChat(){
  if(!history.length)return null;
  const now=Date.now();
  let entry=currentChatId?F.sideChats.find(x=>x.id===currentChatId):null;
  if(entry){entry.title=chatTitle(history);entry.history=history.slice(-60);entry.updatedAt=now;}
  else{
    entry={id:currentChatId||uid(),title:chatTitle(history),history:history.slice(-60),updatedAt:now};
    F.sideChats.unshift(entry);
  }
  F.sideChats.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  F.sideChats=F.sideChats.slice(0,50);
  saveF();renderSideChats();
  return entry;
}
function historyTime(ts){
  if(!ts)return '';
  const d=new Date(ts),today=new Date();
  const sameDay=d.toDateString()===today.toDateString();
  return sameDay?d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})
                 :d.toLocaleDateString('en-GB',{day:'numeric',month:'short'});
}
function renderSideChats(){
  const box=$('#sideChats');box.innerHTML='';
  if(!F.sideChats.length){box.innerHTML='<p class="side-empty">No history yet. Chats will appear here.</p>';return;}
  F.sideChats.forEach(sc=>{
    const b=document.createElement('button');b.className='side-chat-item'+(sc.id===currentChatId?' active':'');
    const label=document.createElement('span');label.className='side-chat-label';
    label.textContent='💬 '+sc.title;
    const time=document.createElement('small');time.className='side-chat-time';time.textContent=historyTime(sc.updatedAt);
    const del=document.createElement('span');del.className='fdel';del.textContent='🗑';del.title='Delete';
    del.onclick=e=>{e.stopPropagation();F.sideChats=F.sideChats.filter(x=>x.id!==sc.id);if(sc.id===currentChatId)setCurrentChat('');saveF();renderSideChats();};
    b.append(label,time,del);
    b.onclick=()=>{
      if(history.length&&sc.id!==currentChatId)archiveCurrentChat();
      closeSidebar();openTab('chat');
      history=(sc.history||[]).slice();setCurrentChat(sc.id);
      localStorage.setItem('krythor-history',JSON.stringify(history));touchChat();
      messagesEl.innerHTML='';
      history.forEach(h=>addMsg(h.role==='user'?'user':'bot',h.content));
      scrollChat();renderSideChats();
      $('#chatInput').focus();
    };
    box.appendChild(b);
  });
}
function saveSideChat(){
  const entry=archiveCurrentChat();
  if(entry)setCurrentChat(entry.id);
  openSidebar();
}
renderSideChats();
