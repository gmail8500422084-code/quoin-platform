/* Quoin settings: business, numbering, bank, fields, team access, backup, account. */
(function () {
  'use strict';
  const Q = window.Q, Cloud = window.Cloud, { h, raw, n } = Q, { $, $$, ic } = Q.ui, store = Q.store, S = store.S;
  const PERM = { business: 'settings.view', numbering: 'settings.view', bank: 'settings.view', fields: 'settings.view', team: 'team.view', activity: 'activity.view', data: 'backup.view' };
  const SECTIONS = [['business', 'Business profile', 'building'], ['numbering', 'Numbers & terms', 'file'], ['bank', 'Bank & UPI', 'invoice'], ['fields', 'Item fields & formula', 'settings'], ['team', 'Team & access', 'users'], ['activity', 'Activity history', 'clock'], ['data', 'Backup & data', 'download'], ['account', 'Account & look', 'key']];
  const INDUSTRIES = ['Other', 'Signage & Fabrication', 'Real Estate', 'Construction', 'Software Services', 'Hardware / Retail', 'Manufacturing', 'Professional Services', 'Trading / Distribution', 'Hospitality', 'Education', 'Healthcare'];
  const save = () => { const w = store.ws(); store.touch(w); };
  const visible = () => SECTIONS.filter(x => !PERM[x[0]] || Q.access.can(PERM[x[0]]));

  const panels = {
    business() {
      const b = Q.biz(), ro = !Q.can('settings'); let logo = null;
      const el = h`<form class="card stack" id="f" novalidate><fieldset ${ro ? 'disabled' : ''} style="border:0;padding:0;margin:0;display:grid;gap:14px"><h3>Business profile</h3><p class="sub">This appears at the top of every quotation, invoice and purchase order.</p>
        <div class="logo-up"><div class="pv" id="lpv">${Q.safeImg(b.logo) ? h`<img alt="" src="${b.logo}">` : Q.ui.initials(b.biz || 'Q')[0]}</div><div><label class="btn sec sm" style="cursor:pointer">${ic('upload')}Choose logo<input type="file" id="lf" accept="image/*" hidden></label> <button class="btn ghost sm" type="button" id="lrm">Remove</button><div class="sub" style="margin-top:6px">PNG or JPG. Square works best.</div></div></div>
        <label class="field"><span>Business name</span><input name="biz" value="${b.biz}" required></label>
        <div class="grid2"><label class="field"><span>Phone</span><input name="ph" type="tel" inputmode="tel" value="${b.ph}"></label><label class="field"><span>Email</span><input name="em" type="email" inputmode="email" value="${b.em || ''}"></label></div>
        <label class="field"><span>GSTIN</span><input name="gst" value="${b.gst}" maxlength="15" style="text-transform:uppercase"><span class="err" id="gerr" hidden></span></label>
        <label class="field"><span>Registered address</span><textarea name="addr" rows="2">${b.addr}</textarea></label>
        <div class="grid2"><label class="field"><span>Contact person</span><input name="cp" value="${b.cp}"></label><label class="field"><span>Type of business</span><select name="industry">${INDUSTRIES.map(i => h`<option ${i === b.industry ? 'selected' : ''}>${i}</option>`)}</select></label></div>
        <div class="alert bad" id="err" role="alert" hidden></div><div><button class="btn" type="submit" ${ro ? 'disabled' : ''}>${ic('check')}Save business profile</button></div></fieldset></form>`;
      return { el, mount(root) {
        const f = $('#f', root); $('#lf', root).onchange = async e => { try { logo = await Q.ui.readLogo(e.target.files[0], 320); $('#lpv', root).innerHTML = '<img alt="" src="' + logo + '">'; } catch (x) { Q.ui.toast(x.message, { tone: 'bad' }); } };
        $('#lrm', root).onclick = () => { logo = ''; $('#lpv', root).textContent = Q.ui.initials(f.elements.biz.value || 'Q')[0]; };
        f.onsubmit = e => { e.preventDefault(); const v = f.elements, g = v.gst.value.trim().toUpperCase(); $('#gerr', root).hidden = true;
          if (!v.biz.value.trim()) { const x = $('#err', root); x.textContent = 'Enter your business name.'; x.hidden = false; return; }
          if (g && !Q.validGSTIN(g)) { const x = $('#gerr', root); x.textContent = 'This is not a valid 15-character GSTIN.'; x.hidden = false; return; }
          Object.assign(b, { biz: v.biz.value.trim(), ph: v.ph.value.trim(), em: v.em.value.trim(), gst: g, addr: v.addr.value.trim(), cp: v.cp.value.trim(), industry: v.industry.value }); if (logo !== null) b.logo = logo; save(); Q.ui.toast('Business profile saved.'); Q.shell.chrome(); };
      } };
    },
    numbering() {
      const b = Q.biz(), ro = !Q.can('settings'), D = Q.data();
      const el = h`<form class="card stack" id="f" novalidate><fieldset ${ro ? 'disabled' : ''} style="border:0;padding:0;margin:0;display:grid;gap:14px"><h3>Numbers and default terms</h3>
        <div class="grid3"><label class="field"><span>Quotation prefix</span><input name="qp" value="${b.quotePrefix}"></label><label class="field"><span>Invoice prefix</span><input name="ip" value="${b.invoicePrefix}"></label><label class="field"><span>Purchase order prefix</span><input name="pp" value="${b.poPrefix || 'PO-'}"></label></div>
        <p class="sub" id="nprev"></p>
        <div class="grid2"><label class="field"><span>Financial year label</span><input name="fy" value="${b.fyLabel}" placeholder="e.g. 26-27"></label><label class="field"><span>Default GST rate %</span><input name="tx" inputmode="decimal" value="${b.taxDefault ?? 18}"></label></div>
        <label class="field"><span>Default terms and conditions</span><textarea name="terms" rows="6" placeholder="${Q.esc(store.TERMS)}">${b.terms || ''}</textarea><small>Leave empty to use Quoin's standard terms. You can still change them on each document.</small></label>
        <div><button class="btn" type="submit">${ic('check')}Save</button></div></fieldset></form>`;
      return { el, mount(root) { const f = $('#f', root), pv = () => { $('#nprev', root).textContent = 'Next numbers: ' + Q.nextNumber(f.elements.qp.value || 'Q-', D.quotes) + ' · ' + Q.nextNumber(f.elements.ip.value || 'INV-', D.invoices) + ' · ' + Q.nextNumber(f.elements.pp.value || 'PO-', D.purchases) + '. Existing numbers never change.'; }; pv(); f.addEventListener('input', pv);
        f.onsubmit = e => { e.preventDefault(); const v = f.elements; Object.assign(b, { quotePrefix: v.qp.value, invoicePrefix: v.ip.value, poPrefix: v.pp.value, fyLabel: v.fy.value.trim(), taxDefault: n(v.tx.value), terms: v.terms.value.trim() }); save(); Q.ui.toast('Saved.'); }; } };
    },
    bank() {
      const b = Q.biz(), ro = !Q.can('settings');
      const el = h`<form class="card stack" id="f" novalidate><fieldset ${ro ? 'disabled' : ''} style="border:0;padding:0;margin:0;display:grid;gap:14px"><h3>Where clients pay you</h3><p class="sub">Shown on invoices. If you add a UPI ID, clients get a “Pay with UPI” button on their invoice link.</p>
        <label class="field"><span>UPI ID</span><input name="upi" value="${b.upi || ''}" placeholder="name@bank" autocapitalize="off"></label><label class="field"><span>Bank name</span><input name="bn" value="${b.bankName || ''}"></label>
        <div class="grid2"><label class="field"><span>Account number</span><input name="ba" inputmode="numeric" value="${b.bankAcc || ''}"></label><label class="field"><span>IFSC</span><input name="bi" value="${b.bankIfsc || ''}" style="text-transform:uppercase"></label></div>
        <div class="alert info">${ic('shield')}<span>Bank details are visible to anyone who has an invoice link, so only share links with the person you are billing.</span></div><div><button class="btn" type="submit">${ic('check')}Save</button></div></fieldset></form>`;
      return { el, mount(root) { const f = $('#f', root); f.onsubmit = e => { e.preventDefault(); const v = f.elements, u = v.upi.value.trim(); if (u && !/^[\w.\-]{2,}@[\w]{2,}$/.test(u)) return Q.ui.toast('That UPI ID does not look right. It should look like name@bank.', { tone: 'bad' }); Object.assign(b, { upi: u, bankName: v.bn.value.trim(), bankAcc: v.ba.value.trim(), bankIfsc: v.bi.value.trim().toUpperCase() }); save(); Q.ui.toast('Saved.'); }; } };
    },
    fields() {
      const b = Q.biz(), ro = !Q.can('settings'); const cfs = b.customFields = Array.isArray(b.customFields) ? b.customFields : [];
      const el = h`<div class="stack"><section class="card stack"><h3>Extra item fields</h3><p class="sub">Add fields your business needs on every item, like Length, Thickness or Delivery date. They appear on the item form and on the printed document.</p><div id="cfl" class="stack" style="gap:8px"></div>
        <fieldset ${ro ? 'disabled' : ''} style="border:0;padding:0;margin:0"><div class="grid3"><label class="field"><span>Field name</span><input id="cfLabel" placeholder="Length"></label><label class="field"><span>Type</span><select id="cfType"><option value="number">Number</option><option value="text">Text</option><option value="date">Date</option></select></label><label class="field"><span>Short key</span><input id="cfKey" placeholder="length" autocapitalize="off"></label></div><button class="btn sec" id="cfAdd" type="button" style="margin-top:12px">${ic('plus')}Add field</button></fieldset></section>
        <section class="card stack"><h3>Custom price formula</h3><p class="sub">Normally Quoin multiplies width × height × rate × quantity for square-foot items. If your pricing works differently, write your own formula using keys: <b>w</b> width, <b>h</b> height, <b>r</b> rate, <b>q</b> quantity${raw(cfs.length ? ', ' + cfs.map(f => '<b>' + Q.esc(f.key) + '</b>').join(', ') : '')}.</p>
        <fieldset ${ro ? 'disabled' : ''} style="border:0;padding:0;margin:0;display:grid;gap:12px"><label class="field"><span>Item amount formula</span><input id="fx" value="${b.amountFormula || ''}" placeholder="length * width * r * q" autocapitalize="off"><small>Use + − × ÷ and brackets only. Leave empty for the standard calculation.</small></label><div class="alert info" id="fxr" role="status">Type a formula to test it.</div><div style="display:flex;gap:10px"><button class="btn sec" id="fxT" type="button">Test formula</button><button class="btn" id="fxS" type="button">${ic('check')}Save formula</button></div></fieldset></section>
        <section class="card sect"><h3>Column names on documents</h3><p class="sub">Rename the two columns that show on every quotation, invoice and client page.</p><fieldset ${ro ? 'disabled' : ''} style="border:0;padding:0;margin:0;display:grid;gap:12px"><div class="grid2"><label class="field"><span>Size column</span><input id="cs" value="${b.colSize || ''}" placeholder="Size" maxlength="14"></label><label class="field"><span>Quantity column</span><input id="cq" value="${b.colQty || ''}" placeholder="Qty" maxlength="14"></label></div><div><button class="btn" id="cnS" type="button">${ic('check')}Save names</button></div></fieldset></section></div>`;
      return { el, mount(root) {
        const paint = () => { $('#cfl', root).innerHTML = cfs.length ? cfs.map((f, i) => h`<div class="fieldchip"><span><b>${f.label}</b> <small class="muted">key ${f.key} · ${f.type}</small></span><button class="btn ghost sm" data-rm="${i}" type="button" ${ro ? 'disabled' : ''}>Remove</button></div>`).map(String).join('') : '<p class="sub">No extra fields yet.</p>'; $$('[data-rm]', root).forEach(x => x.onclick = () => { cfs.splice(+x.dataset.rm, 1); save(); paint(); }); }; paint();
        $('#cfAdd', root).onclick = () => { const label = $('#cfLabel', root).value.trim(), key = ($('#cfKey', root).value.trim() || label).toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, ''), type = $('#cfType', root).value;
          if (!label) return Q.ui.toast('Type a field name.', { tone: 'bad' }); if (!/^[a-z][a-z0-9_]*$/.test(key)) return Q.ui.toast('The key must start with a letter. Use letters, numbers or underscores.', { tone: 'bad' }); if (['w', 'h', 'r', 'q'].includes(key) || cfs.some(f => f.key === key)) return Q.ui.toast('That key is already in use.', { tone: 'bad' });
          cfs.push({ label, key, type }); save(); $('#cfLabel', root).value = ''; $('#cfKey', root).value = ''; paint(); Q.ui.toast('Field added.'); };
        const probe = () => { const o = { w: 2, h: 3, r: 10, q: 1 }; cfs.forEach(f => o[f.key] = 2); return o; };
        const check = () => { const f = $('#fx', root).value.trim(); if (!f) return { ok: true, empty: true }; const allowed = Object.keys(probe()), unk = (f.match(/[A-Za-z_][A-Za-z0-9_]*/g) || []).filter(k => !allowed.includes(k)); if (unk.length) return { ok: false, msg: 'Unknown key: ' + unk.join(', ') + '. Available: ' + allowed.join(', ') + '.' }; const r = Q.calcExpression(f, probe()); return Number.isFinite(r) ? { ok: true, r } : { ok: false, msg: 'This formula is not valid. Check brackets and operators.' }; };
        const show = c => { const x = $('#fxr', root); x.className = 'alert ' + (c.ok ? 'ok' : 'bad'); x.textContent = c.empty ? 'No formula. The standard calculation is used.' : c.ok ? 'Works. With w=2, h=3, r=10, q=1 (and 2 for extra fields) the amount is ' + Q.inr(c.r) + '.' : c.msg; };
        $('#cnS', root).onclick = () => { b.colSize = $('#cs', root).value.trim(); b.colQty = $('#cq', root).value.trim(); save(); Q.ui.toast('Column names saved.'); }; $('#fxT', root).onclick = () => show(check()); $('#fxS', root).onclick = () => { const c = check(); show(c); if (!c.ok) return; b.amountFormula = $('#fx', root).value.trim(); save(); Q.ui.toast('Formula saved.'); };
      } };
    },
    team() {
      const A = Q.access, guest = !!S.user.guest, w = store.ws(), owner = store.isOwner(); let members = null;
      const roleOpts = sel => A.STAFF.map(r => h`<option value="${r}" ${r === sel ? 'selected' : ''}>${A.ROLES[r].label}</option>`);
      const matrix = h`<section class="card stack"><h3>What each role can do</h3><p class="sub">Pick the smallest role that lets someone do their job.</p><div class="tblwrap"><table class="tbl" style="margin-top:4px"><thead><tr><th>Area</th>${['owner', ...A.STAFF].map(r => h`<th>${A.ROLES[r].label}</th>`)}</tr></thead><tbody>${A.TABLE.map(([label, area]) => h`<tr><td>${label}</td>${['owner', ...A.STAFF].map(r => { const l = A.level(area, r); return h`<td><span class="badge plain ${l === 'Change' ? 'ok' : ''}" ${l === 'None' ? h`style="opacity:.55"` : ''}>${l === 'None' ? 'Hidden' : l === 'View' ? 'Can see' : 'Can change'}</span></td>`; })}</tr>`)}</tbody></table></div><div class="stack" style="gap:6px">${A.STAFF.map(r => h`<p class="sub" style="margin:0"><b>${A.ROLES[r].label}.</b> ${A.ROLES[r].sum}</p>`)}</div>
        <div class="alert info">${ic('shield')}<span>The database enforces who can <b>change</b> what, so a hidden button cannot be bypassed. People you add can still read the business data their account is shared with, so only add people you trust.</span></div></section>`;
      const pv = A.previewing();
      const preview = A.canPreview() ? h`<section class="card stack"><h3>Preview a role</h3><p class="sub">See Quoin exactly as a salesperson, accountant, editor or viewer would, before you invite anyone. This only changes what you see on this screen. Nothing is saved differently.</p><div class="chips" role="group" aria-label="Preview role">${A.STAFF.map(r => h`<button class="chip" type="button" data-pv="${r}" aria-pressed="${pv === r}">${A.ROLES[r].label}</button>`)}<button class="chip" type="button" data-pv="" aria-pressed="${!pv}">Back to owner</button></div></section>` : '';
      if (guest) return { el: h`<div class="stack"><section class="card"><h3>People with access</h3><p class="sub">Guest mode is private to this device. Create an account to invite staff. You can still preview what each role would see.</p></section>${preview}${matrix}</div>`, mount(root) { bindPreview(root); } };
      const el = h`<div class="stack"><section class="card"><h3>People with access</h3><p class="sub">Add your staff or accountant. They sign in with their own email, and see this business only.</p><div id="mem" style="margin-top:8px"><div class="skeleton" style="height:48px"></div></div></section>
        ${owner ? h`<section class="card stack"><h3>Add a person</h3><div class="grid2"><label class="field"><span>Their email</span><input id="mEmail" type="email" inputmode="email" placeholder="name@company.com"></label><label class="field"><span>What can they do?</span><select id="mRole">${A.STAFF.map(r => h`<option value="${r}">${A.ROLES[r].label}: ${{ editor: 'everything except team and history', sales: 'quotations and clients', accountant: 'invoices, purchases, payments, GST, TDS', viewer: 'look only' }[r]}</option>`)}</select></label></div><div class="alert bad" id="mErr" role="alert" hidden></div><div><button class="btn" id="mAdd" type="button">${ic('plus')}Add person</button></div><p class="sub">We do not send an email for you. After adding them, copy the invitation and send it on WhatsApp or email.</p></section>` : h`<div class="alert info">${ic('shield')}<span>Only the owner can add or remove people.</span></div>`}
        ${preview}${matrix}
        <section class="card"><h3>Your clients and vendors</h3><p class="sub">They never need an account. Open any quotation, invoice or purchase order and choose <b>Send</b> to give them a private link. If you add their e-mail there, they can also sign in at the <a href="portal.html" target="_blank" rel="noopener">Quoin portal</a> and see everything you have sent them.</p></section></div>`;
      function bindPreview(root) { $$('[data-pv]', root).forEach(b => b.onclick = () => { A.setPreview(b.dataset.pv); Q.ui.toast(b.dataset.pv ? 'Previewing ' + A.ROLES[b.dataset.pv].label + '.' : 'Back to your own view.'); location.hash = '#/home'; Q.shell.route(); }); }
      return { el, mount(root) {
        bindPreview(root);
        const box = $('#mem', root);
        const paint = () => { if (members === null) return; box.innerHTML = members.length ? members.map(m => h`<div class="member"><span class="avatar">${Q.ui.initials(m.email)[0]}</span><div style="min-width:0"><b>${m.email}${m.user_id === (S.user && S.user.id) ? ' (you)' : ''}</b><small class="muted">${m.user_id ? 'Active' : 'Invited. Waiting for first sign-in'}</small></div>${m.role === 'owner' || !owner ? h`<span class="badge plain ${m.role === 'owner' ? 'or' : ''}">${(A.ROLES[m.role] || {}).label || m.role}</span>` : h`<select data-role="${m.id}" aria-label="Role for ${m.email}">${roleOpts(m.role)}</select>`}${owner && m.role !== 'owner' ? h`<button class="btn ghost sm icon" data-rmm="${m.id}" aria-label="Remove ${m.email}" type="button">${ic('x')}</button>` : h`<span></span>`}</div>`).map(String).join('') : '<p class="sub">Only you for now.</p>';
          $$('[data-role]', box).forEach(x => x.onchange = async () => { try { await Cloud.setMemberRole(x.dataset.role, x.value); Q.ui.toast('Access updated.'); } catch (e) { Q.ui.toast(e.message, { tone: 'bad' }); load(); } });
          $$('[data-rmm]', box).forEach(b => b.onclick = async () => { const m = members.find(x => x.id === b.dataset.rmm); if (!await Q.ui.confirm({ title: 'Remove ' + m.email + '?', body: 'They will no longer be able to open this business.', ok: 'Remove', danger: true })) return; try { await Cloud.removeMember(m.id); load(); } catch (e) { Q.ui.toast(e.message, { tone: 'bad' }); } }); };
        const load = async () => { if (!w.cloud || !Cloud.ready) { box.innerHTML = '<div class="alert warn">' + Q.ui.ic('alert') + '<span>Team access needs the cloud. Connect to the internet and wait for your data to sync first.</span></div>'; return; } try { members = await Cloud.listMembers(w.id); paint(); } catch (e) { box.innerHTML = '<div class="alert bad">' + Q.esc(e.message) + '</div>'; } }; load();
        const add = $('#mAdd', root); if (add) add.onclick = async () => { const email = $('#mEmail', root).value.trim().toLowerCase(), role = $('#mRole', root).value, e = $('#mErr', root); e.hidden = true;
          if (!Q.validEmail(email)) { e.textContent = 'Enter a valid email address.'; e.hidden = false; return; } if (!w.cloud) { e.textContent = 'Wait for your data to sync first.'; e.hidden = false; return; }
          try { await Cloud.addMember(w.id, email, role); $('#mEmail', root).value = ''; await load(); const url = location.origin + location.pathname.replace(/[^/]*$/, ''); const msg = `Hi, I have added you to ${Q.bizName()} on Quoin with the ${A.ROLES[role].label} role (${A.ROLES[role].sum})\nOpen ${url} and sign in with ${email} (Google or an email link).`;
            const r = await Q.ui.dialog({ title: 'Person added', body: h`<p>Send them this message so they know where to sign in.</p><label class="field"><span class="sr">Message</span><textarea rows="5" readonly>${msg}</textarea></label>`, buttons: [{ key: 'ok', label: 'Done', cls: 'sec' }, { key: 'copy', label: 'Copy message' }] }); if (r.key === 'copy') { await Q.ui.copy(msg); Q.ui.toast('Copied.'); } }
          catch (x) { e.textContent = /duplicate|unique/i.test(x.raw && x.raw.message || '') ? 'This person already has access.' : x.message; e.hidden = false; } };
      } };
    },
    activity() {
      const guest = !!S.user.guest, w = store.ws(); let rows = [], loading = true, done = false, err = '', f = 'all';
      const ENT = { quote: 'quotation', invoice: 'invoice', purchase: 'purchase order', client: 'client', vendor: 'vendor', item: 'catalog item', gst: 'GST month', settings: 'settings', team: 'team member', business: 'business', summary: '' };
      const VERB = { created: 'created', edited: 'changed', deleted: 'deleted', shared: 'sent a link for', stopped: 'stopped the link for', replied: 'replied to', added: 'added', changed: 'changed access for', removed: 'removed', filed: 'marked as filed', suspended: 'suspended', restored: 'restored' };
      const GROUP = { all: null, docs: ['quote', 'invoice', 'purchase'], people: ['client', 'vendor', 'item'], admin: ['team', 'settings', 'gst', 'business'] };
      const nice = t => String(t || '').replace(/^payment_reported\b/,'Says they have paid').replace(/^accepted\b/,'Accepted').replace(/^declined\b/,'Declined').replace(/^changes\b/,'Asked for changes').replace(/^acknowledged\b/,'Confirmed').replace(/Customer: no name given/,'Client did not give a name'); const sentence = r => r.entity === 'summary' ? r.label : r.entity === 'team' ? (VERB[r.action] || r.action) + ' ' + r.label : r.entity === 'settings' ? 'changed business settings' : r.entity === 'business' ? (VERB[r.action] || r.action) + ' this business' : (VERB[r.action] || r.action) + ' ' + (ENT[r.entity] || '') + ' ' + r.label;
      const el = h`<div class="stack"><section class="card stack"><h3>Activity history</h3><p class="sub">${guest ? 'What you changed in guest mode on this device.' : 'Who did what in ' + Q.bizName() + '. Only the owner can see this. Entries cannot be edited or deleted.'}</p>
        <div class="chips" role="group" aria-label="Filter">${[['all', 'Everything'], ['docs', 'Quotes, invoices, orders'], ['people', 'Clients and vendors'], ['admin', 'Team and settings']].map(x => h`<button class="chip" type="button" data-f="${x[0]}" aria-pressed="${x[0] === f}">${x[1]}</button>`)}</div>
        <div id="alist"><div class="skeleton" style="height:56px"></div></div><div id="amore" style="display:flex;gap:10px;flex-wrap:wrap"></div></section></div>`;
      return { el, mount(root) {
        const list = $('#alist', root), more = $('#amore', root);
        const paint = () => {
          $$('[data-f]', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === f)));
          if (loading && !rows.length) return; const g = GROUP[f], vis = rows.filter(r => !g || g.includes(r.entity) || r.entity === 'summary');
          list.innerHTML = err ? '<div class="alert bad">' + Q.esc(err) + '</div>' : vis.length ? '<div class="list">' + vis.map(r => String(h`<div class="row" style="grid-template-columns:auto 1fr auto"><span class="avatar" aria-hidden="true">${Q.ui.initials(String(r.actor).replace(/^Customer: /, ''))[0]}</span><div style="min-width:0"><div class="t" style="font-size:15px;font-weight:500"><b>${r.actor}</b> ${sentence(r)}</div>${nice(r.detail) ? h`<div class="s">${nice(r.detail)}</div>` : ''}</div><span class="s" title="${new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}" style="white-space:nowrap">${Q.ago(r.at)}</span></div>`)).join('') + '</div>' : '<div class="empty"><span class="ic-tile">' + Q.ui.ic('clock') + '</span><h3>Nothing recorded yet</h3><p>Changes to quotations, invoices, purchases, contacts, settings and your team will appear here.</p></div>';
          more.innerHTML = rows.length ? '<button class="btn sec" id="acsv" type="button">' + Q.ui.ic('download') + 'Download (CSV)</button>' + (!guest && !done ? '<button class="btn sec" id="aold" type="button">Show older</button>' : '') : '';
          const c = $('#acsv', more); if (c) c.onclick = () => { Q.ui.download('quoin-activity-' + Q.today() + '.csv', '﻿' + Q.ui.csv([['When', 'Who', 'What', 'Item', 'Detail']].concat(rows.map(r => [r.at, r.actor, (VERB[r.action] || r.action) + ' ' + (ENT[r.entity] || ''), r.label, nice(r.detail) || '']))), 'text/csv;charset=utf-8'); Q.ui.toast('Downloaded.'); };
          const o = $('#aold', more); if (o) o.onclick = () => load(true);
        };
        const load = async older => {
          if (guest) { rows = store.localActivity(); loading = false; done = true; return paint(); }
          if (!w.cloud || !Cloud.ready) { list.innerHTML = '<div class="alert warn">' + Q.ui.ic('alert') + '<span>History is kept in the cloud. Connect to the internet and let your data sync first.</span></div>'; return; }
          try { const got = await Cloud.listActivity(w.id, older && rows.length ? rows[rows.length - 1].at : null, 50); rows = older ? rows.concat(got.filter(x => !rows.some(y => y.id === x.id))) : got; done = got.length < 50; err = ''; } catch (e) { err = e.message; }
          loading = false; paint();
        };
        $$('[data-f]', root).forEach(b => b.onclick = () => { f = b.dataset.f; paint(); });
        load();
      } };
    },
    data() {
      const w = store.ws(), owner = store.isOwner();
      const el = h`<div class="stack"><section class="card stack"><h3>Backup</h3><p class="sub">Download a copy of this business (profile, documents, contacts and catalog) as a file. Keep it somewhere safe.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn sec" id="bx" type="button">${ic('download')}Download backup</button><label class="btn sec" style="cursor:pointer">${ic('upload')}Restore from backup<input type="file" id="bi" accept="application/json,.json" hidden></label></div><small class="sub">Restoring adds the backup as a new business. Nothing is overwritten.</small></section>
        <section class="card stack"><h3>GST sales register for your CA</h3><p class="sub">Download all invoices of one month as a CSV file (opens in Excel). It has taxable value, CGST, SGST, IGST and the total.</p><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end"><label class="field" style="margin:0"><span>Month</span><input type="month" id="gm" value="${Q.today().slice(0, 7)}"></label><button class="btn sec" id="gx" type="button">${ic('download')}Download GST register</button></div></section>
        <section class="card stack"><h3>Earlier version of Quoin</h3><p class="sub">Brought records from the earlier version on this device? Run the import again.</p><div><button class="btn sec" id="lg" type="button">${ic('refresh')}Look for earlier data</button></div></section>
        ${owner ? h`<section class="card stack" style="border-color:var(--bad)"><h3 style="color:var(--bad)">Delete this business</h3><p class="sub">Permanently deletes ${Q.bizName()} and everything in it, for every person with access. Download a backup first.</p><div><button class="btn danger" id="bd" type="button">${ic('trash')}Delete ${Q.bizName()}</button></div></section>` : ''}</div>`;
      return { el, mount(root) {
        $('#gx', root).onclick = () => {
          const m = $('#gm', root).value || Q.today().slice(0, 7), b = Q.biz(), rows = [['Invoice no', 'Date', 'Client', 'Client GSTIN', 'Place of supply', 'Taxable value', 'CGST', 'SGST', 'IGST', 'Total']];
          (Q.data().invoices || []).filter(d => String(d.date || '').slice(0, 7) === m && !d.nc).forEach(d => { const T = Q.docTotals(d, b), G = Q.gstSplit(d, b); rows.push([d.no, d.date, d.client, d.contactGstin || '', G.place, Q.round2(T.s - T.ds), G.cgst, G.sgst, G.igst, T.t]); });
          if (rows.length === 1) return Q.ui.toast('No invoices found for that month.');
          Q.ui.download('quoin-gst-register-' + m + '.csv', '\ufeff' + Q.ui.csv(rows), 'text/csv'); Q.ui.toast('GST register downloaded.');
        };
        $('#bx', root).onclick = () => { Q.ui.download('quoin-' + (Q.bizName().replace(/[^\w]+/g, '-').toLowerCase()) + '-' + Q.today() + '.json', store.exportJson(), 'application/json'); Q.ui.toast('Backup downloaded.'); };
        $('#bi', root).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const ws = store.importJson(await f.text()); Q.ui.toast('Restored as ' + (ws.profile.biz || ws.name) + '.'); Q.nav('#/home'); } catch (x) { Q.ui.toast(x.message || 'That file could not be read.', { tone: 'bad' }); } e.target.value = ''; };
        $('#lg', root).onclick = () => { try { localStorage.removeItem('quoin:legacy-done:' + S.user.id); } catch (e) { /* ignore */ } if (!store.legacyFound()) return Q.ui.toast('No earlier data found on this device.'); location.reload(); };
        const bd = $('#bd', root); if (bd) bd.onclick = async () => { const nm = Q.bizName(); const r = await Q.ui.prompt({ title: 'Delete ' + nm + '?', label: 'Type the business name to confirm', placeholder: nm, ok: 'Delete forever' }); if (r === null) return; if (r !== nm) return Q.ui.toast('The name did not match. Nothing was deleted.', { tone: 'bad' }); try { await store.removeWorkspace(w.id); if (!S.workspaces.length) store.addWorkspace('My business', { biz: '' }); Q.ui.toast(nm + ' deleted.'); Q.nav('#/home'); } catch (x) { Q.ui.toast(x.message, { tone: 'bad' }); } };
      } };
    },
    account() {
      const u = S.user, t = Q.theme.get();
      const el = h`<div class="stack"><section class="card stack"><h3>Your account <small class="muted" style="font-weight:400">· Quoin v${(window.QUOIN_CONFIG || {}).version || ''}</small></h3><div style="display:flex;gap:14px;align-items:center"><span class="avatar" style="width:52px;height:52px;font-size:20px">${Q.ui.initials(u.name)[0]}</span><div><b>${u.name}</b><div class="sub">${u.email}</div></div></div><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn sec" id="so" type="button">${ic('logout')}Sign out</button><button class="btn danger" id="sw" type="button">Sign out and remove data from this device</button></div></section>
        <section class="card stack"><h3>Appearance</h3><div class="chips" role="radiogroup" aria-label="Theme">${[['system', 'Match my device'], ['light', 'Light'], ['dark', 'Dark']].map(o => h`<button class="chip" type="button" role="radio" data-th="${o[0]}" aria-checked="${t === o[0]}" aria-pressed="${t === o[0]}">${o[1]}</button>`)}</div></section>
        ${S.user.guest ? '' : h`<section class="card stack" style="border-color:var(--bad)"><h3 style="color:var(--bad)">Delete my account</h3><p class="sub">Permanently deletes your sign-in and every business you own, with its quotations, invoices, purchases and share links. People you invited lose access to those businesses. Download a backup first. This cannot be undone.</p><div><button class="btn danger" id="delAcct" type="button">${ic('trash')}Delete my account</button></div></section>`}
        <section class="card stack"><h3>This device</h3><label class="check"><input type="checkbox" id="rem" ${Cloud.getRemember() ? 'checked' : ''}><span>Keep me signed in on this device<br><small class="muted" style="font-weight:400">Takes effect the next time you sign in. Turn it off on shared computers.</small></span></label></section></div>`;
      return { el, mount(root) {
        $('#so', root).onclick = () => Q.signOut();
        $('#sw', root).onclick = async () => { if (!await Q.ui.confirm({ title: 'Remove data from this device?', body: 'Your records stay safe in the cloud. Anything not yet synced on this device will be lost.', ok: 'Sign out and remove', danger: true })) return; await store.flush(); const id = S.user.id; Cloud.setRemember(false); await Cloud.signOut(); store.unload(); try { localStorage.removeItem('quoin:v2:' + id); localStorage.removeItem('quoin:last'); } catch (e) { /* ignore */ } location.hash = ''; location.reload(); };
        $$('[data-th]', root).forEach(b => b.onclick = () => { Q.theme.set(b.dataset.th); Q.views.settings(['account']); });
        $('#rem', root).onchange = e => Cloud.setRemember(e.target.checked);
        const da = $('#delAcct', root); if (da) da.onclick = async () => {
          const mail = S.user.email; const r = await Q.ui.prompt({ title: 'Delete your account?', label: 'Type your e-mail address to confirm', placeholder: mail, ok: 'Delete my account' });
          if (r === null) return; if (r.trim().toLowerCase() !== String(mail).toLowerCase()) return Q.ui.toast('The e-mail did not match. Nothing was deleted.', { tone: 'bad' });
          try { await Cloud.deleteAccount(); } catch (e) { return Q.ui.toast(e.message || 'Could not delete the account. Check your connection and try again.', { tone: 'bad' }); }
          try { Object.keys(localStorage).filter(k => k.indexOf('quoin:') === 0 && k.indexOf(S.user.id) > -1).forEach(k => localStorage.removeItem(k)); localStorage.removeItem('quoin:last'); } catch (e) { /* ignore */ }
          store.unload(); location.hash = ''; location.reload();
        };
      } };
    }
  };

  Q.views.settings = rest => {
    const vis = visible(), key = panels[rest[0]] && vis.some(x => x[0] === rest[0]) ? rest[0] : null; Q.setTitle('Settings');
    const nav = h`<nav class="snav" aria-label="Settings">${vis.map(s => h`<a href="#/settings/${s[0]}" ${s[0] === key ? raw('aria-current="page"') : ''}>${ic(s[2])}${s[1]}</a>`)}</nav>`;
    if (!key) {
      if (innerWidth >= 860) return Q.nav('#/settings/' + vis[0][0]);
      $('#view').innerHTML = h`<div class="page-h"><div><h2>Settings</h2></div></div><div class="list">${vis.map(s => h`<a class="row" href="#/settings/${s[0]}"><span class="lead"><span class="ic-tile">${ic(s[2])}</span><div class="t">${s[1]}</div></span>${ic('chev')}</a>`)}</div>`.s; return;
    }
    const p = panels[key](), title = vis.find(s => s[0] === key)[1];
    $('#view').innerHTML = h`${innerWidth < 860 ? h`<a class="backlink" href="#/settings">${ic('back')}Settings</a>` : ''}<div class="page-h"><div><h2>${title}</h2></div></div><div class="settings">${innerWidth >= 860 ? nav : ''}<div class="panel" id="panel">${p.el}</div></div>`.s;
    p.mount($('#panel'));
  };

  /* First-run welcome */
  Q.views.onboarding = () => {
    const b = Q.biz(); let logo = '';
    const s = Q.ui.sheet({ title: 'Welcome to Quoin', body: h`<form id="ob" class="stack" novalidate><p class="sub" style="font-size:16px">Tell us about your business. This appears on every document. You can change it any time.</p>
      <div class="logo-up"><div class="pv" id="lpv">Q</div><label class="btn sec sm" style="cursor:pointer">${ic('upload')}Add logo (optional)<input type="file" id="lf" accept="image/*" hidden></label></div>
      <label class="field"><span>Business name</span><input name="biz" required placeholder="e.g. Sai Signs and Fabrication"></label><label class="field"><span>Phone</span><input name="ph" type="tel" inputmode="tel"></label><label class="field"><span>GSTIN (optional)</span><input name="gst" maxlength="15" style="text-transform:uppercase"><span class="err" id="gerr" hidden></span></label><div class="alert bad" id="err" role="alert" hidden></div></form>`, footer: h`<button class="btn sec" type="button" data-close>Skip for now</button><button class="btn" id="obs" type="button">${ic('check')}Get started</button>` });
    $('#lf', s.el).onchange = async e => { try { logo = await Q.ui.readLogo(e.target.files[0], 320); $('#lpv', s.el).innerHTML = '<img alt="" src="' + logo + '">'; } catch (x) { Q.ui.toast(x.message, { tone: 'bad' }); } };
    $('#obs', s.el).onclick = () => { const v = $('#ob', s.el).elements, g = v.gst.value.trim().toUpperCase(); if (!v.biz.value.trim()) { const x = $('#err', s.el); x.textContent = 'Enter your business name.'; x.hidden = false; return; } if (g && !Q.validGSTIN(g)) { const x = $('#gerr', s.el); x.textContent = 'This is not a valid GSTIN.'; x.hidden = false; return; } Object.assign(b, { biz: v.biz.value.trim(), ph: v.ph.value.trim(), gst: g }); if (logo) b.logo = logo; save(); Q.ui.closeSheet(); Q.shell.chrome(); Q.ui.toast('All set. Create your first quotation when you are ready.'); Q.refresh(); };
  };
})();
