/* Quoin contacts: clients and vendors in one place. */
(function () {
  'use strict';
  const Q = window.Q, { h, n, inr } = Q, { $, $$, ic } = Q.ui, store = Q.store;
  let q = '';

  function stats(kind, c) {
    const D = Q.data(), biz = Q.biz(), name = (c.name || '').toLowerCase();
    if (kind === 'clients') {
      const inv = D.invoices.filter(i => !i.nc && (i.client || '').toLowerCase() === name), billed = inv.reduce((a, i) => a + Q.docTotals(i, biz).t, 0), due = inv.reduce((a, i) => a + Math.max(0, Q.docTotals(i, biz).t - Q.paidAmt(i, biz)), 0);
      return inv.length ? inr(billed) + ' billed' + (due > 0.5 ? ' · ' + inr(due) + ' due' : '') : 'No invoices yet';
    }
    const ps = D.purchases.filter(p => (p.v || '').toLowerCase() === name); return ps.length ? inr(ps.reduce((a, p) => a + n(p.amt), 0)) + ' bought · ' + ps.length + ' order' + (ps.length === 1 ? '' : 's') : 'No purchases yet';
  }

  function view(kind) {
    Q.setTitle('Clients & vendors'); const D = Q.data(), isC = kind === 'clients', L = D[kind], t = q.trim().toLowerCase();
    const res = L.map((c, i) => ({ c, i })).filter(({ c }) => !t || [c.name, c.gstin, c.ph, c.mail, c.cat, c.cp, c.addr].some(v => String(v || '').toLowerCase().includes(t))).sort((a, b) => (a.c.name || '').localeCompare(b.c.name || ''));
    $('#view').innerHTML = h`<div class="page-h"><div><h2>Clients &amp; vendors</h2><p>Save details once. They fill in automatically on every document.</p></div><button class="btn" data-edit id="cNew" type="button">${ic('plus')}Add ${isC ? 'client' : 'vendor'}</button></div>
      <div class="toolbar"><div class="chips" role="tablist" aria-label="Contact type"><button class="chip" role="tab" data-k="clients" aria-pressed="${isC}" type="button">Clients <em>${D.clients.length}</em></button><button class="chip" role="tab" data-k="vendors" aria-pressed="${!isC}" type="button">Vendors <em>${D.vendors.length}</em></button></div><div class="search"><span>${ic('search')}</span><input id="cq" type="search" placeholder="Search name, phone, GSTIN or email" value="${q}" aria-label="Search contacts" autocomplete="off"></div></div><div id="rows"></div>`.s;
    const rows = () => {
      const t2 = q.trim().toLowerCase(), r = L.map((c, i) => ({ c, i })).filter(({ c }) => !t2 || [c.name, c.gstin, c.ph, c.mail, c.cat, c.cp, c.addr].some(v => String(v || '').toLowerCase().includes(t2))).sort((a, b) => (a.c.name || '').localeCompare(b.c.name || ''));
      $('#rows').innerHTML = r.length ? h`<div class="list">${r.map(({ c, i }) => h`<div class="row grid-cols"><span class="lead"><span class="avatar" style="background:${isC ? 'var(--or)' : 'var(--tl)'}">${Q.ui.initials(c.name)[0]}</span><div><div class="t">${c.name} ${c.cat ? h`<span class="badge plain muted">${c.cat}</span>` : ''}</div><div class="s">${[c.cp, c.ph, c.mail].filter(Boolean).join(' · ') || 'No contact details'}</div><div class="s">${stats(kind, c)}</div></div></span><span style="display:flex;gap:6px">${c.ph ? h`<a class="btn sec sm icon" href="tel:${c.ph}" aria-label="Call ${c.name}">${ic('phone')}</a><a class="btn sec sm icon" target="_blank" rel="noopener" href="${Q.waLink(c.ph, '')}" aria-label="WhatsApp ${c.name}">${ic('chat')}</a>` : ''}<button class="btn sec sm icon" data-edit data-e="${i}" type="button" aria-label="Edit ${c.name}">${ic('edit')}</button></span></div>`)}</div>` .s : h`<div class="list"><div class="empty"><span class="ic-tile ${isC ? 'or' : 'tl'}">${ic('users')}</span><h3>${t2 ? 'No matches' : 'No ' + kind + ' yet'}</h3><p>${t2 ? 'Try a different name or number.' : isC ? 'Clients you quote and invoice will appear here. You can also add one while creating a quotation.' : 'Add the suppliers you buy from so you can send them purchase orders.'}</p></div></div>`.s;
      $$('[data-e]').forEach(b => b.onclick = () => sheet(kind, +b.dataset.e));
    };
    rows(); $('#cq').oninput = e => { q = e.target.value; rows(); };
    $$('[data-k]').forEach(b => b.onclick = () => { Q.nav('#/contacts/' + b.dataset.k); }); $('#cNew').onclick = () => sheet(kind, -1);
  }

  function sheet(kind, idx) {
    if (!Q.guardWrite(kind)) return; const isC = kind === 'clients', arr = Q.data()[kind], c = idx >= 0 ? arr[idx] : {};
    const s = Q.ui.sheet({
      title: (idx >= 0 ? 'Edit ' : 'Add ') + (isC ? 'client' : 'vendor'),
      body: h`<form id="cf" class="stack" novalidate autocomplete="off"><label class="field"><span>${isC ? 'Client' : 'Vendor'} name</span><input name="name" value="${c.name || ''}" required></label>
        <div class="grid2"><label class="field"><span>Phone</span><input name="ph" type="tel" inputmode="tel" value="${c.ph || ''}"></label><label class="field"><span>Email</span><input name="mail" type="email" inputmode="email" value="${c.mail || ''}"></label></div>
        <label class="field"><span>GSTIN ${isC ? '' : '(leave blank if not registered)'}</span><input name="gstin" value="${c.gstin || ''}" maxlength="15" style="text-transform:uppercase" placeholder="22AAAAA0000A1Z5"><span class="err" id="gerr" hidden></span></label>
        <label class="field"><span>Address</span><textarea name="addr" rows="2">${c.addr || ''}</textarea></label>
        <div class="grid2"><label class="field"><span>Contact person</span><input name="cp" value="${c.cp || ''}"></label><label class="field"><span>Category</span><input name="cat" list="cl" value="${c.cat || ''}" placeholder="${isC ? 'Real estate, Agency, Shop' : 'ACP, Printing, Mounting'}"><datalist id="cl">${[...new Set(arr.map(x => x.cat).filter(Boolean))].map(x => h`<option value="${x}">`)}</datalist></label></div>
        <small class="sub">GSTIN format is checked on this device. We do not look up or invent business details.</small><div class="alert bad" id="cerr" role="alert" hidden></div></form>`,
      footer: h`${idx >= 0 ? h`<button class="btn danger" type="button" id="cDel" style="margin-right:auto">${ic('trash')}Delete</button>` : ''}<button class="btn sec" type="button" data-close>Cancel</button><button class="btn" type="button" id="cSave">${ic('check')}Save</button>`
    });
    const f = $('#cf', s.el);
    $('#cSave', s.el).onclick = () => {
      const e = f.elements, err = (id, m) => { const x = $('#' + id, s.el); x.textContent = m; x.hidden = !m; };
      err('cerr', ''); err('gerr', ''); const name = e.name.value.trim(), gstin = e.gstin.value.trim().toUpperCase();
      if (!name) return err('cerr', 'Enter a name.'); if (gstin && !Q.validGSTIN(gstin)) return err('gerr', 'This is not a valid 15-character GSTIN.'); if (e.mail.value && !Q.validEmail(e.mail.value)) return err('cerr', 'This email address does not look right.');
      if (arr.some((x, i) => i !== idx && (x.name || '').toLowerCase() === name.toLowerCase())) return err('cerr', 'You already have someone with this name.');
      const rec = { ...c, id: c.id || Q.uid(), name, gstin, ph: e.ph.value.trim(), mail: e.mail.value.trim(), addr: e.addr.value.trim(), cp: e.cp.value.trim(), cat: e.cat.value.trim() };
      if (idx >= 0) arr[idx] = rec; else arr.push(rec); store.touch(); Q.ui.closeSheet(); Q.ui.toast((isC ? 'Client' : 'Vendor') + ' saved.'); view(kind);
      if (location.hash.endsWith('/new')) location.hash = '#/contacts/' + kind;
    };
    const del = $('#cDel', s.el); if (del) del.onclick = () => { const gone = arr[idx]; arr.splice(idx, 1); store.touch(); Q.ui.closeSheet(); view(kind); Q.ui.toast(gone.name + ' deleted.', { action: { label: 'Undo', fn: () => { arr.splice(Math.min(idx, arr.length), 0, gone); store.touch(); Q.refresh(); } } }); };
  }

  Q.views.contacts = rest => {
    const a = rest[0]; if (a === 'new') { view('clients'); return sheet('clients', -1); }
    view(a === 'vendors' ? 'vendors' : 'clients');
  };
})();
