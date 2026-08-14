/* ==========================================================================
   YodoMessenger site — shared behaviour
   - mobile nav drawer
   - GitHub Releases fetch (latest APK + version history), read-only public API
   - simple local i18n string application for elements marked [data-i18n]
   ========================================================================== */

const REPO = "artemmetra2022/YODOMessenger";
const GH_API = `https://api.github.com/repos/${REPO}`;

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

document.addEventListener('DOMContentLoaded', () => {
  initMobileNav();
  initFaq();
  if(document.querySelector('[data-role="latest-apk-btn"], [data-role="latest-apk-meta"], [data-role="version-list"]')){
    hydrateDownloadWidgets();
  }
});
