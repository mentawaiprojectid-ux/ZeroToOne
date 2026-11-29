/* Zero To One — fungsi bersama toko & panel admin */
(function () {
  'use strict';
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rp = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
  const dur = (d) => d === 7 ? '1 Minggu' : d % 365 === 0 ? d / 365 + ' Tahun' : d % 30 === 0 ? d / 30 + ' Bulan' : d + ' Hari';
  const GLYPH = {
    chat: '<path d="M4 5h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>',
    spark: '<path d="M12 1.5l2.1 6.2 5.9-2.9-2.9 5.9 6.2 2.1-6.2 2.1 2.9 5.9-5.9-2.9L12 22.5l-2.1-6.2-5.9 2.9 2.9-5.9L1.5 11.2l6.2-2.1L4.8 3.3l5.9 2.9z"/>',
    sparkle: '<path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/>',
    play: '<path fill-rule="evenodd" d="M3 4h18v16H3z M10 8.2v7.6l6.2-3.8z"/>',
    bolt: '<path d="M13.5 1.5L4 14h6.5L9 22.5 20 9h-6.8z"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.6 0 2.2-1.1 1.6-2.2-.7-1.3.2-2.8 1.6-2.8H17a4 4 0 0 0 4-4c0-5-4-9-9-9z"/>',
    scissors: '<g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><circle cx="6" cy="6.5" r="2.8"/><circle cx="6" cy="17.5" r="2.8"/><path d="M8.4 8l12 9.5M8.4 16l12-9.5"/></g>',
    motion: '<path d="M9 5.5l11 6.5-11 6.5z"/><path d="M2 8h4M1 12h4M2 16h4" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/>',
    camera: '<path d="M3 8h3.5L8.5 5h7l2 3H21v11H3z"/><circle cx="12" cy="13" r="3.6" fill="var(--c2)"/>',
    video: '<path d="M2 6.5h13v11H2zM16.5 10.5L22 7v10l-5.5-3.5z"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v3H5.5A1.5 1.5 0 0 0 5 8.5V9h15a1 1 0 0 1 1 1v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14" r="1.5" fill="var(--c2)"/>',
    tag: '<path d="M3 3h8.5l9.5 9.5-8.5 8.5L3 11.5z"/><circle cx="7.5" cy="7.5" r="1.7" fill="var(--c2)"/>',
    box: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 12l9-5M12 12v10M12 12L3 7" stroke="var(--c2)" stroke-width="1.4" fill="none"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.2 9.3a2.9 2.9 0 1 1 4.3 2.5c-.9.5-1.5 1-1.5 2" stroke="var(--c2)" stroke-width="2.2" stroke-linecap="round" fill="none"/><circle cx="12" cy="17.2" r="1.3" fill="var(--c2)"/>',
    shield: '<path d="M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z"/><path d="M8.5 12l2.5 2.5 4.5-5" stroke="var(--c2)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
    tool: '<path d="M14.5 5.5a4.5 4.5 0 0 0 5.6 5.6l-9.4 9.4a2.3 2.3 0 0 1-3.2-3.2z"/><circle cx="8.6" cy="17.4" r="1" fill="var(--c2)"/>',
    cycle: '<g fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.5-3.5M4 4v4h4M4 13a8 8 0 0 0 14.5 3.5M20 20v-4h-4"/></g>',
    users: '<circle cx="9" cy="8" r="3.6"/><path d="M2 20c0-4 3-6.5 7-6.5s7 2.500 7 6.500z"/><circle cx="17.500" cy="9" r="2.800" opacity=".8"/><path d="M17.500 14c3 0 5 1.800 5 5h-4.500c0-2-.5-3.500-1.500-4.500z" opacity=".8"/>',
    ig: '<rect x="3" y="3" width="18" height="18" rx="5.500" fill="none" stroke="#fff" stroke-width="2.200"/><circle cx="12" cy="12" r="4" fill="none" stroke="#fff" stroke-width="2.200"/><circle cx="17.200" cy="6.800" r="1.300"/>',
    mail: '<path d="M2.500 5h19v14h-19z"/><path d="M3 6l9 7 9-7" fill="none" stroke="var(--c2)" stroke-width="1.800"/>',
    plus: '<path d="M10.500 3h3v7.500H21v3h-7.500V21h-3v-7.500H3v-3h7.500z"/>',
    tg: '<path d="M21.500 3L2.500 10.500l6 2.300 2.300 6.700 3.200-4.600 4.800 3.600z"/>',
    wa: '<path d="M12 2a9.500 9.500 0 0 0-8.100 14.400L2.500 21.500l5.300-1.400A9.500 9.500 0 1 0 12 2z"/><path d="M8.800 7.800c.3 3.600 3 6.400 6.800 7l1.200-1.500-2.300-1-.9.900c-1.200-.5-2-1.400-2.500-2.500l.9-.8-.9-2.300z" fill="var(--c2)"/>'
  };
  let icn = 0;
  function icon3d(kind, c1, c2, size, img) {
    size = size || 56;
    if (img) return '<span class="ic3" style="width:' + size + 'px;height:' + size + 'px"><img src="' + esc(img) + '" alt="" style="width:100%;height:100%;object-fit:contain"></span>';
    const n = ++icn, g = GLYPH[kind] || GLYPH.sparkle; c1 = c1 || '#FF9A3C'; c2 = c2 || '#C2410C';
    return '<span class="ic3" style="width:' + size + 'px;height:' + size + 'px;filter:drop-shadow(0 ' + Math.round(size / 9) + 'px ' + Math.round(size / 7) + 'px ' + c2 + '66)"><svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true" style="--c2:' + c2 + '"><defs><linearGradient id="a' + n + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient><linearGradient id="b' + n + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".65"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><linearGradient id="c' + n + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient></defs>' +
      '<rect x="4" y="9" width="56" height="52" rx="17" fill="' + c2 + '"/><rect x="4" y="9" width="56" height="52" rx="17" fill="#000" opacity=".28"/>' +
      '<rect x="4" y="3" width="56" height="53" rx="17" fill="url(#a' + n + ')"/><rect x="4" y="3" width="56" height="53" rx="17" fill="url(#c' + n + ')"/>' +
      '<rect x="8" y="6" width="48" height="24" rx="13" fill="url(#b' + n + ')"/>' +
      '<g transform="translate(15.500 11) scale(1.35)" fill="#fff" style="filter:drop-shadow(0 2px 1.500px rgba(0,0,0,.4))">' + g + '</g></svg></span>';
  }
  const tIcons = { wallet: ['#34d399', '#047857'], box: ['#fb923c', '#c2410c'], tag: ['#fbbf24', '#b45309'], help: ['#60a5fa', '#1d4ed8'], chat: ['#2dd4bf', '#0f766e'], shield: ['#4ade80', '#15803d'], tool: ['#94a3b8', '#334155'], cycle: ['#a78bfa', '#6d28d9'], users: ['#f472b6', '#be185d'], tg: ['#38bdf8', '#0369a1'], wa: ['#4ade80', '#15803d'], ig: ['#f472b6', '#7c3aed'], mail: ['#fbbf24', '#b45309'], plus: ['#FF9A3C', '#C2410C'] };
  const tIcon = (name, size) => { const c = tIcons[name] || ['#FF9A3C', '#C2410C']; return icon3d(name, c[0], c[1], size); };
  /* ---- rumus harga SOP ---- */
  const ceil1000 = (x) => Math.ceil(x / 1000) * 1000, floor1000 = (x) => Math.floor(x / 1000) * 1000, has = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) && Number(v) > 0;
  const DEFPRICING = () => ({ tiers: [{ from: 0, markup: 3900, discMax: 2000, spread: 6000 }, { from: 5000, markup: 4900, discMax: 2000, spread: 8000 }, { from: 10000, markup: 4900, discMax: 5000, spread: 10000 }, { from: 20000, markup: 9900, discMax: 5000, spread: 9000 }, { from: 30000, markup: 9900, discMax: 5000, spread: 14000 }, { from: 50000, markup: 19900, discMax: 10000, spread: 24000 }, { from: 100000, markup: 29900, discMax: 10000, spread: 24000 }], minVip: 1900, minReseller: 3000, roundFrom: 999999, minRatio: 1.5, maxRatio: 2, minLaba: 5000 });
  function calc(modal, ovR, ovE, P) {
    P = P || DEFPRICING(); modal = Number(modal) || 0; let ti = 0; P.tiers.forEach((t, i) => { if (modal >= t.from) ti = i; }); const t = P.tiers[ti];
    const recR = ceil1000(modal + t.markup + 100) - 100, reseller = has(ovR) ? Number(ovR) : recR;
    const disc = Math.max(0, Math.min(t.discMax, floor1000(reseller - modal - P.minVip))), vip = reseller - disc, x = reseller + t.spread;
    const mr = P.minRatio == null ? 1.5 : Number(P.minRatio), xr = P.maxRatio == null ? 2 : Number(P.maxRatio), ml = P.minLaba == null ? 5000 : Number(P.minLaba), base = x >= P.roundFrom ? ceil1000(x) : ceil1000(x) - 100, lowE = ceil1000(Math.max(modal * mr, modal + ml) + 100) - 100, upE = Math.max(floor1000(Math.max(modal * xr, modal + ml + 2000) + 100) - 100, lowE), recE = Math.min(Math.max(base, lowE), upE), enduser = has(ovE) ? Number(ovE) : recE;
    return { recR, reseller, vip, recE, enduser, profit: enduser - modal };
  }
  window.ZC = { esc, rp, dur, icon3d, tIcon, GLYPH, calc, DEFPRICING };
})();
