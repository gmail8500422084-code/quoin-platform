/* Quoin store: local-first data, per-user cache, background cloud sync, legacy import. */
(function () {
  'use strict';
  const Q = window.Q, Cloud = window.Cloud;
  const KEYS = ['quotes', 'invoices', 'clients', 'vendors', 'purchases', 'catalog'];
  const PROFILE_DEFAULT = { biz: '', gst: '', addr: '', cp: '', ph: '', em: '', logo: '', industry: 'Other', quotePrefix: 'Q-', invoicePrefix: 'INV-', poPrefix: 'PO-', fyLabel: '', customFields: [], amountFormula: '', bankName: '', bankAcc: '', bankIfsc: '', upi: '', terms: '', taxDefault: 18 };
  const TERMS = '1. Payment: 50% advance, balance on completion.\n2. Timeline: to be confirmed on order.\n3. Prices are valid until the date shown above.\n4. Warranty on items as applicable.';
  const listeners = {};
  const on = (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); };
  const emit = (ev, a) => (listeners[ev] || []).forEach(fn => { try { fn(a); } catch (e) { console.error(e); } });

  const S = { user: null, workspaces: [], activeId: null, notes: {}, shareSeen: {}, activity: {}, status: 'local', statusMsg: '' };
  const cacheKey = () => 'quoin:v2:' + S.user.id;

  /* ---------- normalising (also upgrades records from the old app) ---------- */
  function normItem(i) { return { d: '', w: 1, h: 1, r: 0, q: 1, u: 'sqft', ...i, custom: i && i.custom ? i.custom : {} }; }
  function normDoc(d) {
    d = d || {};
    return { client: '', no: '', rev: 0, pay: [], terms: '', ...d, id: d.id || Q.uid(), items: (d.items || []).map(normItem), tax: d.tax ?? 18, gst: d.gst !== false, disc: d.disc || 0, date: d.date || Q.today() };
  }
  function normData(data) {
    const o = {};
    KEYS.forEach(k => o[k] = Array.isArray(data && data[k]) ? data[k] : []);
    o.quotes = o.quotes.map(normDoc); o.invoices = o.invoices.map(normDoc);
    o.clients = o.clients.map(c => ({ id: c.id || Q.uid(), ...c })); o.vendors = o.vendors.map(c => ({ id: c.id || Q.uid(), ...c }));
    o.purchases = o.purchases.map(p => ({ id: p.id || Q.uid(), ...p })); o.catalog = o.catalog.map(c => ({ id: c.id || Q.uid(), ...c }));
    o.gstFiled = data && data.gstFiled && typeof data.gstFiled === 'object' && !Array.isArray(data.gstFiled) ? data.gstFiled : {};
    return o;
  }
  const normProfile = p => { const o = { ...PROFILE_DEFAULT, ...(p || {}) }; delete o.pw; delete o.name; if (!Array.isArray(o.customFields)) o.customFields = []; return o; };
  const mkWs = (name, profile, data, extra) => ({ id: Q.uid(), name: name || 'My business', profile: normProfile({ biz: name, ...profile }), data: normData(data), rev: 0, cloud: false, dirty: true, role: 'owner', ...extra });

  /* ---------- local cache ---------- */
  const persist = Q.debounce(() => {
    if (!S.user) return;
    try { localStorage.setItem(cacheKey(), JSON.stringify({ workspaces: S.workspaces.map(w => ({ ...w, suspended: undefined })), activeId: S.activeId, notes: S.notes, shareSeen: S.shareSeen, activity: S.user.guest ? S.activity : undefined })); if (!S.user.guest) localStorage.setItem('quoin:last', JSON.stringify({ id: S.user.id, email: S.user.email, name: S.user.name })); }
    catch (e) { setStatus('error', 'This device is out of storage space. Export a backup from Settings.'); }
  }, 250);

  function setStatus(st, msg) { S.status = st; S.statusMsg = msg || ''; emit('status', st); }

  /* ---------- session ---------- */
  function load(user) {
    S.user = user; S.workspaces = []; S.activeId = null; S.notes = {}; S.shareSeen = {}; S.activity = {}; snaps = {};
    try {
      const c = JSON.parse(localStorage.getItem(cacheKey()) || 'null');
      if (c) { S.workspaces = (c.workspaces || []).map(w => ({ ...w, profile: normProfile(w.profile), data: normData(w.data) })); S.activeId = c.activeId; S.notes = c.notes || {}; S.shareSeen = c.shareSeen || {}; S.activity = c.activity || {}; }
    } catch (e) { /* corrupt cache is ignored; cloud copy wins */ }
    if (!S.workspaces.some(w => w.id === S.activeId)) S.activeId = S.workspaces[0] ? S.workspaces[0].id : null;
    if (!S.shareSeen.__since) S.shareSeen.__since = new Date().toISOString();
    S.workspaces.forEach(w => { snaps[w.id] = snapOf(w.data); });   // replies older than this device's first visit are not announced
    setStatus(Cloud.configured && !user.guest ? 'saved' : 'local');
  }
  function unload() { persist.flush(); S.user = null; S.workspaces = []; S.activeId = null; emit('change'); }

  const ws = () => S.workspaces.find(w => w.id === S.activeId) || null;
  const canEdit = () => !!ws() && Q.access.anyEdit();
  const isOwner = () => !!ws() && Q.access.can('team.edit');

  /* ---------- mutations ---------- */
  /* ---------- activity history for guest mode (signed-in users get it from the database) ---------- */
  const AREA_ENT = { quotes: 'quote', invoices: 'invoice', purchases: 'purchase', clients: 'client', vendors: 'vendor', catalog: 'item' };
  let snaps = {};
  const strip = x => { const c = { ...x }; delete c.share; delete c.payReported; return JSON.stringify(c); };
  const snapOf = data => { const m = {}; Object.keys(AREA_ENT).forEach(k => { m[k] = {}; (data[k] || []).forEach(x => { if (x && x.id) m[k][x.id] = strip(x); }); }); return m; };
  Q.labelOf = (e, fallback) => [e.no, e.name || e.client || e.v || e.cat || e.desc].filter(Boolean).join(' · ') || fallback || '';
  function logLocal(w) {
    if (!S.user || !S.user.guest) return;
    const now = snapOf(w.data), old = snaps[w.id]; snaps[w.id] = now; if (!old) return;
    const list = S.activity[w.id] = S.activity[w.id] || [], add = (action, ent, id, label, detail) => list.unshift({ id: Q.uid(), at: new Date().toISOString(), actor: 'You (guest)', action, entity: ent, entity_id: id, label, detail: detail || null });
    let n = 0, total = 0;
    Object.keys(AREA_ENT).forEach(k => {
      const ent = AREA_ENT[k], by = id => (w.data[k] || []).find(x => x && x.id === id);
      Object.keys(now[k]).forEach(id => {
        const a = old[k][id], b = now[k][id]; if (a === b) return; total++; if (n >= 40) return; n++;
        const e = by(id) || {}; let det = null;
        if (a !== undefined) { const o = JSON.parse(a); if (o.status !== e.status) det = 'Status: ' + (o.status || 'none') + ' → ' + (e.status || 'none'); else if (JSON.stringify(o.pay) !== JSON.stringify(e.pay)) det = 'Payment details changed'; }
        add(a === undefined ? 'created' : 'edited', ent, id, Q.labelOf(e, id), det);
      });
      Object.keys(old[k]).forEach(id => { if (now[k][id] !== undefined) return; total++; if (n >= 40) return; n++; add('deleted', ent, id, Q.labelOf(JSON.parse(old[k][id]), id)); });
    });
    if (total > n) add('edited', 'summary', null, '…and ' + (total - n) + ' more changes');
    S.activity[w.id] = list.slice(0, 300);
  }
  const localActivity = () => { const w = ws(); return w ? (S.activity[w.id] || []) : []; };

  function touch(w) { w = w || ws(); if (!w) return; w.dirty = true; logLocal(w); w.name = w.profile.biz || w.name || 'My business'; persist(); emit('change'); syncSoon(); }
  function addWorkspace(name, profile, data) { const w = mkWs(name, profile, data); S.workspaces.push(w); snaps[w.id] = snapOf(w.data); S.activeId = w.id; persist(); emit('change'); syncSoon(); return w; }
  function switchTo(id) { if (S.workspaces.some(w => w.id === id)) { S.activeId = id; persist(); emit('change'); pullActive(); } }
  async function removeWorkspace(id) {
    const w = S.workspaces.find(x => x.id === id); if (!w) return;
    if (w.cloud && Cloud.ready && !(S.user && S.user.guest)) await Cloud.deleteWorkspace(id);
    S.workspaces = S.workspaces.filter(x => x.id !== id);
    if (S.activeId === id) S.activeId = S.workspaces[0] ? S.workspaces[0].id : null;
    persist(); emit('change');
  }
  function notify(title, detail, type, link) {
    const w = ws(); if (!w) return; const l = S.notes[w.id] = S.notes[w.id] || [];
    l.unshift({ id: Q.uid(), title, detail, type: type || 'info', link: link || '', date: new Date().toISOString(), read: false }); S.notes[w.id] = l.slice(0, 100); persist(); emit('notes');
  }
  const NOTE_AREA = { quote: 'quotes', invoice: 'invoices', purchase: 'purchases', warranty: 'purchases' };
  const notes = () => { const w = ws(); return w ? (S.notes[w.id] || []).filter(n => !NOTE_AREA[n.type] || Q.access.canView(NOTE_AREA[n.type])) : []; };

  /* ---------- sync ---------- */
  let syncing = false, again = false;
  const syncSoon = Q.debounce(() => flush(), 1500);
  async function flush() {
    if (!S.user || S.user.guest || !Cloud.ready) return;
    if (syncing) { again = true; return; }
    const todo = S.workspaces.filter(w => w.dirty && !w.conflict);
    if (!todo.length) return;
    syncing = true; setStatus('saving');
    try {
      for (const w of todo) {
        const snap = { id: w.id, name: w.profile.biz || w.name, profile: Q.clone(w.profile), data: Q.clone(w.data), rev: w.rev };
        const stamp = JSON.stringify([w.profile, w.data]);
        if (!w.cloud) { const r = await Cloud.createWorkspace(snap); w.cloud = true; w.rev = r.rev; }
        else {
          if (w.role === 'viewer') { w.dirty = false; continue; }
          if (w.suspended) continue;
          const r = await Cloud.pushWorkspace(snap);
          if (r.ok) w.rev = r.rev;
          else if (r.conflict) { w.conflict = r.remote; setStatus('conflict'); emit('conflict', w); continue; }
          else if (r.gone) { w.cloud = false; w.rev = 0; continue; }
        }
        if (JSON.stringify([w.profile, w.data]) === stamp) w.dirty = false; else again = true;
      }
      persist(); if (!S.workspaces.some(w => w.conflict)) setStatus('saved');
    } catch (e) { setStatus(e.offline ? 'offline' : 'error', e.message); }
    finally { syncing = false; if (again) { again = false; syncSoon(); } }
  }

  /** First sign-in on this device, or returning: merge cloud with the local cache. */
  async function pullAll() {
    if (!Cloud.ready || (S.user && S.user.guest)) return;
    try {
      await Cloud.claimInvites();
      const remote = await Cloud.listWorkspaces(), seen = new Set();
      await Promise.all(remote.map(async r => { r.suspended = await Cloud.suspensionOf(r.id); }));
      remote.forEach(r => {
        seen.add(r.id); const l = S.workspaces.find(w => w.id === r.id);
        const incoming = { id: r.id, name: r.name, profile: normProfile(r.profile), data: normData(r.data), rev: r.rev, cloud: true, dirty: false, role: r.role, suspended: r.suspended || null };
        if (!l) S.workspaces.push(incoming);
        else if (!l.dirty) Object.assign(l, incoming, { conflict: null });
        else { l.role = r.role; l.suspended = r.suspended || null; if (r.rev > l.rev) { l.conflict = { id: r.id, name: r.name, profile: r.profile, data: r.data, rev: r.rev }; emit('conflict', l); } }
      });
      S.workspaces = S.workspaces.filter(w => !w.cloud || seen.has(w.id));
      if (!S.workspaces.some(w => w.id === S.activeId)) S.activeId = S.workspaces[0] ? S.workspaces[0].id : null;
      persist(); emit('change'); await flush();
    } catch (e) { setStatus(e.offline ? 'offline' : 'error', e.message); }
  }
  /** Cheap freshness check for the open business (focus / timer). */
  async function pullActive() {
    const w = ws(); if (!w || !w.cloud || !Cloud.ready || syncing || (S.user && S.user.guest)) return;
    try {
      const sus = await Cloud.suspensionOf(w.id); if (!!sus !== !!w.suspended) { w.suspended = sus || null; emit('change'); }
      const rev = await Cloud.workspaceRev(w.id); if (rev == null || rev <= w.rev) { if (w.dirty) flush(); return; }
      const r = await Cloud.fetchWorkspace(w.id); if (!r) return;
      if (!w.dirty) { Object.assign(w, { name: r.name, profile: normProfile(r.profile), data: normData(r.data), rev: r.rev }); persist(); emit('change'); emit('remote-update'); }
      else { w.conflict = r; setStatus('conflict'); emit('conflict', w); }
    } catch (e) { if (e.offline) setStatus('offline', e.message); }
  }
  function resolve(id, choice) {
    const w = S.workspaces.find(x => x.id === id); if (!w || !w.conflict) return;
    const r = w.conflict; w.conflict = null;
    if (choice === 'theirs') Object.assign(w, { name: r.name, profile: normProfile(r.profile), data: normData(r.data), rev: r.rev, dirty: false });
    else { w.rev = r.rev; w.dirty = true; }
    persist(); emit('change'); setStatus('saved'); flush();
  }

  /* ---------- share links: pick up client / vendor responses ---------- */
  async function refreshShares() {
    const w = ws(), guest = !!(S.user && S.user.guest); if (!w || (!guest && (!w.cloud || !Cloud.ready))) return [];
    let rows; try { rows = guest ? Q.demo.listShares(w.id) : await Cloud.listShares(w.id); } catch (e) { return []; }
    const changed = []; let mut = false;
    rows.forEach(r => {
      const list = r.kind === 'quote' ? w.data.quotes : r.kind === 'invoice' ? w.data.invoices : w.data.purchases;
      const d = list.find(x => x.id === r.doc_id); if (!d) return;
      d.share = { token: r.token, views: r.view_count, viewedAt: r.viewed_at, revoked: r.revoked, status: r.status, response: r.response };
      const key = r.token + ':' + (r.responded_at || '');
      if (r.responded_at && S.shareSeen[key] === undefined) {
        S.shareSeen[key] = 1;
        if (r.responded_at > S.shareSeen.__since) {
          changed.push({ kind: r.kind, doc: d, row: r });
          const who = (r.response && r.response.name) || (r.kind === 'purchase' ? d.v : d.client) || 'Customer';
          const label = { accepted: 'accepted', declined: 'declined', changes: 'asked for changes to', payment_reported: 'reported a payment for', acknowledged: 'confirmed' }[r.status] || 'responded to';
          notify(who + ' ' + label + ' ' + (d.no || 'a document'), (r.response && r.response.note) || '', r.kind, '#/' + ({ quote: 'quotes', invoice: 'invoices', purchase: 'purchases' }[r.kind] || 'home') + '/' + d.id);
        }
        if (r.kind === 'quote' && ['accepted', 'declined', 'changes'].includes(r.status) && d.status !== r.status && Q.access.has('quotes.edit', w.role)) { d.status = r.status; mut = true; }
        if (r.kind === 'purchase' && ['acknowledged', 'declined'].includes(r.status) && d.status !== r.status && Q.access.has('purchases.edit', w.role)) { d.status = r.status; mut = true; }
        if (r.kind === 'invoice' && r.status === 'payment_reported') d.payReported = (r.response && r.response.note) || 'Payment reported';
      }
    });
    persist(); if (mut) { w.dirty = true; syncSoon(); }
    emit('change'); return changed;
  }

  /* ---------- legacy import (data kept in the old app's browser storage) ---------- */
  function legacyFound() {
    let raw; try { raw = JSON.parse(localStorage.getItem('quoin') || 'null'); } catch (e) { return null; }
    if (!raw) return null;
    const list = Array.isArray(raw.businesses) && raw.businesses.length ? raw.businesses.map(b => ({ profile: b.profile || {}, data: b.data || {} }))
      : [{ profile: raw.acct || {}, data: raw }];
    const out = list.map(b => ({ name: b.profile.biz || 'Imported business', profile: normProfile(b.profile), data: normData(b.data) }))
      .filter(b => KEYS.some(k => b.data[k].length) || b.profile.biz);
    return out.length ? out : null;
  }
  function importLegacy(list) { list.forEach(b => { const w = mkWs(b.name, b.profile, b.data); S.workspaces.push(w); if (!S.activeId) S.activeId = w.id; }); S.activeId = S.workspaces[S.workspaces.length - 1].id; persist(); emit('change'); syncSoon(); }
  /** Remove the old plain-text-password copy once its data is safely imported. */
  function retireLegacy() { try { localStorage.removeItem('quoin'); } catch (e) { /* ignore */ } }

  /* ---------- backup / restore ---------- */
  const exportJson = () => { const w = ws(); return JSON.stringify({ quoin: 2, exportedAt: new Date().toISOString(), name: w.name, profile: { ...w.profile }, data: w.data }, null, 1); };
  function importJson(text) {
    const j = JSON.parse(text); if (!j || !j.data) throw new Error('This file is not a Quoin backup.');
    return addWorkspace((j.profile && j.profile.biz) || j.name || 'Imported business', j.profile || {}, j.data);
  }

  window.addEventListener('online', () => { flush(); pullActive(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.user) { pullActive(); } });
  setInterval(() => { if (S.user && document.visibilityState === 'visible') { pullActive(); } }, 60000);
  window.addEventListener('pagehide', () => persist.flush());

  Q.store = { S, localActivity, on, emit, load, unload, ws, canEdit, isOwner, touch, addWorkspace, switchTo, removeWorkspace, notify, notes, flush, pullAll, pullActive, resolve, refreshShares, legacyFound, importLegacy, retireLegacy, exportJson, importJson, normDoc, normItem, TERMS, PROFILE_DEFAULT, setStatus, persist };
})();
