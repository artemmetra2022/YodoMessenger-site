/* ==========================================================================
   YodoMessenger site — shared behaviour
   - mobile nav drawer
   - GitHub Releases fetch (latest APK + version history), read-only public API
   - simple local i18n string application for elements marked [data-i18n]
   ========================================================================== */

const REPO = "artemmetra2022/YODOMessenger";
const GH_API = `https://api.github.com/repos/${REPO}`;

/* ---------------- theme (light/dark) ---------------- */
function initTheme(){
  const root = document.documentElement;
  const saved = localStorage.getItem('yodo-theme');
  const preferred = saved || (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  root.setAttribute('data-theme', preferred);
  const toggles = document.querySelectorAll('.theme-toggle, .mnav-theme');
  toggles.forEach(btn => {
    btn.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      localStorage.setItem('yodo-theme', next);
    });
  });
}

/* ---------------- mobile nav ---------------- */
function initMobileNav(){
  const btn = document.querySelector('.burger');
  const drawer = document.querySelector('.mnav');
  if(!btn || !drawer) return;
  const close = () => drawer.classList.remove('open');
  btn.addEventListener('click', () => drawer.classList.add('open'));
  drawer.addEventListener('click', (e) => { if(e.target === drawer) close(); });
  drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', close));
  const closeBtn = drawer.querySelector('.mnav-close');
  if(closeBtn) closeBtn.addEventListener('click', close);
}

/* ---------------- GitHub Releases ---------------- */
// Public, unauthenticated, read-only endpoint — safe to call straight from
// the browser on a static site. No token required for public repos.

