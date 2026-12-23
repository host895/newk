/* ============================================================
   إعدادات الموقع
   ============================================================ */
const CFG = {
  apis: ['/api/', '/api2/', '/api3/'],
  pageSize: 24,
  hotCats: 14,
  adEvery: 12,               // بطاقة إعلان داخل الشبكة كل كم بطاقة
  topic: '',
  topicCats: [],
};

/* ترجمة التصنيفات الصينية إلى العربية */
const CAT_AR = {
  '精品推荐': 'مختارات',
  '国产精品': 'إنتاج صيني',
  '主播秀色': 'بث مباشر',
  '日本有码': 'ياباني (مقنّع)',
  '日本无码': 'ياباني (بدون رقابة)',
  '中文字幕': 'مترجم',
  '童颜巨乳': 'جسم ممتلئ',
  '性感人妻': 'زوجات مثيرات',
  '强奸乱伦': 'محارم',
  '欧美情色': 'غربي',
  '三级伦理': 'رومانسي',
  '卡通动漫': 'أنمي',
  '丝袜OL': 'جوارب ومكتب',
  '自拍偷拍': 'لقطات ذاتية',
  '日本片商': 'استوديوهات يابانية',
  '剧情介绍': 'قصص',
  '网曝系列': 'تسريبات',
  '麻豆传媒': 'استوديو مادو',
  '明星换脸': 'تركيب وجوه',
  '国产乱伦': 'محارم صيني',
  '国产丝袜': 'جوارب صينية',
  '国产SM': 'SM صيني',
  '国产人妻': 'زوجات صينيات',
  '探花嫖娼': 'مقاطع خاصة',
  '同性恋': 'مثليون',
};
const arCat = n => CAT_AR[String(n ?? '').trim()] || n;

