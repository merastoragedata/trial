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
  // more families for the design-skill themes: serif, geometric, rounded, condensed, techno, pixel and mono
  [['Fraunces', '400;600;700'], ['Playfair Display', '400;600;700'], ['DM Serif Display', '400'], ['Merriweather', '400;700'], ['Literata', '400;500;600;700'],
   ['Poppins', '400;500;600;700'], ['Montserrat', '400;500;600;700;800'], ['Outfit', '400;500;600;700'], ['Sora', '400;500;600;700'], ['Nunito', '400;600;700;800'],
   ['Quicksand', '400;500;600;700'], ['Oswald', '400;500;600;700'], ['Rajdhani', '500;600;700'], ['Exo 2', '400;500;600;700'], ['Chakra Petch', '400;500;600;700'],
   ['Josefin Sans', '400;600;700'], ['Libre Franklin', '400;500;600;700'], ['Work Sans', '400;500;600;700'], ['DM Sans', '400;500;600;700'], ['Figtree', '400;500;600;700'],
   ['Plus Jakarta Sans', '400;500;600;700;800'], ['Instrument Sans', '400;500;600;700'], ['Fredoka', '400;500;600;700'], ['Silkscreen', '400;700'],
   ['DM Mono', '400;500'], ['Overpass Mono', '400;600;700'], ['Martian Mono', '400;500;600']].forEach(([f, w]) => { FONTS[f] = `${f.replace(/ /g, '+')}:wght@${w}`; });
  const stack = (f, mono) => `'${f}',${mono ? 'ui-monospace,monospace' : 'system-ui,-apple-system,"Segoe UI",sans-serif'}`;

  /* 60-30-10 palettes: main (60), structure and text (30), accent kept for the
     main action button only (10). Light values; dark mode keeps its own surfaces. */
  const PAL = {
    aurora: { row: '#7C3AED', label: 'Aurora: soft sky, mint and lilac', bg: '#EEF3FB', panel: '#FFFFFF', p2: '#F5F8FE', p3: '#E8EEFA', ink: '#0D1B33', ink2: '#2B3B57', ink3: '#4F5F7A', brand: '#1E3A8A', link: '#2563EB', soft: '#E3ECFF', acc: '#7C3AED', accInk: '#FFFFFF', accH: '#6427D0', sh: ['#1E3A8A', '#2C4BA6', '#3B5CC4'], th: '#E6EDFC' },
    control: { label: 'Control room: porcelain, slate, signal blue', bg: '#EEF1F5', panel: '#FFFFFF', p2: '#F6F8FB', p3: '#EEF2F7', ink: '#0C1B2E', ink2: '#2A3B50', ink3: '#4E5E72', brand: '#0F172A', link: '#0067D1', soft: '#E8F1FC', acc: '#0067D1', accInk: '#FFFFFF', accH: '#0052A8', sh: ['#0F172A', '#1E293B', '#334155'], th: '#EFF3F9' },
    linen: { label: 'Linen, navy, amber', bg: '#F1ECE3', panel: '#FFFDF8', p2: '#F8F3EA', p3: '#EFE7DA', ink: '#14213D', ink2: '#2B3754', ink3: '#55607A', brand: '#14213D', link: '#1F4E8C', soft: '#EAE3D6', acc: '#FFB020', accInk: '#14213D', accH: '#E89A00', sh: ['#14213D', '#1F3157', '#2C4373'], th: '#EFE7DA' },
    ocean: { row: '#14B8A6', label: 'Sky, ocean, coral', bg: '#EAF4FB', panel: '#FFFFFF', p2: '#F3F9FD', p3: '#E2EFF8', ink: '#0B2A3F', ink2: '#24465D', ink3: '#4C6A80', brand: '#0B4A6F', link: '#0B6AA2', soft: '#DDEDF8', acc: '#FF685A', accInk: '#2A0905', accH: '#F24E3F', sh: ['#0B4A6F', '#0F5D8A', '#1673A8'], th: '#E2EFF8' },
    mint: { label: 'Evening teal, slate, mint (dark)', bg: '#2E4350', panel: '#38505E', p2: '#324955', p3: '#3E5867', ink: '#E8ECF2', ink2: '#C4CCD8', ink3: '#94A3B8', brand: '#E8ECF2', link: '#B4C6DC', soft: '#46606F', acc: '#5EF0B8', accInk: '#0B1A14', accH: '#3EDCA0', sh: ['#121418', '#1C1F24', '#2A2F37'], th: '#2A2F37', dark: true },
    grid: { label: 'Grid green, white, amber', bg: '#EEF3EF', panel: '#FFFFFF', p2: '#F5F9F6', p3: '#E5EEE7', ink: '#10261C', ink2: '#284236', ink3: '#4D665A', brand: '#12382A', link: '#1D6B4F', soft: '#E1EEE6', acc: '#B85F00', accInk: '#FFFFFF', accH: '#9C5000', sh: ['#0F2A20', '#1A3D30', '#285443'], th: '#E5EEE7' },
    graphite: { row: '#E0A100', label: 'Graphite, white, signal red', bg: '#F2F2F2', panel: '#FFFFFF', p2: '#F7F7F7', p3: '#ECECEC', ink: '#161616', ink2: '#333333', ink3: '#5E5E5E', brand: '#1F1F1F', link: '#1F1F1F', soft: '#EDEDED', acc: '#C9303A', accInk: '#FFFFFF', accH: '#A9232C', sh: ['#161616', '#262626', '#3A3A3A'], th: '#EFEFEF' },
    office: { label: 'Drawing office: cool white, teal', bg: '#EEF2F8', panel: '#FFFFFF', p2: '#F5F7FB', p3: '#E6ECF5', ink: '#0B1324', ink2: '#2B3850', ink3: '#3F4C64', brand: '#0F766E', link: '#0E7490', soft: '#E3F1EF', acc: '#0E7490', accInk: '#FFFFFF', accH: '#0B5F76', sh: ['#0B4F4A', '#0F766E', '#14918A'], th: '#E6F2F0' },
    copper: { row: '#D4A017', label: 'Porcelain, steel, copper', bg: '#F4F5F7', panel: '#FFFFFF', p2: '#F8F9FA', p3: '#EDEFF2', ink: '#1A2330', ink2: '#344050', ink3: '#5A6676', brand: '#233142', link: '#2F5A85', soft: '#E9EEF4', acc: '#B4532A', accInk: '#FFFFFF', accH: '#97431F', sh: ['#1F2A38', '#2C3A4C', '#3B4C62'], th: '#EDF0F4' },
    contrast: { label: 'High contrast: white, black, yellow', bg: '#FFFFFF', panel: '#FFFFFF', p2: '#FFFFFF', p3: '#F2F2F2', ink: '#000000', ink2: '#000000', ink3: '#1A1A1A', brand: '#000000', link: '#0033CC', soft: '#F2F2F2', acc: '#FFD400', accInk: '#000000', accH: '#F0C400', sh: ['#000000', '#1A1A1A', '#333333'], th: '#F2F2F2' },
  };
  /* more palettes across every hue family, each derived from a few base colours */
  const mix = (a, b, pc) => `color-mix(in srgb,${a} ${pc}%,${b})`;
  function mk(label, bg, panel, ink, brand, link, acc, accInk, shell, dark) {
    return { label, bg, panel, p2: mix(panel, bg, 55), p3: mix(bg, brand, 92), ink, ink2: mix(ink, bg, 82), ink3: mix(ink, bg, 64), brand, link,
      soft: mix(panel, link, 88), acc, accInk, accH: mix(acc, '#000', 84), sh: [shell, mix(shell, '#fff', 86), mix(shell, '#fff', 72)], th: mix(panel, brand, 90), dark };
  }
  Object.assign(PAL, {
    maroon: mk('Ivory, maroon, gold', '#F7F2EF', '#FFFFFF', '#2A1215', '#7A1F2B', '#9E2A3A', '#E0A100', '#2A1A00', '#5A1620'),
    clay: mk('Clay, rust, teal', '#F6EFE9', '#FFFDFB', '#2B1A12', '#8A3B1E', '#A9472A', '#127A7A', '#FFFFFF', '#5E2914'),
    saffron: mk('Cream, saffron, berry', '#FFF8EC', '#FFFFFF', '#2A1E08', '#8A5A00', '#9C6400', '#B0185A', '#FFFFFF', '#5C3C00'),
    olive: mk('Sage, olive, amber', '#F3F4EC', '#FFFFFF', '#1E2414', '#4B5A1E', '#5A6C22', '#D97706', '#FFFFFF', '#323D12'),
    forest: mk('Mist, forest, coral', '#EEF4EE', '#FFFFFF', '#0F2416', '#1B4D2E', '#23683D', '#E5533A', '#FFFFFF', '#123620'),
    teal: mk('Aqua, deep teal, marigold', '#ECF7F7', '#FFFFFF', '#08272A', '#0B5157', '#0E6F78', '#F59E0B', '#1A1200', '#073A3E'),
    indigo: mk('Lavender, indigo, orange', '#F0F1FA', '#FFFFFF', '#141633', '#2E2F7A', '#3F43B0', '#EA6A10', '#FFFFFF', '#1E1F5C'),
    violet: mk('Lilac, violet, emerald', '#F5F1FA', '#FFFFFF', '#1F1430', '#4C1D95', '#6526C4', '#0E9F6E', '#FFFFFF', '#33126A'),
    plum: mk('Blush, plum, sea green', '#F8F0F5', '#FFFFFF', '#2B0F22', '#6B1D52', '#86276A', '#13877F', '#FFFFFF', '#4A1239'),
    rose: mk('Rose, raspberry, navy', '#FDF2F4', '#FFFFFF', '#2E1018', '#9F1239', '#B4123A', '#14213D', '#FFFFFF', '#6E0D28'),
    coffee: mk('Latte, coffee, leaf', '#F5EFE8', '#FFFDFA', '#2A1D14', '#5B3A24', '#74492B', '#2F855A', '#FFFFFF', '#3D2617'),
    stone: mk('Stone, charcoal, orange', '#F4F2EF', '#FFFFFF', '#1C1917', '#44403C', '#57534E', '#EA580C', '#FFFFFF', '#292524'),
    sand: mk('Sand, bronze, brick', '#F7F1E1', '#FFFDF6', '#2A2410', '#6B5520', '#7F6526', '#B42318', '#FFFFFF', '#463714'),
    mono: mk('Paper, black, lime', '#F6F6F4', '#FFFFFF', '#111111', '#111111', '#333333', '#84CC16', '#111111', '#111111'),
    nviolet: mk('Twilight violet, gold (dark)', '#41355F', '#4D406F', '#ECE6F7', '#ECE6F7', '#B9A7E8', '#F5B942', '#1A1200', '#0F0B18', true),
    nforest: mk('Evening forest, honey (dark)', '#2F4A41', '#39574D', '#E6F0E9', '#E6F0E9', '#9CCFAE', '#F2C14E', '#1A1200', '#0A130E', true),
    espresso: mk('Espresso, copper (dark)', '#503C36', '#5D4740', '#F2E9E1', '#F2E9E1', '#D6B49A', '#E86A33', '#FFFFFF', '#120E0B', true),
    wine: mk('Wine, aqua (dark)', '#54304A', '#623A57', '#F5E6EC', '#F5E6EC', '#E3A3B8', '#7DD3C0', '#0A1F1A', '#13090D', true),
    unslop: mk('Unslop: quiet graphite, one blue', '#F4F4F5', '#FFFFFF', '#18181B', '#27272A', '#3F3F46', '#2563EB', '#FFFFFF', '#18181B'),
    fdesign: mk('Frontend Design: ink, oxide green, chartreuse', '#EEF0EA', '#FBFCF8', '#13201A', '#1F4D3A', '#2D6A4F', '#C2D62F', '#13201A', '#163829'),
    glass: mk('Liquid glass: ice blue, cyan', '#E8F1FB', '#FFFFFF', '#0B1B2E', '#1D4ED8', '#0284C7', '#06B6D4', '#04212B', '#0F2F6B'),
    astryx: mk('Astryx: cloud, deep teal, coral', '#EEF4F4', '#FFFFFF', '#0E2426', '#0F4C52', '#13737B', '#F26B4E', '#FFFFFF', '#0B3A3F'),
    smooth: mk('Smoothy: peach, cocoa, lilac', '#FBF3EE', '#FFFFFF', '#2A1C18', '#5B3B33', '#7A5146', '#8B5CF6', '#FFFFFF', '#3E2721'),
    trans: mk('UI Transitions: paper, cobalt, tangerine', '#F2F4FA', '#FFFFFF', '#0E1630', '#2341A8', '#2F55D4', '#FF7A1A', '#1F0D00', '#192F7A'),
    pixel: mk('Pixel FX: CRT green (dark)', '#30463A', '#3A5345', '#D9F7DC', '#D9F7DC', '#7BE38A', '#F2E14B', '#1A1600', '#070A07', true),
    clay: mk('Pixar 3D clay: butter, berry, sky', '#FFF6E5', '#FFFFFF', '#2B1A0E', '#B4235A', '#1D7FD1', '#FF8A1F', '#2A1300', '#7A1840'),
    banner: mk('Banner: white, black, signal orange', '#FAFAF7', '#FFFFFF', '#0A0A0A', '#0A0A0A', '#262626', '#FF5F00', '#FFFFFF', '#0A0A0A'),
    wix: mk('Wix Design System: white, ink, Wix blue', '#F5F7FB', '#FFFFFF', '#162D3D', '#162D3D', '#116DFF', '#116DFF', '#FFFFFF', '#0B1F33'),
    superd: mk('Superdesign: dusk violet, gold (dark)', '#3A3868', '#454378', '#EEE9FA', '#EEE9FA', '#B9A3F5', '#E8B931', '#1A1200', '#0D0A17', true),
    dataviz: mk('Dataviz: slate, cobalt, magenta', '#F1F4F8', '#FFFFFF', '#101828', '#1D3B6E', '#2A5DB0', '#C2187A', '#FFFFFF', '#14284D'),
    carbon: mk('Carbon, flame (dark)', '#454047', '#524C54', '#EDEDED', '#EDEDED', '#A3A3A3', '#FF5A36', '#FFFFFF', '#0A0A0A', true),
  });

  /* every part of the theme, each with its own options */
  const PARTS = [
    ['pal', 'Colour palette (60-30-10)', Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, v.label]))],
    ['layout', 'Navigation', { top: 'Top bar', rail: 'Left rail (icons, opens on hover)' }],
    ['thh', 'Table header height', { std: 'Standard (two lines)', compact: 'Compact (one line, units inline)' }],
    ['shell', 'Top bar', { tint: 'Soft tint, from the palette', dark: 'Deep, from the palette', white: 'White', glass: 'Frosted glass', brand: 'Palette colour, lighter' }],
    ['head', 'Heading font', { 'Fira Sans': 'Fira Sans', 'Inter': 'Inter', 'IBM Plex Sans': 'IBM Plex Sans', 'Barlow Semi Condensed': 'Barlow Semi Condensed', 'Manrope': 'Manrope', 'Space Grotesk': 'Space Grotesk', 'Lexend': 'Lexend', 'Public Sans': 'Public Sans', 'Roboto Slab': 'Roboto Slab (serif)', 'Fraunces': 'Fraunces', 'Playfair Display': 'Playfair Display', 'DM Serif Display': 'DM Serif Display', 'Merriweather': 'Merriweather', 'Literata': 'Literata', 'Poppins': 'Poppins', 'Montserrat': 'Montserrat', 'Outfit': 'Outfit', 'Sora': 'Sora', 'Nunito': 'Nunito', 'Quicksand': 'Quicksand', 'Oswald': 'Oswald', 'Rajdhani': 'Rajdhani', 'Exo 2': 'Exo 2', 'Chakra Petch': 'Chakra Petch', 'Josefin Sans': 'Josefin Sans', 'Libre Franklin': 'Libre Franklin', 'Work Sans': 'Work Sans', 'DM Sans': 'DM Sans', 'Figtree': 'Figtree', 'Plus Jakarta Sans': 'Plus Jakarta Sans', 'Instrument Sans': 'Instrument Sans', 'Fredoka': 'Fredoka', 'Silkscreen': 'Silkscreen' }],
    ['body', 'Text font', { 'Fira Sans': 'Fira Sans', 'Inter': 'Inter', 'IBM Plex Sans': 'IBM Plex Sans', 'Source Sans 3': 'Source Sans 3', 'Noto Sans': 'Noto Sans', 'Lato': 'Lato', 'Lexend': 'Lexend', 'Public Sans': 'Public Sans', 'Literata': 'Literata', 'Merriweather': 'Merriweather', 'Poppins': 'Poppins', 'Montserrat': 'Montserrat', 'Outfit': 'Outfit', 'Sora': 'Sora', 'Nunito': 'Nunito', 'Quicksand': 'Quicksand', 'Exo 2': 'Exo 2', 'Chakra Petch': 'Chakra Petch', 'Josefin Sans': 'Josefin Sans', 'Libre Franklin': 'Libre Franklin', 'Work Sans': 'Work Sans', 'DM Sans': 'DM Sans', 'Figtree': 'Figtree', 'Plus Jakarta Sans': 'Plus Jakarta Sans', 'Instrument Sans': 'Instrument Sans' }],
    ['num', 'Number font', { 'Fira Code': 'Fira Code', 'IBM Plex Mono': 'IBM Plex Mono', 'JetBrains Mono': 'JetBrains Mono', 'Roboto Mono': 'Roboto Mono', 'Space Mono': 'Space Mono', 'DM Mono': 'DM Mono', 'Overpass Mono': 'Overpass Mono', 'Martian Mono': 'Martian Mono', body: 'Same as text font' }],
    ['size', 'Text size', { 15: 'Small, 15 px', 16: 'Standard, 16 px', 17: 'Large, 17 px', 18: 'Extra large, 18 px' }],
    ['weight', 'Heading weight', { 500: 'Medium', 600: 'Semibold', 650: 'Bold', 800: 'Extra bold' }],
    ['radius', 'Corners', { square: 'Square', small: 'Slightly rounded', medium: 'Rounded', large: 'Very rounded' }],
    ['density', 'Spacing', { compact: 'Compact', standard: 'Standard', comfortable: 'Comfortable' }],
    ['shadow', 'Shadows', { none: 'Flat, no shadow', soft: 'Soft', lifted: 'Lifted', deep: 'Deep' }],
    ['border', 'Panel borders', { hairline: 'Hairline', solid: 'Solid 1.5 px', none: 'None' }],
    ['scene', 'Top scene (animated)', { cycle: 'All scenes, changing every 20 s', khandala: 'Khandala ghat: 400 kV lines', koyna: 'Koyna: hydro power', chalkewadi: 'Chalkewadi: wind power', bhigwan: 'Bhigwan: lines and flamingos', chandrapur: 'Chandrapur: thermal power', sakri: 'Sakri: solar power', bhandardara: 'Bhandardara: hydro power', dabhol: 'Dabhol coast: gas power', substation: 'EHV substation', river: 'River crossing', wind: 'Wind farm on the hills', thermal: 'Thermal power plant', patriotic: 'Tricolour', hydro: 'Hydro dam', solar: 'Solar park', drone: 'Drone inspecting a substation', nature: 'Western Ghats nature', none: 'None' }],
    ['bg', 'Page background', { grid: 'Drawing grid', dots: 'Dot grid', plain: 'Plain', glow: 'Soft glow', lines: 'Ruled lines' }],
    ['stripe', 'Signature stripe', { ryb: 'R-Y-B busbar', accent: 'Palette colour', none: 'None' }],
    ['marker', 'Section heading marker', { bar: 'Bar', dot: 'Dot', none: 'None' }],
    ['thead', 'Table headers', { tint: 'Tinted band', dark: 'Dark band', line: 'Plain, underlined' }],
    ['rows', 'Table rows', { dotted: 'Dotted inner lines', zebra: 'Striped rows', lines: 'Solid lines', open: 'No inner lines' }],
    ['btn', 'Buttons', { outline: 'Outline', soft: 'Soft fill', pill: 'Pill outline', ink: 'Solid dark' }],
    ['figs', 'Headline figures', { large: 'Large', medium: 'Medium', xl: 'Extra large' }],
    ['hero', 'Home banner', { art: 'Substation picture', tint: 'Picture tinted in the palette', solid: 'Solid colour', light: 'Light panel' }],
    ['style', 'Overall style', { flat: 'Flat (clean sheets)', swiss: 'Swiss minimal (lines, no shadow)', soft: 'Soft UI (no borders, soft depth)', glass: 'Glass (translucent panels)', bento: 'Bento (raised tiles, wide gaps)', dense: 'Data-dense (tight, more on screen)', clay: 'Clay (puffy 3D tiles)', pixel: 'Pixel (hard edges, offset shadow)', editorial: 'Editorial (ruled, serif headings)' }],
    ['anim', 'Page entrance', { rise: 'Rise in, one after another', fade: 'Fade in', scale: 'Settle in (slight zoom)', slide: 'Slide in from the side', blur: 'Come into focus (blur to sharp)', flip: 'Flip up (3D)', cascade: 'Cascade (long stagger)', curtain: 'Curtain reveal (top to bottom)', none: 'None' }],
    ['hover', 'Hover and press', { lift: 'Lift on hover, press on click', glow: 'Accent outline on hover', tilt: 'Tilt (3D lean)', shine: 'Accent halo', underline: 'Title underline', none: 'None' }],
    ['motion', 'Motion', { auto: 'Full, unless the device asks for less', on: 'Full, always on (ignores the device setting)', calm: 'Calm (short and subtle)', none: 'None' }],
    ['toggle', 'Toggles and tabs', { liquid: 'Liquid glass (stretches, then settles)', glow: 'Glow line', pill: 'Expand pill', dot: 'Bounce dot', lens: 'Magnifier', plain: 'Plain (no moving marker)' }],
  ];
  const DEF = { scene: 'cycle', pal: 'aurora', shell: 'tint', head: 'Fira Sans', body: 'Fira Sans', num: 'Fira Code', size: '16', weight: '650', radius: 'medium', density: 'standard', shadow: 'soft', border: 'hairline', bg: 'grid', stripe: 'ryb', marker: 'bar', thead: 'tint', rows: 'dotted', btn: 'outline', figs: 'large', hero: 'art', motion: 'on', toggle: 'liquid', layout: 'top', thh: 'std', style: 'flat', anim: 'rise', hover: 'lift' };

  const PRESETS = {
    control: ['Control room (current)', {}],
    linen: ['Linen ledger', { pal: 'linen', shell: 'dark', head: 'IBM Plex Sans', body: 'IBM Plex Sans', num: 'IBM Plex Mono', radius: 'small', shadow: 'none', border: 'solid', bg: 'plain', stripe: 'accent', marker: 'none', thead: 'line', rows: 'lines', btn: 'outline', hero: 'solid' }],
    ocean: ['Ocean desk', { pal: 'ocean', shell: 'dark', head: 'Manrope', body: 'Inter', num: 'JetBrains Mono', weight: '800', radius: 'large', shadow: 'lifted', bg: 'dots', stripe: 'accent', marker: 'dot', thead: 'tint', rows: 'zebra', btn: 'pill' }],
    mint: ['Evening mint', { pal: 'mint', shell: 'dark', head: 'Space Grotesk', body: 'Inter', num: 'JetBrains Mono', radius: 'medium', shadow: 'deep', border: 'hairline', bg: 'grid', stripe: 'accent', thead: 'dark', rows: 'lines', btn: 'soft', hero: 'solid' }],
    grid: ['Grid green', { pal: 'grid', shell: 'dark', head: 'Barlow Semi Condensed', body: 'Source Sans 3', num: 'Roboto Mono', weight: '600', radius: 'small', shadow: 'soft', bg: 'lines', stripe: 'ryb', marker: 'bar', thead: 'dark', rows: 'dotted', btn: 'ink' }],
    graphite: ['Graphite', { pal: 'graphite', shell: 'white', head: 'Inter', body: 'Inter', num: 'IBM Plex Mono', weight: '800', radius: 'square', shadow: 'none', border: 'solid', bg: 'plain', stripe: 'none', marker: 'none', thead: 'line', rows: 'lines', btn: 'ink', figs: 'xl', hero: 'light' }],
    office: ['Drawing office', { pal: 'office', shell: 'glass', head: 'Barlow Semi Condensed', body: 'Source Sans 3', num: 'Fira Code', radius: 'medium', shadow: 'lifted', bg: 'glow', stripe: 'accent', marker: 'bar', thead: 'tint', rows: 'dotted', btn: 'soft' }],
    copper: ['Porcelain and copper', { pal: 'copper', shell: 'dark', head: 'Public Sans', body: 'Public Sans', num: 'Fira Code', radius: 'small', shadow: 'soft', bg: 'dots', stripe: 'ryb', marker: 'bar', thead: 'tint', rows: 'dotted', btn: 'outline', hero: 'art' }],
    contrast: ['High contrast', { pal: 'contrast', shell: 'dark', head: 'Lexend', body: 'Lexend', num: 'Roboto Mono', size: '18', weight: '800', radius: 'small', shadow: 'none', border: 'solid', bg: 'plain', stripe: 'ryb', thead: 'dark', rows: 'lines', btn: 'ink', figs: 'xl', motion: 'calm' }],
    maroon: ['Maroon and gold', { pal: 'maroon', head: 'Roboto Slab', body: 'Source Sans 3', num: 'IBM Plex Mono', radius: 'small', stripe: 'accent', thead: 'dark', hero: 'tint', style: 'swiss', anim: 'fade' }],
    clay: ['Clay works', { pal: 'clay', head: 'Space Grotesk', body: 'IBM Plex Sans', num: 'JetBrains Mono', radius: 'medium', bg: 'dots', stripe: 'accent', hero: 'tint', style: 'soft', btn: 'soft' }],
    forest: ['Forest field', { pal: 'forest', head: 'Barlow Semi Condensed', body: 'Source Sans 3', num: 'Roboto Mono', weight: '600', bg: 'lines', hero: 'tint', style: 'bento', thead: 'dark', anim: 'scale' }],
    teal: ['Deep teal', { pal: 'teal', head: 'Manrope', body: 'Inter', num: 'JetBrains Mono', weight: '800', radius: 'large', bg: 'glow', stripe: 'accent', hero: 'tint', style: 'glass', rows: 'zebra', btn: 'pill' }],
    indigo: ['Indigo studio', { pal: 'indigo', head: 'Lexend', body: 'Inter', num: 'IBM Plex Mono', radius: 'large', bg: 'glow', stripe: 'accent', marker: 'dot', hero: 'tint', style: 'bento', btn: 'pill', hover: 'glow' }],
    violet: ['Violet and emerald', { pal: 'violet', head: 'Space Grotesk', body: 'Inter', num: 'JetBrains Mono', radius: 'medium', bg: 'dots', stripe: 'accent', hero: 'solid', style: 'soft', rows: 'zebra' }],
    plum: ['Plum', { pal: 'plum', head: 'Manrope', body: 'Lato', num: 'Roboto Mono', weight: '800', radius: 'large', stripe: 'accent', hero: 'tint', style: 'glass', bg: 'glow', btn: 'soft' }],
    rose: ['Rose ledger', { pal: 'rose', head: 'Roboto Slab', body: 'Noto Sans', num: 'IBM Plex Mono', radius: 'small', stripe: 'accent', marker: 'none', hero: 'light', style: 'swiss', thead: 'line', rows: 'lines' }],
    coffee: ['Coffee house', { pal: 'coffee', head: 'Public Sans', body: 'Public Sans', num: 'Fira Code', radius: 'medium', bg: 'plain', stripe: 'accent', hero: 'tint', style: 'soft', btn: 'ink' }],
    stone: ['Stone and orange', { pal: 'stone', shell: 'white', head: 'Inter', body: 'Inter', num: 'JetBrains Mono', weight: '800', radius: 'small', bg: 'plain', stripe: 'accent', hero: 'light', style: 'dense', density: 'compact', thead: 'line', rows: 'lines' }],
    olive: ['Olive drab', { pal: 'olive', head: 'Barlow Semi Condensed', body: 'IBM Plex Sans', num: 'IBM Plex Mono', weight: '600', radius: 'small', bg: 'grid', hero: 'tint', style: 'dense', thead: 'dark' }],
    saffron: ['Saffron', { pal: 'saffron', head: 'Lexend', body: 'Noto Sans', num: 'Roboto Mono', radius: 'medium', bg: 'dots', stripe: 'accent', hero: 'tint', style: 'bento', btn: 'soft' }],
    sand: ['Desert sand', { pal: 'sand', head: 'Space Grotesk', body: 'Source Sans 3', num: 'Space Mono', radius: 'small', bg: 'lines', stripe: 'accent', hero: 'tint', style: 'swiss', thead: 'line' }],
    mono: ['Monochrome and lime', { pal: 'mono', shell: 'dark', head: 'Space Grotesk', body: 'Inter', num: 'JetBrains Mono', weight: '800', radius: 'square', shadow: 'none', border: 'solid', bg: 'plain', stripe: 'none', marker: 'none', thead: 'dark', rows: 'lines', btn: 'ink', figs: 'xl', hero: 'solid', style: 'swiss' }],
    nviolet: ['Twilight violet', { pal: 'nviolet', head: 'Manrope', body: 'Inter', num: 'JetBrains Mono', weight: '800', radius: 'large', shadow: 'deep', bg: 'glow', stripe: 'accent', hero: 'solid', style: 'glass', hover: 'glow' }],
    nforest: ['Evening forest', { pal: 'nforest', head: 'Barlow Semi Condensed', body: 'Source Sans 3', num: 'Roboto Mono', bg: 'grid', stripe: 'ryb', hero: 'solid', style: 'bento', thead: 'dark' }],
    espresso: ['Espresso', { pal: 'espresso', head: 'Roboto Slab', body: 'Lato', num: 'IBM Plex Mono', radius: 'medium', shadow: 'deep', bg: 'plain', stripe: 'accent', hero: 'solid', style: 'soft' }],
    wine: ['Wine cellar', { pal: 'wine', head: 'Space Grotesk', body: 'Inter', num: 'JetBrains Mono', radius: 'large', bg: 'glow', stripe: 'accent', hero: 'solid', style: 'glass', btn: 'soft' }],
    // themes built from the design skills: each follows its skill's rules for colour, type and motion
    sk_unslop: ['Unslop: quiet chrome, one accent', { pal: 'unslop', shell: 'white', head: 'Instrument Sans', body: 'Instrument Sans', num: 'DM Mono', weight: '600', radius: 'small', shadow: 'none', border: 'hairline', bg: 'plain', stripe: 'none', marker: 'none', thead: 'line', rows: 'lines', btn: 'outline', hero: 'light', style: 'swiss', anim: 'fade', hover: 'none', toggle: 'plain' }, 1],
    sk_uupm: ['UI UX Pro Max: data-dense dashboard', { pal: 'control', shell: 'tint', head: 'Fira Sans', body: 'Fira Sans', num: 'Fira Code', radius: 'small', density: 'compact', bg: 'grid', stripe: 'ryb', thead: 'tint', rows: 'dotted', btn: 'soft', style: 'dense', anim: 'rise', hover: 'lift' }, 1],
    sk_front: ['Frontend Design: editorial field notes', { pal: 'fdesign', shell: 'dark', head: 'Fraunces', body: 'Work Sans', num: 'Overpass Mono', weight: '700', radius: 'square', shadow: 'none', border: 'solid', bg: 'lines', stripe: 'accent', marker: 'bar', thead: 'line', rows: 'lines', btn: 'ink', figs: 'xl', hero: 'tint', style: 'editorial', anim: 'curtain', hover: 'underline' }, 1],
    sk_603010: ['60-30-10: linen, navy, amber', { pal: 'linen', shell: 'dark', head: 'Outfit', body: 'DM Sans', num: 'DM Mono', weight: '700', radius: 'medium', shadow: 'soft', bg: 'plain', stripe: 'accent', marker: 'bar', thead: 'tint', rows: 'dotted', btn: 'outline', hero: 'tint', style: 'flat', anim: 'rise', hover: 'lift' }, 1],
    sk_glass: ['Liquid Glass: frosted panels', { pal: 'glass', shell: 'glass', head: 'Sora', body: 'Plus Jakarta Sans', num: 'JetBrains Mono', weight: '700', radius: 'large', shadow: 'lifted', bg: 'glow', stripe: 'accent', marker: 'dot', thead: 'tint', rows: 'zebra', btn: 'pill', hero: 'tint', style: 'glass', anim: 'blur', hover: 'shine', toggle: 'liquid' }, 1],
    sk_glassm: ['Liquid Glass Motion: evening glass', { pal: 'nviolet', shell: 'glass', head: 'Sora', body: 'Plus Jakarta Sans', num: 'Martian Mono', weight: '700', radius: 'large', shadow: 'deep', bg: 'glow', stripe: 'accent', hero: 'solid', style: 'glass', anim: 'blur', hover: 'shine', toggle: 'lens', motion: 'on' }, 1],
    sk_astryx: ['Astryx: design-system tokens', { pal: 'astryx', shell: 'tint', head: 'Plus Jakarta Sans', body: 'Plus Jakarta Sans', num: 'JetBrains Mono', weight: '800', radius: 'medium', shadow: 'soft', bg: 'dots', stripe: 'accent', marker: 'dot', thead: 'tint', rows: 'zebra', btn: 'soft', style: 'bento', anim: 'scale', hover: 'glow' }, 1],
    sk_smooth: ['Smoothy: soft, fluid motion', { pal: 'smooth', shell: 'tint', head: 'Nunito', body: 'Nunito', num: 'DM Mono', weight: '800', radius: 'large', shadow: 'lifted', border: 'none', bg: 'glow', stripe: 'accent', marker: 'dot', rows: 'open', btn: 'pill', hero: 'tint', style: 'soft', anim: 'cascade', hover: 'lift', toggle: 'pill', motion: 'on' }, 1],
    sk_trans: ['UI Transitions: crafted 3D motion', { pal: 'trans', shell: 'brand', head: 'Poppins', body: 'DM Sans', num: 'JetBrains Mono', weight: '700', radius: 'medium', shadow: 'lifted', bg: 'dots', stripe: 'accent', btn: 'soft', hero: 'tint', style: 'bento', anim: 'flip', hover: 'tilt', toggle: 'glow', motion: 'on' }, 1],
    sk_tabs: ['Animated Tab Bars: bouncy tabs', { pal: 'teal', shell: 'tint', head: 'Quicksand', body: 'Nunito', num: 'Roboto Mono', weight: '700', radius: 'large', bg: 'dots', stripe: 'accent', marker: 'dot', btn: 'pill', hero: 'tint', style: 'soft', anim: 'slide', hover: 'lift', toggle: 'dot' }, 1],
    sk_anim: ['Animation Styles: playful pop', { pal: 'saffron', shell: 'tint', head: 'Josefin Sans', body: 'Work Sans', num: 'Space Mono', weight: '700', radius: 'large', shadow: 'lifted', bg: 'glow', stripe: 'accent', btn: 'pill', hero: 'tint', style: 'bento', anim: 'scale', hover: 'tilt', toggle: 'pill' }, 1],
    sk_pixel: ['Pixel FX: retro terminal', { pal: 'pixel', shell: 'dark', head: 'Silkscreen', body: 'Chakra Petch', num: 'Space Mono', weight: '700', radius: 'square', shadow: 'none', border: 'solid', bg: 'grid', stripe: 'accent', marker: 'bar', thead: 'dark', rows: 'lines', btn: 'ink', hero: 'solid', style: 'pixel', anim: 'curtain', hover: 'glow', toggle: 'plain' }, 1],
    sk_clay: ['Pixar 3D: clay and toy colours', { pal: 'clay', shell: 'brand', head: 'Fredoka', body: 'Nunito', num: 'DM Mono', weight: '600', size: '17', radius: 'large', shadow: 'deep', border: 'none', bg: 'glow', stripe: 'accent', marker: 'dot', rows: 'zebra', btn: 'pill', figs: 'xl', hero: 'tint', style: 'clay', anim: 'scale', hover: 'lift', toggle: 'dot' }, 1],
    sk_dsys: ['Design System: token grid', { pal: 'office', shell: 'white', head: 'Libre Franklin', body: 'Libre Franklin', num: 'DM Mono', weight: '700', radius: 'small', shadow: 'none', border: 'solid', bg: 'grid', stripe: 'accent', thead: 'line', rows: 'lines', btn: 'outline', hero: 'light', style: 'swiss', anim: 'fade', hover: 'underline' }, 1],
    sk_brand: ['Brand: signature serif', { pal: 'maroon', shell: 'dark', head: 'Playfair Display', body: 'Montserrat', num: 'IBM Plex Mono', weight: '700', radius: 'small', bg: 'plain', stripe: 'accent', thead: 'dark', hero: 'tint', style: 'editorial', anim: 'curtain', hover: 'underline' }, 1],
    sk_tabler: ['Tabler UI: admin console', { pal: 'control', shell: 'white', head: 'Inter', body: 'Inter', num: 'JetBrains Mono', weight: '600', radius: 'small', shadow: 'soft', bg: 'plain', stripe: 'accent', thead: 'tint', rows: 'lines', btn: 'soft', hero: 'light', style: 'bento', density: 'compact', anim: 'fade', hover: 'glow' }, 1],
    sk_wix: ['Wix Design System: clean product UI', { pal: 'wix', shell: 'white', head: 'Figtree', body: 'Figtree', num: 'Roboto Mono', weight: '700', radius: 'medium', shadow: 'soft', bg: 'plain', stripe: 'accent', marker: 'dot', thead: 'tint', rows: 'open', btn: 'pill', hero: 'light', style: 'flat', anim: 'slide', hover: 'lift' }, 1],
    sk_super: ['Superdesign: dusk studio', { pal: 'superd', shell: 'glass', head: 'DM Serif Display', body: 'DM Sans', num: 'DM Mono', weight: '500', radius: 'large', shadow: 'deep', bg: 'glow', stripe: 'accent', hero: 'solid', style: 'glass', anim: 'blur', hover: 'shine' }, 1],
    sk_banner: ['Banner Design: bold poster', { pal: 'banner', shell: 'dark', head: 'Oswald', body: 'Work Sans', num: 'Roboto Mono', weight: '700', size: '17', radius: 'square', shadow: 'none', border: 'solid', bg: 'plain', stripe: 'accent', marker: 'bar', thead: 'dark', rows: 'lines', btn: 'ink', figs: 'xl', hero: 'solid', style: 'swiss', anim: 'slide', hover: 'underline' }, 1],
    sk_dataviz: ['Dataviz: chart desk', { pal: 'dataviz', shell: 'tint', head: 'Exo 2', body: 'Source Sans 3', num: 'Overpass Mono', weight: '700', radius: 'small', bg: 'grid', stripe: 'accent', thead: 'tint', rows: 'dotted', btn: 'soft', style: 'dense', anim: 'cascade', hover: 'glow' }, 1],
    sk_slides: ['Slides: keynote serif', { pal: 'indigo', shell: 'brand', head: 'DM Serif Display', body: 'Outfit', num: 'DM Mono', weight: '500', size: '17', radius: 'medium', shadow: 'lifted', bg: 'glow', stripe: 'accent', marker: 'none', btn: 'pill', figs: 'xl', hero: 'tint', style: 'editorial', anim: 'curtain', hover: 'lift' }, 1],
    sk_rajd: ['UI Styling: control-room techno', { pal: 'carbon', shell: 'dark', head: 'Rajdhani', body: 'Exo 2', num: 'Martian Mono', weight: '700', radius: 'small', shadow: 'deep', bg: 'grid', stripe: 'ryb', thead: 'dark', rows: 'lines', btn: 'soft', hero: 'solid', style: 'dense', anim: 'slide', hover: 'glow' }, 1],
    carbon: ['Carbon', { pal: 'carbon', head: 'Inter', body: 'Inter', num: 'JetBrains Mono', weight: '800', radius: 'small', shadow: 'none', border: 'solid', bg: 'plain', stripe: 'accent', hero: 'solid', style: 'dense', thead: 'line', rows: 'lines' }],
  };

  const root = document.documentElement;
  const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY)) || {};
    if (!o.v27m) { if (!o.motion || o.motion === 'auto') o.motion = 'on'; o.v27m = 1; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } }   // animations on for every device (phones with reduce-motion / battery saver included)
    if (!o.v26) { if (!o.pal || o.pal === 'control') o.pal = 'aurora'; if (!o.shell || o.shell === 'dark') o.shell = 'tint'; o.v26 = 1; }   // move the old near-black defaults to the new soft ones once
    return { ...DEF, ...o }; } catch (e) { return { ...DEF }; } };
  matchMedia('(max-width:900px)').addEventListener('change', (e) => { root.dataset.thLayout = e.matches ? 'top' : (load().layout || 'top'); });
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } };
  const loaded = new Set(['Fira Sans', 'Fira Code']);
  function font(f) {
    if (!FONTS[f] || loaded.has(f)) return; loaded.add(f);
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${FONTS[f]}&display=swap`; document.head.appendChild(l);
  }
  // red-family accents never tint table rows (status colours own red)
  const redish = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return false; const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < .25 || mx !== r) return false; const h = ((g - b) / (mx - mn) * 60 + 360) % 360; return h < 22 || h > 330; };
  const set = (k, v) => root.style.setProperty(k, v, 'important');
  // text on the accent must stay readable: keep the palette's ink if it reaches 4.5 : 1, else take white or near-black, whichever is clearer
  const lum = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); if (!m) return null; return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((a, c, i) => a + c * [.2126, .7152, .0722][i], 0); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return x == null || y == null ? 21 : (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const readable = (bg, ink) => ratio(bg, ink) >= 4.5 ? ink : (ratio(bg, '#FFFFFF') >= ratio(bg, '#111827') ? '#FFFFFF' : '#111827');

  /* Readability guard: every text colour of a palette is moved towards black (light themes) or white (dark themes)
     in small steps until it reaches the wanted contrast on every surface it is used on. A colour that already passes is not touched. */
  const rgb = (v) => { v = String(v).trim(); if (v[0] === '#') { const h = v.length === 4 ? [...v.slice(1)].map((c) => c + c).join('') : v.slice(1); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
    const t = v.slice(18, -1); let d = 0, cut = 0; for (let i = 0; i < t.length; i++) { if (t[i] === '(') d++; else if (t[i] === ')') d--; else if (t[i] === ',' && !d) { cut = i; break; } }   // color-mix(in srgb,A n%,B); A and B may be mixes too
    const [, A, n] = /^(.*) (\d+)%$/.exec(t.slice(0, cut)), a = rgb(A), b = rgb(t.slice(cut + 1)), p = n / 100; return a.map((x, i) => x * p + b[i] * (1 - p)); };
  const hex = (c) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
  const clear = (fg, bgs, need = 4.5) => { const f = rgb(fg), g = bgs.map((b) => hex(rgb(b))), low = (c) => Math.min(...g.map((b) => ratio(hex(c), b)));
    if (low(f) >= need) return hex(f);
    const to = low([0, 0, 0]) >= low([255, 255, 255]) ? 0 : 255; let c = f;
    for (let p = .04; p <= 1.001; p += .04) { c = f.map((x) => x + (to - x) * p); if (low(c) >= need) break; }
    return hex(c); };
  const STATUS = { light: { crit: ['#c4161c', '#fdeaea'], alert: ['#d4570b', '#fff0e5'], watch: ['#a86b00', '#f5eeda'], good: ['#1f7a4d', '#e5f0ec'], info: ['#1a6fc2', '#e8f1fb'], ok: ['#5b6b7e', '#eef1f5'] },
    dark: { crit: ['#ff6b6b', '#3b1517'], alert: ['#ff9a4d', '#3a2212'], watch: ['#f0bf4a', '#352a10'], good: ['#4cc38a', '#163324'], info: ['#8cbcf0', '#16283f'], ok: ['#8393a8', '#1a293e'] } };
  const SITE_DARK = ['#36395f', '#42466f', '#3c4067', '#4c5180'];

  const RMR = [];
  function forceMotion(on) {
    if (!RMR.length) for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (e) { continue; }
      for (const r of rules) if (r.media && /prefers-reduced-motion:\s*reduce/.test(r.media.mediaText)) RMR.push([r, r.media.mediaText]); }
    RMR.forEach(([r, t]) => { r.media.mediaText = on ? 'not all' : t; });
  }
  function apply(s) {
    const P = PAL[s.pal] || PAL.control;
    // a dark palette uses the site's own dark mode underneath, so no light-only panel is left behind
    if (P.dark && root.dataset.theme !== 'dark') { forced = true; root.dataset.theme = 'dark'; return; }
    if (!P.dark && forced) { forced = false; root.dataset.theme = 'light'; return; }
    const dark = root.dataset.theme === 'dark' && !P.dark;
    const st = root.style; [...st].filter((k) => k.startsWith('--')).forEach((k) => st.removeProperty(k));
    // surfaces that carry text in this theme, with the light tint that hover and selected rows add
    const base = dark ? SITE_DARK : [P.bg, P.panel, P.p2, P.p3, P.th, P.soft, mix(P.link, P.p2, 9)];
    Object.entries(STATUS[P.dark || dark ? 'dark' : 'light']).forEach(([k, [c, b]]) => set('--' + k, clear(c, [b, ...base])));
    if (dark) { const on = [...SITE_DARK, '#565b8c'];
      Object.entries({ '--ink-3': '#8393a8', '--ink-4': '#8393a8', '--brand': '#8DB6F5', '--brand-2': '#7FAEF7', '--sig': '#7FAEF7', '--ink-2': '#B9C6D6' }).forEach(([k, v]) => set(k, clear(v, on))); }
    if (!dark) {
      const line = P.dark ? 'rgba(255,255,255,.10)' : 'rgba(15,23,42,.09)', line2 = P.dark ? 'rgba(255,255,255,.18)' : 'rgba(15,23,42,.16)';
      Object.entries({ '--bg': P.bg, '--panel': P.panel, '--panel-2': P.p2, '--panel-3': P.p3, '--ink': clear(P.ink, base), '--ink-2': clear(P.ink2, base), '--ink-3': clear(P.ink3, base), '--ink-4': clear(P.ink3, base),
        '--brand': clear(P.brand, base), '--brand-2': clear(P.link, base), '--brand-ink': clear(P.brand, base), '--brand-soft': P.soft, '--sig': P.link, '--line': line, '--line-2': line2, '--th-th-bg': P.th }).forEach(([k, v]) => set(k, v));
      root.style.colorScheme = P.dark ? 'dark' : '';
    }
    set('--th-fab', P.sh[0]);
    if (document.readyState !== 'loading') forceMotion(s.motion === 'on'); else addEventListener('DOMContentLoaded', () => forceMotion(S.motion === 'on'), { once: true });
    if (window.__tg) window.__tg(s.toggle);
    const aInk = readable(P.acc, P.accInk), acc = clear(P.acc, [aInk]);   // main button: its text, and the button itself where neither white nor black is clear on it
    set('--th-accent', acc); set('--th-row', P.row || (redish(P.acc) ? '#E0A100' : P.acc)); set('--th-accent-ink', aInk); set('--th-accent-h', clear(P.accH, [aInk]));
    { const lk = dark ? '#8cbcf0' : clear(P.link, base), solid = clear(P.link, ['#ffffff'], 4.6);   // the solid pill behind a chosen tab, and its text
      set('--th-pill', dark || P.dark ? lk : solid); set('--th-pill-ink', readable(dark || P.dark ? lk : solid, '#FFFFFF')); const bf = dark ? '#69a8ea' : clear(P.brand, base); set('--th-brand-ink', readable(bf, '#FFFFFF')); }
    if (P.dark) { const h1 = clear(mix(P.link, P.bg, 16), ['#dce6f2'], 6), h2 = clear(mix(P.acc, P.bg, 12), ['#dce6f2'], 6); set('--th-hero-tint', h1); set('--th-hero-solid', `linear-gradient(120deg,${h1},${h2})`); } else {
    set('--th-hero-tint', clear(P.sh[0], ['#dce6f2'], 9));
    set('--th-hero-solid', `linear-gradient(120deg,${clear(P.sh[0], ['#dce6f2'], 6)},${clear(P.sh[1], ['#dce6f2'], 6)})`); }
    // top bar
    const tintL = [`linear-gradient(100deg,${mix(P.link, '#fff', 15)},${mix(P.acc, '#fff', 9)} 55%,${mix(P.link, '#fff', 20)})`, 'rgba(255,255,255,.72)', mix(P.link, '#fff', 26), P.ink, clear(P.ink3, [mix(P.link, '#fff', 26)])];
    const dk = (c, n) => clear(mix(c, '#101A33', n), ['#B8C6DA'], 5.6);
    const tintD = [`linear-gradient(100deg,${dk(P.link, 30)},${dk(P.acc, 22)} 55%,${dk(P.link, 34)})`, 'rgba(255,255,255,.08)', 'rgba(255,255,255,.16)', '#EEF3F9', '#B8C6DA'];
    const sh = { tint: dark || P.dark ? tintD : tintL, dark: [clear(mix(P.link, P.sh[0], 35), ['#C3D0E2']), clear(mix(P.link, P.sh[1], 42), ['#C3D0E2']), clear(mix(P.link, P.sh[2], 50), ['#EEF3F9']), '#EEF3F9', '#C3D0E2'], brand: [clear(P.sh[2], ['#DCE6F2'], 5.6), clear(P.sh[1], ['#DCE6F2'], 5.6), P.sh[0], '#FFFFFF', '#DCE6F2'],
      white: dark ? tintD : ['#FFFFFF', '#F1F4F8', '#E3E8EF', P.dark ? '#111' : P.ink, P.dark ? '#333C49' : '#4F5A69'], glass: dark ? tintD : ['rgba(255,255,255,.72)', 'rgba(255,255,255,.9)', 'rgba(15,23,42,.08)', P.dark ? '#111' : P.ink, P.dark ? '#262D38' : '#4F5A69'] }[s.shell] || [];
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
    root.style.removeProperty('--th-th-solid'); root.style.removeProperty('--th-th-ink2');
    if (s.thead === 'dark' && root.dataset.theme !== 'dark') { set('--th-th-bg', P.sh[0]); set('--th-th-ink', '#FFFFFF'); set('--th-th-rule', P.sh[0]); set('--th-th-solid', P.sh[0]); set('--th-th-ink2', '#FFFFFF'); }
    if (s.thead === 'line') { set('--th-th-bg', 'transparent'); set('--th-th-ink', 'var(--ink)'); set('--th-th-rule', 'var(--ink)'); }
    ['scene', 'shell', 'density', 'bg', 'marker', 'rows', 'btn', 'hero', 'motion', 'style', 'anim', 'hover', 'toggle', 'layout', 'thh', 'stripe', 'thead'].forEach((k) => { root.dataset['th' + k[0].toUpperCase() + k.slice(1)] = s[k]; });
    // phones always keep the bottom menu bar; the left rail is a desktop choice
    if (matchMedia('(max-width:900px)').matches) root.dataset.thLayout = 'top';
    if (!window.__thMQ) { window.__thMQ = matchMedia('(max-width:1024px)'); window.__thMQ.addEventListener('change', () => apply(load())); }
    if (s.layout === 'rail' && matchMedia('(max-width:1024px)').matches) root.dataset.thLayout = 'top';   // phones and tablets keep the top bar
  }

  const label = (k, v) => { const p = PARTS.find((x) => x[0] === k); return p ? p[2][v] || v : v; };
  const code = (s) => 'TH:' + PARTS.map(([k]) => `${k}=${String(s[k]).replace(/\s+/g, '_')}`).join(';');

  let forced = false; let S = load(); apply(S);
  window.__thSet = (k, v) => { S = { ...S, [k]: v }; save(S); apply(S); forceMotion(S.motion === 'on'); };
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
    const match = () => Object.entries(PRESETS).find(([, [, o]]) => PARTS.every(([k]) => k === 'layout' || k === 'thh' || String({ ...DEF, ...o }[k]) === String(S[k])));
    const palOpts = (v) => ['Light', 'Dark'].map((g) => `<optgroup label="${g}">${Object.entries(PAL).filter(([, p]) => !!p.dark === (g === 'Dark')).map(([k, p]) => `<option value="${k}"${k === v ? ' selected' : ''}>${p.label.replace(' (dark)', '')}</option>`).join('')}</optgroup>`).join('');
    function draw() {
      const m = match();
      pn.innerHTML = `<div class="th-h"><b>Theme</b><button type="button" class="th-x" aria-label="Close">×</button></div>
        <label class="th-pre"><span>Whole theme</span><select data-pre>${m ? '' : '<option value="" selected>Custom mix</option>'}${['Design-skill themes', 'Light themes', 'Evening themes'].map((g, gi) => `<optgroup label="${g}">${Object.entries(PRESETS).filter(([, [, o, sk]]) => gi === 0 ? !!sk : !sk && !!(PAL[o.pal || 'control'] || {}).dark === (gi === 2)).map(([k, [l, o]]) => `<option value="${k}"${m && m[0] === k ? ' selected' : ''}>${l}${gi === 0 && (PAL[o.pal] || {}).dark ? ' (dark)' : ''}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <p class="th-note">Or change any part on its own:</p>
        <div class="th-sw" role="group" aria-label="Colour palettes">${Object.entries(PAL).map(([k, v]) => `<button type="button" data-pal="${k}" class="${S.pal === k ? 'on' : ''}" title="${v.label}" aria-label="${v.label}" aria-pressed="${S.pal === k}" style="--a:${v.bg};--b:${v.brand === v.ink ? v.sh[0] : v.brand};--c:${v.acc}"><i></i><i></i><i></i></button>`).join('')}</div>
        <div class="th-grid">${PARTS.map(([k, l, o]) => `<label><span>${l}</span><select data-k="${k}">${k === 'pal' ? palOpts(S[k]) : opts(o, S[k])}</select></label>`).join('')}</div>
        <div class="th-code"><span>Your selection code: send this to have it made the site's look.</span><code>${code(S)}</code></div>
        <div class="th-f"><button type="button" class="btn" data-reset>Reset to current look</button><button type="button" class="btn pri" data-copy>Copy code</button></div>`;
    }
    draw();
    const open = (o) => { pn.hidden = !o; b.setAttribute('aria-expanded', String(o)); if (o) { const r = b.getBoundingClientRect(); if (root.dataset.thLayout === 'rail') { pn.style.right = 'auto'; pn.style.left = (r.right + 14) + 'px'; pn.style.top = Math.max(12, Math.min(r.top, innerHeight - pn.offsetHeight - 12)) + 'px'; } else { pn.style.left = ''; pn.style.right = ''; pn.style.top = (r.bottom + 10) + 'px'; } pn.style.setProperty('max-height', Math.max(240, innerHeight - parseFloat(pn.style.top) - 12) + 'px', 'important'); pn.style.transformOrigin = `${Math.max(20, r.left + r.width / 2 - (window.innerWidth - 16 - pn.offsetWidth))}px 0`; pn.querySelector('select').focus(); } };
    b.addEventListener('click', (e) => { e.stopPropagation(); open(pn.hidden); });
    document.addEventListener('click', (e) => { if (!pn.hidden && !pn.contains(e.target) && e.target !== b) open(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pn.hidden) { open(false); b.focus(); } });
    pn.addEventListener('change', (e) => {
      const t = e.target;
      if ('pre' in t.dataset && t.value) S = { ...DEF, ...PRESETS[t.value][1], layout: S.layout, thh: S.thh };   // a whole theme never moves the navigation
      else if (t.dataset.k) S = { ...S, [t.dataset.k]: t.value };
      save(S); apply(S); const k = t.dataset.k; draw(); const f = pn.querySelector(k ? `[data-k="${k}"]` : '[data-pre]'); if (f) f.focus();
    });
    pn.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-pal]'); if (sw) { S = { ...S, pal: sw.dataset.pal }; save(S); apply(S); draw(); const f = pn.querySelector(`[data-pal="${sw.dataset.pal}"]`); if (f) f.focus(); return; }
      if (e.target.closest('.th-x')) { open(false); b.focus(); }
      if (e.target.closest('[data-reset]')) { S = { ...DEF, layout: S.layout, thh: S.thh }; save(S); apply(S); draw(); }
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
