/* Quoin Admin: platform overview for Quoin staff. Counts and business names only.
   Never shows quotations, invoices or customer details. The database refuses anyone who is not listed in quoin_admins. */
(function () {
  'use strict';
  const Q = window.Q, Cloud = window.Cloud, { h } = Q, { $, $$, ic } = Q.ui;
  let search = '', timer = null;

  const kpi = (l, v) => h`<div class="mini"><small>${l}</small><b class="num">${Number(v || 0).toLocaleString('en-IN')}</b></div>`;

  Q.views.admin = () => {
    Q.setTitle('Quoin Admin');
    $('#view').innerHTML = h`<div class="page-h"><div><h2>Quoin Admin</h2><p>Platform overview. You see counts and business names only, never customers' documents.</p></div></div>
      <div id="aov" class="stack" style="margin-top:14px"><div class="skeleton" style="height:90px;border-radius:14px"></div></div>
      <section class="card stack" style="margin-top:20px"><h3>Businesses</h3>
        <div class="search"><span>${ic('search')}</span><input id="abq" type="search" placeholder="Business name or owner e-mail" value="${search}" aria-label="Search businesses" autocomplete="off"></div>
        <div id="abl"><div class="skeleton" style="height:56px"></div></div></section>
      <section class="card stack" style="margin-top:20px"><h3>Admin actions</h3><div id="alog"><div class="skeleton" style="height:40px"></div></div></section>
      <p class="sub" style="margin-top:16px">Admins are added only in the Supabase SQL editor, never from this screen. See docs/ROLES-AND-ADMIN.md.</p>`.s;
    const fail = (id, e) => { const x = $(id); if (x) x.innerHTML = '<div class="alert bad">' + Q.esc(e.message || 'Could not load.') + '</div>'; };

    Cloud.adminOverview().then(o => {
      $('#aov').innerHTML = h`<div class="cards4">${kpi('Users', o.users)}${kpi('Businesses', o.businesses)}${kpi('New in 30 days', o.new_businesses_30d)}${kpi('Suspended', o.suspended)}</div>
        <div class="cards4">${kpi('Quotations', o.quotes)}${kpi('Invoices', o.invoices)}${kpi('Purchase orders', o.purchases)}${kpi('Links sent / replies', o.links)}</div>
        <p class="sub">${Number(o.replies || 0).toLocaleString('en-IN')} of ${Number(o.links || 0).toLocaleString('en-IN')} links have had a reply. ${Number(o.members || 0)} staff members have been added by owners.</p>`.s;
    }).catch(e => fail('#aov', e));

    const loadList = () => Cloud.adminBusinesses(search, 100, 0).then(rows => {
      const box = $('#abl'); if (!box) return;
      box.innerHTML = rows.length ? h`<div class="tblwrap"><table class="tbl"><thead><tr><th>Business</th><th>Owner</th><th class="r">People</th><th class="r">Quotes</th><th class="r">Invoices</th><th class="r">Orders</th><th>Last saved</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(r => h`<tr><td><b>${r.name}</b></td><td>${r.owner_email || ''}</td><td class="r">${r.members}</td><td class="r">${r.quotes}</td><td class="r">${r.invoices}</td><td class="r">${r.purchases}</td><td>${Q.ago(r.updated_at)}</td><td>${r.suspended ? h`<span class="badge bad" title="${r.reason || ''}">Suspended</span>` : h`<span class="badge ok">Active</span>`}</td><td><button class="btn sm ${r.suspended ? 'sec' : 'danger'}" type="button" data-ws="${r.id}" data-s="${r.suspended ? '0' : '1'}" data-n="${r.name}">${r.suspended ? 'Restore' : 'Suspend'}</button></td></tr>`)}</tbody></table></div>`.s : '<div class="empty"><p>No businesses match.</p></div>';
      $$('[data-ws]', box).forEach(b => b.onclick = async () => {
        const suspend = b.dataset.s === '1', nm = b.dataset.n; let reason = '';
        if (suspend) { reason = await Q.ui.prompt({ title: 'Suspend ' + nm + '?', label: 'Reason (the owner will see this)', ok: 'Suspend business', hint: 'Their data is kept. They can look and download a backup, but cannot change anything, and their client links stop working.' }); if (reason === null) return; if (!reason.trim()) return Q.ui.toast('Give a reason first.', { tone: 'bad' }); }
        else if (!await Q.ui.confirm({ title: 'Restore ' + nm + '?', body: 'They can edit again and their client links start working.', ok: 'Restore' })) return;
        try { await Cloud.adminSuspend(b.dataset.ws, suspend, reason.trim()); Q.ui.toast(suspend ? nm + ' suspended.' : nm + ' restored.'); Q.views.admin(); } catch (e) { Q.ui.toast(e.message, { tone: 'bad' }); }
      });
    }).catch(e => fail('#abl', e));
    loadList();
    $('#abq').oninput = e => { search = e.target.value.trim(); clearTimeout(timer); timer = setTimeout(loadList, 300); };

    Cloud.adminLog(20).then(rows => {
      const box = $('#alog'); if (!box) return;
      box.innerHTML = rows.length ? '<div class="list">' + rows.map(r => String(h`<div class="row" style="grid-template-columns:1fr auto"><div><div class="t" style="font-size:15px"><b>${r.admin_email || 'admin'}</b> ${r.action === 'suspend' ? 'suspended' : 'restored'} ${r.business || 'a business'}</div>${r.detail ? h`<div class="s">${r.detail}</div>` : ''}</div><span class="s">${Q.ago(r.at)}</span></div>`)).join('') + '</div>' : '<p class="sub">No admin actions yet.</p>';
    }).catch(e => fail('#alog', e));
  };
})();
