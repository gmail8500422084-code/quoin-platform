/* Trial run (guest mode only): sample data, and share links that work on this device without any cloud.
   A demo link opens share.html in another tab; the reply you give there shows up here, like the real thing. */
(function () {
  'use strict';
  var Q = window.Q, KEY = 'quoin:demo-shares';
  var ACTIONS = { quote: ['accepted', 'declined', 'changes'], invoice: ['payment_reported'], purchase: ['acknowledged', 'declined'] };
  function read() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function write(rows) { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) { /* storage full */ } }
  function token() { var a = new Uint8Array(20); crypto.getRandomValues(a); return 'demo-' + Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }

  var demo = Q.demo = {
    isDemoToken: function (t) { return typeof t === 'string' && t.indexOf('demo-') === 0; },
    saveShare: function (p) {
      var rows = read(), r = rows.find(function (x) { return x.workspace_id === p.workspace_id && x.kind === p.kind && x.doc_id === p.doc_id; });
      if (r) { r.snapshot = p.snapshot; r.revoked = false; }
      else { r = { token: token(), workspace_id: p.workspace_id, kind: p.kind, doc_id: p.doc_id, snapshot: p.snapshot, status: 'sent', response: null, view_count: 0, viewed_at: null, responded_at: null, revoked: false }; rows.push(r); }
      write(rows); return { token: r.token, status: r.status };
    },
    listShares: function (wsId) { return read().filter(function (x) { return x.workspace_id === wsId; }); },
    revokeShare: function (t) { var rows = read(); rows.forEach(function (x) { if (x.token === t) x.revoked = true; }); write(rows); return Promise.resolve(); },
    getShare: function (t) {
      var rows = read(), r = rows.find(function (x) { return x.token === t && !x.revoked; }); if (!r) return Promise.resolve(null);
      r.view_count = (r.view_count || 0) + 1; r.viewed_at = new Date().toISOString(); write(rows);
      return Promise.resolve({ snapshot: r.snapshot, kind: r.kind, status: r.status, response: r.response, responded_at: r.responded_at });
    },
    respondShare: function (t, action, note, name, extra) {
      var rows = read(), r = rows.find(function (x) { return x.token === t && !x.revoked; }); if (!r) return Promise.resolve({ ok: false, error: 'not_found' });
      if (ACTIONS[r.kind].indexOf(action) < 0) return Promise.resolve({ ok: false, error: 'bad_action' });
      if (r.kind === 'quote' && r.status === 'accepted' && action !== 'accepted') return Promise.resolve({ ok: false, error: 'already_final' });
      r.status = action; r.responded_at = new Date().toISOString(); r.response = { action: action, note: note || '', name: name || '', at: r.responded_at, extra: extra || {} };
      write(rows); return Promise.resolve({ ok: true, status: action });
    },
    seed: function () {
      var w = Q.store.ws(), d = Q.data(), t = Q.today(); if (!w) return false;
      var p = w.profile; if (!p.biz || p.biz === 'My business') p.biz = 'Demo Signs & Graphics'; p.gstin = p.gstin || '27ABCDE1234F1Z5'; p.upi = p.upi || 'demosigns@okhdfc'; p.ph = p.ph || '9800000000';
      function mk(no, client, back, rate, qty, pay, extra) {
        var date = Q.addDays(t, -back);
        return Object.assign({ id: Q.uid(), no: no, client: client, date: date, due: Q.addDays(date, 15), gst: true, tax: 18, disc: 0, items: [{ d: 'Acrylic LED sign board', w: 4, h: 2, r: rate, q: qty, u: 'sqft', custom: {} }, { d: 'Installation', w: 1, h: 1, r: 4500, q: 1, u: 'job', custom: {} }], pay: pay, terms: '1. Payment as per schedule.\n2. Warranty 1 year on LED.' }, extra || {});
      }
      function has(arr, no) { return arr.some(function (x) { return x.no === no; }); }
      [['Green Valley Hospital', '9820011122', '27AAACG1234A1Z2'], ['Sharma Electronics', '9811122233', ''], ['Urban Cafe', '9899900011', '']].forEach(function (c) { if (!d.clients.some(function (x) { return x.name === c[0]; })) d.clients.push({ id: Q.uid(), name: c[0], ph: c[1], gstin: c[2] }); });
      if (!d.vendors.some(function (x) { return x.name === 'Prime Acrylics'; })) d.vendors.push({ id: Q.uid(), name: 'Prime Acrylics', ph: '9877700011' });
      if (!has(d.invoices, 'INV-014')) d.invoices.push(mk('INV-014', 'Green Valley Hospital', 20, 650, 2, [{ n: 'Advance', amt: 8000, paid: true, paidOn: Q.addDays(t, -18) }, { n: 'Balance', auto: true, paid: false }], { tds: { sec: '194C', rate: 2 } }));
      if (!has(d.invoices, 'INV-015')) d.invoices.push(mk('INV-015', 'Sharma Electronics', 9, 480, 3, [{ n: 'Advance', amt: 15000, paid: true, paidOn: Q.addDays(t, -8) }, { n: 'Balance', auto: true, paid: false }]));
      if (!has(d.invoices, 'INV-016')) d.invoices.push(mk('INV-016', 'Urban Cafe', 3, 300, 1, [{ n: 'Full payment', auto: true, paid: true, paidOn: Q.addDays(t, -1) }]));
      if (!has(d.quotes, 'Q-021')) d.quotes.push(Object.assign(mk('Q-021', 'Urban Cafe', 2, 520, 2, []), { status: 'draft' }));
      if (!has(d.quotes, 'Q-022')) d.quotes.push(Object.assign(mk('Q-022', 'Sharma Electronics', 1, 700, 1, []), { status: 'draft' }));
      if (!has(d.purchases, 'PO-007')) d.purchases.push({ id: Q.uid(), no: 'PO-007', date: Q.addDays(t, -6), v: 'Prime Acrylics', cat: 'Materials', desc: 'Acrylic sheets', base: 38000, discPct: 0, taxPct: 18, amt: 44840, status: 'received', tds: { sec: '194C', rate: 1, done: false } });
      Q.store.touch(); return true;
    }
  };
  // a reply typed in the client tab arrives here through the shared browser storage
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY || !Q.store || !Q.store.S.user || !Q.store.S.user.guest) return;
    Q.store.refreshShares().then(function () { if (Q.refreshKeepSheet) Q.refreshKeepSheet(); });
  });
})();
