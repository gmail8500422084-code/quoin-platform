/* Quoin Follow-ups: who to chase for money, and which quotations are waiting for an answer.
   Reads invoices and quotations only. Writes just two small notes: invoice.remindedAt and quote.fu (follow-up date). */
(function () {
  'use strict';
  const Q = window.Q, { h, n, inr } = Q, { $, $$, ic } = Q.ui, store = Q.store;
  const st = { tab: '' };
  const D = () => Q.data(), biz = () => Q.biz();
  const days = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
  const tabs = () => [['pay', 'Payments to chase', 'payments'], ['quotes', 'Quotation follow-ups', 'quotes']].filter(t => Q.access.canView(t[2]));
  const phoneOf = name => { const c = D().clients.find(x => (x.name || '').toLowerCase() === (name || '').toLowerCase()); return c || {}; };
  const kpi = (l, v, tone) => h`<div class="mini"><small>${l}</small><b class="num" ${tone ? h`style="color:var(--${tone})"` : ''}>${v}</b></div>`;

  /* ---------- data ---------- */
  function owed() {
    const b = biz(), today = Q.today(), by = {};
    D().invoices.filter(d => !d.nc).forEach(d => {
      const total = Q.docTotals(d, b).t, due = Q.round2(total - Q.paidAmt(d, b)); if (!(due > 0.5)) return;
      const late = d.due && d.due < today ? days(d.due, today) : 0, soon = !late && d.due && days(today, d.due) <= 7;
      const key = (d.client || 'No client name').trim(), g = by[key] || (by[key] = { client: key, docs: [], due: 0, late: 0, oldest: '' });
      g.docs.push({ d, due, late, soon }); g.due = Q.round2(g.due + due); if (late) g.late = Math.max(g.late, late);
    });
    return Object.values(by).map(g => ({ ...g, docs: g.docs.sort((a, c) => (a.d.due || '9999').localeCompare(c.d.due || '9999')) }))
      .filter(g => g.docs.some(x => x.late || x.soon)).sort((a, c) => c.late - a.late || c.due - a.due);
  }
  function message(g) {
    const name = biz().biz || Q.bizName(), lines = g.docs.filter(x => x.late || x.soon).map(x => '• ' + (x.d.no || 'Invoice') + ': ' + inr(x.due) + (x.d.due ? (x.late ? ' (was due ' + Q.fmtDate(x.d.due) + ')' : ' (due ' + Q.fmtDate(x.d.due) + ')') : ''));
    const total = g.docs.filter(x => x.late || x.soon).reduce((a, x) => a + x.due, 0), ov = g.late > 0;
    return 'Hello ' + g.client + ',\n\n' + (ov ? 'A gentle reminder from ' + name + ' that the payment below is pending:' : 'A friendly note from ' + name + ' that the payment below is coming up:') + '\n' + lines.join('\n') + '\n\nTotal: ' + inr(total) + '\n\nIf you have already paid, please ignore this and share the payment details so we can update our records. Thank you.';
  }
  function markReminded(g) {
    if (!Q.access.canEdit('payments')) return; const t = new Date().toISOString();
    g.docs.filter(x => x.late || x.soon).forEach(x => { x.d.remindedAt = t; }); store.touch();
  }

  /* ---------- payments tab ---------- */
  function payTab() {
    const list = owed(), today = Q.today();
    const overdue = list.reduce((a, g) => a + g.docs.filter(x => x.late).reduce((s, x) => s + x.due, 0), 0), soon = list.reduce((a, g) => a + g.docs.filter(x => x.soon).reduce((s, x) => s + x.due, 0), 0);
    const edit = Q.access.canEdit('payments');
    const card = (g, i) => {
      const rem = g.docs.map(x => x.d.remindedAt).filter(Boolean).sort().pop(), c = phoneOf(g.client), badge = g.late ? h`<span class="badge bad">${g.late} day${g.late === 1 ? '' : 's'} late</span>` : h`<span class="badge warn">Due soon</span>`;
      return h`<div class="card stack" style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start"><div><b>${g.client}</b> ${badge}<div class="s sub">${g.docs.filter(x => x.late || x.soon).map(x => (x.d.no || 'Invoice') + ' · ' + inr(x.due)).join('  ·  ')}</div>${rem ? h`<div class="s sub">Last reminded ${Q.ago ? Q.ago(rem) : Q.fmtDate(rem)}</div>` : ''}</div><b class="num">${inr(g.docs.filter(x => x.late || x.soon).reduce((a, x) => a + x.due, 0))}</b></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" target="_blank" rel="noopener" data-rem="${i}" data-how="wa" href="${Q.waLink(c.ph || '', message(g))}">${ic('chat')}WhatsApp</a>${c.mail ? h`<a class="btn sec sm" data-rem="${i}" data-how="mail" href="mailto:${c.mail}?subject=${encodeURIComponent('Payment reminder from ' + Q.bizName())}&body=${encodeURIComponent(message(g))}">${ic('mail')}E-mail</a>` : ''}<button class="btn sec sm" type="button" data-copy="${i}">${ic('copy')}Copy text</button>${!c.ph ? h`<small class="sub" style="align-self:center">No phone saved for this client. WhatsApp will ask for a number.</small>` : ''}</div></div>`;
    };
    return {
      html: h`<div class="minis two">${kpi('Overdue', inr(overdue), overdue > 0.5 ? 'bad' : '')}${kpi('Due in the next 7 days', inr(soon))}${kpi('Clients to remind', String(list.length))}</div>
        <h3 style="margin:18px 0 8px">Who to remind today</h3>${list.length ? h`<div>${list.map(card)}</div>` : h`<div class="list"><div class="empty"><span class="ic-tile ok">${ic('check')}</span><h3>Nobody to chase</h3><p>No invoice is overdue or due within 7 days.</p></div></div>`}
        <div class="alert info" style="margin-top:14px">${ic('alert')}<span>Quoin does not send messages on its own. Each button opens WhatsApp or your e-mail with the text ready, and you press send.${edit ? ' It also notes the date you reminded.' : ''}</span></div>`,
      bind() {
        $$('[data-rem]').forEach(a => a.addEventListener('click', () => { markReminded(list[+a.dataset.rem]); setTimeout(() => Q.views.followups([]), 300); }));
        $$('[data-copy]').forEach(b => b.onclick = async () => { const g = list[+b.dataset.copy]; Q.ui.toast((await Q.ui.copy(message(g))) ? 'Reminder text copied.' : 'Copy failed.'); markReminded(g); Q.views.followups([]); });
      }
    };
  }

  /* ---------- quotation tab ---------- */
  function quoteTab() {
    const b = biz(), today = Q.today(), edit = Q.access.canEdit('quotes'), qs = D().quotes;
    const val = q => Q.docTotals(q, b).t, open = qs.filter(q => q.status === 'sent' || q.status === 'changes'), won = qs.filter(q => q.status === 'accepted' && !q.invoiced), lost = qs.filter(q => q.status === 'declined');
    const decided = qs.filter(q => q.status === 'accepted' || q.status === 'declined').length, rate = decided ? Math.round(100 * qs.filter(q => q.status === 'accepted').length / decided) : null;
    const age = q => { const s = (q.sentAt || q.created || '').slice(0, 10); return s ? days(s, today) : 0; };
    const fuTag = q => !q.fu ? '' : q.fu < today ? h`<span class="badge bad">Follow-up ${days(q.fu, today)} day${days(q.fu, today) === 1 ? '' : 's'} ago</span>` : q.fu === today ? h`<span class="badge warn">Follow up today</span>` : h`<span class="badge info">Follow up ${Q.fmtDate(q.fu)}</span>`;
    const groups = [['Waiting for an answer', open.sort((a, c) => (a.fu || '9999').localeCompare(c.fu || '9999') || age(c) - age(a)), 'info'], ['Accepted, not invoiced yet', won, 'ok'], ['Declined', lost.slice(-10), 'bad']];
    const row = (q, showFu) => { const c = phoneOf(q.client), msg = 'Hello ' + (q.client || '') + ', following up on our quotation ' + (q.no || '') + ' for ' + inr(val(q)) + '. Please let us know if you have any questions or would like changes.';
      return h`<div class="row stack-m"><a class="lead" href="#/quotes/${q.id}"><span class="ic-tile info">${ic('quote')}</span><div><div class="t">${q.no || 'Quotation'} · ${q.client || 'No client'} ${Q.docStatus('quote', q).label ? h`<span class="badge ${Q.docStatus('quote', q).tone}">${Q.docStatus('quote', q).label}</span>` : ''} ${showFu ? fuTag(q) : ''}</div><div class="s">${inr(val(q))} · ${age(q)} day${age(q) === 1 ? '' : 's'} since sent</div></div></a>
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;align-items:center">${showFu && edit ? h`<button class="btn sec sm" type="button" data-fu="${q.id}:3">+3 days</button><button class="btn sec sm" type="button" data-fu="${q.id}:7">+7 days</button><input type="date" data-fud="${q.id}" value="${q.fu || ''}" aria-label="Follow-up date" style="max-width:150px">` : ''}${showFu ? h`<a class="btn sm" target="_blank" rel="noopener" href="${Q.waLink(c.ph || '', msg)}">${ic('chat')}Nudge</a>` : ''}</div></div>`; };
    return {
      html: h`<div class="minis two">${kpi('Waiting for an answer', inr(open.reduce((a, q) => a + val(q), 0)))}${kpi('Accepted, to invoice', inr(won.reduce((a, q) => a + val(q), 0)), 'ok')}${kpi('Quotations won', rate == null ? 'n/a' : rate + '%')}</div>
        ${groups.map(g => h`<h3 style="margin:18px 0 8px">${g[0]} <em class="sub" style="font-weight:400">${g[1].length}</em></h3>${g[1].length ? h`<div class="list">${g[1].map(q => row(q, g[2] === 'info'))}</div>` : h`<div class="list"><div class="empty"><p>${g[2] === 'info' ? 'No quotation is waiting. Send one from Quotations.' : 'Nothing here.'}</p></div></div>`}`)}
        ${edit ? h`<div class="alert info" style="margin-top:14px">${ic('alert')}<span>Pick a follow-up date on any waiting quotation and it will show here as due on that day.</span></div>` : ''}`,
      bind() {
        const set = (id, v) => { const q = qs.find(x => x.id === id); if (!q) return; if (v) q.fu = v; else delete q.fu; store.touch(); Q.views.followups([]); };
        $$('[data-fu]').forEach(btn => btn.onclick = () => { const [id, k] = btn.dataset.fu.split(':'); set(id, Q.addDays(today, +k)); });
        $$('[data-fud]').forEach(i => i.onchange = () => set(i.dataset.fud, i.value));
      }
    };
  }

  Q.views.followups = rest => {
    Q.setTitle('Follow-ups'); const T = tabs(); if (rest && T.some(t => t[0] === rest[0])) st.tab = rest[0]; if (!T.some(t => t[0] === st.tab)) st.tab = T[0] ? T[0][0] : '';
    if (!T.length) { $('#view').innerHTML = h`<div class="empty"><h3>Nothing to follow up</h3></div>`.s; return; }
    const body = st.tab === 'quotes' ? quoteTab() : payTab();
    $('#view').innerHTML = h`<div class="page-h"><div><h2>Follow-ups</h2><p>Who to chase for money and which quotations are waiting for an answer.</p></div></div>
      ${T.length > 1 ? h`<div class="chips" role="group" aria-label="Section" style="margin-bottom:14px">${T.map(t => h`<button class="chip" type="button" data-tab="${t[0]}" aria-pressed="${st.tab === t[0]}">${t[1]}</button>`)}</div>` : ''}${body.html}`.s;
    $$('[data-tab]').forEach(b => b.onclick = () => { st.tab = b.dataset.tab; Q.views.followups([]); });
    body.bind();
  };
})();
