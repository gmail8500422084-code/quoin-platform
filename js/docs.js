/* Quoin documents: quotations & invoices (list, detail, sharing, editor). */
(function () {
  'use strict';
  const Q = window.Q, Cloud = window.Cloud, { h, raw, n, inr } = Q, { $, $$, ic } = Q.ui, store = Q.store;
  Q.views = Q.views || {};
  const META = {
    quote: { one: 'Quotation', many: 'Quotations', path: 'quotes', icon: 'quote', tone: 'or', prefix: 'quotePrefix', def: 'Q-' },
    invoice: { one: 'Invoice', many: 'Invoices', path: 'invoices', icon: 'invoice', tone: 'tl', prefix: 'invoicePrefix', def: 'INV-' }
  };
  Q.META = META;
  const AREA = { quote: 'quotes', invoice: 'invoices', purchase: 'purchases' };
  Q.AREA = AREA;
  const list = kind => Q.data()[META[kind].path];
  const find = (kind, id) => list(kind).find(x => x.id === id);
  const T = (d) => Q.docTotals(d, Q.biz());
  const nowIso = () => new Date().toISOString();
  const shareUrl = token => location.origin + location.pathname.replace(/[^/]*$/, '') + 'share.html?t=' + token;
  Q.shareUrl = shareUrl;
  const contactOf = d => { const D = Q.data(); const all = [...D.clients, ...D.vendors]; const c = all.find(x => (x.name || '').toLowerCase() === (d.client || '').toLowerCase()); return { ph: d.contactPh || (c && c.ph) || '', mail: d.contactEmail || (c && c.mail) || '' }; };
  Q.contactOf = contactOf;

  /* ================= LIST ================= */
  const F = { quote: { q: '', chip: 'all', n: 20 }, invoice: { q: '', chip: 'all', n: 20 } };
  const CHIPS = { quote: [['all', 'All'], ['draft', 'Draft'], ['sent', 'Sent'], ['accepted', 'Accepted'], ['changes', 'Changes asked'], ['declined', 'Declined']], invoice: [['all', 'All'], ['open', 'To collect'], ['overdue', 'Overdue'], ['paid', 'Paid']] };

  function listView(kind) {
    const M = META[kind], f = F[kind], biz = Q.biz(); Q.setTitle(M.many);
    const all = list(kind).slice().reverse();
    const st = d => Q.docStatus(kind, d, biz).key;
    const counts = {}; all.forEach(d => { const k = st(d); counts[k] = (counts[k] || 0) + 1; counts.all = (counts.all || 0) + 1; if (k !== 'paid') counts.open = (counts.open || 0) + 1; });
    const openVal = kind === 'quote' ? all.filter(d => ['sent', 'changes'].includes(st(d))).reduce((a, d) => a + T(d).t, 0) : all.filter(d => !d.nc && st(d) !== 'paid').reduce((a, d) => a + T(d).t - Q.paidAmt(d, biz), 0);
    $('#view').innerHTML = h`<div class="page-h"><div><h2>${M.many}</h2><p>${all.length ? (kind === 'quote' ? inr(openVal) + ' waiting for a decision' : inr(openVal) + ' still to collect') : 'Nothing here yet'}</p></div><a class="btn" data-edit href="#/${M.path}/new">${ic('plus')}New ${M.one.toLowerCase()}</a></div>
      ${all.length ? h`<div class="toolbar"><div class="search"><span>${ic('search')}</span><input id="lq" type="search" placeholder="Search by number, client or amount" value="${f.q}" aria-label="Search ${M.many}" autocomplete="off"></div></div>
      <div class="chips" role="group" aria-label="Filter by status" style="margin-bottom:14px">${CHIPS[kind].map(c => h`<button class="chip" type="button" data-chip="${c[0]}" aria-pressed="${f.chip === c[0]}">${c[1]} <em>${counts[c[0]] || 0}</em></button>`)}</div><div id="rows"></div>` : h`<div class="list"><div class="empty"><span class="ic-tile ${M.tone}">${ic(M.icon)}</span><h3>Create your first ${M.one.toLowerCase()}</h3><p>${kind === 'quote' ? 'Price a job in a minute, then send your client one link to view and accept it.' : 'Bill a client, track part payments and send a friendly reminder on WhatsApp.'}</p><a class="btn" data-edit href="#/${M.path}/new">${ic('plus')}New ${M.one.toLowerCase()}</a></div></div>`}`.s;
    if (!all.length) return;
    const rows = () => {
      const t = f.q.trim().toLowerCase();
      const res = all.filter(d => (f.chip === 'all' || (f.chip === 'open' ? st(d) !== 'paid' : st(d) === f.chip)) && (!t || [d.no, d.client, String(T(d).t)].join(' ').toLowerCase().includes(t)));
      const shown = res.slice(0, f.n);
      $('#rows').innerHTML = res.length ? h`<div class="list">${shown.map(d => {
        const s = Q.docStatus(kind, d, biz), tot = T(d).t, bal = tot - Q.paidAmt(d, biz);
        const sub = kind === 'invoice' && s.key !== 'paid' && d.due ? (s.key === 'overdue' ? Q.daysBetween(d.due, Q.today()) + ' days overdue' : 'Due ' + Q.fmtDate(d.due)) : Q.fmtDate(d.date);
        return h`<a class="row" href="#/${M.path}/${d.id}"><span class="lead"><span class="ic-tile ${M.tone}">${ic(M.icon)}</span><div><div class="t">${d.no || 'No number'} <span class="badge ${s.tone}">${s.label}</span>${d.nc ? h`<span class="badge muted plain">Copy, not counted</span>` : ''}${d.share && !d.share.revoked && d.share.views ? h`<span class="badge plain info" title="Opened by your client">${ic('eye')} ${d.share.views}</span>` : ''}</div><div class="s">${d.client || 'No client'} · ${sub}</div></div></span><div class="amt num">${inr(tot)}${kind === 'invoice' && bal > 0.5 && bal < tot - 0.5 ? h`<small>${inr(bal)} due</small>` : ''}</div></a>`;
      })}</div>${res.length > shown.length ? h`<div class="pager"><span>Showing ${shown.length} of ${res.length}</span><button class="btn sec" id="more" type="button">Show more</button></div>` : ''}` .s : h`<div class="list"><div class="empty"><p>No ${M.many.toLowerCase()} match.</p></div></div>`.s;
      const m = $('#more'); if (m) m.onclick = () => { f.n += 20; rows(); };
    };
    rows();
    $('#lq').oninput = e => { f.q = e.target.value; f.n = 20; rows(); };
    $$('[data-chip]').forEach(b => b.onclick = () => { f.chip = b.dataset.chip; f.n = 20; listView(kind); });
  }

  /* ================= SHARE ================= */
  function shareMessage(kind, d, url) {
    const biz = Q.biz().biz || 'us', total = inr(kind === 'purchase' ? d.amt : T(d).t), to = kind === 'purchase' ? d.v : d.client, who = to ? 'Hello ' + to + ',' : 'Hello,';
    if (kind === 'quote') return `${who}\nHere is our quotation ${d.no} for ${total} from ${biz}.\nYou can view and accept it here:\n${url}`;
    if (kind === 'invoice') return `${who}\nHere is invoice ${d.no} for ${total} from ${biz}.\nView and pay here:\n${url}`;
    return `${who}\nPlease find purchase order ${d.no || ''} for ${total} from ${biz}.\nPlease confirm it here:\n${url}`;
  }
  async function ensureShare(kind, d, refresh) {
    const w = store.ws();
    const guest = !!store.S.user.guest;
    if (!guest) { if (!Cloud.ready) throw new Error('Sharing needs the cloud connection. Check js/config.js.'); await store.flush(); if (!w.cloud) throw new Error('Connect to the internet once so we can create a secure link.'); }
    const list = kind === 'quote' ? w.data.quotes : kind === 'invoice' ? w.data.invoices : w.data.purchases, live = list.find(x => x.id === d.id) || d;
    const snap = Q.shareSnapshot(kind, live, Q.biz());
    const rc = kind === 'purchase' ? (Q.data().vendors.find(v => (v.name || '').toLowerCase() === (live.v || '').toLowerCase()) || {}) : contactOf(live);
    const to = String(live.shareTo !== undefined ? live.shareTo : (rc.mail || '')).trim().toLowerCase();
    const r = guest ? Q.demo.saveShare({ workspace_id: w.id, kind, doc_id: live.id, snapshot: snap }) : await Cloud.saveShare({ workspace_id: w.id, kind, doc_id: live.id, snapshot: snap, recipient_email: Q.validEmail(to) ? to : '' });
    live.share = { ...(live.share || {}), token: r.token, revoked: false, status: r.status };
    live.sentAt = live.sentAt || nowIso(); if (kind === 'quote' && (!live.status || live.status === 'draft')) live.status = 'sent';
    if (kind === 'purchase' && (!live.status || live.status === 'received') && !refresh) live.status = live.status || 'ordered';
    store.touch(); return live.share.token;
  }
  async function shareSheet(kind, d) {
    if (!Q.guardWrite(AREA[kind])) return;
    let token;
    try { token = await ensureShare(kind, d); } catch (e) { return Q.ui.toast(e.message, { tone: 'bad', ms: 6000 }); }
    const url = shareUrl(token), msg = shareMessage(kind, d, url), c = kind === 'purchase' ? Q.data().vendors.find(v => v.name === d.v) || {} : contactOf(d);
    const phone = c.ph || '', mail = c.mail || '', subj = encodeURIComponent((kind === 'quote' ? 'Quotation ' : kind === 'invoice' ? 'Invoice ' : 'Purchase order ') + (d.no || '') + ' from ' + (Q.biz().biz || ''));
    const doWhat = { quote: 'view the quotation, then accept it, decline it or ask for changes', invoice: 'view the invoice, download a PDF and tell you when they have paid', purchase: 'view the order and confirm they can supply it' }[kind];
    const s = Q.ui.sheet({
      title: 'Send ' + (kind === 'quote' ? 'quotation' : kind === 'invoice' ? 'invoice' : 'purchase order'),
      body: h`<div class="stack">
        ${store.S.user.guest ? h`<div class="alert info">${ic('eye')}<span><b>Trial link.</b> It works only on this device. Open it in a new tab to see what your ${kind === 'purchase' ? 'vendor' : 'client'} sees, and reply as them. Real links need an account.</span></div>` : ''}<div class="alert ok">${ic('link')}<span>Your ${kind === 'purchase' ? 'vendor' : 'client'} opens one link and can ${doWhat}. No account or app needed.</span></div>
        <label class="field"><span>Link</span><div style="display:flex;gap:8px"><input id="shUrl" readonly value="${url}" style="flex:1" aria-label="Share link"><button class="btn" id="shCopy" type="button">${ic('copy')}Copy link</button></div></label>
        <div class="grid2"><a class="btn sec" id="shWa" target="_blank" rel="noopener" href="${Q.waLink(phone, msg)}">${ic('chat')}WhatsApp</a><a class="btn sec" id="shMail" target="_blank" rel="noopener" href="${Q.gmailLink(mail, decodeURIComponent(subj), msg)}">${ic('mail')}Gmail</a></div><p class="sub" style="margin:6px 0 0"><a id="shMail2" href="mailto:${encodeURIComponent(mail)}?subject=${subj}&body=${encodeURIComponent(msg)}">Use another mail app instead</a></p>
        ${store.S.user.guest ? '' : h`<label class="field"><span>${kind === 'purchase' ? 'Vendor' : 'Client'} e-mail (optional)</span><input id="shTo" type="email" inputmode="email" autocomplete="off" value="${d.shareTo !== undefined ? d.shareTo : (mail || '')}" placeholder="name@company.com"><small>With this, they can also sign in at the Quoin portal and see every document you have sent them in one place. The link works without it.</small></label>`}
        <label class="field"><span>Message</span><textarea id="shMsg" rows="4">${msg}</textarea><small>Copy this text if you send it from another app.</small></label><button class="btn sec" id="shCopyMsg" type="button">${ic('copy')}Copy message</button>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sec sm" id="shRefresh" type="button">${ic('refresh')}Update link with my latest changes</button><button class="btn danger sm" id="shStop" type="button">Stop sharing</button></div>
        <p class="sub">${d.share && d.share.views ? 'Opened ' + d.share.views + ' time' + (d.share.views === 1 ? '' : 's') + '. ' : 'Not opened yet. '}You will see their reply here and in Notifications.</p></div>`
    });
    const shTo = $('#shTo', s.el); if (shTo) shTo.onchange = async () => { const v = shTo.value.trim().toLowerCase(); if (v && !Q.validEmail(v)) return Q.ui.toast('That e-mail address does not look right.', { tone: 'bad' }); d.shareTo = v; store.touch(); try { await Cloud.setShareRecipient(token, v); Q.ui.toast(v ? 'Saved. They can now see this in the portal.' : 'Removed. Only the link works now.'); } catch (e) { Q.ui.toast(e.message, { tone: 'bad' }); } };
    $('#shCopy', s.el).onclick = async () => { Q.ui.toast((await Q.ui.copy($('#shUrl', s.el).value)) ? 'Link copied.' : 'Copy failed. Select the link and copy it.'); };
    $('#shCopyMsg', s.el).onclick = async () => { Q.ui.toast((await Q.ui.copy($('#shMsg', s.el).value)) ? 'Message and link copied.' : 'Copy failed. Select the text and copy it.'); };
    $('#shRefresh', s.el).onclick = async () => { try { await ensureShare(kind, d, true); Q.ui.toast('Link updated. They will see your latest version.'); } catch (e) { Q.ui.toast(e.message, { tone: 'bad' }); } };
    $('#shStop', s.el).onclick = async () => {
      if (!await Q.ui.confirm({ title: 'Stop sharing?', body: 'The link will stop working straight away. You can share again later.', ok: 'Stop sharing', danger: true })) return;
      try { await (store.S.user.guest ? Q.demo : Cloud).revokeShare(token); if (d.share) d.share.revoked = true; store.touch(); Q.ui.closeSheet(); Q.ui.toast('Sharing stopped.'); Q.refresh(); } catch (e) { Q.ui.toast(e.message, { tone: 'bad' }); }
    };
    $('#shWa', s.el).addEventListener('click', () => { $('#shWa', s.el).href = Q.waLink(phone, $('#shMsg', s.el).value); });
    Q.refreshKeepSheet();
  }
  Q.shareSheet = shareSheet;

  /* ================= DETAIL ================= */
  function detail(kind, d) {
    const M = META[kind], biz = Q.biz(), s = Q.docStatus(kind, d, biz), t = T(d), paid = Q.paidAmt(d, biz), bal = Math.max(0, t.t - paid), edit = Q.can(M.path);
    Q.setTitle(M.many, d.no || M.one);
    const sh = d.share && !d.share.revoked ? d.share : null, resp = sh && sh.response;
    const respText = resp ? ({ accepted: 'Accepted', declined: 'Declined', changes: 'Asked for changes', payment_reported: 'Says they have paid' }[resp.action] || 'Replied') : '';
    const payList = Q.payments(d, biz);
    const timeline = [['Created', d.created || d.date, true], d.sentAt && ['Sent', d.sentAt, true], sh && sh.viewedAt && ['Opened by ' + (kind === 'purchase' ? 'vendor' : 'client'), sh.viewedAt, true], resp && [respText + (resp.name ? ' · ' + resp.name : ''), resp.at, true]].filter(Boolean);
    $('#view').innerHTML = h`<a class="backlink" href="#/${M.path}">${ic('back')}${M.many}</a>
      <div class="page-h"><div><h2>${d.no} <span class="badge ${s.tone}">${s.label}</span></h2><p>${d.client || 'No client'} · ${inr(t.t)}${d.rev ? ' · Revision ' + d.rev : ''}</p></div></div>
      <div class="actions"><button class="btn ok" id="aShare" type="button" data-edit>${ic('share')}Send to ${d.client ? 'client' : 'client'}</button><button class="btn sec" id="aPrint" type="button">${ic('print')}Print / PDF</button>${edit ? h`<a class="btn sec" href="#/${M.path}/${d.id}/edit">${ic('edit')}Edit</a>` : ''}${edit && kind === 'quote' && Q.can('invoices') ? h`<button class="btn sec" id="aConv" type="button">${ic('invoice')}Make invoice</button>` : ''}${edit ? h`<button class="btn sec icon" id="aMore" type="button" aria-label="More actions">${ic('more')}</button>` : ''}</div>
      <div class="docpage"><div>${Q.paperDoc(kind, d, biz)}</div><div class="aside">
        ${kind === 'quote' ? h`<div class="card"><h3>Status</h3><p class="sub">Updates automatically when your client replies.</p><label class="field" style="margin-top:10px"><span class="sr">Status</span><select id="stSel" ${edit ? '' : 'disabled'}>${[['draft', 'Draft'], ['sent', 'Sent'], ['accepted', 'Accepted'], ['changes', 'Changes requested'], ['declined', 'Declined']].map(o => h`<option value="${o[0]}" ${s.key === o[0] ? 'selected' : ''}>${o[1]}</option>`)}</select></label>${d.invoiced ? h`<p class="sub" style="margin-top:10px">Invoiced as <a href="#/invoices/${d.invoicedId || ''}">${d.invoiced}</a></p>` : ''}</div>` : h`<div class="card"><h3>Payments</h3><div class="paybar" role="img" aria-label="${Math.round(t.t ? paid / t.t * 100 : 0)}% paid"><i style="width:${t.t ? Math.min(100, paid / t.t * 100) : 0}%"></i></div><div class="sub"><b class="num">${inr(paid)}</b> received · <b class="num">${inr(bal)}</b> to collect${d.due && s.key !== 'paid' ? ' · due ' + Q.fmtDate(d.due) : ''}</div>${d.payReported ? h`<div class="alert info" style="margin-top:10px">${ic('check')}<span>Client says: ${d.payReported}</span></div>` : ''}<div style="margin-top:6px">${payList.map((p, i) => h`<div class="milestone"><label class="check"><input type="checkbox" data-pay="${i}" ${p.paid ? 'checked' : ''} ${edit ? '' : 'disabled'}><span>${p.n}${p.paidOn && p.paid ? h`<small class="sub"> · ${Q.fmtDate(p.paidOn)}${p.mode ? ' · ' + p.mode : ''}${p.ref ? ' · ' + p.ref : ''}</small>` : ''}</span></label><b class="num">${inr(p.amt)}</b></div>`)}</div>${bal > 0.5 && edit ? h`<button class="btn block" id="aRec" type="button" style="margin-top:10px">${ic('check')}Record a payment</button>` : ''}${bal > 0.5 && edit ? h`<button class="btn sec block" id="aRemind" type="button" style="margin-top:10px">${ic('chat')}Send payment reminder</button>` : ''}</div>`}
        <div class="card"><h3>${kind === 'invoice' ? 'Client link' : 'Client link'}</h3>${sh ? h`<p class="sub">Link is live${sh.views ? ' · opened ' + sh.views + (sh.views === 1 ? ' time' : ' times') : ' · not opened yet'}.</p>${resp ? h`<div class="alert ${resp.action === 'accepted' ? 'ok' : 'warn'}" style="margin-top:10px"><span><b>${respText}</b>${resp.note ? '<br>“' + resp.note + '”' : ''}</span></div>` : ''}<button class="btn sec block" id="aShare2" type="button" style="margin-top:10px">${ic('share')}Open sharing options</button>` : h`<p class="sub">Send one link. Your client can view${kind === 'quote' ? ' and accept' : kind === 'invoice' ? ', download and pay' : ''} without an account.</p>`}
          <div class="timeline">${timeline.map(x => h`<div class="on"><i></i><div>${x[0]}<small>${Q.fmtDate(String(x[1]).slice(0, 10))}</small></div></div>`)}</div></div></div></div>`.s;
    $('#aPrint').onclick = () => Q.ui.printHtml(Q.paperDoc(kind, d, biz), (d.no || M.one) + ' ' + (d.client || ''));
    $('#aShare').onclick = () => shareSheet(kind, d); const a2 = $('#aShare2'); if (a2) a2.onclick = () => shareSheet(kind, d);
    const st = $('#stSel'); if (st) st.onchange = () => { d.status = st.value; store.touch(); Q.ui.toast('Marked as ' + st.options[st.selectedIndex].text.toLowerCase() + '.'); detail(kind, d); };
    $$('[data-pay]').forEach(c => c.onchange = () => { if (!Q.guardWrite(M.path)) { c.checked = !c.checked; return; } { const pp = d.pay[+c.dataset.pay]; pp.paid = c.checked; if (c.checked) pp.paidOn = Q.today(); else delete pp.paidOn; } store.touch(); detail(kind, d); });
    const cv = $('#aConv'); if (cv) cv.onclick = () => convert(d);
    const rc = $('#aRec'); if (rc) rc.onclick = () => {
      if (!Q.guardWrite(M.path)) return;
      const sh2 = Q.ui.sheet({ title: 'Record a payment', body: h`<form id="rf" class="stack" novalidate>
        <label class="field"><span>Amount received (₹)</span><input name="amt" inputmode="decimal" value="${Q.round2(bal)}" required></label>
        <div class="grid2"><label class="field"><span>Date</span><input name="on" type="date" value="${Q.today()}"></label>
        <label class="field"><span>Paid by</span><select name="mode"><option>UPI</option><option>Bank transfer</option><option>Cash</option><option>Cheque</option><option>Card</option><option>Other</option></select></label></div>
        <label class="field"><span>Reference (optional)</span><input name="ref" placeholder="UPI ref, cheque no, note"></label></form>`, footer: h`<button class="btn" id="rfOk" type="button">${ic('check')}Save payment</button>` });
      const go = () => { const f = $('#rf', sh2.el).elements, amt = Q.round2(n(f.amt.value)); if (!(amt > 0)) return Q.ui.toast('Enter the amount received.'); if (amt > bal + 0.5) return Q.ui.toast('That is more than the balance of ' + inr(bal) + '.');
        const rec = { n: 'Payment', amt, paid: true, paidOn: f.on.value || Q.today(), mode: f.mode.value, ref: f.ref.value.trim() }; if (!d.pay) d.pay = [];
        const at = d.pay.findIndex(x => x.auto && !x.paid); if (at >= 0) d.pay.splice(at, 0, rec); else d.pay.push(rec);
        store.touch(); sh2.close(); Q.ui.toast('Payment of ' + inr(amt) + ' recorded.'); detail(kind, d); };
      $('#rfOk', sh2.el).onclick = go; $('#rf', sh2.el).onsubmit = e => { e.preventDefault(); go(); };
    };
    const rm = $('#aRemind'); if (rm) rm.onclick = () => {
      const url = sh ? shareUrl(sh.token) : '', c = contactOf(d), late = d.due && d.due < Q.today();
      const msg = `Hello ${d.client || ''},\nA gentle reminder about invoice ${d.no} from ${Q.biz().biz || 'us'}: ${inr(bal)} ${late ? 'was due on ' + Q.fmtDate(d.due) : 'is pending'}.${url ? '\nView and pay here: ' + url : ''}\nThank you!`;
      const subj = 'Payment reminder: invoice ' + d.no + ' from ' + (Q.biz().biz || 'us'), mail = c.mail || c.em || d.contactEm || '';
      const sr = Q.ui.sheet({ title: 'Send payment reminder', body: h`<div class="menu"><a class="btn sec block" id="rMail" target="_blank" rel="noopener" href="${Q.gmailLink(mail, subj, msg)}">${ic('mail')}Gmail${mail ? '' : ' (type the address there)'}</a><a class="btn sec block" id="rMail2" href="mailto:${mail}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(msg)}">${ic('mail')}Other mail app</a><a class="btn sec block" id="rWa" target="_blank" rel="noopener" href="${Q.waLink(c.ph, msg)}">${ic('chat')}WhatsApp</a><button class="btn sec block" id="rCp" type="button">${ic('copy')}Copy message</button></div>` });
      $('#rMail', sr.el).onclick = $('#rWa', sr.el).onclick = () => setTimeout(Q.ui.closeSheet, 200);
      $('#rCp', sr.el).onclick = async () => { await Q.ui.copy(msg); Q.ui.closeSheet(); Q.ui.toast('Message copied.'); };
    };
    const more = $('#aMore'); if (more) more.onclick = () => {
      const sh2 = Q.ui.sheet({ title: d.no, body: h`<div class="menu"><button type="button" id="mDup">${ic('copy')}<span>Duplicate<small>Start a new ${M.one.toLowerCase()} from this one</small></span></button>${kind === 'quote' ? '' : h`<button type="button" id="mConv0" hidden></button>`}<button type="button" id="mDel">${ic('trash')}<span>Delete<small>You can undo straight after</small></span></button></div>` });
      $('#mDup', sh2.el).onclick = () => { Q.ui.closeSheet(); duplicate(kind, d); };
      $('#mDel', sh2.el).onclick = () => { Q.ui.closeSheet(); remove(kind, d); };
    };
  }
  function duplicate(kind, d) {
    const M = META[kind], c = Q.clone(d); c.id = Q.uid(); c.no = Q.nextNumber(Q.biz()[M.prefix] || M.def, list(kind)); c.date = Q.today(); c.due = Q.addDays(c.date, 15); c.rev = 0; c.created = nowIso(); delete c.share; delete c.sentAt; delete c.nc; delete c.invoiced; delete c.invoicedId; delete c.payReported;
    if (kind === 'quote') c.status = 'draft'; (c.pay || []).forEach(p => p.paid = false);
    list(kind).push(c); store.touch(); Q.ui.toast(M.one + ' ' + c.no + ' created.'); Q.nav('#/' + M.path + '/' + c.id);
  }
  function convert(q) {
    const inv = Q.clone(q); inv.id = Q.uid(); inv.no = Q.nextNumber(Q.biz().invoicePrefix || 'INV-', Q.data().invoices); inv.date = Q.today(); inv.due = Q.addDays(inv.date, 15); inv.rev = 0; inv.created = nowIso(); inv.fromQuote = q.no;
    ['share', 'sentAt', 'status', 'nc', 'invoiced', 'invoicedId', 'payReported'].forEach(k => delete inv[k]); (inv.pay || []).forEach(p => p.paid = false); if (!inv.pay || !inv.pay.length) inv.pay = [{ n: 'Advance', amt: Q.round2(Q.docTotals(inv, Q.biz()).t / 2), paid: false }, { n: 'Balance', auto: true, paid: false }]; (inv.pay || []).forEach(p => { delete p.paidOn; }); if (inv.pay.length === 2 && inv.pay[0].amt === 0 && inv.pay[1].auto) inv.pay[0].amt = Q.round2(Q.docTotals(inv, Q.biz()).t / 2);
    Q.data().invoices.push(inv); q.invoiced = inv.no; q.invoicedId = inv.id; if (!q.status || q.status === 'draft' || q.status === 'sent') q.status = 'accepted';
    store.touch(); Q.ui.toast('Invoice ' + inv.no + ' created from ' + q.no + '.'); Q.nav('#/invoices/' + inv.id);
  }
  function remove(kind, d) {
    const M = META[kind], arr = list(kind), i = arr.findIndex(x => x.id === d.id); if (i < 0) return;
    arr.splice(i, 1); store.touch(); if (d.share && d.share.token && Cloud.ready) Cloud.revokeShare(d.share.token).catch(() => { });
    Q.nav('#/' + M.path);
    Q.ui.toast(d.no + ' deleted.', { action: { label: 'Undo', fn: () => { arr.splice(Math.min(i, arr.length), 0, d); store.touch(); Q.refresh(); Q.ui.toast('Restored ' + d.no + '.'); } } });
  }
  Q.docActions = { duplicate, remove, convert };

  /* ================= EDITOR ================= */
  function blankItem() { return { d: '', w: 1, h: 1, r: 0, q: 1, u: 'sqft', custom: {} }; }
  function blank(kind) {
    const M = META[kind], biz = Q.biz(), today = Q.today();
    return { id: Q.uid(), items: [blankItem()], tax: biz.taxDefault ?? 18, gst: true, disc: 0, terms: biz.terms || store.TERMS, date: today, due: Q.addDays(today, 15), client: '', no: Q.nextNumber(biz[M.prefix] || M.def, list(kind)), rev: 0, created: nowIso(), pay: [{ n: 'Advance', amt: 0, paid: false }, { n: 'Balance', auto: true, paid: false }], ...(kind === 'quote' ? { status: 'draft' } : {}) };
  }
  function editView(kind, existing, preset) {
    const M = META[kind], biz = Q.biz(), D = Q.data(), isNew = !existing;
    if (!Q.can(M.path)) { Q.guardWrite(M.path); return Q.nav('#/' + M.path); }
    const d = existing ? Q.clone(existing) : Object.assign(blank(kind), Q.prefill && Q.prefill.kind === kind ? Q.prefill.doc : {});
    Q.prefill = null; Q.state.editing = true; document.body.classList.add('editing');
    Q.setTitle(M.many, isNew ? 'New ' + M.one.toLowerCase() : 'Edit ' + d.no);
    const cfs = Array.isArray(biz.customFields) ? biz.customFields : [], formula = !!biz.amountFormula, cat = D.catalog;
    const dirty = () => Q.guard.set(true);
    const fld = (label, f, val, extra) => h`<label class="field"><span>${label}</span><input inputmode="decimal" data-f="${f}" value="${val ?? ''}" ${raw(extra || '')}></label>`;
    const itemHtml = (i, k) => {
      const sq = i.u === 'sqft' || formula;
      return h`<div class="item" data-n="${k}"><span class="idx">Item ${k + 1}</span>
        <div class="head"><label class="field"><span class="sr">Description</span><input data-f="d" list="catList" placeholder="What are you pricing? e.g. ACP sign board" value="${i.d}" autocomplete="off"></label><button class="btn ghost icon sm" type="button" data-act="rm" aria-label="Remove item ${k + 1}" ${d.items.length < 2 ? 'hidden' : ''}>${ic('trash')}</button></div>
        <div class="nums">
          ${formula ? '' : h`<label class="field"><span>Priced by</span><select data-f="u"><option value="sqft" ${i.u === 'sqft' ? 'selected' : ''}>Square foot</option><option value="piece" ${i.u === 'piece' ? 'selected' : ''}>Piece</option></select></label>`}
          ${sq ? [fld('Width (ft)', 'w', i.w), fld('Height (ft)', 'h', i.h)] : ''}
          ${fld(formula ? 'Rate' : i.u === 'sqft' ? 'Rate per sqft (₹)' : 'Rate per piece (₹)', 'r', i.r)}${fld(biz.colQty || 'Quantity', 'q', i.q)}<label class="field"><span>HSN / SAC code</span><input data-f="hsn" inputmode="numeric" maxlength="8" value="${i.hsn || ''}" placeholder="optional"></label>
          ${cfs.map(f => h`<label class="field"><span>${f.label}</span><input data-c="${f.key}" ${f.type === 'date' ? 'type="date"' : f.type === 'text' ? 'type="text"' : 'inputmode="decimal"'} value="${(i.custom || {})[f.key] ?? ''}"></label>`)}
        </div>
        <div class="amountline"><button class="btn ghost sm" type="button" data-act="cat">${ic('star')}Save to catalog</button><span>Amount <b class="num" data-amt>${inr(Q.itemAmount(i, biz))}</b></span></div></div>`;
    };
    $('#view').innerHTML = h`<a class="backlink" href="#/${isNew ? M.path : M.path + '/' + d.id}">${ic('back')}${isNew ? M.many : d.no}</a>
      <div class="page-h"><div><h2>${isNew ? 'New ' + M.one.toLowerCase() : 'Edit ' + d.no}</h2><p>${d.rev || (existing && (existing.sentAt || existing.share)) ? 'This one has been sent, so saving creates a new revision.' : 'Fill in the details. The preview updates as you type.'}</p></div></div>
      <div class="editor"><form class="formcol" id="edForm" novalidate autocomplete="off">
        <section class="card sect"><h3>${ic('users')}Who is it for?</h3>
          <div class="combo field"><label for="client"><span>Client name</span></label><input id="client" name="client" placeholder="Search saved clients or type a new name" value="${d.client}" role="combobox" aria-expanded="false" aria-controls="cres" autocomplete="off"><div class="results" id="cres" role="listbox" hidden></div><span class="err" id="clientErr" hidden></span></div>
          <div class="picked" id="picked" hidden></div></section>
        <section class="card sect"><h3>${ic('file')}Details</h3>
          <div class="grid2 keep"><label class="field"><span>${M.one} number</span><input name="no" value="${d.no}" required><span class="err" id="noErr" hidden></span></label><label class="field"><span>Date</span><input name="date" type="date" value="${d.date}" required></label></div>
          <div class="grid2 keep"><label class="field"><span>${kind === 'quote' ? 'Valid until' : 'Payment due by'}</span><input name="due" type="date" value="${d.due || ''}"></label><label class="field"><span>Discount %</span><input name="disc" inputmode="decimal" value="${d.disc || 0}"></label></div>
          <div class="grid2 keep"><label class="field"><span>Tax</span><select name="gst"><option value="1" ${d.gst ? 'selected' : ''}>GST</option><option value="0" ${d.gst ? '' : 'selected'}>No GST</option></select></label><label class="field"><span>GST rate %</span><input name="tax" inputmode="decimal" value="${d.tax}"></label></div>
          <label class="field"><span>Place of supply</span><select name="pos"><option value="">Same as client's GSTIN (or same state)</option>${Object.entries(Q.STATES).map(([c, nm]) => h`<option value="${c}" ${d.pos === c ? 'selected' : ''}>${c} - ${nm}</option>`)}</select><small class="sub">Decides CGST + SGST (same state) or IGST (other state).</small></label></section>
        <section class="card sect"><h3>${ic('box')}Items</h3><datalist id="catList">${cat.map(c => h`<option value="${c.d}">`)}</datalist><div id="items" class="stack" style="gap:20px"></div><span class="err" id="itemsErr" hidden></span><button class="btn sec" type="button" id="addItem">${ic('plus')}Add another item</button><div class="totals" id="totals" aria-live="polite"></div></section>
        ${kind === 'invoice' ? h`<section class="card sect"><h3>${ic('clock')}Payment schedule</h3><p class="sub">Split the bill into parts, in rupees (₹). The balance fills in by itself. Tick each part as it is paid.</p><div id="pays"></div><button class="btn sec" type="button" id="addPay">${ic('plus')}Add a payment</button></section>
        <section class="card sect"><h3>${ic('shield')}TDS (optional)</h3><p class="sub">If your client deducts TDS when paying, record it here. It then shows under Payments, TDS. Rates change, so confirm yours with your CA.</p>
          <div class="grid2"><label class="field"><span>Section</span><select id="tdsSec"><option value="">No TDS on this invoice</option>${Q.TDS_SECTIONS.map(x => h`<option value="${x[0]}" ${d.tds && d.tds.sec === x[0] ? 'selected' : ''}>${x[0] === 'other' ? 'Other' : x[0] + ' · ' + x[1]}</option>`)}</select></label><label class="field"><span>Rate %</span><input id="tdsRate" inputmode="decimal" value="${d.tds ? d.tds.rate : ''}" placeholder="e.g. 2"></label></div>
          <p class="sub" id="tdsAmt" style="margin-top:8px"></p></section>` : ''}
        <section class="card sect"><h3>${ic('shield')}Terms and conditions</h3><label class="field"><span class="sr">Terms</span><textarea name="terms" rows="5">${d.terms}</textarea></label></section>
      </form><aside class="previewcol" aria-label="Live preview" id="preview"></aside></div>
      <div class="savebar"><div class="sum"><small>Total</small><b class="num" id="sumTot">${inr(0)}</b></div><a class="btn sec cancel" href="#/${isNew ? M.path : M.path + '/' + d.id}">Cancel</a><button class="btn sec" type="button" id="pvBtn" style="display:none" aria-label="Preview">${ic('eye')}<span class="lbl">Preview</span></button><button class="btn" type="button" id="save">${ic('check')}Save ${M.one.toLowerCase()}</button></div>`.s;
    if (innerWidth < 1100) $('#pvBtn').style.display = '';
    const form = $('#edForm'), itemsEl = $('#items');
    const sync = () => { const v = form.elements; d.no = v.no.value.trim(); d.date = v.date.value; d.due = v.due.value; d.disc = n(v.disc.value); d.gst = v.gst.value === '1'; d.tax = n(v.tax.value); d.pos = v.pos ? v.pos.value : ''; d.terms = v.terms.value; d.client = v.client.value.trim(); };
    const paintTotals = () => {
      const t = Q.docTotals(d, biz); $('#totals').innerHTML = h`<div><span>Subtotal</span><b>${inr(t.s)}</b></div>${t.ds ? h`<div><span>Discount</span><b>− ${inr(t.ds)}</b></div>` : ''}${d.gst ? h`<div><span>GST ${d.tax}%</span><b>${inr(t.tx)}</b></div>` : ''}<div class="grand"><span>Total</span><b>${inr(t.t)}</b></div>`.s; $('#sumTot').textContent = inr(t.t);
      const p = $('#pays'); if (p && p.dataset.t !== String(t.t)) paintPays();
    };
    const paintPreview = Q.debounce(() => { const pv = $('#preview'); if (pv) pv.innerHTML = Q.paperDoc(kind, d, biz).s; }, 120);
    const refresh = () => { sync(); paintTotals(); paintPreview(); dirty(); };
    const paintItems = () => { itemsEl.innerHTML = d.items.map(itemHtml).map(String).join(''); };
    function paintPays() {
      const box = $('#pays'); if (!box) return; const t = Q.docTotals(d, biz).t; box.dataset.t = String(t);
      const first = Q.payments(d, biz); d.pay.forEach((p, i) => { if (!p.auto && p.amt == null) { p.amt = first[i].amt; delete p.pct; } });
      const list = Q.payments(d, biz), sum = Q.round2(list.reduce((a, p) => a + p.amt, 0)), diff = Q.round2(t - sum);
      box.innerHTML = h`${list.map((p, i) => h`<div class="milestone" data-p="${i}"><label class="field" style="flex:1"><span class="sr">Name</span><input data-pf="n" value="${d.pay[i].n}" placeholder="e.g. Advance"></label><label class="field" style="width:140px"><span class="sr">Amount in rupees</span><input data-pf="amt" inputmode="decimal" value="${p.amt}" placeholder="₹ amount" aria-label="Amount in rupees" ${d.pay[i].auto ? 'readonly title="The balance fills in by itself"' : ''}></label><label class="check" title="Paid"><input type="checkbox" data-pf="paid" ${p.paid ? 'checked' : ''}><span class="sr">Paid</span></label><button class="btn ghost icon sm" type="button" data-pdel="${i}" aria-label="Remove payment" ${d.pay.length < 2 ? 'hidden' : ''}>${ic('x')}</button></div>`)}${Math.abs(diff) > 0.5 ? h`<div class="alert warn" style="margin-top:8px">${ic('alert')}<span>${inr(Math.abs(diff))} ${diff > 0 ? 'of the total is not covered by these payments.' : 'is more than the invoice total.'}</span></div>` : ''}`.s;
    }
    paintItems(); paintTotals(); paintPreview(); if (kind === 'invoice') paintPays(); setTimeout(() => { Q.guard.release(); }, 0);

    form.addEventListener('input', e => { const t = e.target; if (t.dataset.f || t.dataset.c || t.dataset.pf || t.closest('[data-n]') || t.name === 'client') return; refresh(); });
    form.addEventListener('change', e => { if (e.target.name === 'gst' || e.target.name === 'tax') refresh(); });
    itemsEl.addEventListener('input', e => {
      const t = e.target, card = t.closest('[data-n]'); if (!card) return; const it = d.items[+card.dataset.n];
      if (t.dataset.c) it.custom[t.dataset.c] = t.type === 'text' || t.type === 'date' ? t.value : n(t.value); else if (t.dataset.f === 'd') it.d = t.value; else if (t.dataset.f === 'u') return; else if (t.dataset.f === 'hsn') it.hsn = t.value.replace(/[^0-9]/g, ''); else if (t.dataset.f) it[t.dataset.f] = n(t.value);
      card.querySelector('[data-amt]').textContent = inr(Q.itemAmount(it, biz)); refresh();
    });
    itemsEl.addEventListener('change', e => {
      const t = e.target, card = t.closest('[data-n]'); if (!card) return; const it = d.items[+card.dataset.n];
      if (t.dataset.f === 'u') { it.u = t.value; paintItems(); refresh(); }
      if (t.dataset.f === 'd') { const m = cat.find(c => c.d === t.value); if (m) { it.u = m.u || it.u; it.r = n(m.r); if (m.w) it.w = n(m.w); if (m.h) it.h = n(m.h); paintItems(); refresh(); } }
    });
    itemsEl.addEventListener('click', async e => {
      const b = e.target.closest('[data-act]'); if (!b) return; const k = +b.closest('[data-n]').dataset.n, it = d.items[k];
      if (b.dataset.act === 'rm') { d.items.splice(k, 1); paintItems(); refresh(); }
      if (b.dataset.act === 'cat') { if (!it.d.trim()) return Q.ui.toast('Type a description first.', { tone: 'bad' }); const ex = cat.find(c => c.d.toLowerCase() === it.d.trim().toLowerCase()); const rec = { d: it.d.trim(), u: it.u, r: n(it.r), w: n(it.w), h: n(it.h) }; if (ex) Object.assign(ex, rec); else cat.push({ id: Q.uid(), ...rec }); store.touch(); Q.ui.toast(ex ? 'Catalog item updated.' : 'Saved to your catalog. It will appear as a suggestion next time.'); $('#catList').innerHTML = cat.map(c => '<option value="' + Q.esc(c.d) + '">').join(''); }
    });
    $('#addItem').onclick = () => { d.items.push(blankItem()); paintItems(); refresh(); const last = itemsEl.querySelector('.item:last-child [data-f=d]'); last && last.focus(); };
    const tdsSec = $('#tdsSec');
    if (tdsSec) {
      const paintTds = () => { const x = Q.tdsOf(d, biz); $('#tdsAmt').textContent = x.amt ? 'TDS ' + inr(x.amt) + ' on ' + inr(x.base) + ' (value before GST). Client pays about ' + inr(Q.docTotals(d, biz).t - x.amt) + '.' : ''; };
      tdsSec.onchange = () => { if (!tdsSec.value) { delete d.tds; $('#tdsRate').value = ''; } else { const sec = Q.TDS_SECTIONS.find(x => x[0] === tdsSec.value); d.tds = { ...(d.tds || {}), sec: tdsSec.value, rate: sec[2] }; $('#tdsRate').value = sec[2] || ''; } paintTds(); paintPreview(); dirty(); };
      $('#tdsRate').oninput = e => { if (!tdsSec.value) { tdsSec.value = 'other'; d.tds = { sec: 'other', rate: 0 }; } d.tds.rate = n(e.target.value); paintTds(); paintPreview(); dirty(); };
      paintTds();
    }
    const pays = $('#pays');
    if (pays) {
      pays.addEventListener('input', e => {
        const t = e.target, row = t.closest('[data-p]'); if (!row || !t.dataset.pf) return; const p = d.pay[+row.dataset.p];
        if (t.dataset.pf === 'n') p.n = t.value;
        else if (t.dataset.pf === 'amt') { p.amt = n(t.value); delete p.pct; const list = Q.payments(d, biz); $$('[data-p]', pays).forEach((r, i) => { if (d.pay[i].auto) r.querySelector('[data-pf=amt]').value = list[i].amt; }); }
        dirty(); paintPreview();
      });
      pays.addEventListener('change', e => {
        const t = e.target, row = t.closest('[data-p]'); if (!row) return;
        if (t.dataset.pf === 'paid') { const p = d.pay[+row.dataset.p]; p.paid = t.checked; if (t.checked) p.paidOn = Q.today(); else delete p.paidOn; dirty(); paintPreview(); }
        if (t.dataset.pf === 'amt') paintPays();
      });
      pays.addEventListener('click', e => { const b = e.target.closest('[data-pdel]'); if (b) { d.pay.splice(+b.dataset.pdel, 1); paintPays(); dirty(); paintPreview(); } });
      $('#addPay').onclick = () => { const at = d.pay.findIndex(p => p.auto); const np = { n: 'Payment ' + (d.pay.length + 1), amt: 0, paid: false }; if (at >= 0) d.pay.splice(at, 0, np); else d.pay.push(np); paintPays(); dirty(); };
    }

    /* client picker */
    const input = $('#client'), res = $('#cres'), picked = $('#picked');
    const contacts = [...D.clients.map(c => ({ ...c, _t: 'client' })), ...D.vendors.map(c => ({ ...c, _t: 'vendor' }))];
    const showPicked = () => { if (d.contactType) { const bits = [d.contactGstin && 'GSTIN ' + d.contactGstin, d.contactPh, d.contactEmail, d.contactAddr].filter(Boolean); picked.hidden = false; picked.innerHTML = h`${ic('check')}<span><b>${d.contactType === 'vendor' ? 'Vendor' : 'Saved client'}</b>${bits.length ? ' · ' + bits.join(' · ') : ''}</span>`.s; } else picked.hidden = true; };
    const pick = c => { d.client = c.name || ''; d.contactType = c._t; d.contactGstin = c.gstin || ''; d.contactAddr = c.addr || ''; d.contactCp = c.cp || ''; d.contactPh = c.ph || ''; d.contactEmail = c.mail || ''; input.value = d.client; res.hidden = true; input.setAttribute('aria-expanded', 'false'); showPicked(); refresh(); };
    let hi = -1;
    const paintRes = () => {
      const t = input.value.trim().toLowerCase(), m = contacts.filter(c => !t || [c.name, c.gstin, c.ph, c.mail, c.cp].some(v => String(v || '').toLowerCase().includes(t))).slice(0, 8);
      if (!m.length && !t) { res.hidden = true; return; }
      res.innerHTML = m.map((c, i) => h`<button type="button" role="option" data-ci="${i}" aria-selected="${i === hi}"><span><b>${c.name}</b><small>${[c.gstin, c.ph, c.mail].filter(Boolean).join(' · ') || c.cat || ''}</small></span><span class="badge plain ${c._t === 'vendor' ? 'or' : ''}">${c._t === 'vendor' ? 'Vendor' : 'Client'}</span></button>`).map(String).join('') + (t && !m.some(c => c.name.toLowerCase() === t) ? h`<button type="button" data-new="1"><span><b>Use “${input.value.trim()}”</b><small>We will save them to your clients</small></span></button>`.s : '');
      res.hidden = false; input.setAttribute('aria-expanded', 'true'); res._m = m;
    };
    input.addEventListener('focus', () => { hi = -1; paintRes(); });
    input.addEventListener('input', () => { if (d.contactType && input.value !== d.client) { ['contactType', 'contactGstin', 'contactAddr', 'contactCp', 'contactPh', 'contactEmail'].forEach(k => delete d[k]); showPicked(); } hi = -1; paintRes(); refresh(); $('#clientErr').hidden = true; });
    input.addEventListener('keydown', e => { const m = res._m || []; if (e.key === 'ArrowDown') { hi = Math.min(m.length - 1, hi + 1); paintRes(); e.preventDefault(); } else if (e.key === 'ArrowUp') { hi = Math.max(0, hi - 1); paintRes(); e.preventDefault(); } else if (e.key === 'Enter' && hi >= 0 && m[hi]) { e.preventDefault(); pick(m[hi]); } else if (e.key === 'Escape') { res.hidden = true; } });
    res.addEventListener('mousedown', e => { e.preventDefault(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.new) { res.hidden = true; return; } pick(res._m[+b.dataset.ci]); });
    input.addEventListener('blur', () => { res.hidden = true; });
    showPicked();

    /* preview on small screens */
    $('#pvBtn').onclick = () => { sync(); Q.ui.sheet({ title: 'Preview', wide: true, body: h`${raw(Q.paperDoc(kind, d, biz).s)}` }); };
    form.addEventListener('submit', e => e.preventDefault());

    /* save */
    $('#save').onclick = () => {
      sync(); let bad = null; const show = (id, msg) => { const e = $('#' + id); e.textContent = msg; e.hidden = false; bad = bad || e; };
      ['clientErr', 'noErr', 'itemsErr'].forEach(id => $('#' + id).hidden = true);
      if (!d.client) show('clientErr', 'Choose a client or type a name.');
      if (!d.no) show('noErr', 'Enter a number.'); else if (list(kind).some(x => x.no === d.no && x.id !== d.id)) show('noErr', 'Another ' + M.one.toLowerCase() + ' already uses this number.');
      if (!d.items.some(i => Q.itemAmount(i, biz) > 0)) show('itemsErr', 'Add at least one item with a rate.');
      if (bad) { bad.scrollIntoView({ block: 'center', behavior: 'smooth' }); Q.ui.toast('Please fix the highlighted field.', { tone: 'bad' }); return; }
      d.items = d.items.filter(i => i.d.trim() || Q.itemAmount(i, biz) > 0);
      const arr = list(kind), wasShared = !!(existing && (existing.sentAt || existing.share));
      if (existing) { if (wasShared || (existing.rev || 0) > 0) d.rev = (existing.rev || 0) + 1; d.updated = nowIso(); const i = arr.findIndex(x => x.id === d.id); if (i >= 0) arr[i] = d; else arr.push(d); }
      else arr.push(d);
      let added = '';
      if (d.contactType !== 'vendor' && !D.clients.some(c => (c.name || '').toLowerCase() === d.client.toLowerCase())) { D.clients.push({ id: Q.uid(), name: d.client, gstin: d.contactGstin || '', addr: d.contactAddr || '', cp: d.contactCp || '', ph: d.contactPh || '', mail: d.contactEmail || '', cat: '' }); added = ' ' + d.client + ' was added to your clients.'; }
      store.touch(); Q.guard.release(); Q.state.editing = false;
      const live = existing && existing.share && !existing.share.revoked;
      Q.nav('#/' + M.path + '/' + d.id);
      Q.ui.toast(M.one + ' ' + d.no + ' saved.' + added, live ? { action: { label: 'Update shared link', fn: () => ensureShare(kind, d, true).then(() => Q.ui.toast('Link updated.')).catch(e => Q.ui.toast(e.message, { tone: 'bad' })) }, ms: 8000 } : {});
    };
  }

  /* ================= router entry ================= */
  Q.views.docs = (kind, rest) => {
    const [a, b] = rest, M = META[kind];
    if (!a) return listView(kind);
    if (a === 'new') return editView(kind, null);
    const d = find(kind, a);
    if (!d) { Q.setTitle(M.one); $('#view').innerHTML = h`<div class="empty"><span class="ic-tile bad">${ic('alert')}</span><h3>We cannot find that ${M.one.toLowerCase()}</h3><p>It may have been deleted, or it belongs to another business.</p><a class="btn" href="#/${M.path}">Back to ${M.many.toLowerCase()}</a></div>`.s; return; }
    if (b === 'edit') return editView(kind, d);
    detail(kind, d);
  };
})();
