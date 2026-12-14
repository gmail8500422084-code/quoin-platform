/* Quoin portal: a client or vendor signs in with their own e-mail and sees every document sent to it. */
(function () {
  'use strict';
  const Q = window.Q, Cloud = window.Cloud, { h, n, inr } = Q, { $, $$, ic } = Q.ui;
  const root = () => $('#root');
  const here = () => location.origin + location.pathname;
  const LABEL = { quote: 'Quotation', invoice: 'Invoice', purchase: 'Purchase order' };
  const STATUS = { sent: ['info', 'Waiting for your reply'], accepted: ['ok', 'Accepted'], declined: ['bad', 'Declined'], changes: ['warn', 'Changes requested'], payment_reported: ['info', 'You reported payment'], acknowledged: ['ok', 'Confirmed'] };

  const money = x => { const { kind, doc: d, biz } = x; return kind === 'purchase' ? n(d.amt) : Q.docTotals(d, biz).t; };
  const due = x => { if (x.kind !== 'invoice') return 0; const paid = Q.paidAmt(x.doc, x.biz); return Math.max(0, money(x) - paid); };
  const badge = x => {
    if (x.kind === 'invoice' && due(x) < 0.5) return ['ok', 'Paid'];
    return STATUS[x.status] || ['info', x.kind === 'quote' ? 'Waiting for your reply' : x.kind === 'invoice' ? 'Payment due' : 'Waiting for your confirmation'];
  };

  function signIn(msg, email) {
    $('#pOut').hidden = true; $('#from').textContent = 'Quoin portal';
    root().innerHTML = h`<section class="card psign"><h1>Your documents in one place</h1><p class="sub">Sign in with the e-mail address your supplier or customer used for you. You will see every quotation, invoice and purchase order they sent to it.</p>
      ${msg ? h`<div class="alert bad" role="alert">${msg}</div>` : ''}
      <button class="btn sec lg block" id="pg" type="button">${Q.ui.GOOGLE}Continue with Google</button>
      <div class="divider">or use your email</div>
      <form id="pf" novalidate><label class="field"><span>Email</span><input name="email" type="email" inputmode="email" autocomplete="email" value="${email || ''}" placeholder="you@company.com" required></label><div class="alert bad" id="pe" role="alert" hidden></div><button class="btn lg block" type="submit">Email me a sign-in link</button></form>
      <p class="sub">No password needed. Only documents sent to your own address are shown. If you have a link from the sender, you can open it directly without signing in.</p></section>`.s;
    $('#pg').onclick = async () => { try { await Cloud.signInGoogle(here()); } catch (e) { signIn(e.message); } };
    $('#pf').onsubmit = async ev => {
      ev.preventDefault(); const em = ev.target.elements.email.value.trim().toLowerCase(), pe = $('#pe'), b = ev.target.querySelector('button');
      if (!Q.validEmail(em)) { pe.textContent = 'Enter a valid email address.'; pe.hidden = false; return; }
      b.disabled = true; b.textContent = 'Please wait…';
      try { await Cloud.sendLink(em, here()); sent(em); } catch (e) { b.disabled = false; b.textContent = 'Email me a sign-in link'; pe.textContent = e.message; pe.hidden = false; }
    };
  }
  function sent(em) {
    root().innerHTML = h`<section class="card psign"><h1>Check your inbox</h1><p>We sent a sign-in link to <b>${em}</b>. Open it on this device.</p><div class="alert ok" role="status">${ic('mail')}<span>It can take a minute. Look in spam if you do not see it.</span></div><button class="linkbtn" id="pb" type="button">Use a different email</button></section>`.s;
    $('#pb').onclick = () => signIn('', em);
  }

  let tab = 'all';
  function list(user, docs) {
    $('#pOut').hidden = false; $('#from').textContent = 'Signed in as ' + user.email;
    const groups = {}; docs.forEach(x => { (groups[x.biz_id] = groups[x.biz_id] || { name: (x.biz && x.biz.biz) || 'Sender', docs: [] }).docs.push(x); });
    const toPay = docs.filter(x => x.kind === 'invoice'), owed = toPay.reduce((a, x) => a + due(x), 0), open = docs.filter(x => x.kind === 'quote' && (!x.status || x.status === 'sent')).length, orders = docs.filter(x => x.kind === 'purchase' && (!x.status || x.status === 'sent')).length;
    const kinds = ['quote', 'invoice', 'purchase'].filter(k => docs.some(x => x.kind === k));
    const shown = x => tab === 'all' || x.kind === tab;
    root().innerHTML = h`<section class="sum"><span class="k">Welcome</span><h1>Your documents</h1><div class="meta"><span>${docs.length} document${docs.length === 1 ? '' : 's'} from ${Object.keys(groups).length} ${Object.keys(groups).length === 1 ? 'business' : 'businesses'}</span></div></section>
      ${docs.length ? h`<div class="pkpis">${toPay.length ? h`<div class="mini"><small>Invoices still to pay</small><b class="num">${inr(owed)}</b></div>` : ''}${kinds.includes('quote') ? h`<div class="mini"><small>Quotations waiting for you</small><b class="num">${open}</b></div>` : ''}${kinds.includes('purchase') ? h`<div class="mini"><small>Orders to confirm</small><b class="num">${orders}</b></div>` : ''}</div>
      ${kinds.length > 1 ? h`<div class="chips" role="group" aria-label="Show">${[['all', 'Everything'], ...kinds.map(k => [k, LABEL[k] + 's'])].map(c => h`<button class="chip" type="button" data-t="${c[0]}" aria-pressed="${tab === c[0]}">${c[1]}</button>`)}</div>` : ''}
      ${Object.values(groups).map(g => { const ds = g.docs.filter(shown).sort((a, b) => String(b.doc.date || '').localeCompare(String(a.doc.date || ''))); return ds.length ? h`<section class="pgroup"><h2>${g.name}</h2>${ds.map(x => { const b = badge(x); return h`<a class="pdoc" href="share.html?t=${x.token}"><span><span class="t">${LABEL[x.kind]} ${x.doc.no || ''}</span><br><span class="s">${Q.fmtDate(x.doc.date)}${x.doc.due && x.kind === 'invoice' ? ' · due ' + Q.fmtDate(x.doc.due) : ''}</span></span><span class="amt">${inr(x.kind === 'invoice' && due(x) > 0.5 ? due(x) : money(x))}</span><span class="s">${x.kind === 'invoice' && due(x) > 0.5 && due(x) < money(x) - 0.5 ? 'Balance. Total ' + inr(money(x)) : ' '}</span><span class="badge ${b[0]}">${b[1]}</span></a>`; })}</section>` : ''; })}
      <p class="sub" style="text-align:center">Shown as last sent by each business. Open a document to see the latest version and reply.</p>` : h`<section class="card"><h2>Nothing here yet</h2><p class="sub">When a business sends you a quotation, invoice or purchase order to <b>${user.email}</b>, it will appear here. If you expected something, ask them to check the e-mail address they used.</p></section>`}`.s;
    $$('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; list(user, docs); });
  }

  async function boot() {
    document.title = 'Your documents · Quoin';
    if (!Cloud.configured || !Cloud.init()) { root().innerHTML = '<div class="gone card"><h1>Cannot open this page</h1><p>This site is not connected yet. Please contact the sender.</p></div>'; return; }
    $('#pOut').onclick = async () => { await Cloud.signOut(); location.hash = ''; signIn(); };
    Cloud.onAuth((ev, u) => { if (ev === 'SIGNED_IN' && u && !loaded) load(u); });
    let loaded = false;
    async function load(u) {
      loaded = true;
      try { list(u, await Cloud.myDocuments()); } catch (e) { loaded = false; root().innerHTML = h`<div class="gone card"><h1>Could not load your documents</h1><p>${e.offline ? 'You seem to be offline. Please check your connection and reload.' : e.message}</p><button class="btn" id="pr" type="button">Try again</button></div>`.s; $('#pr').onclick = () => load(u); }
    }
    try { const s = await Cloud.session(); if (s && s.user) load(s.user); else signIn(); } catch (e) { signIn(e.message); }
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
