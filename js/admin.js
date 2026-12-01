/* لوحة تحكم الإدارة */

const Admin = (() => {
  const TABS = [
    { id: 'support', label: 'الدعم الفني والإداري', icon: 'fa-comments' },
    { id: 'content', label: 'محتوى الصفحة', icon: 'fa-pen-ruler' },
    { id: 'cohorts', label: 'الدفعات', icon: 'fa-people-group' },
    { id: 'sessions', label: 'الجلسات', icon: 'fa-calendar-days' },
    { id: 'reviews', label: 'التقييمات', icon: 'fa-star' },
    { id: 'messages', label: 'الرسائل', icon: 'fa-envelope' },
    { id: 'events', label: 'فعاليات', icon: 'fa-person-chalkboard' },
    { id: 'certificates', label: 'الشهادات', icon: 'fa-award' },
    { id: 'announce', label: 'إعلان دفعة جديدة', icon: 'fa-bullhorn' },
    { id: 'interests', label: 'المهتمون', icon: 'fa-user-plus' },
    { id: 'social', label: 'النشر الاجتماعي', icon: 'fa-share-nodes' },
    { id: 'admins', label: 'المشرفون', icon: 'fa-user-shield' }
  ];
  const ui = { tab: 'content', cohort: null, sub: null, sessMentor: null, sessCohort: 'all', sessStat: null, revMentor: null, revCohort: 'all', sessTrack: '', revTrack: '*', intRole: 'all', netDraft: {}, netCohort: null, track: '' };
  // المسار المفتوح حالياً داخل الدفعة المفتوحة (فارغ = الدفعة العامة)
  const curTrack = () => (Data.track(ui.track)?.cohort === ui.cohort ? ui.track : '');

  // كل تبويب مرتبط بصلاحية؛ تبويب «المشرفون» للحسابات الرئيسية فقط
  const TAB_PERM = { content: 'content', cohorts: 'cohorts', sessions: ['sessions', 'proxy'], reviews: 'reviews', messages: 'messages', support: 'messages', certificates: 'certificates', events: 'events', announce: 'announce', interests: 'interests', social: 'cohorts' };
  const tabAllowed = id => (id === 'admins' ? Security.isOwner() : [].concat(TAB_PERM[id]).some(p => Security.can(p)));

  let lastRoot = null;
  function render(root) {
    lastRoot = root;
    const tabs = TABS.filter(t => tabAllowed(t.id));
    if (ui.tab && !tabAllowed(ui.tab)) ui.tab = tabs[0]?.id || null;
    const pendingReviews = Data.reviews().filter(r => r.status === 'pending' && r.type !== 'program').length;
    const badges = { reviews: pendingReviews, announce: Store.list('registrations').filter(x => !x.seen).length + Store.list('trackregs').filter(x => !x.seen).length, interests: Store.list('interests').filter(x => !x.seen).length, support: Support.unreadAdmin(), events: Events.unseen() };
    root.innerHTML = `<div class="dash admin">
      ${Portal.topbar('admin')}
      <main class="container dash-main">
        <section class="dash-hello admin-hello">
          <div><small>لوحة تحكم الإدارة</small><h1>أهلاً بك في إدارة إشراق</h1>
          <span class="muted small">${Store.mode === 'firebase' ? '<i class="fa-solid fa-cloud"></i> متصل بقاعدة البيانات' : '<i class="fa-solid fa-hard-drive"></i> وضع محلي (البيانات في هذا المتصفح فقط)'}</span>
          <div class="demo-actions"><button class="btn light sm" data-demo-open="mentor"><i class="fa-solid fa-user-tie"></i> معاينة كمرشد</button><button class="btn light sm" data-demo-open="mentee"><i class="fa-solid fa-user-graduate"></i> معاينة كمستفيد</button></div></div>
          <div class="kpis">${kpis()}</div>
        </section>
        ${securityBanner()}
        ${dbWarning()}
        ${Security.isFull() ? backupBar() : ''}
        ${tabs.length ? '' : `<div class="panel">${emptyState('لم تُمنح لحسابك أي صلاحيات بعد. تواصل مع أحد الحسابات الرئيسية.', 'fa-user-lock')}</div>`}
        <div class="admin-layout">
        <nav class="admin-tabs" aria-label="أقسام لوحة الإدارة">${tabs.map(t => `<button class="${ui.tab === t.id ? 'active' : ''}" data-tab="${esc(t.id)}" aria-expanded="${ui.tab === t.id}"><i class="fa-solid ${t.icon}"></i><span>${t.label}</span>${badges[t.id] ? `<em class="badge">${badges[t.id]}</em>` : ''}<i class="fa-solid fa-chevron-down caret"></i></button>`).join('')}</nav>
        <div class="tab-panel">${ui.tab ? (P[ui.tab] ? P[ui.tab]() : '') : `<div class="tab-hint">${emptyState('اضغط على أي تبويب لعرض تفاصيله، واضغط عليه مرة أخرى لإخفائها.', 'fa-hand-pointer')}</div>`}</div>
        </div>
      </main>
    </div>`;
    wire(root);
  }

  function dbWarning() {
    const e = Store.lastError;
    if (Store.mode === 'firebase' && !e) return '';
    const msg = Store.mode !== 'firebase'
      ? 'قاعدة البيانات غير مُعدّة، والتعديلات تُحفظ في هذا المتصفح فقط ولن تظهر للزوار. أضف رابط Firebase في <code>js/config.js</code>.'
      : `آخر عملية حفظ رُفضت من قاعدة البيانات (${esc(e.message)}). تأكد من قواعد Firebase ← Realtime Database ← Rules ثم أعد المحاولة.`;
    return `<div class="db-warning"><i class="fa-solid fa-triangle-exclamation"></i><p>${msg}</p></div>`;
  }

  /* ===== النسخ الاحتياطي ===== */
  function backupBar() {
    const last = Store.get('meta/lastBackup');
    const days = last ? Math.floor((Date.now() - last) / 86400000) : null;
    const due = days === null || days >= 7;
    return `<div class="backup-bar ${due ? 'due' : ''}">
      <div><i class="fa-solid ${due ? 'fa-triangle-exclamation' : 'fa-shield-halved'}"></i>
        <span>${last ? `آخر نسخة احتياطية: <b class="num">${fmtTs(last)}</b>${due ? ` — مضى <span class="num">${days}</span> يوماً، يُنصح بأخذ نسخة جديدة` : ''}` : 'لم تُؤخذ نسخة احتياطية بعد — يُنصح بأخذ نسخة أسبوعياً'}</span></div>
      <div class="head-actions">
        <button class="btn sm primary" data-backup title="بدون رموز دخول الأعضاء"><i class="fa-solid fa-download"></i> نسخة احتياطية</button>
        ${Security.isOwner() ? '<button class="btn sm ghost" data-backup-full title="تتضمن رموز دخول الأعضاء — احفظها في مكان آمن"><i class="fa-solid fa-key"></i> نسخة مع رموز الدخول</button>' : ''}
        ${Security.isFull() ? '<label class="btn sm ghost"><i class="fa-solid fa-upload"></i> استرجاع نسخة<input type="file" accept=".json,application/json" data-restore hidden></label>' : ''}
      </div>
    </div>`;
  }

  function backupFile() {
    const d = new Date();
    const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
    return `ishraq-backup-${stamp}.json`;
  }

  // النسخة الاحتياطية لا تتضمن رموز دخول الأعضاء إلا بطلب صريح من حساب رئيسي
  function downloadBackup(silent, withSecrets = false) {
    const data = Store.dump();
    if (!withSecrets) delete data.secrets;
    const payload = { app: 'ishraq', version: 1, exportedAt: new Date().toISOString(), data };
    download(backupFile(), JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    if (!silent) { Store.set('meta/lastBackup', Date.now()); toast('تم تنزيل النسخة الاحتياطية'); }
  }

  async function restoreBackup(file) {
    let json;
    try { json = JSON.parse(await file.text()); } catch { return toast('الملف غير صالح أو ليس ملف JSON', 'error'); }
    // يقبل ملف المنصة، أو ملف «Export JSON» من Firebase Console (كامل أو لمسار ishraq)
    const data = json?.app === 'ishraq' ? json.data : json?.ishraq && typeof json.ishraq === 'object' ? json.ishraq : json;
    if (!data || typeof data !== 'object' || !(data.content || data.members || data.meta)) return toast('هذا الملف لا يحتوي على بيانات منصة إشراق', 'error');
    // نسخة من قبل ترقية الأمان تعيد بيانات التواصل إلى البطاقات العامة وتفقد حسابات الدخول
    if (Store.get('meta/securityVersion') && !data.meta?.securityVersion) return toast('هذه النسخة من قبل ترقية الأمان ولا يمكن استرجاعها في الوضع الآمن، لأنها تعيد بيانات التواصل إلى البطاقات العامة', 'error');
    const count = k => Object.keys(data[k] || {}).length;
    const when = json.exportedAt ? fmtTs(Date.parse(json.exportedAt)) : 'غير معروف';
    const ok = await confirmDialog(`<b>استرجاع نسخة بتاريخ ${when}</b><br><br>
      تحتوي على: <span class="num">${count('members')}</span> عضواً، <span class="num">${count('bookings')}</span> جلسة، <span class="num">${count('reviews')}</span> تقييماً، <span class="num">${count('interests')}</span> مهتماً، <span class="num">${count('events')}</span> فعالية، و<span class="num">${Object.keys(data.content?.sections || {}).length}</span> قسماً في الصفحة الرئيسية.<br><br>
      سيتم <b>استبدال كل البيانات الحالية</b> بمحتوى هذه النسخة. ستُنزَّل نسخة من البيانات الحالية تلقائياً قبل الاسترجاع للاحتياط.`,
      { danger: true, ok: 'استرجاع', title: 'استرجاع نسخة احتياطية' });
    if (!ok) return;
    downloadBackup(true);
    const current = Store.dump();
    // بيانات المشرفين وصلاحياتهم لا تُستبدل عند الاسترجاع
    const KEEP = ['meta', 'admins', 'adminInvites', 'adminLog'];
    // حسابات الدخول والتواصل تبقى كما هي إن لم تكن في الملف (النسخ العادية لا تتضمن الرموز)
    const PRESERVE = ['secrets', 'uids', 'contacts', 'counters', 'pairs', 'approvedReviews', 'launches'];
    Object.keys(current).forEach(k => { if (!(k in data) && !KEEP.includes(k) && !PRESERVE.includes(k)) Store.remove(k); });
    Object.entries(data).forEach(([k, v]) => { if (!KEEP.includes(k)) Store.set(k, v); });
    Store.set('meta', { ...(data.meta || {}), seeded: data.meta?.seeded || Date.now(), eventsSection: true, lastBackup: current.meta?.lastBackup || null, restoredAt: Date.now(), rulesVersion: current.meta?.rulesVersion || null, securityVersion: current.meta?.securityVersion || data.meta?.securityVersion || null });
    Security.log('استرجاع نسخة احتياطية', file.name || '');
    toast('تم استرجاع النسخة الاحتياطية');
  }

  function kpis() {
    const mentorIds = new Set(Data.members('mentor').map(m => m.id));   // نفس أساس إحصاءات تبويب الجلسات («كل الدفعات»)
    const s = Data.stats(Data.bookings().filter(b => mentorIds.has(b.mentorId)));
    const k = (v, l, i) => `<div class="kpi"><i class="fa-solid ${i}"></i><b>${v}</b><span>${l}</span></div>`;
    return k(Data.members('mentor').length, 'مرشد', 'fa-user-tie') + k(Data.members('mentee').length, 'مستفيد', 'fa-user-graduate')
      + k(s.done, 'جلسة منجزة', 'fa-circle-check') + k(s.hours, 'ساعة إرشادية', 'fa-clock');
  }

  const P = {};

  /* =============== 1) المحتوى =============== */
  P.content = () => {
    const secs = Store.list('content/sections').sort(byOrder);
    const typeLabel = t => SECTION_TYPES[t]?.label || t;
    const preview = s => esc(s.title || s.brand || s.body || '').slice(0, 70);
    return `<div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-layer-group"></i> أقسام الصفحة الرئيسية</h2>
        <div class="head-actions">${exportBar('content')}<a class="btn ghost" href="#/" target="_blank"><i class="fa-solid fa-eye"></i> معاينة</a>
        <button class="btn primary" data-add-section><i class="fa-solid fa-plus"></i> إضافة قسم</button></div></div>
      <p class="muted small"><i class="fa-solid fa-arrows-up-down"></i> اسحب الأقسام وأفلتها لتغيير ترتيب عرضها (بما فيها الترويسة والتذييل)، أو استخدم الأسهم.</p>
      <ul class="sortable" data-sortable>${secs.map((s, i) => `<li draggable="true" data-id="${esc(s.id)}" class="${s.visible === false ? 'is-hidden' : ''}">
        <span class="drag"><i class="fa-solid fa-grip-vertical"></i></span>
        <span class="sec-ic"><i class="fa-solid ${SECTION_TYPES[s.type]?.icon || 'fa-square'}"></i></span>
        <div class="sec-info"><b>${typeLabel(s.type)}</b><small>${preview(s)}</small></div>
        <div class="sec-actions">
          <button class="icon-btn" data-move="-1" ${i === 0 ? 'disabled' : ''} title="أعلى"><i class="fa-solid fa-arrow-up"></i></button>
          <button class="icon-btn" data-move="1" ${i === secs.length - 1 ? 'disabled' : ''} title="أسفل"><i class="fa-solid fa-arrow-down"></i></button>
          <button class="icon-btn" data-toggle-vis title="${s.visible === false ? 'إظهار' : 'إخفاء'}"><i class="fa-solid ${s.visible === false ? 'fa-eye-slash' : 'fa-eye'}"></i></button>
          <button class="icon-btn" data-edit-sec title="تعديل"><i class="fa-solid fa-pen"></i></button>
          <button class="icon-btn danger" data-del-sec title="حذف"><i class="fa-solid fa-trash"></i></button>
        </div></li>`).join('')}</ul>
    </div>
    ${News.adminPanel()}
    ${formBuilderPanel()}`;
  };

  function formBuilderPanel() {
    const fields = Store.list('form/fields').sort(byOrder);
    const types = { text: 'نص قصير', textarea: 'نص طويل', tel: 'رقم جوال', email: 'بريد إلكتروني', url: 'رابط', select: 'قائمة اختيار', number: 'رقم', date: 'تاريخ' };
    return `<div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-clipboard-list"></i> حقول نموذج التسجيل</h2>
      <button class="btn primary" data-add-field><i class="fa-solid fa-plus"></i> إضافة حقل</button></div>
      <p class="muted small">يحتوي النموذج دائماً على اختيار «مرشد / مستفيد». أضف ما تحتاجه من حقول: بيانات التواصل، الخبرات، روابط السير الذاتية والملفات والمصادر (كروابط دون رفع ملفات). تظهر الردود في تبويب «المهتمون».</p>
      <ul class="sortable fields" data-sortable-fields>
        <li class="locked"><span class="drag"><i class="fa-solid fa-lock"></i></span><div class="sec-info"><b>مرشد أو مستفيد</b><small>اختيار إلزامي</small></div></li>
        ${fields.map(f => `<li draggable="true" data-id="${esc(f.id)}"><span class="drag"><i class="fa-solid fa-grip-vertical"></i></span>
        <div class="sec-info"><b>${esc(f.label)} ${f.required ? '<em class="req">*</em>' : ''}</b><small>${types[f.type] || f.type}</small></div>
        <div class="sec-actions"><button class="icon-btn" data-edit-field title="تعديل"><i class="fa-solid fa-pen"></i></button>
        <button class="icon-btn danger" data-del-field title="حذف"><i class="fa-solid fa-trash"></i></button></div></li>`).join('')}
      </ul>
      <button class="btn ghost" data-preview-form><i class="fa-solid fa-eye"></i> معاينة النموذج</button>
    </div>`;
  }

  function editField(f) {
    const types = [['text', 'نص قصير'], ['textarea', 'نص طويل'], ['tel', 'رقم جوال'], ['email', 'بريد إلكتروني'], ['url', 'رابط (سيرة ذاتية، ملف، مصدر...)'], ['select', 'قائمة اختيار'], ['number', 'رقم'], ['date', 'تاريخ']];
    f = f || {};
    openModal({
      title: f.id ? 'تعديل حقل' : 'إضافة حقل', size: 'sm',
      body: `<form class="form-grid one">
        ${fieldInput({ k: 'label', label: 'عنوان الحقل', required: true }, f.label || '')}
        <div class="field"><label>نوع الحقل</label><select name="type">${types.map(([v, l]) => `<option value="${esc(v)}" ${f.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        ${fieldInput({ k: 'options', label: 'الخيارات (سطر لكل خيار) — لقائمة الاختيار', type: 'textarea', rows: 3 }, f.options || '')}
        ${fieldInput({ k: 'placeholder', label: 'نص إرشادي داخل الحقل (اختياري)' }, f.placeholder || '')}
        ${fieldInput({ k: 'required', label: 'حقل إلزامي', type: 'checkbox' }, f.required)}
      </form>`,
      actions: [{
        label: 'حفظ', cls: 'primary', onClick: m => {
          const form = $('form', m.body);
          if (!validateForm(form)) return false;
          const v = readForm(form);
          if (f.id) Store.update(`form/fields/${f.id}`, v);
          else {
            const max = Math.max(0, ...Store.list('form/fields').map(x => x.order || 0));
            Store.push('form/fields', { ...v, order: max + 1 });
          }
        }
      }, { label: 'إلغاء', cls: 'ghost' }]
    });
  }

  function editSection(s) {
    const T = SECTION_TYPES[s.type] || { fields: ['title', 'body'] };
    const itemFields = T.items || [];
    let items = JSON.parse(JSON.stringify(s.items || []));
    const itemRow = (it, i) => `<div class="item-row" data-i="${esc(i)}">
      <div class="item-fields">${itemFields.map(k => ITEM_META[k][1] === 'checkbox'
        ? `<label class="check"><input type="checkbox" data-k="${esc(k)}" ${it[k] ? 'checked' : ''}><span>${ITEM_META[k][0]}</span></label>`
        : ITEM_META[k][1] === 'textarea' ? `<label><small>${ITEM_META[k][0]}</small><textarea data-k="${esc(k)}" rows="2">${esc(it[k] || '')}</textarea></label>`
          : `<label><small>${ITEM_META[k][0]}</small><input data-k="${esc(k)}" value="${esc(it[k] || '')}" ${k === 'icon' ? 'dir="ltr"' : ''}></label>`).join('')}</div>
      <div class="item-ctl"><button type="button" class="icon-btn" data-imove="-1"><i class="fa-solid fa-arrow-up"></i></button>
      <button type="button" class="icon-btn" data-imove="1"><i class="fa-solid fa-arrow-down"></i></button>
      <button type="button" class="icon-btn danger" data-idel><i class="fa-solid fa-trash"></i></button></div></div>`;
    const readItems = m => $$('.item-row', m.body).map(r => {
      const o = {};
      $$('[data-k]', r).forEach(el => { o[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value.trim(); });
      return o;
    });
    const drawItems = m => {
      $('.items-list', m.body).innerHTML = items.map(itemRow).join('') || '<p class="muted small">لا توجد عناصر</p>';
    };
    const body = `<form class="form-grid one sec-form">
      ${T.fields.map(k => fieldInput({ k, label: FIELD_META[k][0], type: FIELD_META[k][1] }, s[k] || '')).join('')}
      ${T.social ? `<fieldset class="social-fields"><legend>حسابات التواصل الاجتماعي (تظهر كأيقونات عند إضافة الرابط)</legend>
        <div class="form-grid">${SOCIALS.map(x => `<div class="field"><label><i class="${esc(x.icon)}"></i> ${x.label}</label><input name="social_${x.k}" dir="ltr" value="${esc(s.social?.[x.k] || '')}" placeholder="${x.k === 'email' ? 'name@example.com' : x.k === 'whatsapp' ? '9665xxxxxxxx' : 'https://'}"></div>`).join('')}</div></fieldset>` : ''}
      ${itemFields.length ? `<fieldset><legend>العناصر</legend><div class="items-list"></div>
        <button type="button" class="btn ghost sm" data-iadd><i class="fa-solid fa-plus"></i> إضافة عنصر</button>
        ${itemFields.includes('icon') ? '<small class="hint">أسماء الأيقونات من <a href="https://fontawesome.com/search?o=r&m=free&s=solid" target="_blank" rel="noopener">Font Awesome</a> مثل fa-star أو fa-user-tie</small>' : ''}</fieldset>` : ''}
      ${s.type === 'testimonials' ? '<p class="muted small">يعرض هذا القسم تقييمات البرنامج التي تختارها من تبويب «التقييمات»، ولا يظهر إذا لم يتم اختيار أي تقييم.</p>' : ''}
      ${s.type === 'portals' ? '<p class="muted small">يعرض أزرار دخول المرشد والمستفيد والإدارة.</p>' : ''}
    </form>`;
    openModal({
      title: `<i class="fa-solid ${T.icon || 'fa-pen'}"></i> ${T.label || 'قسم'}`, size: 'lg', body,
      actions: [{
        label: 'حفظ', cls: 'primary', onClick: m => {
          const form = $('.sec-form', m.body);
          const v = {};
          T.fields.forEach(k => { const el = $(`[name="${esc(k)}"]`, form); v[k] = el ? el.value.trim() : ''; });
          if (T.social) { v.social = {}; SOCIALS.forEach(x => { v.social[x.k] = $(`[name="social_${x.k}"]`, form).value.trim(); }); }
          if (itemFields.length) v.items = readItems(m);
          if (s.id) Store.update(`content/sections/${s.id}`, v);
          else {
            const max = Math.max(0, ...Store.list('content/sections').map(x => x.order || 0));
            const footer = Store.list('content/sections').find(x => x.type === 'footer');
            const portals = Store.list('content/sections').find(x => x.type === 'portals');
            const before = portals || footer;
            let order = max + 1;
            if (before) { order = before.order - 0.5; }
            Store.push('content/sections', { type: s.type, visible: true, ...v, order });
            normalizeOrder();
          }
          toast('تم حفظ القسم');
        }
      }, { label: 'إلغاء', cls: 'ghost' }],
      onOpen: m => {
        if (!itemFields.length) return;
        drawItems(m);
        m.body.addEventListener('click', e => {
          const add = e.target.closest('[data-iadd]'), del = e.target.closest('[data-idel]'), mv = e.target.closest('[data-imove]');
          if (!add && !del && !mv) return;
          items = readItems(m);
          if (add) items.push({});
          if (del) items.splice(+del.closest('.item-row').dataset.i, 1);
          if (mv) {
            const i = +mv.closest('.item-row').dataset.i, j = i + +mv.dataset.imove;
            if (j >= 0 && j < items.length) [items[i], items[j]] = [items[j], items[i]];
          }
          drawItems(m);
        });
      }
    });
  }

  function addSection() {
    const existing = new Set(Store.list('content/sections').map(s => s.type));
    const opts = Object.entries(SECTION_TYPES).filter(([k, t]) => !(t.single && existing.has(k)));
    const mm = openModal({
      title: 'إضافة قسم جديد', size: 'md',
      body: `<div class="type-grid">${opts.map(([k, t]) => `<button class="type-card" data-type="${esc(k)}"><i class="fa-solid ${t.icon}"></i><span>${t.label}</span></button>`).join('')}</div>`
    });
    $$('[data-type]', mm.el).forEach(b => b.onclick = () => {
      mm.close();
      const t = b.dataset.type;
      const preset = t === 'register' ? { kicker: 'الدفعة القادمة', title: 'التسجيل في الدفعة الجديدة مفتوح', body: '', button: 'سجّل الآن' } : {};
      setTimeout(() => editSection({ type: t, ...preset }), 220);
    });
  }

  function normalizeOrder() {
    const upd = {};
    Store.list('content/sections').sort(byOrder).forEach((s, i) => { upd[`${s.id}/order`] = i + 1; });
    Store.update('content/sections', upd);
  }
  function reorder(path, ids) {
    const upd = {};
    ids.forEach((id, i) => { upd[`${id}/order`] = i + 1; });
    Store.update(path, upd);
  }

  function enableSortable(ul, path) {
    let dragEl = null;
    ul.addEventListener('dragstart', e => {
      dragEl = e.target.closest('li[draggable]');
      if (!dragEl) return;
      dragEl.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', dragEl.dataset.id); } catch { /* ignore */ }
    });
    ul.addEventListener('dragover', e => {
      if (!dragEl) return;
      e.preventDefault();
      const after = $$('li[draggable]:not(.dragging)', ul).find(li => {
        const r = li.getBoundingClientRect();
        return e.clientY < r.top + r.height / 2;
      });
      if (after) ul.insertBefore(dragEl, after); else ul.appendChild(dragEl);
    });
    ul.addEventListener('dragend', () => {
      if (!dragEl) return;
      dragEl.classList.remove('dragging');
      dragEl = null;
      reorder(path, $$('li[draggable]', ul).map(li => li.dataset.id));
    });
  }

  /* =============== 2) الدفعات =============== */
  P.cohorts = () => {
    const cohorts = Data.cohorts();
    return `<div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-people-group"></i> أفواج أعضاء المبادرة</h2>
      <button class="btn primary" data-add-cohort><i class="fa-solid fa-plus"></i> إضافة دفعة جديدة</button></div>
      <div class="cohort-list">${cohorts.map(c => `<div class="cohort ${ui.cohort === c.id ? 'open' : ''}">
        <div class="cohort-row"><button class="cohort-btn" data-cohort="${esc(c.id)}"><i class="fa-solid fa-users"></i> ${esc(c.name)} <span class="year">${esc(c.year)}</span>
          <small>${Data.cohortMembers('mentor', c.id).length} مرشد · ${Data.cohortMembers('mentee', c.id).length} مستفيد${Data.tracks(c.id).length ? ` · ${Data.tracks(c.id).length} مسار تخصصي` : ''}</small><i class="fa-solid fa-chevron-down caret"></i></button>
          ${launchControls(c)}
          <button class="icon-btn" data-edit-cohort="${esc(c.id)}" title="تعديل"><i class="fa-solid fa-pen"></i></button>
          <button class="icon-btn danger" data-del-cohort="${esc(c.id)}" title="حذف"><i class="fa-solid fa-trash"></i></button></div>
        ${ui.cohort === c.id ? cohortBody(c) : ''}
      </div>`).join('')}</div>
    </div>`;
  };

  // إطلاق الدفعة (أخضر) ثم أرشفتها: تظهر في شريط الدفعة بجانب التعديل والحذف
  function launchControls(c) {
    if (!Security.can('sessions')) return '';
    const st = Bands.state(c.id), L = Bands.launch(c.id);
    if (st === 'prelaunch') return `<button class="btn success sm launch-btn" data-launch="${esc(c.id)}" title="يُتاح للمرشدين والمستفيدين إضافة المواعيد وحجز الجلسات وتقييمها"><i class="fa-solid fa-rocket"></i> إطلاق الدفعة</button>`;
    if (st === 'live') return `<span class="pill st-done" title="أُطلقت ${esc(fmtTs(L.ts))}"><i class="fa-solid fa-rocket"></i> مُطلقة</span>
      <button class="btn warn sm" data-archive="${esc(c.id)}" title="إيقاف إضافة الجلسات وتعديلها مع بقاء الدخول للقراءة"><i class="fa-solid fa-box-archive"></i> أرشفة الدفعة</button>
      <button class="icon-btn" data-unlaunch="${esc(c.id)}" title="إلغاء الإطلاق"><i class="fa-solid fa-rotate-left"></i></button>`;
    return `<span class="pill st-absent-mentee"><i class="fa-solid fa-box-archive"></i> مؤرشفة</span>
      <button class="icon-btn" data-unarchive="${esc(c.id)}" title="إلغاء الأرشفة"><i class="fa-solid fa-box-open"></i></button>`;
  }

  function cohortBody(c) {
    const tracks = Data.tracks(c.id);
    const cur = tracks.find(t => t.id === ui.track) || null;
    const bar = `<div class="track-tabs" role="tablist" aria-label="مسارات الدفعة">
      <button class="${cur ? '' : 'active'}" data-track=""><i class="fa-solid fa-people-group"></i> الدفعة العامة</button>
      ${tracks.map(t => `<button class="${cur?.id === t.id ? 'active' : ''}" data-track="${esc(t.id)}"><i class="fa-solid fa-briefcase"></i> ${esc(t.name)}</button>`).join('')}
      ${Security.can('cohorts') ? '<button class="add-track" data-add-track><i class="fa-solid fa-plus"></i> مسار تخصصي</button>' : ''}</div>`;
    if (cur) return `<div class="cohort-body">${bar}${trackBody(c, cur)}</div>`;
    const subs = [['mentor', 'معلومات المرشدين', 'fa-user-tie'], ['mentee', 'معلومات المستفيدين', 'fa-user-graduate'], ['network', 'الشبكة', 'fa-diagram-project']];
    const sub = subs.some(x => x[0] === ui.sub) ? ui.sub : null;
    return `<div class="cohort-body">${bar}
      <div class="sub-tabs">${subs.map(([k, l, i]) => `<button class="${sub === k ? 'active' : ''}" data-sub="${esc(k)}"><i class="fa-solid ${i}"></i> ${l}</button>`).join('')}</div>
      ${sub === 'mentor' || sub === 'mentee' ? membersBlock(c, sub) : ''}
      ${sub === 'network' ? networkBlock(c) : ''}
    </div>`;
  }

  // لوحة إدارة المسار التخصصي: إحصاءاته وقوائمه وشبكته والمسجلون فيه
  function trackBody(c, t) {
    const subs = [['mentor', 'المرشدون', 'fa-user-tie'], ['mentee', 'المستفيدون', 'fa-user-graduate'], ['network', 'الشبكة', 'fa-diagram-project'], ['tregs', 'المسجلون', 'fa-user-plus']];
    const sub = subs.some(x => x[0] === ui.sub) ? ui.sub : 'mentor';
    const nM = Data.scopeMembers('mentor', c.id, t.id).length, nB = Data.scopeMembers('mentee', c.id, t.id).length;
    return `<div class="track-head"><div><h3><i class="fa-solid fa-briefcase"></i> ${esc(t.name)}</h3>
        <small class="muted">${t.sector ? `القطاع المهني: ${esc(t.sector)} · ` : ''}مسار تخصصي ضمن ${esc(c.name)} ${esc(c.year)} · ${nM} مرشد · ${nB} مستفيد، وأعداده تدخل في إحصائية السنة العامة</small></div>
      <div class="head-actions"><button class="btn ghost sm" data-goto-sess-track="${esc(t.id)}"><i class="fa-solid fa-calendar-days"></i> إحصائيات المسار وجلساته</button></div>
      ${Security.can('cohorts') ? `<div class="head-actions"><button class="btn ghost sm" data-edit-track="${esc(t.id)}"><i class="fa-solid fa-pen"></i> تعديل</button>
        <button class="btn ghost sm danger" data-del-track="${esc(t.id)}"><i class="fa-solid fa-trash"></i> حذف المسار</button></div>` : ''}</div>
      <div class="sub-tabs">${subs.map(([key, l, i]) => `<button class="${sub === key ? 'active' : ''}" data-sub="${esc(key)}"><i class="fa-solid ${i}"></i> ${l}</button>`).join('')}</div>
      ${sub === 'mentor' || sub === 'mentee' ? membersBlock(c, sub, t) : ''}
      ${sub === 'network' ? networkBlock(c, t) : ''}
      ${sub === 'tregs' ? Enroll.trackRegs({ exportBar, sendCredentials, announcementForm }, { cohort: c.id, track: t.id }) : ''}`;
  }

  function editTrack(c, t) {
    openModal({
      title: t ? 'تعديل المسار التخصصي' : `مسار تخصصي جديد في ${esc(c.name)}`, size: 'sm',
      body: `<form class="form-grid one">
        ${fieldInput({ k: 'name', label: 'اسم المسار', required: true, placeholder: 'مثال: مسار منسوبي قطاع الصحة' }, t?.name || '')}
        ${fieldInput({ k: 'sector', label: 'القطاع المهني (اختياري)', placeholder: 'مثال: الصحة، التعليم، الهندسة' }, t?.sector || '')}
        <p class="muted small">أعضاء المسار يبقون ضمن ${esc(c.name)} فتدخل أعدادهم في إحصائية السنة العامة، ولهم لوحة إدارة مستقلة بتبويب أعلى الدفعة.</p>
      </form>`,
      actions: [{
        label: 'حفظ', cls: 'primary', onClick: m => {
          const f = $('form', m.body);
          if (!validateForm(f)) return false;
          const v = readForm(f), data = { name: v.name.trim(), sector: String(v.sector || '').trim() };
          if (t) Store.update(`tracks/${t.id}`, data);
          else { const id = Store.newId(); Store.set(`tracks/${id}`, { id, cohort: c.id, ...data, createdAt: Date.now() }); ui.track = id; ui.sub = 'mentor'; }
          Security.log(t ? 'تعديل مسار تخصصي' : 'إضافة مسار تخصصي', data.name, c.name);
        }
      }, { label: 'إلغاء', cls: 'ghost' }]
    });
  }

  function membersBlock(c, role, track) {
    const list = Data.scopeMembers(role, c.id, track?.id);
    const full = Security.isFull();
    const label = role === 'mentor' ? 'المرشدين' : 'المستفيدين';
    return `<div class="members-block">
      <div class="block-head"><h3>${label} — ${esc(track ? track.name : c.name)} <span class="count">${list.length}</span></h3>
        <div class="head-actions">${exportBar(`members:${c.id}:${role}:${track?.id || ''}`)}
        <button class="btn ghost sm" data-csv-template="${esc(role)}"><i class="fa-solid fa-file-arrow-down"></i> تحميل قالب CSV</button>
        ${full ? `<button class="btn primary sm" data-mail-all="${esc(role)}" ${list.length ? '' : 'disabled'}><i class="fa-regular fa-envelope"></i> إرسال معلومات الدخول للكل</button>
        <button class="btn ghost sm" data-login-mailer title="سكربت مستقل عن سكربت الشهادات"><i class="fa-solid fa-gear"></i> إعداد سكربت معلومات الدخول${loginMailer() ? ' <i class="fa-solid fa-circle-check ok"></i>' : ''}</button>` : ''}</div></div>
      <label class="dropzone" data-drop="${esc(role)}">
        <input type="file" accept=".csv,text/csv" hidden>
        <i class="fa-solid fa-cloud-arrow-up"></i><span>اسحب ملف CSV وأفلته هنا لإضافة ${label} دفعة واحدة، أو اضغط لاختيار الملف</span>
      </label>
      <div class="card-grid">
        <button class="add-card" data-add-member="${esc(role)}"><i class="fa-solid fa-plus"></i><span>إضافة ${role === 'mentor' ? 'مرشد' : 'مستفيد'} جديد</span></button>
        ${list.map(m => { const id = esc(m.id); return memberCard(m, { secret: Store.get(`secrets/codes/${m.id}`), actions: `${full ? `<button class="btn xs send-cred" data-send-cred="${esc(id)}"><i class="fa-solid fa-share-nodes"></i> مشاركة البطاقة ومعلومات الدخول${m.credSentAt ? ' <i class="fa-solid fa-check-double" title="أُرسلت سابقاً"></i>' : ''}</button>` : ''}<button class="btn xs ghost" data-edit-member="${esc(id)}"><i class="fa-solid fa-pen"></i> تعديل</button>${full ? `<button class="btn xs ghost" data-regen="${esc(id)}" title="توليد رمز دخول جديد"><i class="fa-solid fa-key"></i> رمز جديد</button>` : ''}<button class="btn xs ghost danger" data-del-member="${esc(id)}"><i class="fa-solid fa-trash"></i> حذف</button>` }); }).join('')}
      </div>
    </div>`;
  }

  const CSV_COLS = [
    ['name', 'الاسم'], ['tagline', 'السطر التعريفي'], ['photo', 'رابط الصورة (Google Drive)'], ['bio', 'النبذة التعريفية'],
    ['areas', 'المجالات'], ['whatsapp', 'واتساب'], ['email', 'الإيميل'], ['linkedin', 'لينكدإن'], ['website', 'الموقع الشخصي'],
    ['twitter', 'تويتر'], ['instagram', 'أنستقرام']
  ];

  function csvTemplate(role) {
    const sample = role === 'mentor'
      ? ['م. أحمد مثال', 'مهندس برمجيات', 'https://drive.google.com/file/d/FILE_ID/view', 'نبذة تعريفية مطولة عن المرشد', 'البرمجة، ريادة الأعمال', '9665xxxxxxxx', 'name@example.com', 'https://linkedin.com/in/username', 'https://example.com', '', '']
      : ['سارة مثال', 'طالبة هندسة حاسب', 'https://drive.google.com/file/d/FILE_ID/view', 'نبذة تعريفية مطولة عن المستفيد', 'الذكاء الاصطناعي', '9665xxxxxxxx', 'name@example.com', '', '', '', ''];
    download(`ishraq-${role === 'mentor' ? 'mentors' : 'mentees'}-template.csv`, toCSV(CSV_COLS.map(c => c[1]), [sample]));
  }

  async function importCSV(file, role, cohortId, trackId) {
    const text = await readTextFile(file);
    const rows = parseCSV(text);
    if (rows.length < 2) return toast('الملف فارغ أو غير صالح', 'error');
    const head = rows[0].map(h => h.trim());
    const idx = CSV_COLS.map(([k, l]) => {
      let i = head.findIndex(h => h === l || h.toLowerCase() === k);
      if (i < 0) i = head.findIndex(h => h.startsWith(l.split(' ')[0]));
      return [k, i];
    });
    const nameIdx = idx.find(x => x[0] === 'name')[1];
    if (nameIdx < 0) return toast('لم يتم العثور على عمود «الاسم»', 'error');
    const items = rows.slice(1).map(r => {
      const d = {};
      idx.forEach(([k, i]) => { if (i >= 0) d[k] = String(r[i] ?? '').trim(); });
      if (d.whatsapp) d.whatsapp = toEnDigits(d.whatsapp);
      return d;
    }).filter(d => d.name && !d.name.includes('مثال'));
    if (!items.length) return toast('لم تتم إضافة أي بطاقة', 'error');
    const prog = openModal({ title: '<i class="fa-solid fa-spinner fa-spin"></i> جارٍ إضافة البطاقات', size: 'sm', dismissible: false, body: '<p class="confirm-msg" data-prog>...</p>' });
    const failed = [];
    for (let i = 0; i < items.length; i++) {
      $('[data-prog]', prog.el).textContent = `${i + 1} / ${items.length} — ${items[i].name}`;
      const r = await Data.addMember(role, cohortId, items[i], trackId);
      if (r.error) failed.push(`${items[i].name}: ${r.error}`);
    }
    prog.close();
    if (failed.length) openModal({ title: 'تمت الإضافة مع ملاحظات', size: 'md', body: `<p>أُضيفت ${items.length} بطاقة، وتعذّر إنشاء رمز الدخول لـ ${failed.length} منها. استخدم زر «رمز جديد» على بطاقاتهم لاحقاً.</p><ul>${failed.map(f => `<li>${esc(f)}</li>`).join('')}</ul>`, actions: [{ label: 'حسناً', cls: 'primary' }] });
    else toast(`تمت إضافة ${items.length} بطاقة بنجاح مع رموز الدخول`);
  }

  function addMember(role, cohortId, trackId) {
    const preview = Data.nextCode(role, cohortId).code;
    const fields = PROFILE_FIELDS.map(f => ({ ...f, label: typeof f.label === 'object' ? f.label[role] : f.label, wide: f.type === 'textarea' || f.k === 'photo' }));
    openModal({
      title: `<i class="fa-solid fa-plus"></i> ${role === 'mentor' ? 'مرشد' : 'مستفيد'} جديد <span class="code-chip">${preview}</span>`, size: 'lg',
      body: `<form class="form-grid"><p class="wide muted small">رقم العضوية يتولد آلياً، ويُنشأ للعضو رمز دخول سري (مثل <span class="num">${preview}-7K4Q9P</span>) يصله عبر «مشاركة البطاقة ومعلومات الدخول».</p>${fields.map(f => fieldInput(f)).join('')}</form>`,
      actions: [{
        label: 'حفظ البطاقة', cls: 'primary', onClick: async m => {
          const f = $('form', m.body);
          if (!validateForm(f)) return false;
          const btn = $('[data-act="0"]', m.el); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جارٍ الحفظ...';
          const mem = await Data.addMember(role, cohortId, readForm(f), trackId);
          if (mem.error) toast(`أُضيفت البطاقة ${mem.code} لكن تعذّر إنشاء رمز الدخول: ${mem.error}`, 'error');
          else toast(`تمت الإضافة — رمز الدخول ${mem.secret}`);
        }
      }, { label: 'إلغاء', cls: 'ghost' }]
    });
  }

  /* إرسال معلومات الدخول: صورة البطاقة + رسالة واتساب برقم العضوية */
  function credentialsText(m) {
    const role = m.role === 'mentor' ? 'المرشد' : 'المستفيد';
    const url = window.ISHRAQ_CONFIG.siteUrl || location.href.replace(/#.*$/, '');
    const code = Store.get(`secrets/codes/${m.id}`) || m.code;
    return `تحية طيبة عزيزي ${role}، تم إضافتك إلى منصة إشراق، يمكنك الدخول إلى المنصة وتعديل البيانات وإدارة حجوزات الجلسات الإرشادية وكتابة التقييمات عبر الدخول إلى الرابط ( ${url} ) والضغط على (دخول ${role}) واستخدام رمز الدخول الخاص بك (${code})`;
  }

  /* إرسال معلومات الدخول بالبريد لكل مرشد/مستفيد في الدفعة: رسالة مستقلة لكل شخص على بريده المسجل */
  const loginMailer = () => { const m = Store.get('loginMailer'); return m && /^https:\/\/script\.google(usercontent)?\.com\//.test(m.url || '') && m.secret ? m : null; };
  async function loginMailerDialog(then) {
    let code = '';
    try { code = await (await fetch('tools/credentials-mailer.gs', { cache: 'no-store' })).text(); } catch { code = ''; }
    const cur = Store.get('loginMailer') || {};
    openModal({
      title: '<i class="fa-solid fa-gear"></i> إعداد سكربت إرسال معلومات الدخول', size: 'lg',
      body: `<p class="muted small">سكربت <b>مستقل</b> عن سكربت الشهادات: مشروع Apps Script آخر برابط وسر خاصين به، يُرسل منه بريد معلومات الدخول للمرشدين والمستفيدين فقط.</p>
        <ol class="steps-list"><li>ادخل <b dir="ltr">script.google.com</b> بحساب Gmail الذي سيرسل الرسائل، واختر <b>مشروع جديد</b> (لا تستخدم مشروع الشهادات).</li>
        <li>انسخ الكود أدناه والصقه مكان الكود الموجود، وغيّر <code>SECRET</code> إلى سر طويل من اختيارك (غير سر الشهادات).</li>
        <li>اضغط <b>نشر ← عملية نشر جديدة ← تطبيق ويب</b>: «تنفيذ باسم: أنا»، «من يملك الوصول: أي شخص»، ووافق على الصلاحيات.</li>
        <li>انسخ الرابط الذي ينتهي بـ <code>/exec</code> والصقه هنا مع السر نفسه ثم احفظ، واضغط «اختبار الاتصال».</li></ol>
        <div class="field wide"><label>الكود <button type="button" class="btn xs ghost" data-copy-code><i class="fa-regular fa-copy"></i> نسخ</button></label><textarea readonly rows="7" dir="ltr">${esc(code || 'تعذّر تحميل tools/credentials-mailer.gs')}</textarea></div>
        <form class="form-grid" data-lm-form>
          <div class="field wide"><label>رابط تطبيق الويب</label><input name="url" dir="ltr" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(cur.url || '')}"></div>
          <div class="field"><label>السر (نفس SECRET في الكود)</label><input name="secret" dir="ltr" value="${esc(cur.secret || '')}"></div>
          <div class="field"><label>اسم المرسِل الظاهر للمستلم</label><input name="name" value="${esc(cur.name || 'برنامج إشراق')}"></div></form>`,
      onOpen: md => md.body.addEventListener('click', async e => { if (e.target.closest('[data-copy-code]')) { try { await navigator.clipboard.writeText(code); toast('تم نسخ الكود'); } catch { toast('انسخه يدوياً من الصندوق', 'error'); } } }),
      actions: [{
        label: 'حفظ', cls: 'primary', onClick: md => {
          const f = $('[data-lm-form]', md.body), v = { url: f.url.value.trim(), secret: f.secret.value.trim(), name: f.name.value.trim() };
          if (!v.url && !v.secret) { Store.remove('loginMailer'); toast('أُلغي الإعداد'); return; }
          if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(v.url)) { toast('الرابط يجب أن يكون رابط تطبيق ويب من script.google.com', 'error'); return false; }
          if (v.secret.length < 8) { toast('اختر سراً من 8 أحرف على الأقل', 'error'); return false; }
          Store.set('loginMailer', v); Security.log('إعداد سكربت معلومات الدخول'); toast('تم الحفظ'); if (then) setTimeout(then, 250);
        }
      }, {
        label: 'اختبار الاتصال', cls: 'ghost', onClick: async md => {
          const f = $('[data-lm-form]', md.body);
          try { await Enroll.ping({ url: f.url.value.trim(), secret: f.secret.value.trim() }); toast('السكربت يستجيب ✔'); } catch (e) { toast(e.message, 'error'); }
          return false;
        }
      }, { label: 'إغلاق', cls: 'ghost' }]
    });
  }
  const MAIL_ALL = {
    subject: 'معلومات الدخول إلى منصة إشراق — {cohort}',
    body: 'السلام عليكم ورحمة الله وبركاته،\n\nعزيزنا {name}،\nتمت إضافتك {role} في {cohort} ببرنامج إشراق، وهذه بيانات دخولك الخاصة بك (ونأمل ألّا تشاركها مع أحد):\n\nرابط المنصة: {site}\nرقم العضوية: {code}\nرمز الدخول السري: {secret}\n\nطريقة الدخول:\n1) افتح رابط المنصة.\n2) في الصفحة الرئيسية اضغط زر «دخول {rolebtn}».\n3) أدخل رمز الدخول السري أعلاه.\nبعد الدخول يمكنك تعديل بياناتك وإدارة حجوزات الجلسات وكتابة التقييمات.\n\nمع أطيب التمنيات،\nإدارة برنامج إشراق'
  };
  async function mailAllCredentials(c, role, trackId) {
    const label = role === 'mentor' ? 'المرشدين' : 'المستفيدين';
    const list = Data.scopeMembers(role, c.id, trackId);
    if (!list.length) return toast(`لا يوجد ${label} في هذه الدفعة`, 'error');
    const mailer = loginMailer();
    if (!mailer) return loginMailerDialog(() => mailAllCredentials(c, role));
    const withMail = list.filter(m => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(m.email || '').trim())), without = list.filter(m => !withMail.includes(m));
    if (!withMail.length) return toast('لا يوجد بريد مسجل لأي منهم؛ أضف البريد من «تعديل»', 'error');
    const fill = (t, m, code) => String(t).replace(/\{(name|role|rolebtn|cohort|code|secret|site)\}/g, (_, k) => ({ name: m.name, role: role === 'mentor' ? 'مرشداً' : 'مستفيداً', rolebtn: role === 'mentor' ? 'المرشد' : 'المستفيد', cohort: `${c.name} ${c.year || ''}`.trim(), code: m.code || '', secret: code || '', site: window.ISHRAQ_CONFIG.siteUrl || location.href.replace(/#.*$/, '') }[k]));
    openModal({
      title: `<i class="fa-regular fa-envelope"></i> إرسال معلومات الدخول — ${label} ${esc(c.name)}`, size: 'lg',
      body: `<div class="mail-rcpt">${withMail.map(m => `<span class="chip">${esc(m.name)} <small dir="ltr">${esc(m.email)}</small></span>`).join('')}</div>
        ${without.length ? `<p class="warn-note small">بلا بريد مسجل ولن تصلهم الرسالة: ${without.map(m => esc(m.name)).join('، ')}</p>` : ''}
        <form class="form-grid one">
          <div class="field"><label>العنوان</label><input name="subject" value="${esc(MAIL_ALL.subject)}"></div>
          <div class="field"><label>نص الرسالة (تُرسل لكل شخص على حدة برمزه الخاص)</label><textarea name="body" rows="13">${esc(MAIL_ALL.body)}</textarea>
            <small class="hint">المتغيرات: <code>{name}</code> <code>{role}</code> <code>{rolebtn}</code> <code>{cohort}</code> <code>{code}</code> رقم العضوية، <code>{secret}</code> رمز الدخول، <code>{site}</code> رابط المنصة.</small></div>
        </form><div class="mail-progress muted small"></div>`,
      actions: [{
        label: `<i class="fa-solid fa-paper-plane"></i> إرسال إلى ${withMail.length}`, cls: 'primary', onClick: async mm => {
          const f = $('form', mm.body), subject = f.subject.value.trim(), body = f.body.value, prog = $('.mail-progress', mm.body);
          if (!subject || !body.trim()) { toast('اكتب العنوان والنص', 'error'); return false; }
          const btn = $('[data-act="0"]', mm.el); btn.disabled = true;
          let ok = 0; const fail = [];
          prog.textContent = 'جارٍ اختبار الاتصال بسكربت البريد...';
          try { await Enroll.ping(mailer); } catch (e) { prog.innerHTML = `<span class="err-hint">${esc(e.message)}</span>`; btn.disabled = false; return false; }
          for (const [i, m0] of withMail.entries()) {
            prog.textContent = `جارٍ الإرسال ${i + 1} من ${withMail.length}...`;
            try {
              let m = m0, code = Store.get(`secrets/codes/${m.id}`);
              if (!code && Security.secure()) { await Security.createMemberAccount(m); m = Data.member(m.id); code = Store.get(`secrets/codes/${m.id}`); }
              code = code || m.code;
              if (!code) throw new Error('لا يوجد رمز دخول');
              await Enroll.sendDirect(m.email.trim(), fill(subject, m, code), fill(body, m, code), mailer);
              Store.update(`members/${m.id}`, { credSentAt: Date.now(), credMailedAt: Date.now() }); ok++;
            } catch (e) { fail.push(`${m0.name}: ${e.message || e}`); }
          }
          Security.log('إرسال معلومات الدخول بالبريد', `${ok} ${label}`);
          if (fail.length) { prog.innerHTML = `<span class="err-hint">أُرسلت ${ok}، وتعذّر ${fail.length}:<br>${fail.map(esc).join('<br>')}</span>`; toast(`أُرسلت ${ok} وتعذّر ${fail.length}`, 'error'); btn.disabled = false; return false; }
          toast(`أُرسلت معلومات الدخول إلى ${ok} من ${label}`);
        }
      }, { label: 'إغلاق', cls: 'ghost' }]
    });
  }

  async function sendCredentials(m) {
    if (!m) return;
    if (!Store.get(`secrets/codes/${m.id}`) && Security.secure()) {
      const ok = await confirmDialog('لا يوجد رمز دخول لهذا العضو بعد. هل تريد إنشاء رمز الآن؟', { ok: 'إنشاء الرمز' });
      if (!ok) return;
      try { await Security.createMemberAccount(m); m = Data.member(m.id); } catch (e) { return toast(Security.authMsg(e), 'error'); }
    }
    let blob = null;
    const file = `ishraq-${m.role === 'mentor' ? 'mentor' : 'mentee'}-card.png`;
    const markSent = () => Store.update(`members/${m.id}`, { credSentAt: Date.now() });
    const copyText = async text => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } };
    const modal = openModal({
      title: `<i class="fa-solid fa-share-nodes"></i> مشاركة البطاقة ومعلومات الدخول — ${esc(m.name)}`, size: 'md',
      body: `<div class="cred">
        <div class="cred-preview"><div class="cred-loading"><i class="fa-solid fa-spinner fa-spin"></i> جارٍ تجهيز صورة البطاقة...</div></div>
        <div class="field"><label>نص الرسالة${m.whatsapp ? ` <small class="muted">(واتساب العضو: <span dir="ltr">${esc(m.whatsapp)}</span>)</small>` : ''}</label><textarea name="msg" rows="6">${esc(credentialsText(m))}</textarea></div>
        <p class="hint cred-hint"><i class="fa-solid fa-circle-info"></i> «مشاركة الصورة والرسالة» تفتح قائمة المشاركة في جهازك لإرسال الصورة والنص معاً (واتساب أو غيره). إذا لم يدعم المتصفح مشاركة الصور، تُنزّل الصورة ويُنسخ النص لتلصقهما في المحادثة.</p>
      </div>`,
      actions: [
        {
          label: '<i class="fa-solid fa-share-nodes"></i> مشاركة الصورة والرسالة', cls: 'primary', onClick: async md => {
            if (!blob) { toast('انتظر حتى تجهز صورة البطاقة', 'error'); return false; }
            const text = $('[name=msg]', md.body).value;
            const f = new File([blob], file, { type: 'image/png' });
            let canFiles = false;
            try { canFiles = !!(navigator.canShare && navigator.canShare({ files: [f] })); } catch { /* ignore */ }
            if (canFiles) {
              try { await navigator.share({ files: [f], text }); markSent(); return; }
              catch (e) { if (e.name === 'AbortError') return false; }
            }
            // بديل: تنزيل الصورة ونسخ النص
            download(file, blob);
            const ok = await copyText(text);
            markSent();
            toast(ok ? 'تم تنزيل صورة البطاقة ونسخ نص الرسالة — الصقهما في المحادثة' : 'تم تنزيل صورة البطاقة — انسخ نص الرسالة وأرسله معها');
            return false;
          }
        },
        { label: '<i class="fa-solid fa-download"></i> تنزيل البطاقة', cls: 'ghost', onClick: () => { if (blob) download(file, blob); return false; } }
      ]
    });
    try {
      const r = await CardImage.toBlob(m);
      blob = r.blob;
      const prev = $('.cred-preview', modal.el);
      if (prev) prev.innerHTML = `<img src="${URL.createObjectURL(blob)}" alt="بطاقة ${esc(m.name)}">${r.photoFailed ? '<p class="hint err-hint">تعذّر تضمين الصورة الشخصية من Google Drive، وظهرت الأحرف الأولى بدلاً منها.</p>' : ''}`;
    } catch (e) {
      console.error(e);
      const prev = $('.cred-preview', modal.el);
      if (prev) prev.innerHTML = '<p class="hint err-hint">تعذّر إنشاء صورة البطاقة.</p>';
    }
  }

  // الشبكة: لكل مرشد مستفيد واحد أو أكثر، ولكل مستفيد مرشد واحد فقط
  // الشبكة محفوظة لكل دفعة؛ كل مسار تخصصي (أو الدفعة العامة) يرى ويحفظ مرشديه فقط
  const netScopeIds = (c, trackId) => new Set(Data.scopeMembers('mentor', c, trackId).map(m => m.id));
  const netFromStore = (c, trackId) => { const ids = netScopeIds(c, trackId); return Object.fromEntries(Object.entries(Store.get(`network/${c}`) || {}).filter(([k]) => ids.has(k)).map(([k, v]) => [k, Data.netIds(v)]).filter(([, v]) => v.length)); };
  const netNorm = draft => JSON.stringify(Object.entries(draft).filter(([, v]) => v.length).map(([k, v]) => [k, [...v].sort()]).sort());
  function networkBlock(c, track) {
    const tid = track?.id || '';
    const inScope = m => (Data.track(m.track)?.cohort === c.id ? m.track : '') === tid;
    const mentors = Data.members('mentor', c.id).filter(inScope), mentees = Data.members('mentee', c.id).filter(inScope);
    const netKey = `${c.id}|${tid}`;
    if (ui.netCohort !== netKey) { ui.netCohort = netKey; ui.netDraft = netFromStore(c.id, tid); }
    const draft = ui.netDraft;
    const used = new Set(Object.values(draft).flat());
    const dirty = netNorm(draft) !== netNorm(netFromStore(c.id, tid));
    const nameOf = id => Data.member(id)?.name || 'محذوف';
    return `<div class="network-block">
      <div class="block-head"><h3>الشبكة: ربط المرشدين بالمستفيدين${track ? ` — ${esc(track.name)}` : ''}</h3>
      <div class="head-actions">${exportBar(`network:${c.id}`)}<button class="btn primary" data-save-net ${dirty ? '' : 'disabled'}><i class="fa-solid fa-floppy-disk"></i> حفظ الشبكة</button></div></div>
      <p class="muted small">يمكن ربط المرشد الواحد بأكثر من مستفيد (أضف مستفيداً آخر من القائمة تحت أسماء مستفيديه)، أما المستفيد فله مرشد واحد فقط.</p>
      ${dirty ? '<p class="warn-note"><i class="fa-solid fa-triangle-exclamation"></i> توجد تعديلات غير محفوظة</p>' : ''}
      ${!mentors.length ? emptyState('أضف المرشدين أولاً', 'fa-user-tie') : `<div class="net-head"><span>المرشد</span><span></span><span>المستفيدون</span></div>
      <ul class="net-list">${mentors.map(m => {
        const ids = draft[m.id] || [];
        const opts = mentees.filter(x => !used.has(x.id));
        return `<li>${miniMember(m)}<i class="fa-solid fa-xmark net-x"></i>
          <div class="net-pick">
            ${ids.length ? `<div class="net-mentees">${ids.map(id => `<span class="chip net-chip">${esc(nameOf(id))}<button class="icon-btn danger" data-unassign="${esc(m.id)}|${esc(id)}" title="إلغاء التعيين"><i class="fa-solid fa-link-slash"></i></button></span>`).join('')}</div>` : ''}
            <select data-net="${esc(m.id)}"><option value="">${ids.length ? '＋ إضافة مستفيد آخر' : '— اختر المستفيد —'}</option>${opts.map(x => `<option value="${esc(x.id)}">${esc(x.name)} (${x.code})</option>`).join('')}</select>
          </div></li>`;
      }).join('')}</ul>
      <p class="muted small">المستفيدون غير المعيّنين: ${mentees.filter(x => !used.has(x.id)).map(x => esc(x.name)).join('، ') || 'لا يوجد'}</p>`}
    </div>`;
  }

  function editCohort(c) {
    const cohorts = Data.cohorts();
    const num = c ? c.num : Math.max(0, ...cohorts.map(x => x.num)) + 1;
    const year = c ? c.year : Math.max(2024, ...cohorts.map(x => +x.year || 0)) + 1;
    openModal({
      title: c ? 'تعديل الدفعة' : 'إضافة دفعة جديدة', size: 'sm',
      body: `<form class="form-grid one">
        ${fieldInput({ k: 'name', label: 'اسم الدفعة', required: true }, c?.name || `الدفعة ${ORDINALS[num - 1] || num}`)}
        ${fieldInput({ k: 'year', label: 'السنة', type: 'number', required: true }, String(year))}
        <p class="muted small">رقم الدفعة في رموز العضوية: <b>${num}</b> (مثال: M${num}11 و B${num}11)</p>
      </form>`,
      actions: [{
        label: 'حفظ', cls: 'primary', onClick: m => {
          const f = $('form', m.body);
          if (!validateForm(f)) return false;
          const v = readForm(f);
          if (c) Store.update(`cohorts/${c.id}`, { name: v.name, year: +toEnDigits(v.year) });
          else { const id = 'c' + num; Store.set(`cohorts/${id}`, { id, num, name: v.name, year: +toEnDigits(v.year) }); }
        }
      }, { label: 'إلغاء', cls: 'ghost' }]
    });
  }

  /* =============== 3) الجلسات =============== */
  function cohortFilter(key) {
    return `<div class="chip-filter">${[{ id: 'all', name: 'كل الدفعات' }, ...Data.cohorts()].map(c => `<button class="${ui[key] === c.id ? 'active' : ''}" data-filter="${esc(key)}" data-val="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div>`;
  }
  const inCohort = (key, m) => ui[key] === 'all' || m.cohort === ui[key];
  // نطاق المسار داخل الدفعة المختارة: null = كل الدفعة (أو كل الدفعات)، '' = الدفعة العامة، غير ذلك = رقم مسار
  const inTrack = (m, cid, tid) => (Data.track(m.track)?.cohort === cid ? m.track : '') === tid;
  const sessTrack = () => (ui.sessCohort !== 'all' && Data.tracks(ui.sessCohort).length ? (Data.track(ui.sessTrack)?.cohort === ui.sessCohort ? ui.sessTrack : '') : null);
  const revTrack = () => (ui.revCohort !== 'all' && Data.tracks(ui.revCohort).length && ui.revTrack !== '*' && (ui.revTrack === '' || Data.track(ui.revTrack)?.cohort === ui.revCohort) ? ui.revTrack : null);
  const inSess = m => inCohort('sessCohort', m) && (sessTrack() === null || inTrack(m, ui.sessCohort, sessTrack()));
  const inRev = m => inCohort('revCohort', m) && (revTrack() === null || inTrack(m, ui.revCohort, revTrack()));
  // أزرار فرز المسار: الدفعة العامة وكل مسار تخصصي (withAll يضيف «كل الدفعة»)
  function trackFilter(key, cid, withAll) {
    const items = [...(withAll ? [{ id: '*', name: 'كل الدفعة', icon: 'fa-layer-group' }] : []), { id: '', name: 'الدفعة العامة', icon: 'fa-people-group' }, ...Data.tracks(cid).map(t => ({ id: t.id, name: t.name, icon: 'fa-briefcase' }))];
    const cur = key === 'sessTrack' ? sessTrack() : (revTrack() ?? '*');
    return `<div class="track-tabs sess-tracks">${items.map(x => `<button class="${cur === x.id ? 'active' : ''}" data-filter="${esc(key)}" data-val="${esc(x.id)}"><i class="fa-solid ${x.icon}"></i> ${esc(x.name)}</button>`).join('')}</div>`;
  }

  P.sessions = () => {
    if (!Security.can('sessions')) return proxyPanel();   // مشرف يملك صلاحية الإضافة النيابية فقط
    const cid = ui.sessCohort, tid = sessTrack();
    const sessMentors = t => (cid === 'all' ? Data.members('mentor') : Data.cohortMembers('mentor', cid).filter(m => t === null || inTrack(m, cid, t)));
    const bookingsOf = ms => { const ids = new Set(ms.map(m => m.id)); return Data.bookings().filter(b => ids.has(b.mentorId) && (cid === 'all' || !b.cohort || b.cohort === cid)); };
    const whole = sessMentors(null), mentors = sessMentors(tid);
    const ids = new Set(mentors.map(m => m.id)), all = bookingsOf(mentors);
    const sel = mentors.find(m => m.id === ui.sessMentor);
    const tr = tid === null ? null : Data.track(tid);
    const scopeName = tr ? tr.name : 'الدفعة العامة';
    // المرشدون وإحصاءاتهم للنطاق المفتوح (الدفعة العامة أو مسار)
    const people = () => `<h3 class="sub">المرشدون</h3>
      ${mentors.length ? `<div class="icon-people">${(() => {
        // مرشد له أكثر من مستفيد: المنجز والمتبقي يشملان كل مستفيديه (3 جلسات لكل مستفيد)
        const card = m => {
          const st = Data.stats(Data.bookings({ mentorId: m.id })), n = Math.max(1, Data.menteesOf(m.id).length);
          return `<button class="person ${ui.sessMentor === m.id ? 'active' : ''}" data-sess-mentor="${esc(m.id)}">${avatar(m, 'lg')}<b>${esc(m.name)}</b><small>${st.done}/${3 * n} منجزة</small></button>`;
        };
        const multi = mentors.filter(m => Data.menteesOf(m.id).length > 1), single = mentors.filter(m => Data.menteesOf(m.id).length <= 1);
        return single.map(card).join('') + (multi.length ? `<span class="people-sub-label">مرشدين بأكثر من مستفيد</span>${multi.map(card).join('')}` : '');
      })()}</div>` : emptyState('لا يوجد مرشدون', 'fa-user-tie')}`;
    const detail = `${statsBoxes(Data.stats(all), true, { clickable: true, active: ui.sessStat })}
      <div class="extra-stat-wrap">${extraStatTile(ids)}</div>
      ${ui.extraStat ? extraStatTable(ids) : ''}
      ${ui.sessStat ? statList(all, ui.sessStat) : '<p class="muted small"><i class="fa-solid fa-hand-pointer"></i> اضغط على أي مربع لعرض الجلسات المندرجة تحته.</p>'}
      ${people()}`;
    // دفعة فيها مسارات: إحصائية شاملة للسنة أولاً، ثم تبويبات الدفعة العامة والمسارات لكل منها إحصاءاته ونطاقاته وجلساته
    const body = tid === null ? `<div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-chart-pie"></i> إحصائية عامة لجميع الجلسات</h2>${exportBar('sessions')}</div>
      ${cohortFilter('sessCohort')}${detail}</div>`
      : `<div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-chart-pie"></i> إحصائية السنة الشاملة — ${esc(Data.cohort(cid)?.name || '')} <small class="muted">(تشمل المسارات التخصصية)</small></h2></div>
      ${cohortFilter('sessCohort')}
      ${statsBoxes(Data.stats(bookingsOf(whole)), true)}</div>
      <div class="panel">
      <div class="panel-head"><h2><i class="fa-solid ${tr ? 'fa-briefcase' : 'fa-people-group'}"></i> إحصائيات ${esc(scopeName)}</h2>${exportBar('sessions')}</div>
      ${trackFilter('sessTrack', cid, false)}${detail}</div>`;
    return `${proxyPanel()}${body}
    ${bandsPanel()}
    ${extraAdminPanel()}
    ${sel ? mentorSessions(sel) : ''}`;
  };

  /* ===== إضافة جلسة منجزة نيابةً عن المرشد (بصلاحية يمنحها المشرف الرئيسي) ===== */
  function proxyPanel() {
    if (!Security.can('proxy')) return '';
    const open = proxyOpen();
    return `<div class="panel"><div class="panel-head"><h2><i class="fa-solid fa-user-pen"></i> إضافة جلسة منجزة نيابةً عن المرشد</h2>
      <button class="btn primary" data-proxy-add><i class="fa-solid fa-plus"></i> إضافة جلسة منجزة</button></div>
      <p class="muted small">عند تأخر المرشد في إضافة الجلسة أو تحديثها: اختر المرشد والمستفيد ورقم الجلسة وتاريخها، فتُسجَّل منجزة وتُحتسب للطرفين وفي الإحصاءات دون حاجة لمصادقة أي منهما.</p>
      ${open.length ? `<h3 class="sub"><i class="fa-solid fa-hourglass-end"></i> جلسات مجدولة لم تُحدَّث <span class="count">${open.length}</span></h3>
        <div class="table-wrap"><table class="table rtable"><thead><tr><th>المرشد</th><th>المستفيد</th><th>الجلسة</th><th>التاريخ</th><th>الحالة</th><th></th></tr></thead><tbody>
        ${open.map(b => `<tr><td data-l="المرشد">${esc(Data.member(b.mentorId)?.name || '—')}</td><td data-l="المستفيد">${esc(Data.member(b.menteeId)?.name || '—')}</td><td data-l="الجلسة">${sessionName(b.session)}</td><td data-l="التاريخ">${fmtDate(b.date)}</td><td data-l="الحالة">${bookingPill(b)}</td><td>${proxyDoneBtn(b)}</td></tr>`).join('')}
        </tbody></table></div>` : ''}</div>`;
  }

  // الجلسات المجدولة (غير الإضافية) التي انقضى موعدها ولم تُحسم
  const proxyOpen = () => Data.bookings().filter(b => b.status === 'upcoming' && b.date <= todayISO() && Data.member(b.mentorId))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const proxyDoneBtn = b => (b.status === 'upcoming' ? `<button class="btn xs success" data-proxy-done="${esc(b.id)}"><i class="fa-solid fa-circle-check"></i> تحويل إلى منجزة</button>` : '');

  async function proxyComplete(id) {
    const b = Store.get(`bookings/${id}`);
    if (!b || b.status !== 'upcoming') return toast('الجلسة لم تعد قادمة');
    if (b.date > todayISO()) return toast('لا يمكن إنجاز جلسة موعدها في المستقبل');
    const mentor = Data.member(b.mentorId), mentee = Data.member(b.menteeId);
    if (!(await confirmDialog(`تحويل ${Data.bookingName(b)} (${mentor?.name || ''} و${mentee?.name || ''}) إلى منجزة دون تأكيد الطرفين؟`))) return;
    const now = Date.now();
    Store.update(`bookings/${id}`, { status: 'done', doneByMentor: now, doneByMentee: now, statusTs: now, statusBy: 'admin', proxyBy: Security.adminName(), proposal: null });
    const txt = `حدّثت الإدارة ${Data.bookingName(b)} إلى منجزة بتاريخ ${fmtDate(b.date)} بين المرشد ${mentor?.name || ''} والمستفيد ${mentee?.name || ''}`;
    mentor && Data.notify(mentor.id, txt, { icon: 'fa-circle-check' }); mentee && Data.notify(mentee.id, txt, { icon: 'fa-circle-check' });
    Security.log('تحويل جلسة إلى منجزة نيابةً عن المرشد', mentor?.name || b.mentorId, `${Data.bookingName(b)} · ${b.date} · ${mentee?.name || ''}`);
    toast('تم تحويل الجلسة إلى منجزة');
    lastRoot && render(lastRoot);
  }

  function proxyDialog() {
    const mentors = Data.members('mentor').sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
    if (!mentors.length) return toast('لا يوجد مرشدون');
    const menteeBoxes = mid => {
      const xs = Data.menteesOf(mid);
      return xs.length ? xs.map(x => `<label class="perm-item"><input type="checkbox" name="mentee_${esc(x.id)}" ${xs.length === 1 ? 'checked' : ''}> <span><b>${esc(x.name)}</b></span></label>`).join('')
        : '<p class="muted small">لا يوجد مستفيد مرتبط بهذا المرشد في الشبكة.</p>';
    };
    openModal({
      title: '<i class="fa-solid fa-user-pen"></i> إضافة جلسة منجزة نيابةً عن المرشد', size: 'md',
      body: `<form class="form-grid one">
        <div class="field"><label>المرشد</label><select name="mentor"><option value="">— اختر المرشد —</option>${mentors.map(m => `<option value="${esc(m.id)}">${esc(m.name)}${Data.cohort(m.cohort) ? ` — ${esc(Data.cohort(m.cohort).name)}` : ''}</option>`).join('')}</select></div>
        <div class="field"><label>المستفيد</label><div class="perm-list" id="proxy-mentees"><p class="muted small">اختر المرشد أولاً.</p></div></div>
        <div class="field"><label>رقم الجلسة</label><select name="session">${Bands.SESSIONS.map(n => `<option value="${n}">${sessionName(n)}</option>`).join('')}</select></div>
        <div class="field"><label>تاريخ الجلسة</label><input type="date" name="date" max="${todayISO()}" value="${todayISO()}"></div>
        <div class="field"><label>وقت البداية</label><input type="time" name="start" value="20:00"></div>
        <div class="field"><label>وقت النهاية</label><input type="time" name="end" value="21:00"></div>
        <p class="muted small">تُسجَّل الجلسة «منجزة» وتُحتسب في حساب المرشد والمستفيد وفي الإحصاءات، مع توثيق اسمك كمن أضافها. إن وُجد حجز قادم لنفس الجلسة يُحوَّل إلى منجز.</p>
      </form>`,
      onOpen: m => $('[name=mentor]', m.body).addEventListener('change', e => { $('#proxy-mentees', m.body).innerHTML = e.target.value ? menteeBoxes(e.target.value) : '<p class="muted small">اختر المرشد أولاً.</p>'; }),
      actions: [{ label: 'تسجيل الجلسة منجزة', cls: 'primary', onClick: m => {
        const v = readForm($('form', m.body));
        const mentor = Data.member(v.mentor);
        const mentees = Data.menteesOf(v.mentor).filter(x => v[`mentee_${x.id}`]);
        if (!mentor) { toast('اختر المرشد'); return false; }
        if (!mentees.length) { toast('اختر مستفيداً واحداً على الأقل'); return false; }
        if (!v.date || v.date > todayISO()) { toast('تاريخ الجلسة المنجزة يجب ألا يكون في المستقبل'); return false; }
        if (!v.start || !v.end || v.end <= v.start) { toast('تحقق من وقتي البداية والنهاية'); return false; }
        const n = Number(v.session), by = Security.adminName(), now = Date.now(), added = [];
        mentees.forEach(x => {
          const cohort = x.cohort || mentor.cohort || null;
          const cur = Data.bookings({ mentorId: mentor.id, menteeId: x.id, cohort }).find(b => b.session === n && ['upcoming', 'done'].includes(b.status));
          if (cur?.status === 'done') { toast(`${x.name}: ${sessionName(n)} منجزة مسبقاً`); return; }
          const done = { date: v.date, start: v.start, end: v.end, status: 'done', doneByMentor: now, doneByMentee: now, statusTs: now, statusBy: 'admin', proxyBy: by };
          if (cur) Store.update(`bookings/${cur.id}`, { ...done, proposal: null });
          else {
            const id = `p_${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`;
            Store.set(`bookings/${id}`, { id, mentorId: mentor.id, menteeId: x.id, ...(cohort ? { cohort } : {}), session: n, ts: now, ...done });
          }
          const txt = `سجّلت الإدارة ${sessionName(n)} منجزة بتاريخ ${fmtDate(v.date)} بين المرشد ${mentor.name} والمستفيد ${x.name}`;
          Data.notify(mentor.id, txt, { icon: 'fa-circle-check' }); Data.notify(x.id, txt, { icon: 'fa-circle-check' });
          added.push(x.name);
        });
        if (added.length) { Security.log('إضافة جلسة منجزة نيابةً عن المرشد', mentor.name, `${sessionName(n)} · ${v.date} · ${added.join('، ')}`); toast(`تمت إضافة ${sessionName(n)} منجزة (${added.length})`); lastRoot && render(lastRoot); }
        return !!added.length;
      } }, { label: 'إلغاء', cls: 'ghost' }]
    });
  }

  /* ===== إطلاق الدفعة ونطاقات متابعة التعثر ===== */
  function bandsPanel() {
    const cohorts = Data.cohorts();
    if (!cohorts.length) return '';
    const cid = ui.sessCohort !== 'all' && Data.cohort(ui.sessCohort) ? ui.sessCohort : cohorts[cohorts.length - 1].id;
    const c = Data.cohort(cid);
    const L = Bands.launch(cid);
    const tid = ui.sessCohort !== 'all' ? sessTrack() : null;
    const mentors = Data.members('mentor', cid).filter(m => tid === null || inTrack(m, cid, tid));
    const now = Date.now();
    const person = m => `<span class="bp">${avatar(m, 'sm')}<b>${esc(m.name)}</b></span>`;
    const head = `<div class="panel-head"><h2><i class="fa-solid fa-layer-group"></i> نطاقات متابعة الجلسات — ${esc(c.name)}${tid === null ? '' : ` · ${esc(tid ? Data.track(tid)?.name : 'الدفعة العامة')}`}</h2>
      ${L ? `<div class="head-actions"><span class="pill st-done"><i class="fa-solid fa-rocket"></i> أُطلقت ${fmtTs(L.ts)}</span>${Bands.archivedAt(cid) ? '<span class="pill st-absent-mentee"><i class="fa-solid fa-box-archive"></i> مؤرشفة</span>' : ''}</div>` : ''}</div>
      ${ui.sessCohort === 'all' && cohorts.length > 1 ? '<p class="muted small">تُعرض أحدث دفعة؛ اختر دفعة من الأعلى لعرض نطاقاتها.</p>' : ''}`;
    const cst = Data.stats(Data.bookings({ cohort: cid }).filter(b => mentors.some(m => m.id === b.mentorId)));
    const launchBox = L ? `<p class="small"><i class="fa-solid fa-circle-check"></i> الجلسات المنجزة في الدفعة: <b>${cst.done}</b> · ساعات: <b>${cst.hours}</b> <span class="muted">(تطابق إحصاءات الجلسات في الأعلى عند اختيار هذه الدفعة)</span></p><p class="muted small">الأسبوع الحالي منذ الإطلاق: <b>${Bands.weekOf(now, L.ts)}</b>. يُصنَّف المرشد حسب موعد انعقاد الجلسة فعلياً (بعد مصادقة الطرفين على إتمامها) وليس موعد إضافة المواعيد، ومن لم تنعقد جلسته ينتقل تلقائياً بين النطاقات مع مرور الأسابيع. اضغط على اسم المرشد لعرض حالته وإرسال تذكير.</p>`
      : `<div class="launch-box"><i class="fa-solid fa-rocket"></i><div><b>لم تُطلق هذه الدفعة بعد</b>
      <p>يبدأ حساب المدد بعد الضغط على «إطلاق الدفعة» من صفحة الدفعات (زر أخضر في شريط الدفعة): فترة الجلسة الأولى الأسابيع 1-4، والثانية 5-8، والثالثة 9-12.</p></div>
      <button class="btn primary" data-goto-cohorts="${esc(cid)}"><i class="fa-solid fa-people-group"></i> الانتقال لصفحة الدفعات</button></div>`;

    // تصنيف المرشدين حسب إنجاز الجلسة (الجلسة المنجزة = صادق عليها الطرفان، كما في Bands.heldAt) مع التذكير لمن لم ينجز
    const doneFor = n => mentors.filter(m => Bands.heldAt(m.id, n) != null);
    const undoneFor = n => mentors.filter(m => Bands.heldAt(m.id, n) == null);
    const none = mentors.filter(m => Bands.SESSIONS.every(n => Bands.heldAt(m.id, n) == null));
    const boxes = [
      ...Bands.SESSIONS.map(n => ({ k: 's' + n, n, label: `أنجزوا ${sessionName(n)}`, icon: 'fa-circle-check', yes: doneFor(n), no: undoneFor(n), noLabel: `لم ينجزوا ${sessionName(n)}` })),
      { k: 'none', label: 'لم ينجزوا أي جلسة', icon: 'fa-circle-xmark', yes: none, no: [], warn: true }
    ];
    const open = boxes.find(x => x.k === ui.bandStat);
    const noRow = (m, n) => `<span class="bp-act">${person(m)}${m.whatsapp
      ? `<a class="btn xs wa" href="${esc(waLink(m.whatsapp, remindBody(m, n)))}" target="_blank" rel="noopener" title="تذكير ${esc(m.name)} عبر واتساب"><i class="fa-brands fa-whatsapp"></i> واتساب</a>`
      : '<button class="btn xs wa" disabled title="لا يوجد رقم واتساب"><i class="fa-brands fa-whatsapp"></i> واتساب</button>'}</span>`;
    const stats = `<div class="add-stats">${boxes.map(x => `<button class="add-stat ${x.warn ? 'warn' : ''} ${ui.bandStat === x.k ? 'active' : ''}" data-band-stat="${esc(x.k)}">
        <i class="fa-solid ${x.icon}"></i><b>${x.yes.length}<small>/${mentors.length}</small></b><span>${x.label}</span><i class="fa-solid fa-chevron-down arrow"></i></button>`).join('')}</div>
      ${open ? `<div class="add-stat-list"><h4>${open.label} <span class="count">${open.yes.length}</span></h4>
        ${open.yes.length ? `<div class="bp-list">${open.yes.map(person).join('')}</div>` : '<p class="muted small">لا أحد</p>'}
        ${open.no.length ? `<hr><h4 class="muted">${open.noLabel} <span class="count">${open.no.length}</span>
          <button class="btn xs primary" data-remind-all="${esc(open.n)}" data-ids="${esc(open.no.map(m => m.id).join(','))}"><i class="fa-regular fa-envelope"></i> تذكير الجميع بالبريد</button></h4>
          <div class="bp-list">${open.no.map(m => noRow(m, open.n)).join('')}</div>` : ''}</div>` : ''}`;

    const rows = Bands.SESSIONS.map(n => {
      const start = L ? Bands.windowStart(L.ts, n) : null;
      const sts = L ? mentors.map(m => ({ m, st: Bands.matrix(m, n, now) })) : [];
      const cols = Bands.LEVELS.map(lv => {
        // يُصنَّف المرشد في عمود أسبوع إضافته لأول موعد؛ ومن لم يضف يظهر فقط بعد انقضاء الأسبوعين الأولين (من الأسبوع الثالث فما بعد) في عمود أسبوعه الحالي
        const inBand = sts.filter(x => x.st.level && x.st.level.k === lv.k && (x.st.held || x.st.week >= 3));
        return `<div class="band ${lv.cls}"><header><i class="fa-solid ${lv.icon}"></i><b>${lv.name}</b><small>${lv.period}</small><em>${inBand.length}</em></header>
          <ul>${inBand.map(({ m, st }) => `<li class="${st.held ? 'added' : 'waiting'}" data-band-mentor="${esc(m.id)}" data-session="${esc(n)}" title="${st.held ? 'انعقدت الجلسة' : 'لم تنعقد الجلسة بعد'}">${person(m)}</li>`).join('')}</ul></div>`;
      }).join('');
      const pending = sts.filter(x => x.st.notStarted).length;
      const heldN = sts.filter(x => x.st.held).length;
      const early = sts.filter(x => !x.st.held && !x.st.notStarted && x.st.week < 3);   // لم يضيفوا بعد وما زالوا في الأسبوعين الأولين
      return `<div class="band-row"><h3 class="sub">${sessionName(n)} <small class="muted">الأسابيع ${(n - 1) * 4 + 1}-${n * 4}${start ? ` · تبدأ ${fmtDate(new Date(start).toISOString().slice(0, 10))}` : ''}</small>
        ${L ? `<span class="chip" title="عدد المرشدين الذين لهم جلسة منجزة في هذه الجلسة (مرشد واحد قد يُنجز مع أكثر من مستفيد، فيُعد مرة واحدة)"><i class="fa-solid fa-circle-check"></i> انعقدت: ${heldN}/${mentors.length} مرشد</span>` : ''}
        ${start && now < start ? `<span class="chip">لم تبدأ فترتها بعد${pending ? ` · ${pending} بانتظار` : ''}</span>` : ''}
        ${early.length ? `<span class="chip" title="${esc(early.map(x => x.m.name).join('، '))}"><i class="fa-regular fa-hourglass-half"></i> ${early.length} لم تنعقد جلساتهم بعد (ما زالوا ضمن الأسبوعين الأولين)</span>` : ''}</h3>
        <div class="bands">${cols}</div></div>`;
    }).join('');
    return `<div class="panel bands-panel">${head}${launchBox}
      <h3 class="sub"><i class="fa-solid fa-chart-simple"></i> إنجاز المرشدين للجلسات</h3>
      ${mentors.length ? stats : emptyState('لا يوجد مرشدون في هذه الدفعة', 'fa-user-tie')}
      ${rows}
      <details class="band-legend"><summary><i class="fa-solid fa-circle-info"></i> مصفوفة المتابعة والإجراء المتبع</summary>
        <ul>${Bands.LEVELS.map(lv => `<li class="${esc(lv.cls)}"><b>${lv.period}</b><span>${lv.rate}</span><em>${lv.name}</em><p>${lv.action}</p></li>`).join('')}</ul></details>
    </div>`;
  }

  // بيانات الجلسات التجريبية لأعضاء الدفعة (دفعتهم الحالية): المواعيد والحجوزات وتقييمات الطرفين.
  // من انتقل إلى هذه الدفعة من دفعة سابقة (cohortSince) لا يُمسح ما سبق انتقاله، ولا حجوزات الدفعات الأخرى.
  function trialData(cid) {
    const ms = Data.members(null, cid), ids = new Set(ms.map(m => m.id)), since = new Map(ms.map(m => [m.id, m.cohortSince || 0]));
    const after = (id, ts) => ids.has(id) && (ts || 0) >= since.get(id);
    return {
      slots: Store.list('slots').filter(x => !x.extra && after(x.mentorId, x.ts)),
      bookings: Store.list('bookings').filter(x => !x.extra && (!x.cohort || x.cohort === cid) && (ids.has(x.mentorId) || ids.has(x.menteeId))),
      reviews: Store.list('reviews').filter(x => [x.mentorId, x.menteeId, x.authorId, x.targetId].some(id => after(id, x.ts)))
    };
  }

  async function launchCohort(cid) {
    const c = Data.cohort(cid);
    const d = trialData(cid);
    const total = d.slots.length + d.bookings.length + d.reviews.length;
    if (total && !(Security.can('sessions') && Security.can('reviews'))) return toast('مسح بيانات الجلسات التجريبية يتطلب صلاحية «الجلسات» و«التقييمات»', 'error');
    const msg = `إطلاق «${esc(c?.name || '')}» الآن؟ يُتاح للمرشدين والمستفيدين من هذه اللحظة إضافة المواعيد وحجز الجلسات وتحديثها وكتابة التقييمات، ويبدأ عدّاد جديد لمدد الجلسات.`
      + (total ? `<br><br><b class="danger-text"><i class="fa-solid fa-broom"></i> سيُمسح قبل الإطلاق كل ما أنشأته الإدارة باسم هذه الدفعة من جلسات وإحصاءات وتقييمات تجريبية، وتبدأ الدفعة من الصفر:</b>
        <span class="wipe-list"><span>• ${d.slots.length} موعد مقترح من المرشدين</span><span>• ${d.bookings.length} جلسة محجوزة أو منجزة</span><span>• ${d.reviews.length} تقييم (من المرشدين والمستفيدين وتقييمات البرنامج)</span></span>
        <small class="muted">تُنزَّل نسخة احتياطية تلقائياً قبل المسح، ولا يمكن التراجع عن المسح من المنصة.</small>` : '');
    if (!(await confirmDialog(msg, { ok: total ? 'مسح البيانات التجريبية وإطلاق الدفعة' : 'إطلاق الدفعة', danger: !!total }))) return;
    if (total) {
      downloadBackup(true);
      d.slots.forEach(x => Store.remove(`slots/${x.id}`));
      d.bookings.forEach(x => Store.remove(`bookings/${x.id}`));
      d.reviews.forEach(x => { Data.unpublishReview(x); Store.remove(`reviews/${x.id}`); if (Store.get(`featured/${x.id}`) != null) Store.remove(`featured/${x.id}`); });
      Security.log('مسح بيانات الجلسات التجريبية', c?.name || cid, `${d.slots.length} موعد، ${d.bookings.length} جلسة، ${d.reviews.length} تقييم`);
    }
    Bands.doLaunch(cid);
    toast(total ? 'تم مسح البيانات التجريبية وإطلاق الدفعة' : 'تم إطلاق الدفعة');
  }

  // تفاصيل المرشد داخل النطاق: الحالة وآخر تذكير وزر التذكير
  function bandMentorDialog(mid, n) {
    const m = Data.member(mid);
    const st = m && Bands.matrix(m, n);
    if (!st || !st.level) return;
    const last = lastReminder(mid, n);
    openModal({
      title: `${sessionName(n)} — ${esc(m.name)}`, size: 'sm',
      body: `<div class="bp big">${avatar(m, 'lg')}<b>${esc(m.name)}</b></div>
        <div class="band-tag ${st.level.cls}"><i class="fa-solid ${st.level.icon}"></i> ${st.level.name}</div>
        <p>${st.held ? `<i class="fa-solid fa-check"></i> انعقدت الجلسة في ${fmtTs(st.at)} (الأسبوع ${st.week} من فترة الجلسة)` : `<i class="fa-solid fa-hourglass-half"></i> لم تنعقد الجلسة بعد — الأسبوع ${st.week} من فترة الجلسة`}</p>
        ${last ? `<p class="muted small"><i class="fa-regular fa-bell"></i> آخر تذكير: ${fmtTs(last.ts)}</p>` : ''}
        <p class="muted small">${st.level.action}</p>`,
      actions: [
        ...(st.held ? [] : [{ label: '<i class="fa-solid fa-paper-plane"></i> إرسال تذكير', cls: 'primary', onClick: () => { setTimeout(() => remindDialog(mid, n), 220); } }]),
        { label: '<i class="fa-solid fa-calendar-days"></i> جلسات المرشد', cls: 'ghost', onClick: () => { ui.sessMentor = mid; lastRoot && render(lastRoot); setTimeout(() => $('#mentor-sessions')?.scrollIntoView({ behavior: 'smooth' }), 300); } },
        { label: 'إغلاق', cls: 'ghost' }
      ]
    });
  }

  // نص تذكير المرشد الذي لم ينجز الجلسة (نفس نص التذكير المعتمد حسب نطاقه، ونص عام قبل بدء الفترة)
  function remindBody(m, n) {
    const st = Bands.matrix(m, n);
    if (st && st.level) return Bands.reminderText(m, st);
    return `أهلاً ${m.name}،\nنقدّر انشغالك، ونذكّرك بلطف بإنجاز ${sessionName(n)} مع المستفيد وتسجيلها في المنصة متى تيسّر لك ذلك، ونثمّن لك تعاونك معنا.\n\nمع خالص الشكر والتقدير،\nبرنامج إشراق`;
  }

  // تذكير بالبريد لكل من لم ينجز الجلسة في خطوة واحدة (رسالة مستقلة لكل مرشد)
  function remindAllDialog(ids, n) {
    const mentors = ids.map(id => Data.member(id)).filter(m => m && Bands.heldAt(m.id, n) == null);
    if (!mentors.length) return toast('أنجز الجميع هذه الجلسة');
    const isMail = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || '').trim());
    const withMail = mentors.filter(m => isMail(m.email)), without = mentors.filter(m => !withMail.includes(m));
    if (!withMail.length) return toast('لا يوجد بريد مسجل لأي منهم', 'error');
    const mailer = loginMailer() || Enroll.mailer();  // سكربت معلومات الدخول لا يتطلب مرفقاً، فهو الأنسب للتذكير؛ وسكربت الشهادات القديم يفشل بلا مرفق
    const defSubject = `تذكير — ${sessionName(n)} | برنامج إشراق`;
    // النص الافتراضي: إن اتّحد نص المرشدين نعرضه كاملاً، وإلا فنص أول مرشد؛ وما لم يُعدَّل يبقى لكل مرشد نصّه المناسب لنطاقه
    const generic = m => remindBody(m, n).split(m.name).join('{name}');
    const defBody = generic(withMail[0]), uniform = withMail.every(m => generic(m) === defBody);
    const fillName = (t, m) => String(t).replace(/\{name\}/g, m ? m.name : 'زميلنا المرشد');
    openModal({
      title: `<i class="fa-regular fa-envelope"></i> تذكير من لم ينجز ${sessionName(n)}`, size: 'lg',
      body: `<div class="mail-rcpt">${withMail.map(m => `<span class="chip">${esc(m.name)} <small dir="ltr">${esc(m.email)}</small></span>`).join('')}</div>
        ${without.length ? `<p class="warn-note small">بلا بريد مسجل ولن تصلهم الرسالة: ${without.map(m => esc(m.name)).join('، ')}</p>` : ''}
        ${mailer ? '' : '<p class="warn-note small">لم يُعدّ سكربت البريد المباشر، فسيُفتح تطبيق البريد برسالة واحدة لكل المرشدين (نسخة مخفية BCC).</p>'}
        <form class="form-grid one" onsubmit="return false">
          <div class="field"><label>عنوان الرسالة</label><input name="subject" value="${esc(defSubject)}"></div>
          <div class="field"><label>نص الرسالة (يمكنك تعديلها قبل الإرسال)</label><textarea name="body" rows="9">${esc(defBody)}</textarea>
            <small class="hint">تُرسل لكل مرشد رسالة مستقلة، و<code>{name}</code> يُستبدل باسمه. ${uniform ? '' : 'نص التذكير يختلف حسب نطاق كل مرشد؛ إن تركته كما هو أُرسل لكل مرشد نصّه المناسب، وإن عدّلته أُرسل النص المعدّل للجميع. '}ويصله أيضاً تنبيه بالنص نفسه في صفحته.</small></div>
        </form><div class="mail-progress muted small"></div>`,
      actions: [{
        label: `<i class="fa-solid fa-paper-plane"></i> إرسال إلى ${withMail.length}`, cls: 'primary', onClick: async mm => {
          const prog = $('.mail-progress', mm.body), btn = $('[data-act="0"]', mm.el), f = $('form', mm.body);
          const subject = f.subject.value.trim(), bodyT = f.body.value.trim();
          if (!subject || !bodyT) { toast('اكتب العنوان والنص', 'error'); return false; }
          const edited = bodyT !== defBody.trim();
          const textFor = m => edited ? fillName(bodyT, m) : remindBody(m, n);
          const note = m => { const st = Bands.matrix(m, n); Data.notify(m.id, textFor(m), { icon: 'fa-bell', kind: 'reminder', session: n, ...(st?.level ? { band: st.level.k, week: st.week } : {}) }); };
          if (!mailer) {
            const body = edited || uniform ? fillName(bodyT, null) : `السلام عليكم،\nنذكّركم بإنجاز ${sessionName(n)} مع المستفيد وتسجيلها في المنصة.\n\nمع التحية، برنامج إشراق`;
            window.open(`mailto:?bcc=${encodeURIComponent(withMail.map(m => m.email.trim()).join(','))}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank', 'noopener');
            withMail.forEach(note); Security.log('تذكير بالبريد لمن لم ينجز الجلسة', sessionName(n), `${withMail.length} مرشد`);
            return;
          }
          btn.disabled = true; let ok = 0; const fail = [];
          prog.textContent = 'جارٍ اختبار الاتصال بسكربت البريد...';
          try { await Enroll.ping(mailer); } catch (e) { prog.innerHTML = `<span class="err-hint">${esc(e.message)}</span>`; btn.disabled = false; return false; }
          for (const [i, m] of withMail.entries()) {
            prog.textContent = `جارٍ الإرسال ${i + 1} من ${withMail.length}...`;
            try { await Enroll.sendDirect(m.email.trim(), subject, textFor(m), mailer); note(m); ok++; } catch (e) { fail.push(`${m.name}: ${e.message || e}`); }
          }
          Security.log('تذكير بالبريد لمن لم ينجز الجلسة', sessionName(n), `${ok} مرشد`);
          if (fail.length) { prog.innerHTML = `<span class="err-hint">أُرسلت ${ok}، وتعذّر ${fail.length}:<br>${fail.map(esc).join('<br>')}</span>`; toast(`أُرسلت ${ok} وتعذّر ${fail.length}`, 'error'); btn.disabled = false; return false; }
          toast(`أُرسل التذكير إلى ${ok} مرشد`);
        }
      }, { label: 'إغلاق', cls: 'ghost' }]
    });
  }

  const lastReminder = (mid, n) => Data.notifications(mid).find(x => x.kind === 'reminder' && x.session === n);

  function remindDialog(mid, n) {
    const m = Data.member(mid);
    const st = Bands.matrix(m, n);
    if (!m || !st || !st.level) return;
    const phone = m.whatsapp, email = m.email;
    openModal({
      title: `<i class="fa-solid fa-paper-plane"></i> تذكير ${esc(m.name)} — ${sessionName(n)}`, size: 'md',
      body: `<div class="band-tag ${st.level.cls}"><i class="fa-solid ${st.level.icon}"></i> ${st.level.name} · الأسبوع ${st.week} من فترة الجلسة</div>
        <p class="muted small">${st.level.action}</p>
        <form onsubmit="return false"><div class="field"><label>عنوان الرسالة (للبريد)</label><input name="subject" value="${esc(`تذكير — ${sessionName(n)} | برنامج إشراق`)}"></div>
          <div class="field"><label>نص التذكير (يمكنك تعديله قبل الإرسال)</label><textarea name="text" rows="7">${esc(Bands.reminderText(m, st))}</textarea></div></form>
        <div class="remind-share">
          <button class="btn wa" data-rs="wa" ${phone ? '' : 'disabled title="لا يوجد رقم واتساب"'}><i class="fa-brands fa-whatsapp"></i> واتساب</button>
          <button class="btn ghost" data-rs="mail" ${email ? '' : 'disabled title="لا يوجد بريد"'}><i class="fa-regular fa-envelope"></i> البريد الإلكتروني</button>
        </div>`,
      onOpen: api => api.body.addEventListener('click', e => {
        const b = e.target.closest('[data-rs]'); if (!b) return;
        const text = $('[name=text]', api.body).value.trim();
        const url = b.dataset.rs === 'wa' ? waLink(phone, text) : `mailto:${email}?subject=${encodeURIComponent($('[name=subject]', api.body).value.trim())}&body=${encodeURIComponent(text)}`;
        window.open(url, '_blank', 'noopener');
      }),
      actions: [
        { label: '<i class="fa-solid fa-bell"></i> إرسال التنبيه في صفحة المرشد', cls: 'primary', onClick: mm => {
          const text = $('[name=text]', mm.body).value.trim();
          if (!text) { toast('اكتب نص التذكير', 'error'); return false; }
          Data.notify(m.id, text, { icon: st.level.icon, kind: 'reminder', session: n, band: st.level.k, week: st.week });
          Security.log('إرسال تذكير جلسة', m.name, `${sessionName(n)} — ${st.level.name}`);
          toast('وصل التنبيه إلى صفحة المرشد');
        } },
        { label: 'إغلاق', cls: 'ghost' }
      ]
    });
  }

  /* ===== جلسات إضافية: تفعيل القسم، والمرشدون المشاركون، وجدول الجلسات القادمة والمنجزة ===== */
  const person = m => (m ? `<span class="bp">${avatar(m, 'sm')}<b>${esc(m.name)}</b></span>` : '<span class="muted">—</span>');

  function extraAdminPanel() {
    const on = Data.extraOn(), cfg = Store.get('extraConfig') || {};
    const mentors = Data.members('mentor').filter(inSess);
    const ids = new Set(mentors.map(m => m.id));
    const bks = Data.bookings({ extra: true }).filter(b => ids.has(b.mentorId) && ['upcoming', 'done'].includes(b.status))
      .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const done = bks.filter(b => b.status === 'done').length;
    const withSlots = mentors.map(m => ({ m, n: Data.slots(m.id, true).filter(x => dateTimeOf(x.date, x.start) > new Date()).length })).filter(x => x.n);
    return `<div class="panel extra-admin">
      <div class="panel-head"><h2><i class="fa-solid fa-hand-holding-heart"></i> جلسات إضافية</h2>
        <button class="btn ${on ? 'ghost danger' : 'primary'}" data-extra-toggle-admin="${on ? 'off' : 'on'}"><i class="fa-solid ${on ? 'fa-power-off' : 'fa-toggle-on'}"></i> ${on ? 'إيقاف الجلسات الإضافية' : 'تفعيل الجلسات الإضافية'}</button></div>
      <p class="muted small">${on ? `مفعّلة${cfg.ts ? ` منذ ${fmtTs(cfg.ts)}` : ''}${cfg.by ? ` بواسطة ${esc(cfg.by)}` : ''}. يضيف كل مرشد مواعيده من صفحته، ويحجز أي مستفيد من أي مرشد.` : 'غير مفعّلة. عند التفعيل يظهر قسم «جلسات إضافية» لكل المرشدين والمستفيدين، ويضيف المرشدون مواعيدهم ويحجز منها أي مستفيد دون ربط بمستفيد معيّن.'}</p>
      ${on ? `<h3 class="sub"><i class="fa-solid fa-user-tie"></i> مرشدون أضافوا مواعيد قادمة <span class="count">${withSlots.length}</span></h3>
        ${withSlots.length ? `<div class="bp-list">${withSlots.map(x => `<span class="bp linked">${avatar(x.m, 'sm')}<b>${esc(x.m.name)}</b><small>${x.n} موعد</small></span>`).join('')}</div>` : '<p class="muted small">لم يضف أي مرشد مواعيد بعد.</p>'}` : ''}
      <h3 class="sub"><i class="fa-solid fa-list-check"></i> الجلسات الإضافية (القادمة والمنجزة) <span class="count">${bks.length}</span></h3>
      <div class="add-stats two"><div class="add-stat"><i class="fa-solid fa-hourglass-half"></i><b>${bks.length - done}</b><span>قادمة</span></div><div class="add-stat"><i class="fa-solid fa-circle-check"></i><b>${done}</b><span>منجزة</span></div></div>
      ${bks.length ? `<div class="table-wrap"><table class="table rtable"><thead><tr><th>المرشد</th><th>المستفيد</th><th>التاريخ</th><th>الوقت</th><th>النوع</th><th>الحالة</th></tr></thead><tbody>
        ${bks.map(b => `<tr><td data-l="المرشد">${person(Data.member(b.mentorId))}</td><td data-l="المستفيد">${person(Data.member(b.menteeId))}</td><td data-l="التاريخ">${fmtDate(b.date)}</td><td data-l="الوقت">${tRange(b.start, b.end)}</td><td data-l="النوع">${MODES[b.mode] || ''}</td><td data-l="الحالة">${bookingPill(b)}</td></tr>`).join('')}
      </tbody></table></div>` : emptyState('لا توجد جلسات إضافية قادمة أو منجزة', 'fa-calendar')}
    </div>`;
  }

  // عدّاد إحصائية الجلسات الإضافية ضمن الإحصاءات العامة، وجدول الساعات المنجزة لكل مرشد ومستفيد
  function extraStatTile(mentorIds) {
    const st = Data.extraStats();
    const list = st.list.filter(b => mentorIds.has(b.mentorId));
    const minutes = list.reduce((t, b) => t + minutesBetween(b.start, b.end), 0);
    return `<button type="button" class="stat-box st-extra ${ui.extraStat ? 'active' : ''}" data-extra-stat><i class="fa-solid fa-hand-holding-heart"></i><b>${list.length}</b><span>جلسات إضافية منجزة</span><small>${Math.round(minutes / 6) / 10} ساعة</small></button>`;
  }

  function extraStatTable(mentorIds) {
    const byMentor = new Map();
    Data.extraStats().list.filter(b => mentorIds.has(b.mentorId)).forEach(b => {
      const e = byMentor.get(b.mentorId) || { minutes: 0, count: 0, mentees: new Map() };
      const mins = minutesBetween(b.start, b.end);
      e.minutes += mins; e.count++; e.mentees.set(b.menteeId, (e.mentees.get(b.menteeId) || 0) + mins);
      byMentor.set(b.mentorId, e);
    });
    const rows = [...byMentor.entries()].sort((a, b) => b[1].minutes - a[1].minutes);
    return `<div class="stat-list"><h3 class="sub"><i class="fa-solid fa-hand-holding-heart"></i> الساعات الإضافية المنجزة <span class="count">${rows.length}</span></h3>
      ${rows.length ? `<div class="table-wrap"><table class="table rtable"><thead><tr><th>المرشد</th><th>الجلسات</th><th>الساعات</th><th>المستفيدون</th></tr></thead><tbody>
        ${rows.map(([mid, e]) => `<tr><td data-l="المرشد">${person(Data.member(mid))}</td><td data-l="الجلسات"><b class="num">${e.count}</b></td><td data-l="الساعات"><b class="num">${Math.round(e.minutes / 6) / 10}</b></td>
          <td data-l="المستفيدون"><div class="bp-list">${[...e.mentees.entries()].map(([bid, mins]) => `<span class="bp">${avatar(Data.member(bid), 'sm')}<b>${esc(Data.member(bid)?.name || '—')}</b><small>${Math.round(mins / 6) / 10} س</small></span>`).join('')}</div></td></tr>`).join('')}
      </tbody></table></div>` : emptyState('لم ينجز أي مرشد ساعات إضافية بعد', 'fa-clock')}</div>`;
  }

  function statList(all, key) {
    const cat = key === 'hours' ? 'done' : key;
    const list = key === 'total' ? all : all.filter(b => Data.category(b) === cat);
    const sorted = list.slice().sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    return `<div class="stat-list" id="stat-list">
      <h3 class="sub"><i class="fa-solid fa-list"></i> ${STAT_LABELS[key]} <span class="count">${list.length}</span></h3>
      ${sorted.length ? `<div class="table-wrap"><table class="table rtable"><thead><tr><th>المرشد</th><th>المستفيد</th><th>الجلسة</th><th>التاريخ</th><th>الوقت</th><th>الحالة</th></tr></thead><tbody>
        ${sorted.map(b => `<tr><td data-l="المرشد">${esc(Data.member(b.mentorId)?.name || '—')}</td><td data-l="المستفيد">${esc(Data.member(b.menteeId)?.name || '—')}</td>
          <td data-l="الجلسة">${sessionName(b.session)}</td><td data-l="التاريخ">${fmtDate(b.date)}</td><td data-l="الوقت">${tRange(b.start, b.end)}</td><td data-l="الحالة">${bookingPill(b)}</td></tr>`).join('')}
      </tbody></table></div>` : emptyState('لا توجد جلسات في هذا التصنيف', 'fa-calendar')}
    </div>`;
  }

  const menteesHtml = m => { const xs = Data.menteesOf(m.id); return xs.length ? xs.map(x => miniMember(x)).join(' ') : miniMember(null); };
  function mentorSessions(m) {
    const multi = Data.menteesOf(m.id).length > 1;
    const slots = Data.slots(m.id);
    const bks = Data.bookings({ mentorId: m.id });
    return `<div class="panel" id="mentor-sessions">
      <div class="panel-head"><h2>${miniMember(m)} <i class="fa-solid fa-arrows-left-right muted"></i> ${menteesHtml(m)}</h2>${exportBar(`mentor-sessions:${m.id}`)}</div>
      <h3 class="sub"><i class="fa-regular fa-calendar"></i> المواعيد المعلنة من المرشد</h3>
      ${slots.length ? `<div class="table-wrap"><table class="table rtable"><thead><tr><th>الجلسة</th><th>التاريخ</th><th>الوقت</th><th>النوع</th><th>المحتوى</th></tr></thead><tbody>
        ${slots.map(s => `<tr><td data-l="الجلسة">${sessionName(s.session)}</td><td data-l="التاريخ">${fmtDate(s.date)}</td><td data-l="الوقت">${tRange(s.start, s.end)}</td><td data-l="النوع">${MODES[s.mode] || ''}</td><td data-l="المحتوى">${esc(s.summary || '—')}</td></tr>`).join('')}
      </tbody></table></div>` : '<p class="muted small">لم يعلن المرشد أي مواعيد بعد.</p>'}
      <h3 class="sub"><i class="fa-solid fa-list-check"></i> تحديثات الجلسات</h3>
      ${bks.length ? `<div class="table-wrap"><table class="table rtable"><thead><tr><th>رقم الجلسة</th><th>تاريخ الجلسة</th><th>الوقت</th><th>النوع</th><th>وضع الجلسة</th>${Security.can('proxy') ? '<th></th>' : ''}</tr></thead><tbody>
        ${bks.map(b => `<tr><td data-l="رقم الجلسة">${sessionName(b.session)}${multi ? `<br><small class="muted">${esc(Data.member(b.menteeId)?.name || '')}</small>` : ''}</td><td data-l="التاريخ">${fmtDate(b.date)}</td><td data-l="الوقت">${tRange(b.start, b.end)}</td><td data-l="النوع">${MODES[b.mode] || ''}</td><td data-l="الحالة">${bookingPill(b)}</td>${Security.can('proxy') ? `<td>${proxyDoneBtn(b)}</td>` : ''}</tr>`).join('')}
      </tbody></table></div>` : '<p class="muted small">لم يتم حجز أي جلسة بعد.</p>'}
      ${statsBoxes(Data.stats(bks), true)}
    </div>`;
  }

  /* =============== 4) التقييمات =============== */
  P.reviews = () => {
    const mentors = Data.members('mentor').filter(inRev);
    const sel = mentors.find(m => m.id === ui.revMentor);
    const program = Data.reviews({ type: 'program' }).sort((a, b) => b.ts - a.ts);
    return `<div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-star"></i> التقييمات المتبادلة</h2>${exportBar('reviews')}</div>
      <p class="muted small">تقييمات المرشد والمستفيد عن بعضهما تصل هنا أولاً، ولا تظهر للطرف الآخر إلا بعد اعتمادها.</p>
      ${cohortFilter('revCohort')}
      ${ui.revCohort !== 'all' && Data.tracks(ui.revCohort).length ? trackFilter('revTrack', ui.revCohort, true) : ''}
      ${mentors.length ? `<div class="icon-people">${mentors.map(m => {
        const mentees = Data.menteesOf(m.id);
        const pend = Data.reviews().filter(r => r.mentorId === m.id && r.status === 'pending' && r.type !== 'program').length;
        return `<button class="person ${ui.revMentor === m.id ? 'active' : ''}" data-rev-mentor="${esc(m.id)}">${avatar(m, 'lg')}<b>${esc(m.name)}</b><small><i class="fa-solid fa-user-graduate"></i> ${esc(mentees.map(x => x.name).join('، ') || 'غير معيّن')}</small>${pend ? `<em class="badge">${pend}</em>` : ''}</button>`;
      }).join('')}</div>` : emptyState('لا يوجد مرشدون', 'fa-user-tie')}
    </div>
    ${sel ? pairReviews(sel) : ''}
    <div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-comment-dots"></i> تقييمات البرنامج</h2>${exportBar('program-reviews')}</div>
      <p class="muted small">اختر ما تريد عرضه في قسم «آراء المشاركين» بالصفحة الرئيسية.</p>
      ${program.length ? `<ul class="review-list admin-reviews">${program.map(r => {
        const a = Data.member(r.authorId);
        return `<li class="review ${r.featured ? 'featured' : ''}"><header>${miniMember(a)}<span class="chip">${r.from === 'mentor' ? 'مرشد' : 'مستفيد'}</span><small>${fmtTs(r.ts)}</small></header>
          <p>${nl2br(r.text)}</p><footer><label class="switch"><input type="checkbox" data-feature="${esc(r.id)}" ${r.featured ? 'checked' : ''}><span></span> عرض في الصفحة الرئيسية</label>
          <button class="icon-btn danger" data-del-review="${esc(r.id)}" title="حذف"><i class="fa-solid fa-trash"></i></button></footer></li>`;
      }).join('')}</ul>` : emptyState('لا توجد تقييمات للبرنامج بعد', 'fa-comment-slash')}
    </div>`;
  };

  function pairReviews(m) {
    const mentees = Data.menteesOf(m.id);
    const all = Data.reviews().filter(r => r.mentorId === m.id && r.type !== 'program');
    const block = (from, title) => {
      const list = all.filter(r => r.from === from);
      const authorName = from === 'mentee' ? (mentees.map(x => x.name).join('، ')) : m.name;
      return `<div class="review-box"><h3>${title}</h3>${list.length ? `<ul class="review-list">${list.map(r => `<li class="review">
        <header><b>تقييم ${from === 'mentee' ? 'المستفيد' : 'المرشد'} «${esc(Data.member(r.authorId)?.name || authorName)}» ${r.type === 'final' ? 'الختامي' : 'حول ' + (r.extraSession ? 'جلسة إضافية' : sessionName(r.session))}</b>
        ${r.extraSession ? '<span class="chip extra-chip"><i class="fa-solid fa-hand-holding-heart"></i> جلسة إضافية</span>' : ''}<span class="pill ${r.status === 'approved' ? 'st-done' : r.status === 'rejected' ? 'st-absent-mentor' : 'st-upcoming'}">${r.status === 'approved' ? 'معتمد' : r.status === 'rejected' ? 'غير معتمد' : 'بانتظار الاعتماد'}</span></header>
        <p>${nl2br(r.text)}</p>${r.extra ? `<p class="extra"><b>${from === 'mentor' ? 'التوصية' : 'المستفاد'}:</b> ${nl2br(r.extra)}</p>` : ''}
        <footer><small>${fmtTs(r.ts)}</small><span>
          <button class="btn xs success" data-approve="${esc(r.id)}" ${r.status === 'approved' ? 'disabled' : ''}><i class="fa-solid fa-check"></i> اعتماد وعرض للطرف الآخر</button>
          <button class="btn xs ghost danger" data-reject="${esc(r.id)}" ${r.status === 'rejected' ? 'disabled' : ''}><i class="fa-solid fa-ban"></i> عدم العرض</button></span></footer></li>`).join('')}</ul>` : '<p class="muted small">لا توجد تقييمات بعد.</p>'}</div>`;
    };
    return `<div class="panel"><div class="panel-head"><h2>${miniMember(m)} <i class="fa-solid fa-arrows-left-right muted"></i> ${menteesHtml(m)}</h2></div>
      <div class="review-grid">${block('mentee', `تقييمات المستفيد للمرشد`)}${block('mentor', `تقييمات المرشد للمستفيد`)}</div></div>`;
  }

  /* =============== 5) الرسائل =============== */
  P.messages = () => {
    const msgs = Store.list('messages').sort((a, b) => b.ts - a.ts);
    const target = x => x.target === 'member' ? (Data.member(x.memberId)?.name || 'عضو محذوف') : { all_mentors: 'كل المرشدين', all_mentees: 'كل المستفيدين', all: 'كل المرشدين والمستفيدين' }[x.target];
    const composer = (kind, title, icon, select) => `<form class="composer" data-compose="${esc(kind)}">
      <h3><i class="fa-solid ${icon}"></i> ${title}</h3>${select}
      <input name="title" placeholder="عنوان الرسالة / التنبيه (اختياري)">
      <textarea name="body" rows="3" required placeholder="نص الرسالة"></textarea>
      <button class="btn primary sm" type="submit"><i class="fa-solid fa-paper-plane"></i> نشر الرسالة</button></form>`;
    const opt = role => Data.members(role).map(m => `<option value="${esc(m.id)}">${esc(m.name)} (${esc(m.code)})</option>`).join('');
    const mailOn = Store.get('notifyMail/enabled') === true;
    return `<div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-envelope-circle-check"></i> إشعارات البريد الإلكتروني للأعضاء</h2>
        <span class="head-actions"><button class="btn ghost sm" data-mail-help><i class="fa-solid fa-circle-info"></i> إعداد الإرسال</button>
        <button class="btn ${mailOn ? 'ghost danger' : 'primary'}" data-mail-toggle="${mailOn ? 'off' : 'on'}"><i class="fa-solid ${mailOn ? 'fa-power-off' : 'fa-toggle-on'}"></i> ${mailOn ? 'إيقاف الإشعارات البريدية' : 'تفعيل الإشعارات البريدية'}</button></span></div>
      <p class="muted small">${mailOn ? 'مفعّلة: كل إشعار يصل المرشد أو المستفيد داخل المنصة (حجز، تعديل، إلغاء، تقييم...) يُرسل نسخة منه إلى بريده المسجل في بطاقته، ويستطيع كل عضو تعطيلها لنفسه من صفحته.' : 'معطّلة. بعد تجهيز سكربت الإرسال (زر «إعداد الإرسال») فعّلها لتصل الإشعارات إلى بريد كل عضو، مع إمكان تعطيلها من صفحته.'}</p>
    </div>
    <div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-paper-plane"></i> إرسال رسالة / تنبيه</h2></div>
      <div class="composers">
        ${composer('mentor', 'رسالة لمرشد', 'fa-user-tie', `<select name="to" required><option value="">— اختر المرشد —</option>${opt('mentor')}</select>`)}
        ${composer('mentee', 'رسالة لمستفيد', 'fa-user-graduate', `<select name="to" required><option value="">— اختر المستفيد —</option>${opt('mentee')}</select>`)}
        ${composer('group', 'رسالة جماعية', 'fa-users', `<select name="to" required><option value="all_mentors">كل المرشدين</option><option value="all_mentees">كل المستفيدين</option><option value="all">كل المرشدين والمستفيدين</option></select>`)}
      </div>
    </div>
    <div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-list"></i> الرسائل المنشورة</h2>${exportBar('messages')}</div>
      ${msgs.length ? `<ul class="msg-list">${msgs.map(x => `<li><i class="fa-solid fa-bullhorn"></i><div><span class="chip">إلى: ${esc(target(x))}</span>${x.title ? `<b>${esc(x.title)}</b>` : ''}<p>${nl2br(x.body)}</p><small>${fmtTs(x.ts)}</small></div>
        <button class="icon-btn danger" data-del-msg="${esc(x.id)}" title="مسح"><i class="fa-solid fa-trash"></i></button></li>`).join('')}</ul>` : emptyState('لا توجد رسائل منشورة', 'fa-envelope')}
    </div>
    </div>`;
  };

  P.support = () => Support.adminPanel();
  P.certificates = () => Certs.adminPanel();

  /* =============== 6) الإعلان =============== */
  P.announce = () => Enroll.panel({ exportBar, sendCredentials, announcementForm });

  function announcementForm() {
    const a = Store.get('announcement') || {};
    return `<div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-window-restore"></i> النافذة المنبثقة للإعلان</h2></div>
      <form class="form-grid" data-ann-form>
        <label class="switch wide"><input type="checkbox" name="enabled" ${a.enabled ? 'checked' : ''}><span></span> تفعيل الإعلان عند زيارة الصفحة الرئيسية</label>
        ${fieldInput({ k: 'title', label: 'عنوان الإعلان', required: true }, a.title || '')}
        <div class="field"><label>تكرار الظهور</label><select name="frequency">
          <option value="always" ${a.frequency === 'always' ? 'selected' : ''}>في كل زيارة</option>
          <option value="session" ${a.frequency === 'session' || !a.frequency ? 'selected' : ''}>مرة واحدة في كل جلسة تصفح</option>
          <option value="once" ${a.frequency === 'once' ? 'selected' : ''}>مرة واحدة فقط لكل زائر</option></select></div>
        ${fieldInput({ k: 'body', label: 'نص الإعلان', type: 'textarea', wide: true }, a.body || '')}
        ${fieldInput({ k: 'image', label: 'رابط صورة (اختياري)', type: 'url' }, a.image || '')}
        ${fieldInput({ k: 'button', label: 'نص الزر (اختياري)' }, a.button || '')}
        <div class="field wide"><label>رابط الزر <small class="hint-inline">(اتركه فارغاً لفتح نموذج التسجيل الافتراضي)</small></label><input type="url" name="link" value="${esc(a.link || '')}" placeholder="اتركه فارغاً لفتح نموذج التسجيل الافتراضي"></div>
        <div class="wide form-actions"><button class="btn primary" type="submit"><i class="fa-solid fa-floppy-disk"></i> حفظ الإعلان</button>
        <button class="btn ghost" type="button" data-ann-preview><i class="fa-solid fa-eye"></i> معاينة</button>
        <button class="btn ghost" type="button" data-enroll-form><i class="fa-solid fa-clipboard-list"></i> نموذج التسجيل</button></div>
      </form>
    </div>`;
  }

  /* =============== 7) المهتمون =============== */
  function interestRows() {
    const fields = Store.list('form/fields').sort(byOrder);
    const list = Store.list('interests').filter(x => ui.intRole === 'all' || x.role === ui.intRole).sort((a, b) => b.ts - a.ts);
    const headers = ['التاريخ', 'الصفة', 'المصدر', ...fields.map(f => f.label)];
    const rows = list.map(x => [fmtTs(x.ts), x.role === 'mentor' ? 'مرشد' : 'مستفيد', x.source || 'نموذج التسجيل', ...fields.map(f => x.answers?.[f.id] ?? '')]);
    return { fields, list, headers, rows };
  }

  // تسجيلات الدفعة المعلنة (قسم «إعلان دفعة جديدة») منفصلة عن المهتمين
  function registrationRows() {
    const fields = Store.list('regform/fields').sort(byOrder).filter(f => f.type !== 'info');
    const list = Store.list('registrations').sort((a, b) => b.ts - a.ts);
    const headers = ['التاريخ', 'الصفة', 'الدفعة', 'مسجّل سابقاً', 'الحالة', ...fields.map(f => f.label)];
    const rows = list.map(x => [fmtTs(x.ts), x.role === 'mentor' ? 'مرشد' : 'مستفيد', Data.cohort(x.cohort)?.name || '', x.prev ? (x.prevCode || 'نعم') : 'لا', x.status === 'accepted' ? 'مقبول' : x.status === 'declined' ? 'معتذَر' : 'جديد', ...fields.map(f => x.answers?.[f.id] ?? '')]);
    return { fields, list, headers, rows };
  }
  P.events = () => Events.panel();

  /* =============== المشرفون =============== */
  P.admins = () => {
    if (!Security.secure()) return `<div class="panel"><h2><i class="fa-solid fa-user-shield"></i> المشرفون</h2>${emptyState('إدارة عدة مشرفين بحسابات مستقلة تتاح بعد تفعيل الوضع الآمن (Firebase Authentication).', 'fa-lock')}</div>`;
    const me = Store.auth.currentUser;
    const all = Object.entries(Store.get('admins') || {}).map(([uid, a]) => ({ uid, ...a }));
    const isOwnerEmail = e => Security.OWNERS.includes(String(e || '').toLowerCase());
    const admins = all.filter(a => !isOwnerEmail(a.email)).sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
    const invites = Object.entries(Store.get('adminInvites') || {}).map(([key, i]) => ({ key, ...i })).sort((a, b) => (b.invitedAt || 0) - (a.invitedAt || 0));
    const logs = Store.list('adminLog').sort((a, b) => b.ts - a.ts).slice(0, 60);
    const roleBadge = a => a.role === 'full' || !a.role ? '<span class="pill st-done">صلاحية كاملة</span>'
      : `<span class="pill st-await">${Object.keys(a.perms || {}).length ? `جزئية · ${Object.keys(a.perms).length}` : 'بدون صلاحيات'}</span>`;
    const permChips = a => a.role === 'full' || !a.role ? '' : `<div class="perm-chips">${PERMISSIONS.filter(p => a.perms?.[p.k]).map(p => `<span class="chip"><i class="fa-solid ${p.icon}"></i> ${p.label}</span>`).join('') || '<small class="muted">لم تُحدد صلاحيات</small>'}</div>`;
    const byLine = x => x ? `<small class="muted">بواسطة ${esc(x.name || x.email || '')}</small>` : '';
    const ownerRows = Security.OWNERS.map(email => {
      const rec = all.find(a => String(a.email).toLowerCase() === email);
      return `<li class="owner"><span class="avatar sm"><span class="avatar-fallback"><i class="fa-solid fa-crown"></i></span></span>
        <div><b>${esc(rec?.name || 'حساب رئيسي')}</b>${rec?.uid === me?.uid ? ' <span class="chip">أنت</span>' : ''}<small dir="ltr">${esc(email)}</small></div>
        <span class="pill st-done">حساب رئيسي</span>${rec ? `<small class="muted">آخر تفعيل ${fmtTs(rec.addedAt)}</small>` : '<small class="muted">لم يدخل بعد</small>'}
        ${rec?.uid === me?.uid && (me.providerData || []).some(p => p.providerId === 'password') ? '<button class="btn xs ghost" data-my-password><i class="fa-solid fa-key"></i> تغيير كلمة السر</button>' : ''}</li>`;
    }).join('');
    return `<div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-user-shield"></i> المشرفون والصلاحيات</h2>
      <div class="head-actions"><button class="btn ghost" data-invite-admin><i class="fa-brands fa-google"></i> دعوة بحساب Google</button>
      <button class="btn primary" data-add-admin><i class="fa-solid fa-plus"></i> إضافة مشرف ببريد وكلمة سر</button></div></div>
      <p class="muted small">الحسابات الرئيسية الثلاثة لها صلاحية كاملة دائماً، وهي وحدها تدير المشرفين وصلاحياتهم. الصلاحية الجزئية تحدد التبويبات التي يراها المشرف ويعدّلها، وتفرضها قواعد قاعدة البيانات نفسها.</p>
      <h3 class="sub"><i class="fa-solid fa-crown"></i> الحسابات الرئيسية</h3>
      <ul class="admin-list">${ownerRows}</ul>
      <h3 class="sub"><i class="fa-solid fa-user-shield"></i> المشرفون <span class="count">${admins.length}</span></h3>
      ${admins.length ? `<ul class="admin-list">${admins.map(a => `<li>
        <span class="avatar sm"><span class="avatar-fallback"><i class="fa-solid fa-user-shield"></i></span></span>
        <div><b>${esc(a.name || 'مشرف')}</b>${a.via === 'google' ? ' <span class="chip"><i class="fa-brands fa-google"></i> Google</span>' : ''}<small dir="ltr">${esc(a.email || '')}</small>${permChips(a)}</div>
        ${roleBadge(a)}
        <div class="admin-meta"><small class="muted">أُضيف ${a.addedAt ? fmtTs(a.addedAt) : ''}</small>${byLine(a.invitedBy || a.addedBy)}</div>
        <button class="btn xs ghost" data-perms="${esc(a.uid)}"><i class="fa-solid fa-sliders"></i> الصلاحيات</button>
        <button class="icon-btn danger" data-del-admin="${esc(a.uid)}" title="إزالة"><i class="fa-solid fa-user-minus"></i></button></li>`).join('')}</ul>` : '<p class="muted small">لا يوجد مشرفون إضافيون بعد.</p>'}
      ${invites.length ? `<h3 class="sub"><i class="fa-brands fa-google"></i> دعوات بانتظار أول دخول <span class="count">${invites.length}</span></h3>
        <ul class="admin-list">${invites.map(i => `<li class="invite"><span class="avatar sm"><span class="avatar-fallback"><i class="fa-regular fa-envelope"></i></span></span>
          <div><b>${esc(i.name || 'مشرف مدعو')}</b><small dir="ltr">${esc(i.email)}</small>${permChips(i)}</div>${roleBadge(i)}
          <div class="admin-meta"><small class="muted">دُعي ${fmtTs(i.invitedAt)}</small>${byLine(i.invitedBy)}</div>
          <button class="icon-btn danger" data-del-invite="${esc(i.key)}" title="إلغاء الدعوة"><i class="fa-solid fa-xmark"></i></button></li>`).join('')}</ul>` : ''}
    </div>
    <div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-clock-rotate-left"></i> سجل إجراءات المشرفين</h2>${exportBar('adminLog')}</div>
      ${logs.length ? `<div class="table-wrap"><table class="table rtable"><thead><tr><th>الوقت</th><th>المشرف</th><th>الإجراء</th><th>على</th><th>التفاصيل</th></tr></thead><tbody>
        ${logs.map(l => `<tr><td data-l="الوقت"><small>${fmtTs(l.ts)}</small></td><td data-l="المشرف">${esc(l.by?.name || l.by?.email || '')}</td><td data-l="الإجراء"><b>${esc(l.action)}</b></td>
          <td data-l="على"><span dir="auto">${esc(l.target || '')}</span></td><td data-l="التفاصيل"><small>${esc(l.details || '')}</small></td></tr>`).join('')}
      </tbody></table></div>` : emptyState('لا توجد إجراءات مسجلة بعد', 'fa-clock-rotate-left')}
    </div>`;
  };

  // اختيار الصلاحية: كاملة أو جزئية مع قائمة المهام
  function permPicker(role = 'partial', perms = {}) {
    return `<fieldset class="wide perm-picker"><legend>الصلاحيات</legend>
      <div class="radio-row">
        <label class="radio"><input type="radio" name="role" value="full" ${role === 'full' ? 'checked' : ''}><span><i class="fa-solid fa-crown"></i> صلاحية كاملة</span></label>
        <label class="radio"><input type="radio" name="role" value="partial" ${role !== 'full' ? 'checked' : ''}><span><i class="fa-solid fa-sliders"></i> صلاحية جزئية</span></label>
      </div>
      <div class="perm-list" ${role === 'full' ? 'hidden' : ''}>${PERMISSIONS.map(p => `<label class="perm-item"><input type="checkbox" name="perm_${p.k}" ${perms?.[p.k] ? 'checked' : ''}>
        <i class="fa-solid ${p.icon}"></i><span><b>${p.label}</b><small>${p.desc}</small></span></label>`).join('')}</div>
      <small class="hint">الصلاحية الكاملة تشمل كل المهام والنسخ الاحتياطي والاسترجاع، ما عدا إدارة المشرفين والصلاحيات (للحسابات الرئيسية فقط).</small>
    </fieldset>`;
  }
  const readPerms = f => {
    const role = $('input[name=role]:checked', f)?.value || 'partial';
    const perms = {}; PERMISSIONS.forEach(p => { if ($(`[name=perm_${p.k}]`, f)?.checked) perms[p.k] = true; });
    return { role, perms };
  };
  const wirePermPicker = root => $$('input[name=role]', root).forEach(r => r.addEventListener('change', () => { $('.perm-list', root).hidden = $('input[name=role]:checked', root).value === 'full'; }));

  function permsDialog(uid) {
    const a = Store.get(`admins/${uid}`);
    openModal({
      title: `<i class="fa-solid fa-sliders"></i> صلاحيات ${esc(a?.name || a?.email || '')}`, size: 'md',
      body: `<form class="form-grid one">${permPicker(a?.role || 'full', a?.perms)}</form>`,
      actions: [{ label: 'حفظ الصلاحيات', cls: 'primary', onClick: m => { const { role, perms } = readPerms($('form', m.body)); Security.setAdminPerms(uid, role, perms); toast('تم حفظ الصلاحيات'); } }, { label: 'إلغاء', cls: 'ghost' }],
      onOpen: m => wirePermPicker(m.body)
    });
  }

  function inviteAdminDialog() {
    openModal({
      title: '<i class="fa-brands fa-google"></i> دعوة مشرف بحساب Google', size: 'md',
      body: `<form class="form-grid one">
        ${fieldInput({ k: 'name', label: 'الاسم', required: true })}
        ${fieldInput({ k: 'email', label: 'بريد حساب Google (Gmail)', type: 'email', required: true, hint: 'يدخل المشرف من «دخول الإدارة» بزر «الدخول بحساب Google» بنفس هذا البريد، فيُفعَّل تلقائياً بالصلاحيات المحددة هنا.' })}
        ${permPicker('partial', {})}
      </form>`,
      actions: [{
        label: 'إرسال الدعوة', cls: 'primary', onClick: m => {
          const f = $('form', m.body);
          if (!validateForm(f)) return false;
          const v = readForm(f); const { role, perms } = readPerms(f);
          Security.inviteAdmin(v.email, v.name, role, perms);
          toast('تمت الدعوة — أخبر المشرف بالدخول بحساب Google');
        }
      }, { label: 'إلغاء', cls: 'ghost' }],
      onOpen: m => wirePermPicker(m.body)
    });
  }

  function addAdminDialog() {
    openModal({
      title: '<i class="fa-solid fa-user-plus"></i> إضافة مشرف ببريد وكلمة سر', size: 'md',
      body: `<form class="form-grid one">
        ${fieldInput({ k: 'name', label: 'الاسم', required: true })}
        ${fieldInput({ k: 'email', label: 'البريد الإلكتروني', type: 'email', required: true })}
        ${fieldInput({ k: 'password', label: 'كلمة السر المبدئية (6 أحرف على الأقل)', required: true, hint: 'أرسلها للمشرف ليغيّرها بعد أول دخول.' })}
        ${permPicker('partial', {})}
      </form>`,
      actions: [{
        label: 'إضافة', cls: 'primary', onClick: async m => {
          const f = $('form', m.body);
          if (!validateForm(f)) return false;
          const v = readForm(f); const { role, perms } = readPerms(f);
          if (v.password.length < 6) { toast('كلمة السر 6 أحرف على الأقل', 'error'); return false; }
          try { await Security.addAdmin(v.email, v.password, v.name, role, perms); toast('تمت إضافة المشرف'); }
          catch (e) { toast(e.message, 'error'); return false; }
        }
      }, { label: 'إلغاء', cls: 'ghost' }],
      onOpen: m => wirePermPicker(m.body)
    });
  }

  function myPasswordDialog() {
    openModal({
      title: '<i class="fa-solid fa-key"></i> تغيير كلمة السر', size: 'sm',
      body: `<form class="form-grid one">
        <div class="field"><label>كلمة السر الحالية</label><input type="password" name="cur" required dir="ltr"></div>
        <div class="field"><label>كلمة السر الجديدة (6 أحرف على الأقل)</label><input type="password" name="next" required minlength="6" dir="ltr"></div>
      </form>`,
      actions: [{
        label: 'حفظ', cls: 'primary', onClick: async m => {
          const f = $('form', m.body);
          if (!validateForm(f)) return false;
          try { await Security.changeMyPassword(f.cur.value, f.next.value); toast('تم تغيير كلمة السر'); }
          catch (e) { toast(e.message, 'error'); return false; }
        }
      }, { label: 'إلغاء', cls: 'ghost' }]
    });
  }

  /* =============== ترقية الأمان =============== */
  function securityBanner() {
    if (!Security.secure()) return `<div class="sec-banner warn"><i class="fa-solid fa-shield-halved"></i><div><b>الوضع الآمن غير مفعّل</b>
      <p>أضف إعدادات مشروع Firebase (apiKey وغيرها) في <code>js/config.js</code> لتفعيل الدخول الآمن وحماية البيانات.</p></div></div>`;
    if (!Security.isFull()) return '';
    if (Security.needsMigration()) return `<div class="sec-banner"><i class="fa-solid fa-shield-halved"></i><div><b>خطوة أخيرة: ترقية البيانات إلى البنية الآمنة</b>
      <p>تُنقل بيانات التواصل إلى مسار خاص، وتُنشأ رموز دخول سرية جديدة لكل الأعضاء (مثل <span class="num">M211-7K4Q</span>). تُنزَّل نسخة احتياطية تلقائياً قبل البدء.</p>
      <button class="btn primary sm" data-migrate><i class="fa-solid fa-wand-magic-sparkles"></i> ابدأ الترقية</button></div></div>`;
    const rulesV = Number(Store.get('meta/rulesVersion') || (Store.get('meta/rulesPublished') ? 2 : 0));
    if (rulesV < Security.RULES_VERSION && Security.isOwner()) return `<div class="sec-banner"><i class="fa-solid fa-shield-halved"></i><div><b>${rulesV ? 'حدّث قواعد الحماية' : 'انشر قواعد الحماية الجديدة'}</b>
      <p>${rulesV ? 'أُضيفت ميزات جديدة (إعلان الدفعات والتسجيل وقبول المسجلين، وإطلاق الدفعات وأرشفتها، وشهادة العضو في صفحته) تحتاج نسخة جديدة من القواعد، وقبل نشرها قد لا تُحفظ هذه الميزات.' : 'اكتملت ترقية البيانات.'} انسخ القواعد وانشرها في Firebase Console ← Realtime Database ← Rules ← Publish${rulesV ? '' : '، ثم أرسل للأعضاء رموزهم الجديدة'}.</p>
      <button class="btn primary sm" data-show-rules><i class="fa-solid fa-copy"></i> عرض القواعد ونسخها</button>
      <button class="btn ghost sm" data-rules-done><i class="fa-solid fa-check"></i> نشرتها</button></div></div>`;
    return '';
  }

  async function runMigration() {
    if (!(await confirmDialog('ستبدأ ترقية البيانات الآن. لا تغلق الصفحة حتى تنتهي. ستُنزَّل نسخة احتياطية أولاً.', { ok: 'ابدأ' }))) return;
    downloadBackup(true);
    const prog = openModal({ title: '<i class="fa-solid fa-spinner fa-spin"></i> ترقية البيانات', size: 'sm', dismissible: false, body: '<p class="confirm-msg" data-prog>جارٍ البدء...</p>' });
    try {
      const r = await Security.migrate(t => { $('[data-prog]', prog.el).textContent = t; });
      prog.close();
      if (r.failed.length) openModal({ title: 'اكتملت الترقية مع ملاحظات', size: 'md', body: `<p>تعذّر إنشاء رموز الدخول لـ ${r.failed.length} عضواً. أعد تشغيل الترقية لاحقاً أو استخدم «رمز جديد» على بطاقاتهم.</p><ul>${r.failed.map(f => `<li>${esc(f)}</li>`).join('')}</ul>`, actions: [{ label: 'حسناً', cls: 'primary' }] });
      else toast('اكتملت ترقية البيانات');
    } catch (e) { prog.close(); toast(Security.authMsg(e), 'error'); }
  }

  // سكربت إرسال إشعارات البريد (Google Apps Script بحساب مالك مشروع Firebase)
  async function mailHelp() {
    let code = '';
    try { code = await (await fetch('tools/notify-mailer.gs', { cache: 'no-store' })).text(); } catch { code = ''; }
    openModal({
      title: '<i class="fa-solid fa-envelope-circle-check"></i> إعداد إرسال إشعارات البريد', size: 'lg',
      body: `<ol class="steps-list"><li>ادخل <b dir="ltr">script.google.com</b> بحساب Gmail الذي هو <b>مالك أو محرّر لمشروع Firebase</b> (وهو الذي سيرسل الرسائل)، واختر <b>مشروع جديد</b>.</li>
        <li>اضغط «نسخ الكود» أدناه، والصقه مكان الكود الموجود في الملف <b dir="ltr">Code.gs</b>.</li>
        <li>من ⚙ إعدادات المشروع فعّل «إظهار ملف appsscript.json»، وافتحه والصق فيه محتوى <b dir="ltr">appsscript.json</b> الموجود في أعلى الكود (نطاقات الصلاحيات).</li>
        <li>اختر الدالة <b dir="ltr">setup</b> ثم <b>تشغيل</b> ووافق على الصلاحيات؛ فتُنشأ مهمة تعمل كل 5 دقائق تقرأ طابور الإشعارات وترسلها.</li>
        <li>عُد هنا واضغط «تفعيل الإشعارات البريدية». يمكنك اختبار الإرسال بتشغيل الدالة <b dir="ltr">sendPending</b> يدوياً.</li></ol>
        <p class="muted small">حد الإرسال اليومي لحساب Gmail المجاني نحو 100 رسالة، ولحسابات Google Workspace نحو 1500 رسالة. لا يُرسل لمن عطّل الإشعارات أو لم يُضف بريداً في بطاقته.</p>
        <pre class="rules-pre" dir="ltr">${esc(code || 'تعذّر تحميل tools/notify-mailer.gs')}</pre>`,
      actions: [{ label: '<i class="fa-solid fa-copy"></i> نسخ الكود', cls: 'primary', onClick: async () => { try { await navigator.clipboard.writeText(code); toast('تم نسخ الكود'); } catch { toast('انسخه يدوياً من الصندوق', 'error'); } return false; } }, { label: 'إغلاق', cls: 'ghost' }]
    });
  }

  async function showRules() {
    let rules = '';
    try { rules = await (await fetch('database.rules.json', { cache: 'no-store' })).text(); } catch { rules = 'تعذّر تحميل الملف database.rules.json'; }
    openModal({
      title: '<i class="fa-solid fa-shield-halved"></i> قواعد الحماية', size: 'lg',
      body: `<p class="muted small">في Firebase Console: Realtime Database ← Rules ← احذف المحتوى الحالي والصق هذه القواعد ← Publish.</p><pre class="rules-pre" dir="ltr">${esc(rules)}</pre>`,
      actions: [{ label: '<i class="fa-solid fa-copy"></i> نسخ القواعد', cls: 'primary', onClick: async () => { try { await navigator.clipboard.writeText(rules); toast('تم نسخ القواعد'); } catch { toast('انسخها يدوياً من الصندوق', 'error'); } return false; } }, { label: 'إغلاق', cls: 'ghost' }]
    });
  }

  P.social = () => Social.panel();

  P.interests = () => {
    const { fields, list } = interestRows();
    const all = Store.list('interests');
    const cell = (f, v) => {
      v = String(v ?? '');
      if (!v) return '—';
      if (f.type === 'url' || /^https?:\/\//.test(v)) return `<a href="${esc(v)}" target="_blank" rel="noopener"><i class="fa-solid fa-link"></i> فتح الرابط</a>`;
      if (f.type === 'email') return `<a href="mailto:${esc(v)}" dir="ltr">${esc(v)}</a>`;
      if (f.type === 'tel') return `<a href="${esc(waLink(v))}" target="_blank" rel="noopener" dir="ltr"><i class="fa-brands fa-whatsapp"></i> ${esc(v)}</a>`;
      return nl2br(v);
    };
    setTimeout(() => all.filter(x => !x.seen).forEach(x => Store.set(`interests/${x.id}/seen`, true)), 1500);
    return `<div class="panel">
      <div class="panel-head"><h2><i class="fa-solid fa-user-plus"></i> المسجلون في نموذج الاهتمام <span class="count">${all.length}</span></h2>
      <div class="head-actions">${exportBar('interests')}<button class="btn ghost sm" data-goto-form><i class="fa-solid fa-clipboard-list"></i> تعديل حقول النموذج</button></div></div>
      <div class="chip-filter">${[['all', 'الكل'], ['mentor', 'مرشد'], ['mentee', 'مستفيد']].map(([k, l]) => `<button class="${ui.intRole === k ? 'active' : ''}" data-int-role="${esc(k)}">${l} <span>${k === 'all' ? all.length : all.filter(x => x.role === k).length}</span></button>`).join('')}</div>
      ${list.length ? `<div class="table-wrap"><table class="table rtable"><thead><tr><th>التاريخ</th><th>الصفة</th>${fields.map(f => `<th>${esc(f.label)}</th>`).join('')}<th></th></tr></thead><tbody>
        ${list.map(x => `<tr class="${x.seen ? '' : 'new'}"><td data-l="التاريخ"><small>${fmtTs(x.ts)}</small>${x.source ? `<br><span class="chip source-chip"><i class="fa-solid fa-person-chalkboard"></i> ${esc(x.source)}</span>` : ''}</td><td data-l="الصفة"><span class="chip ${esc(x.role)}">${x.role === 'mentor' ? 'مرشد' : 'مستفيد'}</span></td>
          ${fields.map(f => `<td data-l="${esc(f.label)}">${cell(f, x.answers?.[f.id])}</td>`).join('')}
          <td><button class="icon-btn danger" data-del-interest="${esc(x.id)}" title="حذف"><i class="fa-solid fa-trash"></i></button></td></tr>`).join('')}
      </tbody></table></div>` : emptyState('لا توجد تسجيلات بعد', 'fa-user-plus')}
    </div>`;
  };

  /* =============== التصدير =============== */
  function exportData(key) {
    const [kind, a, b] = key.split(':');
    const memberRow = m => [m.code, m.name, m.tagline, Data.cohort(m.cohort)?.name, m.areas, m.whatsapp, m.email, m.linkedin, m.website, m.bio];
    const memberHead = ['رقم العضوية', 'الاسم', 'السطر التعريفي', 'الدفعة', 'المجالات', 'واتساب', 'الإيميل', 'لينكدإن', 'الموقع', 'النبذة'];
    const bookingHead = ['المرشد', 'المستفيد', 'الجلسة', 'التاريخ', 'الوقت', 'النوع', 'الحالة'];
    const bookingRow = x => [Data.member(x.mentorId)?.name, Data.member(x.menteeId)?.name, sessionName(x.session), fmtDate(x.date), `${x.start} - ${x.end}`, MODES[x.mode], STATUS[Data.displayStatus(x)]?.label];
    const reviewHead = ['النوع', 'من', 'الكاتب', 'عن', 'الجلسة', 'التقييم', 'التوصية / المستفاد', 'الحالة', 'التاريخ'];
    const reviewRow = r => [r.type === 'program' ? 'تقييم البرنامج' : r.type === 'final' ? 'ختامي' : 'جلسة', r.from === 'mentor' ? 'مرشد' : 'مستفيد',
      Data.member(r.authorId)?.name || r.authorName, r.type === 'program' ? 'البرنامج' : Data.member(r.targetId)?.name, r.extraSession ? 'جلسة إضافية' : r.session ? sessionName(r.session) : '', r.text, r.extra || '',
      r.type === 'program' ? (r.featured ? 'معروض' : '') : ({ pending: 'بانتظار الاعتماد', approved: 'معتمد', rejected: 'غير معتمد' }[r.status]), fmtTs(r.ts)];
    switch (kind) {
      case 'content': return { title: 'أقسام الصفحة الرئيسية', headers: ['الترتيب', 'النوع', 'العنوان', 'الحالة', 'المحتوى'], rows: Store.list('content/sections').sort(byOrder).map((s, i) => [i + 1, SECTION_TYPES[s.type]?.label, s.title || s.brand || '', s.visible === false ? 'مخفي' : 'ظاهر', [s.body, ...(s.items || []).map(it => [it.title, it.text, it.value, it.label, it.people].filter(Boolean).join(' - '))].filter(Boolean).join(' | ')]) };
      case 'members': {
        const tid = key.split(':')[3];   // غير معرّف = كل الدفعة، فارغ = الدفعة العامة، غير ذلك = مسار
        const inScope = m => tid === undefined || (Data.track(m.track)?.cohort === a ? m.track : '') === tid;
        return { title: `${(tid && Data.track(tid)?.name) || (a && Data.cohort(a)?.name)} — ${b === 'mentor' ? 'المرشدون' : 'المستفيدون'}`, headers: memberHead, rows: Data.members(b, a).filter(inScope).map(memberRow) };
      }
      case 'network': return { title: `الشبكة — ${Data.cohort(a)?.name}`, headers: ['رقم المرشد', 'المرشد', 'رقم المستفيد', 'المستفيد'], rows: Data.members('mentor', a).flatMap(m => { const xs = Data.menteesOf(m.id); return xs.length ? xs.map(x => [m.code, m.name, x.code, x.name]) : [[m.code, m.name, '', '']]; }) };
      case 'sessions': {
        const ids = new Set(Data.members('mentor').filter(inSess).map(m => m.id));
        return { title: 'الجلسات الإرشادية', headers: bookingHead, rows: Data.bookings().filter(x => ids.has(x.mentorId)).map(bookingRow) };
      }
      case 'mentor-sessions': return { title: `جلسات ${Data.member(a)?.name}`, headers: bookingHead, rows: Data.bookings({ mentorId: a }).map(bookingRow) };
      case 'reviews': return { title: 'التقييمات المتبادلة', headers: reviewHead, rows: Data.reviews().filter(r => r.type !== 'program').map(reviewRow) };
      case 'program-reviews': return { title: 'تقييمات البرنامج', headers: reviewHead, rows: Data.reviews({ type: 'program' }).map(reviewRow) };
      case 'messages': return { title: 'الرسائل المنشورة', headers: ['إلى', 'العنوان', 'النص', 'التاريخ'], rows: Store.list('messages').map(x => [x.target === 'member' ? Data.member(x.memberId)?.name : x.target, x.title, x.body, fmtTs(x.ts)]) };
      case 'event': case 'events': return Events.exportData(key);
      case 'adminLog': return { title: 'سجل إجراءات المشرفين', headers: ['الوقت', 'المشرف', 'البريد', 'الإجراء', 'على', 'التفاصيل'], rows: Store.list('adminLog').sort((a, b) => b.ts - a.ts).map(l => [fmtTs(l.ts), l.by?.name || '', l.by?.email || '', l.action, l.target || '', l.details || '']) };
      case 'interests': { const r = interestRows(); return { title: 'المهتمون بالتسجيل', headers: r.headers, rows: r.rows }; }
      case 'trackregs': { const r = Enroll.trackRegRows(); return { title: 'المسجلون في مسار مهني متخصص', headers: r.headers, rows: r.rows }; }
      case 'registrations': { const r = registrationRows(); return { title: 'المسجلون في الدفعة المعلنة', headers: r.headers, rows: r.rows }; }
    }
    return null;
  }

  function doExport(btn) {
    const key = btn.dataset.export, fmt = btn.dataset.fmt;
    const d = exportData(key);
    if (!d) return;
    if (fmt === 'csv') return download(`ishraq-${key.replace(/:/g, '-')}.csv`, toCSV(d.headers, d.rows));
    const panel = btn.closest('.ev-regs, .panel, .members-block, .network-block');
    const clone = panel.cloneNode(true);
    $$('button:not(.person), .export-bar, .dropzone, select, input, .add-card, .mc-actions, .sec-actions', clone).forEach(el => el.remove());
    exportPDF(d.title, `<div class="print-body">${clone.innerHTML}</div>`);
  }

  /* =============== الربط =============== */
  function wire(root) {
    $('[data-logout]', root).onclick = () => Auth.logout();
    $$('[data-tab]', root).forEach(b => b.onclick = () => {
      // على الشاشات الكبيرة القائمة جانبية دائمة الظهور فلا يُخفى التبويب النشط، وعلى الجوال يبقى الضغط الثاني يطويه
      if (ui.tab === b.dataset.tab && window.matchMedia('(min-width: 992px)').matches) return;
      ui.tab = ui.tab === b.dataset.tab ? null : b.dataset.tab; render(root);
    });
    root.onclick = e => {
      const t = e.target;
      const ex = t.closest('[data-export]'); if (ex) return doExport(ex);
      const li = t.closest('[data-sortable] li');
      if (li) {
        const id = li.dataset.id, s = Store.get(`content/sections/${id}`);
        if (t.closest('[data-edit-sec]')) return editSection(s);
        if (t.closest('[data-toggle-vis]')) return Store.set(`content/sections/${id}/visible`, s.visible === false);
        if (t.closest('[data-del-sec]')) return confirmDialog(`حذف قسم «${esc(s.title || SECTION_TYPES[s.type]?.label)}» نهائياً؟`, { danger: true, ok: 'حذف' }).then(ok => ok && Store.remove(`content/sections/${id}`));
        const mv = t.closest('[data-move]');
        if (mv) {
          const ids = $$('[data-sortable] li', root).map(x => x.dataset.id);
          const i = ids.indexOf(id), j = i + +mv.dataset.move;
          if (j < 0 || j >= ids.length) return;
          [ids[i], ids[j]] = [ids[j], ids[i]];
          return reorder('content/sections', ids);
        }
      }
      const soc = t.closest('[data-social]'); if (soc) return Social.open(soc.dataset.social, soc.dataset.id);
      const socI = t.closest('[data-idea-type]'); if (socI) { Social.setIdeaType(socI.dataset.ideaType); return render(root); }
      const socC = t.closest('[data-social-cohort]'); if (socC) { Social.setCohort(socC.dataset.socialCohort); return render(root); }
      if (t.closest('[data-add-section]')) return addSection();
      if (t.closest('[data-add-field]')) return editField();
      const fl = t.closest('[data-sortable-fields] li[data-id]');
      if (fl) {
        const f = Store.get(`form/fields/${fl.dataset.id}`);
        if (t.closest('[data-edit-field]')) return editField(f);
        if (t.closest('[data-del-field]')) return confirmDialog(`حذف حقل «${esc(f.label)}»؟`, { danger: true, ok: 'حذف' }).then(ok => ok && Store.remove(`form/fields/${f.id}`));
      }
      if (t.closest('[data-preview-form]')) return Home.openInterestForm();
      // الدفعات
      const cb = t.closest('[data-cohort]');
      if (cb) { ui.cohort = ui.cohort === cb.dataset.cohort ? null : cb.dataset.cohort; ui.track = ''; ui.sub = ui.cohort ? (ui.sub || 'mentor') : null; return render(root); }
      const tb = t.closest('[data-track]'); if (tb) { ui.track = tb.dataset.track; ui.sub = 'mentor'; return render(root); }
      if (t.closest('[data-add-track]')) return editTrack(Data.cohort(ui.cohort));
      const et = t.closest('[data-edit-track]'); if (et) return editTrack(Data.cohort(ui.cohort), Data.track(et.dataset.editTrack));
      const dt = t.closest('[data-del-track]');
      if (dt) {
        const tr = Data.track(dt.dataset.delTrack);
        if (Store.list('members').some(m => m.track === tr.id)) return toast('لا يمكن حذف مسار يحتوي على أعضاء', 'error');
        return confirmDialog(`حذف مسار «${esc(tr.name)}»؟`, { danger: true, ok: 'حذف' }).then(ok => { if (ok) { ui.track = ''; Store.remove(`tracks/${tr.id}`); Security.log('حذف مسار تخصصي', tr.name); } });
      }
      if (t.closest('[data-add-cohort]')) return editCohort();
      const ec = t.closest('[data-edit-cohort]'); if (ec) return editCohort(Data.cohort(ec.dataset.editCohort));
      const dc = t.closest('[data-del-cohort]');
      if (dc) {
        const c = Data.cohort(dc.dataset.delCohort);
        if (Store.list('members').some(m => m.cohort === c.id)) return toast('لا يمكن حذف دفعة تحتوي على أعضاء', 'error');
        if (Data.tracks(c.id).length) return toast('احذف المسارات التخصصية في الدفعة أولاً', 'error');
        return confirmDialog(`حذف «${esc(c.name)}»؟`, { danger: true, ok: 'حذف' }).then(ok => ok && Store.remove(`cohorts/${c.id}`));
      }
      const sb = t.closest('[data-sub]'); if (sb) { ui.sub = ui.sub === sb.dataset.sub ? null : sb.dataset.sub; return render(root); }
      const am = t.closest('[data-add-member]'); if (am) return addMember(am.dataset.addMember, ui.cohort, curTrack());
      if (t.closest('[data-login-mailer]')) return loginMailerDialog();
      const ma = t.closest('[data-mail-all]'); if (ma && ma.dataset.mailAll) return mailAllCredentials(Data.cohort(ui.cohort), ma.dataset.mailAll, curTrack());
      const sc = t.closest('[data-send-cred]'); if (sc) return sendCredentials(Data.member(sc.dataset.sendCred));
      const rg = t.closest('[data-regen]');
      if (rg) {
        const m = Data.member(rg.dataset.regen);
        return confirmDialog(`توليد رمز دخول جديد لـ «${esc(m.name)}»؟ سيتوقف رمزه الحالي عن العمل، ثم أرسل له الرمز الجديد عبر «مشاركة البطاقة ومعلومات الدخول».`, { ok: 'توليد رمز جديد' })
          .then(async ok => { if (!ok) return; try { const c = await Security.regenerateCode(m); toast(`الرمز الجديد: ${c}`); } catch (e) { toast(Security.authMsg(e), 'error'); } });
      }
      const em = t.closest('[data-edit-member]'); if (em) return Portal.editProfile(Data.member(em.dataset.editMember));
      const dm = t.closest('[data-del-member]');
      if (dm) {
        const m = Data.member(dm.dataset.delMember);
        return confirmDialog(`حذف بطاقة «${esc(m.name)}» (${esc(m.code)})؟ سيتم أيضاً إلغاء تعيينه في الشبكة.`, { danger: true, ok: 'حذف' }).then(ok => { if (ok) { Data.removeMember(m.id); ui.netCohort = null; } });
      }
      if (t.closest('[data-backup]')) return downloadBackup();
      if (t.closest('[data-backup-full]')) return confirmDialog('تنزيل نسخة تتضمن رموز دخول جميع الأعضاء؟ احفظ الملف في مكان آمن ولا ترسله لأحد.', { ok: 'تنزيل' }).then(ok => ok && downloadBackup(false, true));
      if (t.closest('[data-migrate]')) return runMigration();
      if (t.closest('[data-show-rules]')) return showRules();
      if (t.closest('[data-mail-help]')) return mailHelp();
      const mt = t.closest('[data-mail-toggle]');
      if (mt) {
        const turnOn = mt.dataset.mailToggle === 'on';
        return confirmDialog(turnOn ? 'تفعيل الإشعارات البريدية؟ تأكد أولاً من تجهيز سكربت الإرسال، وإلا ستتراكم الرسائل دون إرسال.' : 'إيقاف الإشعارات البريدية للجميع؟', { ok: turnOn ? 'تفعيل' : 'إيقاف', danger: !turnOn }).then(ok => {
          if (!ok) return;
          Store.set('notifyMail', { enabled: turnOn, ts: Date.now(), by: Security.adminName() });
          Security.log(turnOn ? 'تفعيل الإشعارات البريدية' : 'إيقاف الإشعارات البريدية');
        });
      }
      if (t.closest('[data-rules-done]')) { Store.update('meta', { rulesPublished: Date.now(), rulesVersion: Security.RULES_VERSION }); Data.backfill(); return Security.log('نشر قواعد الحماية', `الإصدار ${Security.RULES_VERSION}`); }
      if (t.closest('[data-add-admin]')) return addAdminDialog();
      if (t.closest('[data-invite-admin]')) return inviteAdminDialog();
      const di2 = t.closest('[data-del-invite]'); if (di2) return confirmDialog('إلغاء هذه الدعوة؟', { danger: true, ok: 'إلغاء الدعوة', cancel: 'رجوع' }).then(ok => ok && Security.cancelInvite(di2.dataset.delInvite));
      const pm = t.closest('[data-perms]'); if (pm) return permsDialog(pm.dataset.perms);
      if (t.closest('[data-my-password]')) return myPasswordDialog();
      const da = t.closest('[data-del-admin]');
      if (da) return confirmDialog('إزالة هذا المشرف؟ لن يستطيع الدخول إلى لوحة الإدارة بعد الآن.', { danger: true, ok: 'إزالة' }).then(ok => ok && Security.removeAdmin(da.dataset.delAdmin));
      const tpl = t.closest('[data-csv-template]'); if (tpl) return csvTemplate(tpl.dataset.csvTemplate);
      const un = t.closest('[data-unassign]');
      if (un) { const [mid, bid] = un.dataset.unassign.split('|'); ui.netDraft[mid] = (ui.netDraft[mid] || []).filter(x => x !== bid); return render(root); }
      if (t.closest('[data-save-net]')) {
        const clean = {}; Object.entries(ui.netDraft).forEach(([k, v]) => { if (v.length) clean[k] = Object.fromEntries(v.map(i => [i, true])); });
        const existing = Store.get(`network/${ui.cohort}`) || {};
        const before = Object.fromEntries(Object.entries(existing).map(([k, v]) => [k, Data.netIds(v)]));
        // نستبدل مرشدي النطاق المفتوح (العامة أو المسار) فقط ونُبقي بقية الدفعة كما هي
        const scope = netScopeIds(ui.cohort, curTrack());
        const merged = Object.fromEntries(Object.entries(existing).filter(([k]) => !scope.has(k)));
        Store.set(`network/${ui.cohort}`, { ...merged, ...clean });
        Data.syncPairs(ui.cohort);
        Object.entries(clean).forEach(([mid, map]) => Object.keys(map).forEach(bid => {
          if (!(before[mid] || []).includes(bid)) { Data.notify(mid, `تم تعيين المستفيد ${Data.member(bid)?.name} لك`, { icon: 'fa-handshake' }); Data.notify(bid, `تم تعيين المرشد ${Data.member(mid)?.name} لك`, { icon: 'fa-handshake' }); }
        }));
        return toast('تم حفظ الشبكة');
      }
      // الجلسات والتقييمات
      const fb = t.closest('[data-filter]'); if (fb) { ui[fb.dataset.filter] = fb.dataset.val; if (fb.dataset.filter === 'sessCohort') { ui.sessTrack = ''; ui.sessStat = null; } if (fb.dataset.filter === 'revCohort') ui.revTrack = '*'; return render(root); }
      const st = t.closest('[data-stat]');
      if (st) { ui.sessStat = ui.sessStat === st.dataset.stat ? null : st.dataset.stat; render(root); return ui.sessStat && $('#stat-list')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
      const la = t.closest('[data-launch]'); if (la) return launchCohort(la.dataset.launch);
      const ir = t.closest('[data-int-role]'); if (ir) { ui.intRole = ir.dataset.intRole; return render(root); }
      const dint = t.closest('[data-del-interest]'); if (dint) return confirmDialog('حذف هذا التسجيل؟', { danger: true, ok: 'حذف' }).then(ok => ok && Store.remove(`interests/${dint.dataset.delInterest}`));
      if (t.closest('[data-goto-form]')) { ui.tab = 'content'; render(root); return $('[data-sortable-fields]')?.scrollIntoView({ behavior: 'smooth' }); }
      const gst = t.closest('[data-goto-sess-track]'); if (gst) { ui.tab = 'sessions'; ui.sessCohort = ui.cohort; ui.sessTrack = gst.dataset.gotoSessTrack; ui.sessStat = null; return render(root); }
      const gc = t.closest('[data-goto-cohorts]'); if (gc) { ui.tab = 'cohorts'; ui.cohort = gc.dataset.gotoCohorts; ui.track = gc.dataset.gotoTrack || ''; ui.sub = ui.sub || 'mentor'; return render(root); }
      const ar = t.closest('[data-archive]');
      if (ar) {
        const c = Data.cohort(ar.dataset.archive);
        return confirmDialog(`أرشفة «${esc(c?.name || '')}»؟ لن يستطيع مرشدو الدفعة ومستفيدوها إضافة مواعيد أو جلسات إضافية أو تعديل الجلسات السابقة أو إضافة تقييمات، ويبقى بإمكانهم تسجيل الدخول لقراءة بياناتهم وصفحاتهم فقط. يمكنك إلغاء الأرشفة لاحقاً.`, { ok: 'أرشفة الدفعة', danger: true }).then(ok => {
          if (!ok) return;
          Bands.doArchive(c.id);
          Data.members(null, c.id).forEach(m => Data.notify(m.id, 'أُرشفت دفعتك: يمكنك الدخول لعرض بياناتك وجلساتك دون إضافة أو تعديل', { icon: 'fa-box-archive' }));
          toast('تمت أرشفة الدفعة');
        });
      }
      const uar = t.closest('[data-unarchive]'); if (uar) return confirmDialog('إلغاء أرشفة الدفعة وإعادة فتح الإضافة والتعديل للأعضاء؟', { ok: 'إلغاء الأرشفة' }).then(ok => { if (ok) { Bands.undoArchive(uar.dataset.unarchive); toast('أُلغيت الأرشفة'); } });
      const ul = t.closest('[data-unlaunch]');
      if (ul) return confirmDialog('إلغاء إطلاق الدفعة؟ ستُغلق إضافة المواعيد للمرشدين ويُعاد الحساب من جديد عند الإطلاق مرة أخرى.', { danger: true, ok: 'إلغاء الإطلاق', cancel: 'رجوع' }).then(ok => ok && Bands.undoLaunch(ul.dataset.unlaunch));
      const bs = t.closest('[data-band-stat]'); if (bs) { ui.bandStat = ui.bandStat === bs.dataset.bandStat ? null : bs.dataset.bandStat; return render(root); }
      const ra = t.closest('[data-remind-all]'); if (ra) return remindAllDialog(String(ra.dataset.ids || '').split(',').filter(Boolean), Number(ra.dataset.remindAll));
      const bmn = t.closest('[data-band-mentor]'); if (bmn) return bandMentorDialog(bmn.dataset.bandMentor, Number(bmn.dataset.session));
      if (t.closest('[data-extra-stat]')) { ui.extraStat = !ui.extraStat; return render(root); }
      const xt = t.closest('[data-extra-toggle-admin]');
      if (xt) {
        const turnOn = xt.dataset.extraToggleAdmin === 'on';
        return confirmDialog(turnOn ? 'تفعيل الجلسات الإضافية؟ سيظهر القسم لكل المرشدين والمستفيدين، ويصلهم إشعار.' : 'إيقاف الجلسات الإضافية؟ يختفي القسم عن المرشدين والمستفيدين، وتبقى الجلسات المحجوزة سابقاً محفوظة.',
          { ok: turnOn ? 'تفعيل' : 'إيقاف', danger: !turnOn }).then(ok => {
          if (!ok) return;
          Store.set('extraConfig', { enabled: turnOn, ts: Date.now(), by: Security.adminName() });
          Security.log(turnOn ? 'تفعيل الجلسات الإضافية' : 'إيقاف الجلسات الإضافية');
          if (turnOn) {
            Data.members('mentor').forEach(m => Data.notify(m.id, 'يسعدنا إبلاغك بتفعيل الجلسات الإضافية، ويمكنك الآن إضافة مواعيد لساعات إرشادية إضافية من صفحتك متى تيسّر لك', { icon: 'fa-hand-holding-heart' }));
            Data.members('mentee').forEach(m => Data.notify(m.id, 'يسعدنا إبلاغك بتفعيل الجلسات الإضافية، ويمكنك الاطّلاع على مواعيد المرشدين والحجز من قسم «جلسات إضافية» في صفحتك', { icon: 'fa-hand-holding-heart' }));
          }
          toast(turnOn ? 'تم تفعيل الجلسات الإضافية' : 'تم إيقاف الجلسات الإضافية');
        });
      }
      if (t.closest('[data-proxy-add]')) return proxyDialog();
      const pd = t.closest('[data-proxy-done]'); if (pd) return proxyComplete(pd.dataset.proxyDone);
      const rmd = t.closest('[data-remind]'); if (rmd) return remindDialog(rmd.dataset.remind, Number(rmd.dataset.session));
      const sm = t.closest('[data-sess-mentor]');
      if (sm) { ui.sessMentor = ui.sessMentor === sm.dataset.sessMentor ? null : sm.dataset.sessMentor; render(root); return $('#mentor-sessions')?.scrollIntoView({ behavior: 'smooth' }); }
      const rm = t.closest('[data-rev-mentor]'); if (rm) { ui.revMentor = ui.revMentor === rm.dataset.revMentor ? null : rm.dataset.revMentor; return render(root); }
      const ap = t.closest('[data-approve]');
      if (ap) {
        const r = Store.get(`reviews/${ap.dataset.approve}`);
        if (!r) return;
        Store.update(`reviews/${r.id}`, { status: 'approved', decidedAt: Date.now() });
        Data.publishReview({ ...r, status: 'approved', decidedAt: Date.now() });
        r.targetId && Data.notify(r.targetId, `وصلك تقييم جديد من ${r.from === 'mentor' ? 'المرشد' : 'المستفيد'} ${Data.member(r.authorId)?.name || ''}`, { icon: 'fa-star' });
        Data.notify(r.authorId, 'تم اعتماد تقييمك من الإدارة', { icon: 'fa-circle-check' });
        return toast('تم اعتماد التقييم');
      }
      const rj = t.closest('[data-reject]'); if (rj) { Data.unpublishReview(Store.get(`reviews/${rj.dataset.reject}`)); return Store.update(`reviews/${rj.dataset.reject}`, { status: 'rejected', decidedAt: Date.now() }); }
      const dr = t.closest('[data-del-review]'); if (dr) return confirmDialog('حذف هذا التقييم؟', { danger: true, ok: 'حذف' }).then(ok => { if (ok) { Data.unpublishReview(Store.get(`reviews/${dr.dataset.delReview}`)); Store.remove(`reviews/${dr.dataset.delReview}`); if (Store.get(`featured/${dr.dataset.delReview}`) != null) Store.remove(`featured/${dr.dataset.delReview}`); } });
      // الرسائل
      const dmsg = t.closest('[data-del-msg]'); if (dmsg) return confirmDialog('مسح هذه الرسالة؟ ستختفي من صفحات الأعضاء.', { danger: true, ok: 'مسح' }).then(ok => ok && Store.remove(`messages/${dmsg.dataset.delMsg}`));
      // الإعلان
      if (t.closest('[data-ann-preview]')) {
        const f = $('[data-ann-form]', root); const v = readForm(f);
        return openModal({ title: '', size: 'md', cls: 'announce', body: `<div class="ann">${v.image ? `<img src="${esc(driveImg(v.image))}" alt="" referrerpolicy="no-referrer">` : '<div class="ann-icon"><i class="fa-solid fa-bullhorn"></i></div>'}<h2>${esc(v.title)}</h2><p>${nl2br(v.body)}</p></div>`, actions: [...(v.button ? [{ label: esc(v.button), cls: 'primary' }] : []), { label: 'إغلاق', cls: 'ghost' }] });
      }
      // المهتمون
    };

    root.onchange = e => {
      const t = e.target;
      if (t.matches('[data-net]')) { if (t.value) ui.netDraft[t.dataset.net] = [...(ui.netDraft[t.dataset.net] || []), t.value]; return render(root); }
      if (t.matches('[data-feature]')) { Store.set(`reviews/${t.dataset.feature}/featured`, t.checked); return Security.setFeatured(Store.get(`reviews/${t.dataset.feature}`), t.checked); }
      if (t.matches('[data-restore]') && t.files[0]) { const f = t.files[0]; t.value = ''; return restoreBackup(f); }
      if (t.matches('.dropzone input[type=file]') && t.files[0]) importCSV(t.files[0], t.closest('[data-drop]').dataset.drop, ui.cohort, curTrack());
    };

    root.onsubmit = e => {
      const f = e.target;
      if (f.matches('[data-compose]')) {
        e.preventDefault();
        const v = readForm(f);
        if (!v.body || !v.to) return validateForm(f);
        const kind = f.dataset.compose;
        const msg = kind === 'group' ? { target: v.to } : { target: 'member', memberId: v.to };
        Store.push('messages', { ...msg, aud: Data.messageAud(msg), title: v.title, body: v.body, ts: Date.now() });
        const recipients = kind === 'group' ? Data.members(v.to === 'all_mentors' ? 'mentor' : v.to === 'all_mentees' ? 'mentee' : null) : [Data.member(v.to)];
        recipients.forEach(m => m && Data.notify(m.id, `رسالة جديدة من الإدارة${v.title ? ': ' + v.title : ''}`, { icon: 'fa-envelope' }));
        toast('تم نشر الرسالة');
      }
      if (f.matches('[data-ann-form]')) {
        e.preventDefault();
        if (!validateForm(f)) return;
        const prev = Store.get('announcement') || {};
        Store.set('announcement', { ...readForm(f), ...(prev.cohort ? { cohort: prev.cohort } : {}), version: (prev.version || 0) + 1 });
        toast('تم حفظ الإعلان');
      }
    };

    const ul = $('[data-sortable]', root); ul && enableSortable(ul, 'content/sections');
    const fl = $('[data-sortable-fields]', root); fl && enableSortable(fl, 'form/fields');
    $$('[data-drop]', root).forEach(z => {
      ['dragenter', 'dragover'].forEach(ev => z.addEventListener(ev, e => { e.preventDefault(); z.classList.add('over'); }));
      ['dragleave', 'drop'].forEach(ev => z.addEventListener(ev, e => { e.preventDefault(); z.classList.remove('over'); }));
      z.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; f && importCSV(f, z.dataset.drop, ui.cohort, curTrack()); });
    });
  }

  return { render, ui, sendCredentials };
})();
