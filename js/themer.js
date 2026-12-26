/* Theme menu: a whole-theme preset plus a separate choice for every part of the
   theme. Choices are kept in this browser (localStorage) and shown as a short
   code the reader can send back. Runs as a classic script, before first paint. */
(function () {
  const KEY = 'ehv-theme-v1';
  const FONTS = {
    'Fira Sans': 'Fira+Sans:wght@400;500;600;700', 'Inter': 'Inter:wght@400;500;600;700', 'IBM Plex Sans': 'IBM+Plex+Sans:wght@400;500;600;700',
    'Source Sans 3': 'Source+Sans+3:wght@400;500;600;700', 'Barlow Semi Condensed': 'Barlow+Semi+Condensed:wght@500;600;700', 'Manrope': 'Manrope:wght@400;500;600;700;800',
    'Space Grotesk': 'Space+Grotesk:wght@400;500;600;700', 'Roboto Slab': 'Roboto+Slab:wght@400;500;600;700', 'Lexend': 'Lexend:wght@400;500;600;700',
    'Noto Sans': 'Noto+Sans:wght@400;500;600;700', 'Lato': 'Lato:wght@400;700;900', 'Public Sans': 'Public+Sans:wght@400;500;600;700',
    'Fira Code': 'Fira+Code:wght@400;500;600;700', 'IBM Plex Mono': 'IBM+Plex+Mono:wght@400;500;600;700', 'JetBrains Mono': 'JetBrains+Mono:wght@400;500;600;700',
    'Roboto Mono': 'Roboto+Mono:wght@400;500;600;700', 'Space Mono': 'Space+Mono:wght@400;700',
  };
  const stack = (f, mono) => `'${f}',${mono ? 'ui-monospace,monospace' : 'system-ui,-apple-system,"Segoe UI",sans-serif'}`;

  /* 60-30-10 palettes: main (60), structure and text (30), accent kept for the
     main action button only (10). Light values; dark mode keeps its own surfaces. */
  const PAL = {
    control: { label: 'Control room: porcelain, slate, signal blue', bg: '#EEF1F5', panel: '#FFFFFF', p2: '#F6F8FB', p3: '#EEF2F7', ink: '#0C1B2E', ink2: '#2A3B50', ink3: '#4E5E72', brand: '#0F172A', link: '#0067D1', soft: '#E8F1FC', acc: '#0067D1', accInk: '#FFFFFF', accH: '#0052A8', sh: ['#0F172A', '#1E293B', '#334155'], th: '#EFF3F9' },
    linen: { label: 'Linen, navy, amber', bg: '#F1ECE3', panel: '#FFFDF8', p2: '#F8F3EA', p3: '#EFE7DA', ink: '#14213D', ink2: '#2B3754', ink3: '#55607A', brand: '#14213D', link: '#1F4E8C', soft: '#EAE3D6', acc: '#FFB020', accInk: '#14213D', accH: '#E89A00', sh: ['#14213D', '#1F3157', '#2C4373'], th: '#EFE7DA' },
    ocean: { label: 'Sky, ocean, coral', bg: '#EAF4FB', panel: '#FFFFFF', p2: '#F3F9FD', p3: '#E2EFF8', ink: '#0B2A3F', ink2: '#24465D', ink3: '#4C6A80', brand: '#0B4A6F', link: '#0B6AA2', soft: '#DDEDF8', acc: '#FF685A', accInk: '#2A0905', accH: '#F24E3F', sh: ['#0B4A6F', '#0F5D8A', '#1673A8'], th: '#E2EFF8' },
    mint: { label: 'Charcoal, slate, mint (dark)', bg: '#1C1F24', panel: '#24282F', p2: '#2A2F37', p3: '#323843', ink: '#E8ECF2', ink2: '#C4CCD8', ink3: '#94A3B8', brand: '#E8ECF2', link: '#94A3B8', soft: '#2E3540', acc: '#5EF0B8', accInk: '#0B1A14', accH: '#3EDCA0', sh: ['#121418', '#1C1F24', '#2A2F37'], th: '#2A2F37', dark: true },
    grid: { label: 'Grid green, white, amber', bg: '#EEF3EF', panel: '#FFFFFF', p2: '#F5F9F6', p3: '#E5EEE7', ink: '#10261C', ink2: '#284236', ink3: '#4D665A', brand: '#12382A', link: '#1D6B4F', soft: '#E1EEE6', acc: '#B85F00', accInk: '#FFFFFF', accH: '#9C5000', sh: ['#0F2A20', '#1A3D30', '#285443'], th: '#E5EEE7' },
    graphite: { label: 'Graphite, white, signal red', bg: '#F2F2F2', panel: '#FFFFFF', p2: '#F7F7F7', p3: '#ECECEC', ink: '#161616', ink2: '#333333', ink3: '#5E5E5E', brand: '#1F1F1F', link: '#1F1F1F', soft: '#EDEDED', acc: '#C9303A', accInk: '#FFFFFF', accH: '#A9232C', sh: ['#161616', '#262626', '#3A3A3A'], th: '#EFEFEF' },
    office: { label: 'Drawing office: cool white, teal', bg: '#EEF2F8', panel: '#FFFFFF', p2: '#F5F7FB', p3: '#E6ECF5', ink: '#0B1324', ink2: '#2B3850', ink3: '#3F4C64', brand: '#0F766E', link: '#0E7490', soft: '#E3F1EF', acc: '#0E7490', accInk: '#FFFFFF', accH: '#0B5F76', sh: ['#0B4F4A', '#0F766E', '#14918A'], th: '#E6F2F0' },
    copper: { label: 'Porcelain, steel, copper', bg: '#F4F5F7', panel: '#FFFFFF', p2: '#F8F9FA', p3: '#EDEFF2', ink: '#1A2330', ink2: '#344050', ink3: '#5A6676', brand: '#233142', link: '#2F5A85', soft: '#E9EEF4', acc: '#B4532A', accInk: '#FFFFFF', accH: '#97431F', sh: ['#1F2A38', '#2C3A4C', '#3B4C62'], th: '#EDF0F4' },
    contrast: { label: 'High contrast: white, black, yellow', bg: '#FFFFFF', panel: '#FFFFFF', p2: '#FFFFFF', p3: '#F2F2F2', ink: '#000000', ink2: '#000000', ink3: '#1A1A1A', brand: '#000000', link: '#0033CC', soft: '#F2F2F2', acc: '#FFD400', accInk: '#000000', accH: '#F0C400', sh: ['#000000', '#1A1A1A', '#333333'], th: '#F2F2F2' },
  };

  /* every part of the theme, each with its own options */
  const PARTS = [
    ['pal', 'Colour palette (60-30-10)', Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, v.label]))],
    ['shell', 'Top bar', { dark: 'Dark, from the palette', white: 'White', glass: 'Frosted glass', brand: 'Palette colour, lighter' }],
    ['head', 'Heading font', { 'Fira Sans': 'Fira Sans', 'Inter': 'Inter', 'IBM Plex Sans': 'IBM Plex Sans', 'Barlow Semi Condensed': 'Barlow Semi Condensed', 'Manrope': 'Manrope', 'Space Grotesk': 'Space Grotesk', 'Lexend': 'Lexend', 'Public Sans': 'Public Sans', 'Roboto Slab': 'Roboto Slab (serif)' }],
    ['body', 'Text font', { 'Fira Sans': 'Fira Sans', 'Inter': 'Inter', 'IBM Plex Sans': 'IBM Plex Sans', 'Source Sans 3': 'Source Sans 3', 'Noto Sans': 'Noto Sans', 'Lato': 'Lato', 'Lexend': 'Lexend', 'Public Sans': 'Public Sans' }],
    ['num', 'Number font', { 'Fira Code': 'Fira Code', 'IBM Plex Mono': 'IBM Plex Mono', 'JetBrains Mono': 'JetBrains Mono', 'Roboto Mono': 'Roboto Mono', 'Space Mono': 'Space Mono', body: 'Same as text font' }],
    ['size', 'Text size', { 15: 'Small, 15 px', 16: 'Standard, 16 px', 17: 'Large, 17 px', 18: 'Extra large, 18 px' }],
    ['weight', 'Heading weight', { 500: 'Medium', 600: 'Semibold', 650: 'Bold', 800: 'Extra bold' }],
    ['radius', 'Corners', { square: 'Square', small: 'Slightly rounded', medium: 'Rounded', large: 'Very rounded' }],
    ['density', 'Spacing', { compact: 'Compact', standard: 'Standard', comfortable: 'Comfortable' }],
    ['shadow', 'Shadows', { none: 'Flat, no shadow', soft: 'Soft', lifted: 'Lifted', deep: 'Deep' }],
    ['border', 'Panel borders', { hairline: 'Hairline', solid: 'Solid 1.5 px', none: 'None' }],
    ['bg', 'Page background', { grid: 'Drawing grid', dots: 'Dot grid', plain: 'Plain', glow: 'Soft glow', lines: 'Ruled lines' }],
    ['stripe', 'Signature stripe', { ryb: 'R-Y-B busbar', accent: 'Palette colour', none: 'None' }],
    ['marker', 'Section heading marker', { bar: 'Bar', dot: 'Dot', none: 'None' }],
    ['thead', 'Table headers', { tint: 'Tinted band', dark: 'Dark band', line: 'Plain, underlined' }],
    ['rows', 'Table rows', { dotted: 'Dotted inner lines', zebra: 'Striped rows', lines: 'Solid lines', open: 'No inner lines' }],
    ['btn', 'Buttons', { outline: 'Outline', soft: 'Soft fill', pill: 'Pill outline', ink: 'Solid dark' }],
    ['figs', 'Headline figures', { large: 'Large', medium: 'Medium', xl: 'Extra large' }],
    ['hero', 'Home banner', { art: 'Substation picture', solid: 'Solid colour', light: 'Light panel' }],
    ['motion', 'Motion', { on: 'Full', calm: 'Calm (short and subtle)', none: 'None' }],
  ];
  const DEF = { pal: 'control', shell: 'dark', head: 'Fira Sans', body: 'Fira Sans', num: 'Fira Code', size: '16', weight: '650', radius: 'medium', density: 'standard', shadow: 'soft', border: 'hairline', bg: 'grid', stripe: 'ryb', marker: 'bar', thead: 'tint', rows: 'dotted', btn: 'outline', figs: 'large', hero: 'art', motion: 'on' };

  const PRESETS = {
    control: ['Control room (current)', {}],
    linen: ['Linen ledger', { pal: 'linen', shell: 'dark', head: 'IBM Plex Sans', body: 'IBM Plex Sans', num: 'IBM Plex Mono', radius: 'small', shadow: 'none', border: 'solid', bg: 'plain', stripe: 'accent', marker: 'none', thead: 'line', rows: 'lines', btn: 'outline', hero: 'solid' }],
    ocean: ['Ocean desk', { pal: 'ocean', shell: 'dark', head: 'Manrope', body: 'Inter', num: 'JetBrains Mono', weight: '800', radius: 'large', shadow: 'lifted', bg: 'dots', stripe: 'accent', marker: 'dot', thead: 'tint', rows: 'zebra', btn: 'pill' }],
    mint: ['Night mint', { pal: 'mint', shell: 'dark', head: 'Space Grotesk', body: 'Inter', num: 'JetBrains Mono', radius: 'medium', shadow: 'deep', border: 'hairline', bg: 'grid', stripe: 'accent', thead: 'dark', rows: 'lines', btn: 'soft', hero: 'solid' }],
    grid: ['Grid green', { pal: 'grid', shell: 'dark', head: 'Barlow Semi Condensed', body: 'Source Sans 3', num: 'Roboto Mono', weight: '600', radius: 'small', shadow: 'soft', bg: 'lines', stripe: 'ryb', marker: 'bar', thead: 'dark', rows: 'dotted', btn: 'ink' }],
    graphite: ['Graphite', { pal: 'graphite', shell: 'white', head: 'Inter', body: 'Inter', num: 'IBM Plex Mono', weight: '800', radius: 'square', shadow: 'none', border: 'solid', bg: 'plain', stripe: 'none', marker: 'none', thead: 'line', rows: 'lines', btn: 'ink', figs: 'xl', hero: 'light' }],
    office: ['Drawing office', { pal: 'office', shell: 'glass', head: 'Barlow Semi Condensed', body: 'Source Sans 3', num: 'Fira Code', radius: 'medium', shadow: 'lifted', bg: 'glow', stripe: 'accent', marker: 'bar', thead: 'tint', rows: 'dotted', btn: 'soft' }],
    copper: ['Porcelain and copper', { pal: 'copper', shell: 'dark', head: 'Public Sans', body: 'Public Sans', num: 'Fira Code', radius: 'small', shadow: 'soft', bg: 'dots', stripe: 'ryb', marker: 'bar', thead: 'tint', rows: 'dotted', btn: 'outline', hero: 'art' }],
    contrast: ['High contrast', { pal: 'contrast', shell: 'dark', head: 'Lexend', body: 'Lexend', num: 'Roboto Mono', size: '18', weight: '800', radius: 'small', shadow: 'none', border: 'solid', bg: 'plain', stripe: 'ryb', thead: 'dark', rows: 'lines', btn: 'ink', figs: 'xl', motion: 'calm' }],
  };

  const root = document.documentElement;
  const load = () => { try { return { ...DEF, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; } catch (e) { return { ...DEF }; } };
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } };
  const loaded = new Set(['Fira Sans', 'Fira Code']);
  function font(f) {
    if (!FONTS[f] || loaded.has(f)) return; loaded.add(f);
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${FONTS[f]}&display=swap`; document.head.appendChild(l);
  }
  const set = (k, v) => root.style.setProperty(k, v, 'important');

  function apply(s) {
    const P = PAL[s.pal] || PAL.control;
    // a dark palette uses the site's own dark mode underneath, so no light-only panel is left behind
    if (P.dark && root.dataset.theme !== 'dark') { forced = true; root.dataset.theme = 'dark'; return; }
    if (!P.dark && forced) { forced = false; root.dataset.theme = 'light'; return; }
    const dark = root.dataset.theme === 'dark' && !P.dark;
    const st = root.style; [...st].filter((k) => k.startsWith('--')).forEach((k) => st.removeProperty(k));
    if (!dark) {
      const line = P.dark ? 'rgba(255,255,255,.10)' : 'rgba(15,23,42,.09)', line2 = P.dark ? 'rgba(255,255,255,.18)' : 'rgba(15,23,42,.16)';
      Object.entries({ '--bg': P.bg, '--panel': P.panel, '--panel-2': P.p2, '--panel-3': P.p3, '--ink': P.ink, '--ink-2': P.ink2, '--ink-3': P.ink3, '--ink-4': P.ink3,
        '--brand': P.brand, '--brand-2': P.link, '--brand-ink': P.brand, '--brand-soft': P.soft, '--sig': P.link, '--line': line, '--line-2': line2, '--th-th-bg': P.th }).forEach(([k, v]) => set(k, v));
      root.style.colorScheme = P.dark ? 'dark' : '';
    }
    set('--th-fab', P.sh[0]);
    set('--th-accent', P.acc); set('--th-accent-ink', P.accInk); set('--th-accent-h', P.accH);
    // top bar
    const sh = { dark: [P.sh[0], P.sh[1], P.sh[2], '#EEF3F9', '#A9B7C8'], brand: [P.sh[2], P.sh[1], P.sh[0], '#FFFFFF', '#DCE6F2'],
      white: ['#FFFFFF', '#F1F4F8', '#E3E8EF', P.dark ? '#111' : P.ink, '#5A6676'], glass: ['rgba(255,255,255,.72)', 'rgba(255,255,255,.9)', 'rgba(15,23,42,.08)', P.dark ? '#111' : P.ink, '#5A6676'] }[s.shell] || [];
    if (sh.length) { set('--cr-shell', sh[0]); set('--cr-shell-2', sh[1]); set('--cr-shell-3', sh[2]); set('--cr-shell-ink', sh[3]); set('--cr-shell-mute', sh[4]); set('--th-shell-bg', sh[0]); }
    // fonts
    [s.head, s.body, s.num].forEach(font);
    set('--th-head', stack(s.head)); set('--display', stack(s.head)); set('--sans', stack(s.body)); set('--tbl', stack(s.body));
    const num = s.num === 'body' ? stack(s.body) : stack(s.num, true); set('--th-num', num); set('--mono', num);
    set('--th-base', s.size + 'px'); set('--th-head-w', s.weight);
    const r = { square: [2, 2, 2, 4], small: [8, 6, 6, 10], medium: [18, 14, 10, 20], large: [26, 20, 14, 30] }[s.radius];
    set('--th-r-l', r[0] + 'px'); set('--th-r-m', r[1] + 'px'); set('--th-r-s', r[2] + 'px'); set('--th-r-hero', r[3] + 'px');
    set('--th-shadow', { none: 'none', soft: '0 2px 4px rgba(0,0,0,.04),0 4px 8px rgba(0,0,0,.06)', lifted: '0 4px 6px rgba(0,0,0,.06),0 14px 28px -10px rgba(0,0,0,.18)', deep: '0 10px 20px rgba(0,0,0,.10),0 30px 60px -20px rgba(0,0,0,.35)' }[s.shadow]);
    set('--th-bw', { hairline: '1px', solid: '1.5px', none: '0px' }[s.border]);
    set('--th-stripe', { ryb: 'var(--cr-bus)', accent: P.link, none: 'transparent' }[s.stripe]);
    set('--th-marker', s.stripe === 'ryb' ? 'var(--cr-B)' : P.link); set('--th-active', s.stripe === 'ryb' ? 'var(--cr-Y)' : P.acc);
    set('--th-hl-size', { medium: '30px', large: '38px', xl: '48px' }[s.figs]);
    if (s.thead === 'dark') { set('--th-th-bg', P.sh[0]); set('--th-th-ink', '#FFFFFF'); set('--th-th-rule', P.sh[0]); }
    if (s.thead === 'line') { set('--th-th-bg', 'transparent'); set('--th-th-ink', 'var(--ink)'); set('--th-th-rule', 'var(--ink)'); }
    ['shell', 'density', 'bg', 'marker', 'rows', 'btn', 'hero', 'motion'].forEach((k) => { root.dataset['th' + k[0].toUpperCase() + k.slice(1)] = s[k]; });
  }

  const label = (k, v) => { const p = PARTS.find((x) => x[0] === k); return p ? p[2][v] || v : v; };
  const code = (s) => 'TH:' + PARTS.map(([k]) => `${k}=${String(s[k]).replace(/\s+/g, '_')}`).join(';');

  let forced = false; let S = load(); apply(S);
  new MutationObserver(() => apply(S)).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  function ui() {
    if (document.getElementById('thBtn')) return;
    const anchor = document.getElementById('themeBtn'); if (!anchor) return;
    const b = document.createElement('button');
    b.className = 'icon-btn th-btn'; b.id = 'thBtn'; b.type = 'button'; b.title = 'Theme: change the look of the site'; b.setAttribute('aria-label', 'Theme'); b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.2-1.8-.5-1-.2-2.2 1.1-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.5" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/></svg>';
    anchor.parentNode.insertBefore(b, anchor);
    const pn = document.createElement('div'); pn.className = 'th-panel'; pn.id = 'thPanel'; pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-label', 'Theme'); pn.hidden = true;
    document.body.appendChild(pn);
    const opts = (o, v) => Object.entries(o).map(([k, l]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${l}</option>`).join('');
    const match = () => Object.entries(PRESETS).find(([, [, o]]) => PARTS.every(([k]) => String({ ...DEF, ...o }[k]) === String(S[k])));
    function draw() {
      const m = match();
      pn.innerHTML = `<div class="th-h"><b>Theme</b><button type="button" class="th-x" aria-label="Close">×</button></div>
        <label class="th-pre"><span>Whole theme</span><select data-pre>${m ? '' : '<option value="" selected>Custom mix</option>'}${Object.entries(PRESETS).map(([k, [l]]) => `<option value="${k}"${m && m[0] === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <p class="th-note">Or change any part on its own:</p>
        <div class="th-grid">${PARTS.map(([k, l, o]) => `<label><span>${l}</span><select data-k="${k}">${opts(o, S[k])}</select></label>`).join('')}</div>
        <div class="th-code"><span>Your selection code: send this to have it made the site's look.</span><code>${code(S)}</code></div>
        <div class="th-f"><button type="button" class="btn" data-reset>Reset to current look</button><button type="button" class="btn pri" data-copy>Copy code</button></div>`;
    }
    draw();
    const open = (o) => { pn.hidden = !o; b.setAttribute('aria-expanded', String(o)); if (o) { const r = b.getBoundingClientRect(); pn.style.top = (r.bottom + 10) + 'px'; pn.style.transformOrigin = `${Math.max(20, r.left + r.width / 2 - (window.innerWidth - 16 - pn.offsetWidth))}px 0`; pn.querySelector('select').focus(); } };
    b.addEventListener('click', (e) => { e.stopPropagation(); open(pn.hidden); });
    document.addEventListener('click', (e) => { if (!pn.hidden && !pn.contains(e.target) && e.target !== b) open(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pn.hidden) { open(false); b.focus(); } });
    pn.addEventListener('change', (e) => {
      const t = e.target;
      if ('pre' in t.dataset && t.value) S = { ...DEF, ...PRESETS[t.value][1] };
      else if (t.dataset.k) S = { ...S, [t.dataset.k]: t.value };
      save(S); apply(S); const k = t.dataset.k; draw(); const f = pn.querySelector(k ? `[data-k="${k}"]` : '[data-pre]'); if (f) f.focus();
    });
    pn.addEventListener('click', (e) => {
      if (e.target.closest('.th-x')) { open(false); b.focus(); }
      if (e.target.closest('[data-reset]')) { S = { ...DEF }; save(S); apply(S); draw(); }
      if (e.target.closest('[data-copy]')) {
        const c = code(S), btn = e.target.closest('[data-copy]');
        (navigator.clipboard ? navigator.clipboard.writeText(c) : Promise.reject()).then(() => { btn.textContent = 'Copied'; }, () => { btn.textContent = 'Select the code and copy it'; });
        setTimeout(() => { btn.textContent = 'Copy code'; }, 1800);
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ui); else ui();
  window.addEventListener('load', ui);
  window.__theme = { get: () => S, code: () => code(S), label };
})();
