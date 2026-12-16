/* Quoin access: who may see and change what.
   The same rules are enforced again in the database (supabase/schema.sql → quoin_can_write),
   so hiding a button here is never the only protection against changes. */
(function () {
  'use strict';
  const Q = window.Q;
  const PREVIEW_KEY = 'quoin:preview-role';

  const ROLES = {
    owner: { label: 'Owner', sum: 'Everything, including team, activity history and deleting the business.' },
    editor: { label: 'Editor', sum: 'Everything except managing the team and reading the activity history.' },
    sales: { label: 'Sales', sum: 'Creates and sends quotations and keeps the client list. Cannot see invoices, payments, vendors or settings.' },
    accountant: { label: 'Accountant', sum: 'Invoices, purchases, vendors, payments, GST and TDS. Cannot create quotations or change settings.' },
    viewer: { label: 'Viewer', sum: 'Can look at everything. Cannot change anything.' }
  };
  const STAFF = ['editor', 'sales', 'accountant', 'viewer'];
  const ALL = 'owner editor sales accountant viewer';

  /* permission → roles that have it. "x.view" is looking, "x.edit" is changing. */
  const M = {
    'home.view': ALL, 'notifications.view': ALL, 'saved.view': ALL,
    'quotes.view': ALL, 'quotes.edit': 'owner editor sales',
    'clients.view': ALL, 'clients.edit': 'owner editor sales',
    'invoices.view': 'owner editor accountant viewer', 'invoices.edit': 'owner editor accountant',
    'purchases.view': 'owner editor accountant viewer', 'purchases.edit': 'owner editor accountant',
    'vendors.view': 'owner editor accountant viewer', 'vendors.edit': 'owner editor accountant',
    'payments.view': 'owner editor accountant viewer', 'payments.edit': 'owner editor accountant',
    'analytics.view': 'owner editor accountant viewer',
    'settings.view': 'owner editor viewer', 'settings.edit': 'owner editor',
    'team.view': 'owner editor viewer', 'team.edit': 'owner',
    'activity.view': 'owner',
    'backup.view': 'owner editor viewer',
    'followups.view': ALL, 'stock.view': ALL, 'stock.edit': 'owner editor sales'
  };
  const has = (perm, role) => !!role && (M[perm] || '').split(' ').includes(role);

  const store = () => Q.store;
  const isGuest = () => { const s = store(); return !!(s && s.S.user && s.S.user.guest); };
  const real = () => { const w = store() && store().ws(); return w ? w.role : null; };
  const previewGet = () => { try { return sessionStorage.getItem(PREVIEW_KEY) || ''; } catch (e) { return ''; } };
  const previewSet = r => { try { if (r) sessionStorage.setItem(PREVIEW_KEY, r); else sessionStorage.removeItem(PREVIEW_KEY); } catch (e) { /* ignore */ } };
  const canPreview = () => isGuest() || real() === 'owner';
  /** The role the screens behave as. Owners and guests may preview another role (screen only). */
  const role = () => { const r = real(), p = previewGet(); if (p && ROLES[p] && p !== 'owner' && canPreview()) return p; return r; };
  const previewing = () => { const p = previewGet(); return !!(p && ROLES[p] && p !== 'owner' && canPreview()) ? p : ''; };
  const suspended = () => { const w = store() && store().ws(); return !!(w && w.suspended); };

  const can = perm => has(perm, role());
  const canView = area => can(area + '.view');
  const canEdit = area => !suspended() && can(area + '.edit');
  const anyEdit = () => !suspended() && Object.keys(M).some(k => /\.edit$/.test(k) && k !== 'team.edit' && has(k, role()));
  /** Documents the person may create from the "New" menu. */
  const creatable = () => ['quotes', 'invoices', 'purchases', 'clients', 'vendors'].filter(canEdit);

  /* Rows for the "what can each role do" table */
  const TABLE = [
    ['Quotations', 'quotes'], ['Invoices', 'invoices'], ['Purchases', 'purchases'], ['Clients', 'clients'], ['Vendors', 'vendors'],
    ['Payments, GST and TDS', 'payments'], ['Stock', 'stock'], ['Analytics', 'analytics'], ['Business settings', 'settings'], ['Team', 'team'], ['Activity history', 'activity']
  ];
  const level = (area, r) => has(area + '.edit', r) ? 'Change' : has(area + '.view', r) ? 'View' : 'None';

  Q.access = { ROLES, STAFF, TABLE, level, role, realRole: real, can, canView, canEdit, anyEdit, creatable, previewing, canPreview, setPreview: previewSet, has };
})();