/* ── أدوات ───────────────────────────── */
const $ = (s, p = document) => p.querySelector(s);
const $$ = (s, p = document) => [...p.querySelectorAll(s)];
const esc = t => String(t ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(params, allowFailover = true) {
  const u = new URL(CFG.apis[S.line], location.origin);
  Object.entries(params).forEach(([k, v]) => v != null && u.searchParams.set(k, v));
  try {
    const r = await fetch(u, { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } catch (e) {
    if (allowFailover) {
      for (let i = S.line + 1; i < CFG.apis.length; i++) {
        if (S.dead.has(i)) continue;
        try {
          const u2 = new URL(CFG.apis[i], location.origin);
          Object.entries(params).forEach(([k, v]) => v != null && u2.searchParams.set(k, v));
          const r2 = await fetch(u2, { headers: { Accept: 'application/json' } });
          if (!r2.ok) { S.dead.add(i); continue; }
          S.line = i;
          return await r2.json();
        } catch (_) { S.dead.add(i); }
      }
    }
    throw e;
  }
}

/* ── حالة ────────────────────────────── */
const S = { cat: '', kw: '', page: 1, pages: 1, total: 0, list: [], cats: [], loading: false,
            line: 0, dead: new Set() };

/* ── هيكل التحميل ─────────────────────── */
const skeleton = (n = 18) =>
  `<div class="grid">${'<div class="sk"></div>'.repeat(n)}</div>`;

/* ── بطاقة ───────────────────────────── */
function card(v) {
  const tag = v.vod_remarks || '';
  const cat = arCat(v.type_name || '');
  const yr = (v.vod_time || '').slice(0, 4);
  const code = (v.vod_name || '').match(/^[A-Z]{2,5}[-\s]?\d{2,5}/i);
  return `<article class="card" data-id="${v.vod_id}" tabindex="0">
    <div class="thumb">
      ${code ? `<span class="badge badge-tag">${esc(code[0])}</span>` : ''}
      ${tag ? `<span class="badge badge-hd">${esc(tag)}</span>` : ''}
      <img data-src="${esc(v.vod_pic || '')}" alt="${esc(v.vod_name)}" loading="lazy">
      <span class="play-hint"><span>
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
      </span></span>
    </div>
    <div class="c-name">${esc(v.vod_name)}</div>
    <div class="c-sub">
      ${cat ? `<span class="c-cat">${esc(cat)}</span>` : ''}
      ${yr ? `<span>${yr}</span>` : ''}
    </div>
  </article>`;
}

function adCard() {
  return `<div class="ad ad-card" data-ad="infeed">
    <span class="ad-tag">إعلان</span>
    <span class="ad-ph">مساحة إعلانية<br>300 × 400</span>
  </div>`;
}

/* ── تحميل الصور عند الظهور ───────────── */
const io = new IntersectionObserver(es => {
  es.forEach(e => {
    if (!e.isIntersecting) return;
    const img = e.target;
    io.unobserve(img);
    const src = img.dataset.src;
    if (!src) return;
    img.src = src;
    img.onload = () => img.classList.add('in');
    img.onerror = () => { img.style.display = 'none'; };
  });
}, { rootMargin: '260px' });

const bindLazy = root => $$('img[data-src]', root).forEach(i => io.observe(i));

/* ── التصنيفات ───────────────────────── */
async function loadCats() {
  try {
    if (CFG.topic && CFG.topicCats.length) {
      S.cats = CFG.topicCats.map(w => ({ type_id: 'kw:' + w, type_name: w }));
      renderCats();
      return;
    }
    const d = await api({ ac: 'list' });
    if (d.class?.length) { S.cats = leafCats(d.class); renderCats(); }
  } catch (e) { /* التصنيفات لا تمنع عرض القائمة */ }
}

function leafCats(all) {
  const parents = new Set(all.map(c => String(c.type_pid)));
  const leaves = all.filter(c => !parents.has(String(c.type_id)));
  return leaves.length ? leaves : all;
}

function renderCats() {
  const box = $('#catsIn');
  const items = [{ type_id: '', type_name: 'الكل' }, ...S.cats.slice(0, CFG.hotCats)];
  box.innerHTML = items.map(c =>
    `<button class="cat${String(c.type_id) === String(S.cat) ? ' on' : ''}" data-id="${c.type_id}">${esc(arCat(c.type_name))}</button>`
  ).join('');
}

/* ── القائمة ─────────────────────────── */
async function load(reset = false) {
  if (S.loading) return;
  S.loading = true;
  const app = $('#app');
  if (reset) { S.page = 1; S.list = []; app.innerHTML = skeleton(); }

  try {
    const wd = [CFG.topic, S.kw].filter(Boolean).join(' ') || null;
    const d = await api({ ac: 'videolist', pg: S.page, pagesize: CFG.pageSize,
                          t: (CFG.topic ? null : (S.cat || null)), wd });
    S.pages = d.pagecount || 1;
    S.total = d.total || 0;
    S.list.push(...(d.list || []));
    render();
  } catch (e) {
    app.innerHTML = state('load-fail', 'تعذّر تحميل المحتوى', 'تأكد من الاتصال ثم أعد المحاولة');
  } finally {
    S.loading = false;
  }
}

function state(kind, title, sub) {
  const ico = kind === 'empty'
    ? '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'
    : '<circle cx="12" cy="12" r="10"/><path d="M12 8v5M12 16h.01"/>';
  return `<div class="state">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">${ico}</svg>
    <p>${esc(title)}</p><small>${esc(sub)}</small></div>`;
}

function render() {
  const app = $('#app');
  if (!S.list.length) {
    app.innerHTML = state('empty', S.kw ? `ما لقينا «${S.kw}»` : 'هذا التصنيف فاضي حالياً', 'جرّب كلمة ثانية أو تصنيفاً آخر');
    return;
  }
  const title = S.kw ? `بحث: ${S.kw}` : (arCat(S.cats.find(c => String(c.type_id) === String(S.cat))?.type_name) || 'أحدث الإضافات');
  const items = [];
  S.list.forEach((v, i) => {
    items.push(card(v));
    if (CFG.adEvery && (i + 1) % CFG.adEvery === 0) items.push(adCard());
  });
  app.innerHTML = `
    <div class="sec-hd">
      <h2>${esc(title)}</h2>
      <span class="meta">الإجمالي ${S.total.toLocaleString()} · صفحة ${S.page}/${S.pages}</span>
    </div>
    <div class="grid">${items.join('')}</div>
    ${S.page < S.pages ? '<div class="more"><button id="moreBtn">تحميل المزيد</button></div>' : ''}`;
  bindLazy(app);
}

/* ── التشغيل ─────────────────────────── */
let hls = null;
let playTimer = null;

async function play(id) {
  const mask = $('#pmask');
  mask.hidden = false;
  document.body.style.overflow = 'hidden';
  $('#pTitle').textContent = 'جاري التحميل…';
  $('#eps').innerHTML = '';
  hideFallback();

  try {
    let v = S.list.find(x => String(x.vod_id) === String(id));
    if (!v?.vod_play_url) {
      const d = await api({ ac: 'detail', ids: id });
      v = d.list?.[0];
    }
    if (!v) throw new Error('no data');
    $('#pTitle').textContent = v.vod_name || 'تشغيل';

    const line = (v.vod_play_url || '').split('$$$')[0];
    const eps = line.split('#').map(s => {
      const i = s.lastIndexOf('$');
      if (i < 0) return null;
      const url = s.slice(i + 1).trim();
      return url ? { name: s.slice(0, i) || 'تشغيل', url } : null;
    }).filter(Boolean);
    if (!eps.length) throw new Error('no source');

    if (eps.length > 1) {
      $('#eps').innerHTML = eps.map((e, i) =>
        `<button class="ep${i === 0 ? ' on' : ''}" data-u="${esc(e.url)}">${esc(e.name)}</button>`).join('');
    }
    src(eps[0].url);
  } catch (e) {
    $('#pTitle').textContent = 'تشغيل';
    showFallback('', 'هذا المقطع ما فيه رابط تشغيل حالياً', 'جرّب مقطعاً آخر، البقية تعمل');
  }
}

function showFallback(url, why, tip) {
  const box = $('#pfall');
  $('#pfWhy').textContent = why || 'هذا الرابط لا يعمل حالياً';
  $('#pfTip').textContent = tip || 'المشكلة من سيرفر المصدر، جرّب حلقة أخرى أو مقطعاً آخر';
  const a = $('#pfLink');
  if (url) { a.href = url; a.hidden = false; } else { a.hidden = true; }
  $('#pfSwitch').hidden = !hasOtherLine();
  box.hidden = false;
  $('#video').removeAttribute('controls');
}

const hasOtherLine = () =>
  CFG.apis.some((_, i) => i !== S.line && !S.dead.has(i));

async function switchLine() {
  const cur = S.line;
  for (let k = 1; k <= CFG.apis.length; k++) {
    const i = (cur + k) % CFG.apis.length;
    if (i === cur || S.dead.has(i)) continue;
    S.line = i;
    try {
      const d = await api({ ac: 'list' }, false);
      if (!d || !(d.class || d.list)) throw new Error('empty');
      closePlayer();
      S.cat = ''; S.kw = ''; S.cats = [];
      if ($('#q')) { $('#q').value = ''; $('#clr').hidden = true; }
      loadCats(); load(true);
      window.scrollTo({ top: 0 });
      return;
    } catch (_) {
      S.dead.add(i);
    }
  }
  S.line = cur;
  $('#pfWhy').textContent = 'كل الخطوط ما تشتغل';
  $('#pfTip').textContent = 'المصدر يمكن في صيانة، جرّب بعد شوي';
  $('#pfSwitch').hidden = true;
}

const hideFallback = () => {
  clearTimeout(playTimer);
  $('#pfall').hidden = true;
  $('#video').setAttribute('controls', '');
};

function src(url) {
  const video = $('#video');
  hideFallback();
  if (hls) { hls.destroy(); hls = null; }

  clearTimeout(playTimer);
  playTimer = setTimeout(() => {
    if (video.readyState < 2) {
      showFallback(url, 'هذا الرابط لا يعمل حالياً',
        'سيرفر المصدر ما يتصل، جرّب خطاً آخر أو مقطعاً ثانياً');
    }
  }, 12000);
  video.oncanplay = () => clearTimeout(playTimer);

  if (window.Hls?.isSupported()) {
    hls = new Hls({ maxBufferLength: 30 });
    hls.loadSource(url);
    hls.attachMedia(video);
    hls.on(Hls.Events.MANIFEST_PARSED, () => video.play().catch(() => {}));
    hls.on(Hls.Events.ERROR, (_, d) => {
      if (!d.fatal) return;
      if (d.type === Hls.ErrorTypes.NETWORK_ERROR && !hls._retried) {
        hls._retried = true; hls.startLoad(); return;
      }
      if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !hls._recovered) {
        hls._recovered = true; hls.recoverMediaError(); return;
      }
      showFallback(url, 'هذا الرابط لا يعمل حالياً',
        'سيرفر المصدر ما يتصل، جرّب حلقة أخرى أو انسخ الرابط لمشغّل خارجي');
    });
  } else {
    video.src = url;
    video.onerror = () => showFallback(url, 'هذا الرابط لا يعمل حالياً');
  }
  video.play().catch(() => {});
}

function closePlayer() {
  $('#pmask').hidden = true;
  hideFallback();
  document.body.style.overflow = '';
  const v = $('#video');
  v.pause(); v.removeAttribute('src'); v.load();
  if (hls) { hls.destroy(); hls = null; }
}

/* ── الأحداث ─────────────────────────── */
document.addEventListener('click', e => {
  const cat = e.target.closest('.cat');
  if (cat) {
    const id = cat.dataset.id;
    if (id.startsWith('kw:')) { S.cat = id; S.kw = id.slice(3); }
    else { S.cat = id; S.kw = ''; }
    $('#q').value = ''; $('#clr').hidden = true;
    renderCats(); load(true); window.scrollTo({ top: 0 }); return;
  }

  const cardEl = e.target.closest('.card');
  if (cardEl && !cardEl.classList.contains('ad-card')) { play(cardEl.dataset.id); return; }

  if (e.target.closest('#moreBtn')) { S.page++; load(); return; }

  const ep = e.target.closest('.ep');
  if (ep) { $$('.ep').forEach(x => x.classList.remove('on')); ep.classList.add('on'); src(ep.dataset.u); return; }

  if (e.target.closest('#pfSwitch')) { switchLine(); return; }

  if (e.target.closest('#pclose') || e.target === $('#pmask')) { closePlayer(); return; }

  if (e.target.closest('#clr')) { $('#q').value = ''; $('#clr').hidden = true; S.kw = ''; load(true); return; }

  if (e.target.closest('#menuBtn')) {
    const c = $('#cats');
    c.classList.toggle('open');
    $('#menuBtn').setAttribute('aria-expanded', c.classList.contains('open') ? 'true' : 'false');
  }
});

document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#pmask').hidden) closePlayer(); });

let timer;
$('#q').addEventListener('input', e => {
  $('#clr').hidden = !e.target.value;
  clearTimeout(timer);
  timer = setTimeout(() => { S.kw = e.target.value.trim(); S.cat = ''; renderCats(); load(true); }, 420);
});
$('#searchForm').addEventListener('submit', e => e.preventDefault());

/* ── بدء التشغيل ─────────────────────── */
$('#app').innerHTML = skeleton();
loadCats();
load(true);
