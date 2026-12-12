/* Quoin UI toolkit: icons, toasts, dialogs, sheets. No dependencies. */
(function () {
  'use strict';
  const Q = window.Q, { h, raw, esc } = Q;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const P = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    quote: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>',
    invoice: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h3l2.5 11h10L21 7H7"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .7 3.5 2.6 3.5 5.5"/>',
    chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-8"/>',
    settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
    print: '<path d="M7 9V3h10v6"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    chev: '<path d="M9 6l6 6-6 6"/>', chevd: '<path d="M6 9l6 6 6-6"/>', back: '<path d="M15 6l-6 6 6 6"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    chat: '<path d="M4 20l1.5-4.2A8 8 0 1 1 8.2 18.5z"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v3M3 7v11a2 2 0 0 0 2 2h15V8H5a2 2 0 0 1-2-1zM16 14h.01"/>', upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
    sparkle: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>', building: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
    logout: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M15 8l4 4-4 4M19 12H9"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>', undo: '<path d="M9 8L4 13l5 5"/><path d="M4 13h11a5 5 0 0 0 0-10h-3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h0"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    send: '<path d="M4 12l16-8-6 16-3-7z"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    swap: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>', file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>', box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>'
  };
  const ic = (name, cls) => raw('<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (P[name] || '') + '</svg>');
  const GOOGLE = raw('<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>');

  /* ---------- toasts ---------- */
  function toast(msg, o) {
    o = o || {}; const box = $('#toasts'); if (!box) return;
    const el = document.createElement('div'); el.className = 'toast ' + (o.tone || ''); el.setAttribute('role', o.tone === 'bad' ? 'alert' : 'status');
    el.innerHTML = h`<span>${msg}</span>${o.action ? h`<button type="button">${o.action.label}</button>` : ''}`.s;
    if (o.action) $('button', el).onclick = () => { o.action.fn(); el.remove(); };
    box.appendChild(el); setTimeout(() => el.remove(), o.ms || (o.action ? 7000 : 3600));
  }

  /* ---------- dialogs ---------- */
  function dialog({ title, body, buttons, onMount }) {
    return new Promise(res => {
      const d = document.createElement('dialog');
      d.innerHTML = h`<form method="dialog"><h3>${title}</h3>${body || ''}<div class="btns">${(buttons || [{ key: 'ok', label: 'OK' }]).map(b => h`<button class="btn ${b.cls || ''}" value="${b.key}" ${b.submit === false ? raw('formnovalidate') : ''}>${b.label}</button>`)}</div></form>`.s;
      document.body.appendChild(d);
      const done = v => { res(v); d.remove(); };
      d.addEventListener('close', () => done({ key: d.returnValue || 'cancel', form: d.querySelector('form') }));
      d.addEventListener('cancel', () => { d.returnValue = 'cancel'; });
      if (onMount) onMount(d);
      d.showModal();
      const f = d.querySelector('input,select,textarea'); if (f) f.focus(); else { const b = d.querySelector('.btn:last-child'); b && b.focus(); }
    });
  }
  const confirm = ({ title, body, ok, danger, cancel }) => dialog({ title, body: h`<p>${body || ''}</p>`, buttons: [{ key: 'cancel', label: cancel || 'Cancel', cls: 'sec' }, { key: 'ok', label: ok || 'Confirm', cls: danger ? 'danger' : '' }] }).then(r => r.key === 'ok');
  const prompt = ({ title, label, value, ok, placeholder, type, hint }) => dialog({ title, body: h`<label class="field"><span>${label || ''}</span><input name="v" type="${type || 'text'}" value="${value || ''}" placeholder="${placeholder || ''}" required>${hint ? h`<small>${hint}</small>` : ''}</label>`, buttons: [{ key: 'cancel', label: 'Cancel', cls: 'sec', submit: false }, { key: 'ok', label: ok || 'Save' }] }).then(r => r.key === 'ok' ? r.form.elements.v.value.trim() : null);

  /* ---------- sheet ---------- */
  let cur = null;
  function closeSheet() { if (!cur) return; const c = cur; cur = null; c.scrim.remove(); c.el.remove(); document.removeEventListener('keydown', c.key); if (c.opener && document.contains(c.opener)) c.opener.focus(); if (c.onClose) c.onClose(); }
  function sheet({ title, body, footer, wide, onMount, onClose }) {
    closeSheet();
    const scrim = document.createElement('div'); scrim.className = 'scrim';
    const el = document.createElement('section'); el.className = 'sheet' + (wide ? ' wide' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', title);
    el.innerHTML = h`<header><h3>${title}</h3><button class="btn ghost icon" type="button" data-close aria-label="Close">${ic('x')}</button></header><div class="body">${body}</div>${footer ? h`<footer>${footer}</footer>` : ''}`.s;
    const key = e => { if (e.key === 'Escape') closeSheet(); };
    document.addEventListener('keydown', key);
    cur = { scrim, el, key, onClose, opener: document.activeElement };
    scrim.onclick = closeSheet; el.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
    document.body.append(scrim, el);
    if (onMount) onMount(el);
    const f = $('input:not([type=hidden]),select,textarea', $('.body', el)); if (f && innerWidth > 700) f.focus();
    return { el, close: closeSheet };
  }

  /* ---------- misc helpers ---------- */
  const initials = s => (String(s || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('') || '?').toUpperCase();
  function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { /* ignore */ } t.remove(); return ok; } }
  function printHtml(rawHtml, title) {
    const el = $('#print'); el.innerHTML = String(rawHtml); const old = document.title; if (title) document.title = title;
    const done = () => { document.title = old; el.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done); setTimeout(() => window.print(), 80);
  }
  const csvCell = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = rows => rows.map(r => r.map(csvCell).join(',')).join('\n');
  /** Resize a chosen image to a small PNG data URL (keeps cloud data light). */
  function readLogo(file, max) {
    return new Promise((res, rej) => {
      if (!file || !/^image\//.test(file.type)) return rej(new Error('Choose an image file (PNG or JPG).'));
      const r = new FileReader(); r.onerror = () => rej(new Error('Could not read that file.'));
      r.onload = () => { const im = new Image(); im.onerror = () => rej(new Error('That image could not be opened.')); im.onload = () => { const z = Math.min(1, (max || 320) / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * z); c.height = Math.round(im.height * z); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/png')); }; im.src = r.result; };
      r.readAsDataURL(file);
    });
  }

  Q.ui = { $, $$, ic, GOOGLE, toast, dialog, confirm, prompt, sheet, closeSheet, initials, download, copy, printHtml, csv, readLogo };
})();
