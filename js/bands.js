/* إطلاق الدفعة ونطاقات متابعة تعثر الجلسات
   يبدأ الحساب من لحظة «إطلاق الدفعة»: فترة الجلسة الأولى الأسابيع 1-4، والثانية 5-8، والثالثة 9-12.
   تصنيف المصفوفة يعتمد على موعد انعقاد الجلسة فعلياً (بعد مصادقة الطرفين)، لا على موعد إضافة المواعيد. */
const Bands = (() => {
  const WEEK = 7 * 864e5;
  const SESSIONS = [1, 2, 3];
  const LEVELS = [
    { k: 1, cls: 'band-1', color: 'أخضر داكن', period: 'الأسبوع الأول', rate: '100%', name: 'إنجاز مبكر', icon: 'fa-circle-check',
      action: 'إنجاز مبكر — إغلاق المؤشر وتوثيق الجلسة في النظام مباشرة.' },
    { k: 2, cls: 'band-2', color: 'أخضر فاتح', period: 'الأسبوع الثاني', rate: '80% - 85%+', name: 'أداء ممتاز', icon: 'fa-thumbs-up',
      action: 'أداء ممتاز ومطابق للخطة — متابعة روتينية من لجنة المتابعة.' },
    { k: 3, cls: 'band-3', color: 'أصفر / برتقالي', period: 'الأسبوع الثالث', rate: '60% - 80%', name: 'تنبيه وتذكير', icon: 'fa-bell',
      action: 'تنبيه وتذكير — إرسال تذكير للمرشد والمستفيد لجدولة الجلسة قبل نهاية الشهر.' },
    { k: 4, cls: 'band-4', color: 'أحمر', period: 'الأسبوع الرابع', rate: 'متأخرة عن موعدها', name: 'تحذير نهائي', icon: 'fa-triangle-exclamation',
      action: 'إشعار مباشر وعاجل بضرورة إتمام الجلسة خلال أيام الشهر المتبقية.' },
    { k: 5, cls: 'band-5', color: 'بنفسجي', period: 'تعدي شهر (الأسابيع 5 - 6)', rate: 'تعثر الجلسة الشهرية', name: 'تحقيق وتقصي', icon: 'fa-magnifying-glass',
      action: 'تواصل مباشر من لجنة التنسيق لمعرفة الفجوة والمسبب (ظروف، أوقات، عدم تجاوب).' },
    { k: 6, cls: 'band-6', color: 'أحمر داكن', period: 'تعدي شهر ونصف (+6 أسابيع)', rate: 'انقطاع وتوقف كامل', name: 'تصعيد تنفيذي', icon: 'fa-gavel',
      action: 'رفع الملف فوراً لمجلس الإدارة لاتخاذ قرار (معالجة / استبدال مرشد / إبعاد مستفيد).' }
  ];

  const launch = cohortId => Store.get(`launches/${cohortId}`) || null;
  const launchedAt = cohortId => launch(cohortId)?.ts || null;
  const archivedAt = cohortId => launch(cohortId)?.archivedAt || null;
  // حالة الدفعة: prelaunch قبل الإطلاق (تجريب الإدارة فقط)، live بعد الإطلاق، archived بعد الأرشفة (دخول وقراءة فقط)
  const state = cohortId => (!launchedAt(cohortId) ? 'prelaunch' : archivedAt(cohortId) ? 'archived' : 'live');
  const windowStart = (ts, n) => ts + (n - 1) * 4 * WEEK;
  const weekOf = (t, start) => Math.max(1, Math.floor((t - start) / WEEK) + 1);
  const levelOf = week => LEVELS[week <= 4 ? Math.max(0, week - 1) : week <= 6 ? 4 : 5];

  // أول لحظة أضاف فيها المرشد موعداً لهذه الجلسة
  function addedAt(mentorId, n) {
    // جلسة عُقدت قبل الإطلاق ووُثّقت بعده تُحتسب في الأسبوع الأول
    const L = launchedAt(Store.get(`members/${mentorId}/cohort`));
    const at = x => (L && x.date && dateTimeOf(x.date, x.start) < new Date(L)) ? Math.min(x.ts || L, L) : (x.ts || 0);
    const times = Data.slots(mentorId).filter(s => s.session === n).map(at)
      .concat(Data.bookings({ mentorId, cohort: Store.get(`members/${mentorId}/cohort`) }).filter(b => b.session === n).map(at));
    return times.length ? Math.min(...times) : null;
  }

  // موعد الانعقاد الفعلي لأول جلسة منجزة (صادق عليها الطرفان) للمرشد في هذه الجلسة، لا موعد إضافة المواعيد
  function heldAt(mentorId, n) {
    // من دفعة المرشد الحالية فقط، كما تحسبها الإحصاءات العلوية (Data.bookings بفلتر الدفعة)
    const times = Data.bookings({ mentorId, cohort: Store.get(`members/${mentorId}/cohort`) }).filter(b => b.session === n && b.status === 'done' && b.date)
      .map(b => dateTimeOf(b.date, b.start).getTime()).filter(t => !isNaN(t));
    return times.length ? Math.min(...times) : null;
  }

  // تصنيف المصفوفة: حسب أسبوع الانعقاد الفعلي إن أُنجزت الجلسة (ما قبل الإطلاق يُعد أسبوعاً أول)، وإلا حسب الأسبوع الحالي
  function matrix(mentor, n, now = Date.now()) {
    const L = launchedAt(mentor.cohort);
    if (!L) return null;
    const start = windowStart(L, n);
    const at = heldAt(mentor.id, n);
    if (at != null) { const week = weekOf(at, start); return { n, held: true, at, week, level: levelOf(week), start }; }
    if (now < start) return { n, notStarted: true, start };
    const week = weekOf(now, start);
    return { n, held: false, week, level: levelOf(week), start };
  }

  // حالة المرشد في جلسة: null قبل الإطلاق، أو {added, week, level, notStarted}
  function status(mentor, n, now = Date.now()) {
    const L = launchedAt(mentor.cohort);
    if (!L) return null;
    const start = windowStart(L, n);
    const at = addedAt(mentor.id, n);
    if (at != null) { const week = weekOf(at, start); return { n, added: true, at, week, level: levelOf(week), start }; }
    if (now < start) return { n, notStarted: true, start };
    const week = weekOf(now, start);
    return { n, added: false, week, level: levelOf(week), start };
  }

  // «مضى أسبوع / أسبوعان / 3 أسابيع / 11 أسبوعاً»
  function weeksText(k) {
    if (k === 1) return 'أسبوع واحد';
    if (k === 2) return 'أسبوعان';
    if (k >= 3 && k <= 10) return `${k} أسابيع`;
    return `${k} أسبوعاً`;
  }
  const passedText = k => `${k >= 3 && k <= 10 ? 'مضت' : 'مضى'} ${weeksText(k)}`;

  // الصياغة المقترحة لتذكير المرشد حسب النطاق
  function reminderText(mentor, st) {
    const s = sessionName(st.n);
    const passed = st.week - 1;
    const warm = 'نقدّر انشغالك، ونثمّن لك تعاونك معنا في تحقيق الأثر المرجو من رسالة إشراق التي نؤمن بها جميعاً.';
    const body = {
      1: `بدأت هذا الأسبوع فترة تحديد موعد ${s}. يسعدنا لو تفضّلت بإضافة الموعد في صفحتك بالمنصة ليتمكن المستفيد من حجزه في الوقت المناسب، ونشكر لك حسن تعاونك.`,
      2: `نقدّر انشغالك، ونودّ تذكيرك بلطف بأنه ${passedText(passed)} على بداية فترة ${s} ولم يُضَف موعدها بعد. يسعدنا أن تتفضّل بإضافة الموعد هذا الأسبوع ليسير الجميع وفق الخطة بإذن الله، ونثمّن لك تعاونك.`,
      3: `نقدّر انشغالك ونثمّن تعاونك. نذكّرك بلطف بأنه ${passedText(passed)} على بداية فترة ${s} دون إضافة موعدها، ويسعدنا أن تتفضّل بجدولة الجلسة مع المستفيد قبل نهاية الشهر متى تيسّر لك ذلك.`,
      4: `نقدّر انشغالك الكبير، ونودّ تذكيرك بلطف بأنه ${passedText(passed)} على بداية فترة ${s} دون إضافة موعدها، ولم يتبقَّ من الشهر إلا أيام قليلة. فإن تيسّر لك تحديد الموعد وإتمام الجلسة خلالها فسيكون ذلك محل تقديرنا.`,
      5: `${warm} في ظل ازدحام مهامنا وأعمالنا اليومية والأسبوعية والشهرية، لا يفوتنا تذكيركم أن ساعة واحدة نتشارك فيها الرأي والمشورة مع مستفيد مهتم، قد تساعد في تغيير مسار حياة إنسان نحو الأفضل، ونكون شركاء له في صناعة إنجازات ستتراكم مستقبلاً.\nوقد ${passedText(passed)} على بداية فترة ${s} دون تحديد موعدها، ويسعدنا أن تتفضّل بإضافة الموعد متى تيسّر لك. فريق إشراق متواجد دائماً لتقديم أي دعم.`,
      6: `${warm} وقد ${passedText(passed)} على بداية فترة ${s} دون تحديد موعدها، وحرصاً منا على أن تصل الفائدة إلى المستفيد نرجو الاستعجال في تحديد المواعيد المتاحة لديك لإجراء ${s} مع المستفيد.\nوفي حال وجود أي صعوبة تحول دون إتمام مستهدفات مشاركتكم معنا، يسعدنا أن تتواصل معنا في أقرب فرصة تتيح لك لنتعاون معاً على إيجاد الحل المناسب.`
    }[st.level.k];
    return `أهلاً ${mentor.name}،\n${body}\n\nمع خالص الشكر والتقدير،\nبرنامج إشراق`;
  }

  // تنبيه المرشد في صفحته عند تأخره (من الأسبوع الثاني فما بعد)
  function mentorAlertText(st) {
    const s = sessionName(st.n);
    const tail = { 2: 'يسعدنا أن تتفضّل بإضافة الموعد هذا الأسبوع، شاكرين لك تعاونك.', 3: 'نقدّر انشغالك، ويسعدنا أن تتفضّل بجدولة الجلسة قبل نهاية الشهر.', 4: 'نقدّر انشغالك، ونأمل أن يتيسّر لك إضافة الموعد وإتمام الجلسة خلال أيام الشهر المتبقية.',
      5: 'نقدّر انشغالك وتعاونك، وفريق إشراق متواجد دائماً لتقديم أي دعم.', 6: 'نثمّن تعاونك، وسيُعرض الملف على إدارة البرنامج للنظر فيه، ويسعدنا أن تتفضّل بإضافة الموعد والتواصل معنا في أقرب فرصة.' }[st.level.k] || '';
    return `${passedText(st.week - 1)} على بداية فترة إضافة موعد ${s} ولم يُضَف موعدها بعد. ${tail}`;
  }

  function doLaunch(cohortId) {
    const c = Data.cohort(cohortId);
    Store.set(`launches/${cohortId}`, { ts: Date.now(), by: Security.adminName() });
    Data.members('mentor', cohortId).forEach(m => Data.notify(m.id, 'يسعدنا إبلاغك بإطلاق الدفعة رسمياً، ونأمل أن تتفضّل بإضافة مواعيد الجلسات حين يتيسّر لك، شاكرين لك تعاونك', { icon: 'fa-rocket' }));
    Security.log('إطلاق الدفعة', c?.name || cohortId);
  }
  function doArchive(cohortId) {
    Store.update(`launches/${cohortId}`, { archivedAt: Date.now() });
    Security.log('أرشفة الدفعة', Data.cohort(cohortId)?.name || cohortId);
  }
  function undoArchive(cohortId) {
    Store.update(`launches/${cohortId}`, { archivedAt: null });
    Security.log('إلغاء أرشفة الدفعة', Data.cohort(cohortId)?.name || cohortId);
  }
  function undoLaunch(cohortId) {
    Store.remove(`launches/${cohortId}`);
    Security.log('إلغاء إطلاق الدفعة', Data.cohort(cohortId)?.name || cohortId);
  }

  return { WEEK, SESSIONS, LEVELS, launch, launchedAt, windowStart, weekOf, levelOf, addedAt, heldAt, matrix, status, reminderText, mentorAlertText, passedText, doLaunch, undoLaunch, archivedAt, state, doArchive, undoArchive };
})();