async function fetchLatestRelease(){
  const res = await fetch(`${GH_API}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
  if(!res.ok) throw new Error(`GitHub API ${res.status}`);
  return res.json();
}

async function fetchAllReleases(){
  const res = await fetch(`${GH_API}/releases?per_page=15`, { headers: { Accept: 'application/vnd.github+json' } });
  if(!res.ok) throw new Error(`GitHub API ${res.status}`);
  return res.json();
}

function pickApkAsset(release){
  if(!release || !release.assets) return null;
  return release.assets.find(a => a.name.toLowerCase().endsWith('.apk')) || null;
}

function formatBytes(bytes){
  if(!bytes && bytes !== 0) return '—';
  const units = ['B','KB','MB','GB'];
  let i = 0, n = bytes;
  while(n >= 1024 && i < units.length - 1){ n /= 1024; i++; }
  return `${n.toFixed(n >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

function formatDate(iso, lang){
  try{
    const d = new Date(iso);
    return d.toLocaleDateString(lang === 'en' ? 'en-US' : 'ru-RU', { year:'numeric', month:'short', day:'numeric' });
  }catch(e){ return iso; }
}

/* Renders the hero/download "Download APK" primary button + meta */
async function hydrateDownloadWidgets(){
  const lang = document.documentElement.lang === 'en' ? 'en' : 'ru';
  const primaryBtns = document.querySelectorAll('[data-role="latest-apk-btn"]');
  const metaEls = document.querySelectorAll('[data-role="latest-apk-meta"]');
  const versionListEls = document.querySelectorAll('[data-role="version-list"]');
  const fallbackHref = `https://github.com/${REPO}/releases/latest`;

  primaryBtns.forEach(b => { b.href = fallbackHref; });

  try{
    const release = await fetchLatestRelease();
    const asset = pickApkAsset(release);
    const tag = release.tag_name || release.name || '—';
    const size = asset ? formatBytes(asset.size) : null;
    const date = formatDate(release.published_at, lang);

    primaryBtns.forEach(b => {
      if(asset) b.href = asset.browser_download_url;
      const label = b.querySelector('[data-role="btn-label"]');
      if(label) label.textContent = (lang === 'en' ? `Download APK ${tag}` : `Скачать APK ${tag}`);
    });

    metaEls.forEach(el => {
      el.innerHTML = '';
      const mk = (k,v) => {
        const span = document.createElement('span');
        span.innerHTML = `${k} <b>${v}</b>`;
        return span;
      };
      el.appendChild(mk(lang === 'en' ? 'Version' : 'Версия', tag));
      if(size) el.appendChild(mk(lang === 'en' ? 'Size' : 'Размер', size));
      el.appendChild(mk(lang === 'en' ? 'Published' : 'Опубликовано', date));
    });

    if(versionListEls.length){
      const all = await fetchAllReleases();
      versionListEls.forEach(container => {
        container.innerHTML = '';
        if(all.length <= 1){
          const note = document.createElement('p');
          note.style.cssText = 'color:var(--text-faint);font-size:13.5px;margin-bottom:14px';
          note.textContent = lang === 'en' ? 'Only 1 release is available so far.' : 'Пока доступен только 1 релиз.';
          container.appendChild(note);
        }
        all.slice(0, 8).forEach((rel, idx) => {
          const a = pickApkAsset(rel);
          const row = document.createElement('div');
          row.className = 'version-row';
          row.innerHTML = `
            <div class="v-left">
              <span class="v-tag ${idx === 0 ? 'latest' : ''}">${rel.tag_name || rel.name}</span>
              <span class="v-notes">${(rel.name && rel.name !== rel.tag_name) ? rel.name : (lang === 'en' ? 'Release notes on GitHub' : 'Заметки о релизе на GitHub')}</span>
            </div>
            <div style="display:flex;align-items:center;gap:14px">
              <span class="v-date">${formatDate(rel.published_at, lang)}</span>
              ${a ? `<a class="btn btn-ghost btn-sm" href="${a.browser_download_url}">${lang === 'en' ? 'APK' : 'APK'} · ${formatBytes(a.size)}</a>`
                  : `<a class="btn btn-ghost btn-sm" href="${rel.html_url}">GitHub</a>`}
            </div>`;
          container.appendChild(row);
        });
      });
    }
  }catch(err){
    console.warn('GitHub releases fetch failed, falling back to static links.', err);
    metaEls.forEach(el => {
      el.innerHTML = `<span style="color:var(--text-faint)">${lang === 'en'
        ? 'Live version info unavailable right now — see GitHub Releases directly.'
        : 'Не удалось загрузить данные о версии — смотрите GitHub Releases напрямую.'}</span>`;
    });
    versionListEls.forEach(container => {
      container.innerHTML = `<p style="color:var(--text-faint);font-size:13.5px">
        ${lang === 'en' ? 'Could not load release history from GitHub API.' : 'Не удалось загрузить историю релизов через GitHub API.'}
        <a href="https://github.com/${REPO}/releases" style="color:var(--accent-2)">GitHub Releases →</a></p>`;
    });
  }
}

/* ---------------- minimal markdown -> HTML for release notes ---------------- */
function escapeHtml(s){
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function mdToHtml(md){
  if(!md) return '';
  let lines = escapeHtml(md).split('\n');
  let html = '';
  let inList = false;
  for(let raw of lines){
    const line = raw.trim();
    if(/^#{1,3}\s+/.test(line)){
      if(inList){ html += '</ul>'; inList = false; }
      html += `<h3>${line.replace(/^#{1,3}\s+/, '')}</h3>`;
      continue;
    }
    if(/^[-*]\s+/.test(line)){
      if(!inList){ html += '<ul>'; inList = true; }
      html += `<li>${inlineMd(line.replace(/^[-*]\s+/, ''))}</li>`;
      continue;
    }
    if(line === ''){
      if(inList){ html += '</ul>'; inList = false; }
      continue;
    }
    if(inList){ html += '</ul>'; inList = false; }
    html += `<p>${inlineMd(line)}</p>`;
  }
  if(inList) html += '</ul>';
  return html;
}
function inlineMd(s){
  return s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}

/* ---------------- changelog / release notes with real screenshots ---------------- */
const ASSET_PREFIX = location.pathname.includes('/en/') ? '../assets/' : 'assets/';
const SCREENSHOTS = ['screen_login.png', 'screen_chats.png', 'screen_profile.png'].map(f => `${ASSET_PREFIX}img/${f}`);

async function hydrateChangelog(){
  const container = document.querySelector('[data-role="changelog-list"]');
  if(!container) return;
  const lang = document.documentElement.lang === 'en' ? 'en' : 'ru';
  try{
    const releases = await fetchAllReleases();
    if(!releases.length){
      container.innerHTML = `<p style="color:var(--text-faint)">${lang === 'en' ? 'No releases published yet.' : 'Релизов пока нет.'}</p>`;
      return;
    }
    container.innerHTML = '';
    releases.slice(0, 10).forEach((rel, idx) => {
      const entry = document.createElement('article');
      entry.className = 'cl-entry reveal';
      const asset = pickApkAsset(rel);
      entry.innerHTML = `
        <div class="cl-head">
          <div class="cl-title">
            <span class="v-tag ${idx === 0 ? 'latest' : ''}">${rel.tag_name || rel.name}</span>
            <h3>${(rel.name && rel.name !== rel.tag_name) ? rel.name : rel.tag_name}</h3>
          </div>
          <span class="cl-date">${formatDate(rel.published_at, lang)}</span>
        </div>
        <div class="cl-body">${mdToHtml(rel.body) || `<p style="color:var(--text-faint)">${lang === 'en' ? 'No description provided for this release.' : 'Автор не оставил описания к этому релизу.'}</p>`}</div>
        ${idx < 3 ? `<div class="cl-shots">${SCREENSHOTS.map(src => `<a class="cl-shot" data-lightbox="${src}"><img src="${src}" alt="Screenshot" loading="lazy"></a>`).join('')}</div>` : ''}
        <div class="cl-assets">
          ${asset ? `<a class="btn btn-ghost btn-sm" href="${asset.browser_download_url}">⬇ APK · ${formatBytes(asset.size)}</a>` : ''}
          <a class="btn btn-ghost btn-sm" href="${rel.html_url}" target="_blank" rel="noopener">${lang === 'en' ? 'View on GitHub' : 'Открыть на GitHub'}</a>
        </div>`;
      container.appendChild(entry);
    });
    initReveal();
    initLightbox();
  }catch(err){
    console.warn('Changelog fetch failed', err);
    container.innerHTML = `<p style="color:var(--text-faint)">${lang === 'en'
      ? 'Could not load release notes from GitHub right now.' : 'Не удалось загрузить историю релизов с GitHub.'}
      <a href="https://github.com/${REPO}/releases" style="color:var(--accent-2)" target="_blank" rel="noopener">GitHub Releases →</a></p>`;
  }
}

function initLightbox(){
  let box = document.querySelector('.lightbox');
  if(!box){
    box = document.createElement('div');
    box.className = 'lightbox';
    box.innerHTML = `<button class="lightbox-close" aria-label="Закрыть">✕</button><img alt="Screenshot">`;
    document.body.appendChild(box);
    box.addEventListener('click', (e) => { if(e.target === box || e.target.classList.contains('lightbox-close')) box.classList.remove('show'); });
  }
  document.querySelectorAll('[data-lightbox]').forEach(el => {
    if(el.dataset.lbBound) return;
    el.dataset.lbBound = '1';
    el.addEventListener('click', (e) => {
      e.preventDefault();
      box.querySelector('img').src = el.getAttribute('data-lightbox');
      box.classList.add('show');
    });
  });
}

/* ---------------- open GitHub issues (proof the project is alive) ---------------- */
async function fetchOpenIssues(){
  const res = await fetch(`${GH_API}/issues?state=open&per_page=6&sort=updated`, { headers: { Accept: 'application/vnd.github+json' } });
  if(!res.ok) throw new Error(`GitHub API ${res.status}`);
  const data = await res.json();
  return data.filter(i => !i.pull_request); // exclude PRs, issues endpoint returns both
}

async function hydrateIssues(){
  const container = document.querySelector('[data-role="issues-list"]');
  if(!container) return;
  const lang = document.documentElement.lang === 'en' ? 'en' : 'ru';
  try{
    const issues = await fetchOpenIssues();
    const countEl = document.querySelector('[data-role="issues-count"]');
    if(!issues.length){
      container.innerHTML = `<p style="color:var(--text-faint)">${lang === 'en' ? 'No open issues right now — all clear!' : 'Открытых задач сейчас нет — всё чисто!'}</p>`;
      if(countEl) countEl.textContent = '0';
      return;
    }
    if(countEl) countEl.textContent = String(issues.length);
    container.innerHTML = '';
    issues.slice(0, 5).forEach(issue => {
      const row = document.createElement('a');
      row.className = 'issue-row';
      row.href = issue.html_url;
      row.target = '_blank';
      row.rel = 'noopener';
      const labels = (issue.labels || []).slice(0, 2)
        .map(l => `<span class="issue-label">${typeof l === 'string' ? l : l.name}</span>`).join('');
      row.innerHTML = `
        <span class="issue-ico">○</span>
        <span class="issue-main">
          <span class="issue-title">${escapeHtml(issue.title)}</span>
          <span class="issue-meta">
            <span>#${issue.number}</span>
            <span>${lang === 'en' ? 'updated' : 'обновлено'} ${formatDate(issue.updated_at, lang)}</span>
            ${labels ? `<span class="issue-labels">${labels}</span>` : ''}
          </span>
        </span>`;
      container.appendChild(row);
    });
  }catch(err){
    console.warn('Issues fetch failed', err);
    container.innerHTML = `<p style="color:var(--text-faint)">${lang === 'en'
      ? 'Could not load issues from GitHub right now.' : 'Не удалось загрузить задачи с GitHub.'}
      <a href="https://github.com/${REPO}/issues" style="color:var(--accent-2)" target="_blank" rel="noopener">GitHub Issues →</a></p>`;
  }
}

/* ---------------- QR code (desktop only, links to download page) ---------------- */
function initQr(){
  const boxes = document.querySelectorAll('[data-role="qr-box"]');
  if(!boxes.length) return;
  if(window.innerWidth < 820) return; // desktop-only panel, CSS also hides it
  const script = document.createElement('script');
  script.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
  script.onload = () => {
    boxes.forEach(box => {
      const url = box.getAttribute('data-url') || window.location.href;
      // eslint-disable-next-line no-undef
      new QRCode(box, { text: url, width: 88, height: 88, colorDark: '#0B0E14', colorLight: '#ffffff' });
    });
  };
  document.head.appendChild(script);
}

/* ---------------- FAQ accordion ---------------- */
function initFaq(){
  document.querySelectorAll('.faq-item').forEach(item => {
    const q = item.querySelector('.faq-q');
    if(!q) return;
    q.addEventListener('click', () => {
      const wasOpen = item.classList.contains('open');
      item.closest('.faq-list').querySelectorAll('.faq-item.open').forEach(o => { if(o !== item) o.classList.remove('open'); });
      item.classList.toggle('open', !wasOpen);
    });
  });
}

/* ---------------- scroll reveal ---------------- */
function initReveal(){
  const els = document.querySelectorAll('.reveal, .reveal-stagger');
  if(!els.length) return;
  if(!('IntersectionObserver' in window)){
    els.forEach(el => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if(entry.isIntersecting){
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  els.forEach(el => io.observe(el));
}

/* ---------------- back to top ---------------- */
function initBackToTop(){
  const btn = document.querySelector('.back-to-top');
  if(!btn) return;
  const toggle = () => btn.classList.toggle('show', window.scrollY > 640);
  window.addEventListener('scroll', toggle, { passive: true });
  toggle();
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

/* ---------------- toast ---------------- */
let toastTimer = null;
function showToast(message){
  let toast = document.querySelector('.toast');
  if(!toast){
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

/* ---------------- copy-to-clipboard buttons ---------------- */
function initCopyButtons(){
  document.querySelectorAll('[data-copy]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const value = btn.getAttribute('data-copy');
      const doneLabel = btn.getAttribute('data-copy-done') || 'Скопировано';
      const originalHTML = btn.innerHTML;
      try{
        await navigator.clipboard.writeText(value);
      }catch(e){
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try{ document.execCommand('copy'); }catch(err){}
        document.body.removeChild(ta);
      }
      btn.classList.add('copied');
      const label = btn.querySelector('.copy-label');
      if(label) label.textContent = doneLabel; else btn.textContent = doneLabel;
      showToast(doneLabel);
      setTimeout(() => { btn.classList.remove('copied'); btn.innerHTML = originalHTML; }, 1800);
    });
  });
}

/* ---------------- animated stat counters ---------------- */
function initCounters(){
  const els = document.querySelectorAll('[data-count]');
  if(!els.length) return;
  const animate = (el) => {
    const target = parseFloat(el.getAttribute('data-count'));
    const suffix = el.getAttribute('data-suffix') || '';
    const duration = 1100;
    const start = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = target * eased;
      el.textContent = (Number.isInteger(target) ? Math.round(val) : val.toFixed(1)) + suffix;
      if(p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if(!('IntersectionObserver' in window)){ els.forEach(animate); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if(entry.isIntersecting){ animate(entry.target); io.unobserve(entry.target); }
    });
  }, { threshold: 0.4 });
  els.forEach(el => io.observe(el));
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initMobileNav();
  initFaq();
  initReveal();
  initBackToTop();
  initCopyButtons();
  initCounters();
  initQr();
  if(document.querySelector('[data-role="latest-apk-btn"], [data-role="latest-apk-meta"], [data-role="version-list"]')){
    hydrateDownloadWidgets();
  }
  if(document.querySelector('[data-role="changelog-list"]')){
    hydrateChangelog();
  }
  if(document.querySelector('[data-role="issues-list"]')){
    hydrateIssues();
  }
});
