/* Public page for clients and vendors: open a link, read, reply. No account. */
(function () {
  'use strict';
  const Q = window.Q, Cloud = window.Cloud, { h, raw, n, inr } = Q, { $, ic } = Q.ui;
  const token = new URLSearchParams(location.search).get('t') || (location.hash.match(/t=([A-Za-z0-9]+)/) || [])[1] || '';
  let share = null;

  const gone = (title, msg) => { $('#root').innerHTML = h`<div class="gone card"><svg class="ico" style="width:44px;height:44px;color:var(--mute)" viewBox="0 0 24 24">${raw('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/><path d="M4 4l16 16"/>')}</svg><h1>${title}</h1><p>${msg}</p></div>`.s; $('#actions').hidden = true; $('#from').textContent = 'Quoin'; document.title = 'Link unavailable'; };

  const LABEL = { quote: 'Quotation', invoice: 'Invoice', purchase: 'Purchase order' };
  const REPLY = {
    accepted: ['ok', 'You accepted this quotation'], declined: ['bad', 'You declined this'], changes: ['warn', 'You asked for changes. The sender will get back to you.'],
    payment_reported: ['info', 'You told the sender that you have paid. They will confirm it.'], acknowledged: ['ok', 'You confirmed this order']
  };

  function totals(s) {
    const { kind, doc: d, biz } = s.snapshot; if (kind === 'purchase') return { total: n(d.amt), paid: 0, bal: n(d.amt) };
    const t = Q.docTotals(d, biz).t, paid = Q.paidAmt(d, biz); return { total: t, paid, bal: Math.max(0, t - paid) };
  }

  async function reply(action, opts) {
    const r = await Q.ui.dialog({
      title: opts.title,
      body: h`<p>${opts.hint || ''}</p><label class="field" style="display:grid;gap:6px"><span style="font-weight:600">Your name${opts.nameRequired ? '' : ' (optional)'}</span><input name="name" autocomplete="name" ${opts.nameRequired ? 'required' : ''} style="min-height:46px;padding:0 12px;border:1.5px solid var(--line2);border-radius:8px;background:var(--surface);color:var(--ink)"></label>${opts.extra || ''}<label class="field" style="display:grid;gap:6px"><span style="font-weight:600">${opts.noteLabel || 'Message'}${opts.noteRequired ? '' : ' (optional)'}</span><textarea name="note" ${opts.noteRequired ? 'required' : ''} placeholder="${opts.placeholder || ''}"></textarea></label>`,
      buttons: [{ key: 'cancel', label: 'Cancel', cls: 'sec', submit: false }, { key: 'ok', label: opts.ok, cls: opts.cls || 'ok' }]
    });
    if (r.key !== 'ok') return;
    const f = r.form.elements, extra = {}; if (f.eta && f.eta.value) extra.expected = f.eta.value; if (f.ref && f.ref.value) extra.reference = f.ref.value;
    try {
      const res = await (Q.demo && Q.demo.isDemoToken(token) ? Q.demo : Cloud).respondShare(token, action, f.note.value.trim() + (extra.reference ? (f.note.value.trim() ? '\n' : '') + 'Payment reference: ' + extra.reference : ''), f.name.value.trim(), extra);
      if (!res || !res.ok) { Q.ui.toast(res && res.error === 'already_final' ? 'This quotation was already accepted.' : 'This link is no longer available.', { tone: 'bad' }); return; }
      share.status = action; share.responded_at = new Date().toISOString(); share.response = { action, note: f.note.value.trim(), name: f.name.value.trim(), at: share.responded_at, extra };
      Q.ui.toast('Thank you. Your reply has been sent.'); render();
    } catch (e) { Q.ui.toast(e.message, { tone: 'bad', ms: 6000 }); }
  }

  function render() {
    const s = share, { kind, doc: d, biz } = s.snapshot, T = totals(s), who = biz.biz || 'the sender';
    $('#from').textContent = 'From ' + who; document.title = (LABEL[kind] || 'Document') + ' ' + (d.no || '') + ' from ' + who;
    const status = s.status, rep = REPLY[status], final = kind === 'quote' && status === 'accepted';
    const paper = kind === 'purchase' ? Q.paperPurchase(d, biz) : Q.paperDoc(kind, d, biz);
    const phone = Q.digits(biz.ph), contact = [phone && h`<a class="btn sec sm" href="tel:${biz.ph}">${ic('phone')}Call</a>`, phone && h`<a class="btn sec sm" target="_blank" rel="noopener" href="${Q.waLink(biz.ph, 'Hello, about ' + (LABEL[kind] || '') + ' ' + (d.no || ''))}">${ic('chat')}WhatsApp</a>`, biz.em && h`<a class="btn sec sm" href="mailto:${biz.em}">${ic('mail')}Email</a>`].filter(Boolean);
    $('#root').innerHTML = h`<section class="sum"><span class="k">${LABEL[kind]} ${d.no || ''} · ${Q.fmtDate(d.date)}</span><h1>${kind === 'purchase' ? 'Order from ' + who : who}</h1><div class="big num">${inr(kind === 'invoice' && T.paid > 0 && T.bal > 0 ? T.bal : T.total)}</div><div class="meta">${kind === 'invoice' && T.paid > 0 ? h`<span>${T.bal > 0.5 ? 'Balance due. Total ' + inr(T.total) + ', paid ' + inr(T.paid) : 'Fully paid'}</span>` : ''}${d.due ? h`<span>${kind === 'quote' ? 'Valid until ' : 'Due by '}<b>${Q.fmtDate(d.due)}</b></span>` : ''}${d.client && kind !== 'purchase' ? h`<span>For <b>${d.client}</b></span>` : ''}</div></section>
      ${rep ? h`<div class="reply ${rep[0]}" role="status">${ic(status === 'declined' ? 'x' : 'check')}<div><b>${rep[1]}${s.response && s.response.name ? ' · ' + s.response.name : ''}</b>${s.response && s.response.note ? h`<br>“${s.response.note}”` : ''}<br><small>${Q.fmtDate(String(s.responded_at || '').slice(0, 10))}${final ? '' : '. You can still change your reply below.'}</small></div></div>` : ''}
      ${paper}
      <section class="card"><h2>Questions?</h2><p class="sub" style="margin-bottom:12px">Contact ${who} directly.</p><div class="contact">${contact.length ? contact : h`<span class="sub">No contact details were added.</span>`}</div></section>
      <p class="sub" style="text-align:center">Shared privately by ${who} using Quoin. Only people with this link can see it.</p>`.s;
    const A = $('#actions'); A.hidden = false;
    const btns = [];
    btns.push(h`<button class="btn sec" id="bPrint" type="button">${ic('print')}Download PDF</button>`);
    if (kind === 'quote' && !final) btns.push(h`<button class="btn sec" id="bChg" type="button">${ic('edit')}Ask for changes</button><button class="btn danger" id="bNo" type="button">Decline</button><button class="btn ok" id="bYes" type="button">${ic('check')}Accept quotation</button>`);
    if (kind === 'invoice' && T.bal > 0.5) { const upi = biz.upi && /^[\w.\-]{2,}@[\w]{2,}$/.test(biz.upi) ? 'upi://pay?pa=' + encodeURIComponent(biz.upi) + '&pn=' + encodeURIComponent(biz.biz || '') + '&am=' + T.bal.toFixed(2) + '&cu=INR&tn=' + encodeURIComponent('Invoice ' + (d.no || '')) : ''; btns.push(h`<button class="btn sec" id="bPaid" type="button">${ic('check')}I have paid</button>${upi ? h`<button class="btn ok" id="bUpi" type="button">Pay ${inr(T.bal)} with UPI</button>` : ''}`); }
    if (kind === 'purchase') btns.push(h`<button class="btn danger" id="bNo" type="button">Cannot supply</button><button class="btn ok" id="bAck" type="button">${ic('check')}Confirm order</button>`);
    A.innerHTML = h`<div class="in">${btns}</div>`.s;
    $('#bPrint').onclick = () => Q.ui.printHtml(paper, (LABEL[kind] || 'Document') + ' ' + (d.no || '') + ' ' + who);
    const on = (id, fn) => { const e = $(id); if (e) e.onclick = fn; };
    on('#bUpi', () => {
      const link = biz.upi && /^[\w.\-]{2,}@[\w]{2,}$/.test(biz.upi) ? 'upi://pay?pa=' + encodeURIComponent(biz.upi) + '&pn=' + encodeURIComponent(biz.biz || '') + '&am=' + T.bal.toFixed(2) + '&cu=INR&tn=' + encodeURIComponent('Invoice ' + (d.no || '')) : '';
      let qr = ''; try { const q = window.qrcode(0, 'M'); q.addData(link); q.make(); qr = q.createDataURL(5, 8); } catch (e) { /* QR is optional */ }
      Q.ui.dialog({ title: 'Pay ' + inr(T.bal) + ' with UPI', buttons: [{ key: 'close', label: 'Close', cls: 'sec', submit: false }], body: h`<div class="stack" style="text-align:center">${qr ? h`<img alt="UPI QR code for ${inr(T.bal)}" src="${qr}" style="width:200px;height:200px;margin:0 auto;border-radius:8px;image-rendering:pixelated">` : ''}<p class="sub">On a computer, scan this with any UPI app. On a phone, tap the button below.</p><div class="card" style="text-align:left"><div class="sub">Pay to</div><b>${biz.upi}</b><div class="sub" style="margin-top:6px">Amount</div><b class="num">${inr(T.bal)}</b></div><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button class="btn sec" id="uCopy" type="button">Copy UPI ID</button><button class="btn sec" id="uAmt" type="button">Copy amount</button></div><a class="btn ok block" href="${link}">Open UPI app</a></div>` });
      const cp = (id, txt, msg) => { const e = $(id, document.querySelector('dialog[open]')); if (e) e.onclick = async () => { try { await navigator.clipboard.writeText(txt); } catch (x) { const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (y) { /* ignore */ } t.remove(); } Q.ui.toast(msg); }; };
      cp('#uCopy', biz.upi, 'UPI ID copied.'); cp('#uAmt', T.bal.toFixed(2), 'Amount copied.');
    });
    on('#bYes', () => reply('accepted', { title: 'Accept this quotation', hint: 'This lets ' + who + ' know you agree to go ahead.', ok: 'Accept quotation', noteLabel: 'Message to ' + who, placeholder: 'Anything they should know? (optional)' }));
    on('#bChg', () => reply('changes', { title: 'Ask for changes', hint: 'Tell ' + who + ' what you would like changed.', ok: 'Send request', cls: '', noteLabel: 'What should change?', noteRequired: true, placeholder: 'For example: please reduce the size, or add installation.' }));
    on('#bNo', () => kind === 'purchase' ? reply('declined', { title: 'Cannot supply this order', ok: 'Send reply', cls: 'danger', noteLabel: 'Reason', noteRequired: true, placeholder: 'Out of stock, price changed, or another reason.' }) : reply('declined', { title: 'Decline this quotation', ok: 'Decline', cls: 'danger', noteLabel: 'Reason', placeholder: 'Helps them improve next time.' }));
    on('#bAck', () => reply('acknowledged', { title: 'Confirm this order', hint: 'Let ' + who + ' know you can supply it.', ok: 'Confirm order', extra: h`<label class="field" style="display:grid;gap:6px"><span style="font-weight:600">When can you deliver? (optional)</span><input name="eta" type="date" style="min-height:46px;padding:0 12px;border:1.5px solid var(--line2);border-radius:8px;background:var(--surface);color:var(--ink)"></label>`.s, noteLabel: 'Message' }));
    on('#bPaid', () => reply('payment_reported', { title: 'Tell them you have paid', hint: 'This sends a note to ' + who + '. They will confirm when the money arrives.', ok: 'Send note', extra: h`<label class="field" style="display:grid;gap:6px"><span style="font-weight:600">Payment reference or UTR (optional)</span><input name="ref" style="min-height:46px;padding:0 12px;border:1.5px solid var(--line2);border-radius:8px;background:var(--surface);color:var(--ink)"></label>`.s, noteLabel: 'Message' }));
  }

  async function boot() {
    if (!token || token.length < 32) return gone('This link is not complete', 'Please open the full link you were sent, or ask the sender to share it again.');
    const isDemo = Q.demo && Q.demo.isDemoToken(token);
    if (isDemo) document.body.insertAdjacentHTML('afterbegin', '<div class="trial" role="note">Trial preview. This is how your client sees it. Nothing is sent anywhere.</div>');
    if (!isDemo && (!Cloud.configured || !Cloud.init({ persist: false }))) return gone('Cannot open this page', 'This site is not connected yet. Please contact the sender.');
    try {
      const r = await (isDemo ? Q.demo : Cloud).getShare(token);
      if (!r || !r.snapshot) return gone('This link is no longer available', 'The sender may have stopped sharing it, or it has expired. Please ask them to send it again.');
      share = r; render(); $('#main').focus({ preventScroll: true });
    } catch (e) { gone('Could not load this page', e.offline ? 'You seem to be offline. Please check your connection and reload.' : e.message); }
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
