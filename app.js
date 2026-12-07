// Spiriteler · מעבדת הסיפור
// אפליקציה ניסיונית לאיסוף נתונים גלוי וסמוי.
// גלוי: בחירות ודירוגים. סמוי: זמנים, השתהויות, מחיקות, החלפות, השתהות על תמונות.
// הטקסט שהמשתתף כותב לא נשלח לשום מקום.
(function () {
  "use strict";

  // ---------- חיבור לנתונים ----------
  const CFG = window.SPIRITELER_CONFIG || {};
  const LIVE = Boolean(CFG.supabaseUrl && CFG.supabaseKey && window.supabase);
  const sb = LIVE ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey) : null;
  const DEMO_KEY = "spiriteler-demo-v1";
  const IS_TEST = new URLSearchParams(location.search).has("test");

  function demoStore(table, row) {
    try {
      const all = JSON.parse(localStorage.getItem(DEMO_KEY) || "{}");
      (all[table] = all[table] || []).push(row);
      localStorage.setItem(DEMO_KEY, JSON.stringify(all));
    } catch (e) { /* אחסון מקומי לא זמין: ממשיכים בלי */ }
  }

  async function save(table, rows) {
    rows = Array.isArray(rows) ? rows : [rows];
    if (table !== "participants") rows.forEach((r) => { r.participant_id = state.pid; });
    if (!LIVE) {
      console.log("[demo] insert into " + table, rows);
      rows.forEach((r) => demoStore(table, r));
      return;
    }
    const { error } = await sb.from(table).insert(rows);
    if (error) console.warn("שמירה נכשלה: " + table, error.message);
  }

  // ---------- שעון פעיל (בלי הזמן שבו הלשונית מוסתרת) ----------
  let hiddenTotal = 0, hiddenSince = null;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hiddenSince = performance.now();
    else if (hiddenSince !== null) { hiddenTotal += performance.now() - hiddenSince; hiddenSince = null; }
  });
  const now = () => performance.now() - hiddenTotal - (hiddenSince !== null ? performance.now() - hiddenSince : 0);
  const ms = (from) => Math.round(now() - from);

  // ---------- תוכן ----------
  // התמונות בתיקייה assets/character: figure-1..4, object-1..3, companion-1..3 (png), background.jpg
  const PARTS = [
    { key: "figure", label: "הדמות", options: ["שרך", "בלוט", "ערבה", "לוטוס"] },
    { key: "object", label: "חפץ ביד", options: ["זרע מכונף", "פנס", "אבן חלקה"] },
    { key: "companion", label: "חיה מלווה", options: ["שועל", "ינשוף", "חילזון"] }
  ];
  const NEEDS = ["ביטחון", "שייכות", "חופש", "שיראו אותו/ה", "שקט", "הרפתקה"];
  const TOPICS = [
    { id: "moment", seed: "זרע הרגע", title: "רגע קטן מהילדות", sub: "רגע שאני זוכר/ת טוב, גם אם הוא קטן" },
    { id: "object", seed: "זרע המזכרת", title: "חפץ שהיה חשוב לי", sub: "צעצוע, בגד, משהו שהחזקתי" },
    { id: "place", seed: "זרע המקום", title: "מקום שאהבתי להיות בו", sub: "חדר, חצר, פינה, דרך" },
    { id: "learned", seed: "זרע הלמידה", title: "משהו שלמדתי לבד", sub: "לרכוב, לשחות, לבשל, להעז" },
    { id: "dream", seed: "זרע החלום", title: "חלום שאני זוכר/ת", sub: "חלום מהילדות, או חלום שחוזר אליי" }
  ];
  const INTENSITY = [{ id: "light", label: "לגעת קצת" }, { id: "deep", label: "בהרחבה" }];
  // שלוש שאלות בחירה (עם שורה אופציונלית) ושאלת כתיבה אחת: הרגע עצמו
  const QUESTIONS = [
    { kind: "chips", max: 1, text: "איפה זה קרה?", hint: "בחר/י מקום. אם רוצים, אפשר להוסיף כמה מילים.", options: ["בבית", "בחצר או בגינה", "בטבע", "אצל סבא וסבתא", "בגן או בבית הספר", "בדרך, בנסיעה"], extra: "מה עוד היה שם?" },
    { kind: "chips", max: 3, text: "מה הרגשת בגוף באותו רגע?", hint: "עד שלוש.", options: ["חום", "קלילות", "דופק מהיר", "רוגע", "פרפרים בבטן", "צחוק", "צמרמורת", "כובד"] },
    { kind: "chips", max: 1, text: "מה הילד/ה הכי רצה באותו רגע?", hint: "מה שעולה ראשון.", options: ["שזה לא ייגמר", "שיראו אותי", "להיות קרוב/ה למישהו", "להצליח לבד", "לגלות עוד", "שיהיה שקט"], extra: "במילים שלך" },
    { kind: "write", text: "ספר/י את הרגע במשפט או שניים", hint: "זה החלק היחיד שכותבים בו. אפשר בקצרה." }
  ];
  // כשנבחר חלום, השאלות מותאמות לחלום (אותו מבנה, אותם מדדים)
  const DREAM_Q = [
    { text: "איפה החלום התרחש?", hint: "בחר/י מקום. אם רוצים, אפשר להוסיף כמה מילים.", options: ["בבית שאני מכיר/ה", "במקום שלא קיים", "בטבע", "במים או בים", "בשמיים, עפתי", "בעיר או ברחוב"], extra: "מה עוד היה בחלום?" },
    { text: "מה הרגשת בגוף בחלום?" },
    { text: "מה הילד/ה בחלום הכי רצה?" },
    { text: "ספר/י את החלום במשפט או שניים", hint: "זה החלק היחיד שכותבים בו. מה שזוכרים מספיק." }
  ];
  const isDream = () => state.seed.topic !== null && TOPICS[state.seed.topic].id === "dream";
  const Qi = (i) => (isDream() ? Object.assign({}, QUESTIONS[i], DREAM_Q[i]) : QUESTIONS[i]);
  const CHEERS = ["יפה מאוד", "תודה ששיתפת", "כל פרט נחשב", "לאט ובנחת", "הילד/ה שלך מקשיב/ה", "עוד צעד קטן", "זה בדיוק מספיק"];

  // ריפריימינג: המשתתף בוחר מה הדימוי אומר לו. האפליקציה לא מפרשת.
  const MEANINGS = {
    door: ["מעבר", "הזדמנות", "מקום מוגן", "משהו שנסגר"], window: ["להסתכל מבחוץ", "אור", "געגוע", "פתיחות"],
    sea: ["חופש", "עומק", "רוגע", "משהו גדול ממני"], tree: ["יציבות", "צמיחה", "משפחה", "מחסה"],
    key: ["סוד", "פתרון", "אמון", "משהו ששמרתי"], moon: ["שקט של לילה", "חלומות", "בדידות", "שמירה"],
    sun: ["חום", "שמחה", "ביטחון", "אנרגיה"], bird: ["חופש", "קלילות", "להתרחק", "שירה"],
    house: ["ביטחון", "משפחה", "שייכות", "געגוע"], path: ["התחלה", "חיפוש", "דרך ארוכה", "כיוון"],
    rain: ["התחדשות", "עצב", "ניקיון", "להיות בפנים"], lantern: ["תקווה", "הדרכה", "חום בחושך", "סקרנות"],
    mountains: ["אתגר", "מרחק", "מבט מלמעלה", "כוח"]
  };
  const CONTINUE = ["ממשיך/ה לשחק", "הולך/ת לגלות עוד", "מספר/ת למישהו קרוב", "חוזר/ת הביתה רגוע/ה", "מבקש/ת עזרה", "נח/ה ומסתכל/ת"];
  const BUILT = ["אני שם/ה לב לדברים קטנים", "אני סקרן/ית", "אני יודע/ת לבקש עזרה", "אני יודע/ת ליצור לעצמי מקום בטוח", "אני לא מוותר/ת", "אני אוהב/ת להיות קרוב/ה לאנשים", "אני מוצא/ת שמחה בדברים פשוטים"];
  const FEELINGS = ["רגוע/ה", "נוגע/ת", "שמח/ה", "מבולבל/ת", "עצוב/ה", "מופתע/ת", "אחר"];

  // התמונות בתיקייה assets/imagery/<id>.png
  const IMAGES = [
    { id: "door", label: "דלת" }, { id: "window", label: "חלון" }, { id: "sea", label: "ים" },
    { id: "tree", label: "עץ" }, { id: "key", label: "מפתח" }, { id: "moon", label: "ירח" },
    { id: "sun", label: "שמש" }, { id: "bird", label: "ציפורים" }, { id: "house", label: "בית" },
    { id: "path", label: "שביל" }, { id: "rain", label: "גשם" }, { id: "lantern", label: "פנס" },
    { id: "mountains", label: "הרים" }
  ];


  // ---------- מצב ----------
  const STEPS = ["consent", "profile", "intro", "character", "seed", "imagery", "write", "closing", "meaning", "reflect", "end"];
  const state = {
    pid: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)),
    sessionStart: null,
    step: null,
    stepEnteredAt: now(),
    character: { choice: { figure: 0, object: 0, companion: 0 }, changes: { figure: 0, object: 0, companion: 0 }, partMs: { figure: 0, object: 0, companion: 0 }, tab: "figure", tabSince: now(), need: null, needChanges: 0, start: null },
    seed: { topic: null, intensity: null, topicChanges: 0, intensityChanges: 0, start: null, firstChoiceMs: null },
    imagery: { selected: [], dwell: {}, toggles: {}, deselects: 0, hoverStart: {}, start: null },
    q: 0,
    answers: QUESTIONS.map(() => ({ visits: 0, ms_to_first_key: null, total_ms: 0, chars_typed: 0, chars_deleted: 0, idle_pauses: 0, text: "", choices: [], choiceChanges: 0, lastLen: 0, lastInputAt: null, enteredAt: null })),
    answersSaved: false,
    intro: { available: true, maxTime: 0, played: false, start: null },
    pauseOpenAt: null
  };

  // ---------- עזרים ----------
  const $ = (sel) => document.querySelector(sel);
  const el = (tag, attrs, html) => { const e = document.createElement(tag); Object.assign(e, attrs || {}); if (html !== undefined) e.innerHTML = html; return e; };

  function buildScale(fieldset) {
    const row = fieldset.querySelector(".scale-row");
    for (let v = 1; v <= 5; v++) {
      const b = el("button", { type: "button", textContent: String(v) });
      b.addEventListener("click", () => {
        row.querySelectorAll("button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        fieldset.dataset.value = String(v);
        fieldset.dataset.changes = String(Number(fieldset.dataset.changes || -1) + 1);
      });
      row.appendChild(b);
    }
  }
  document.querySelectorAll(".scale").forEach(buildScale);

  function chips(container, items, onPick) {
    items.forEach((label, i) => {
      const b = el("button", { type: "button", textContent: typeof label === "string" ? label : label.label });
      b.addEventListener("click", () => {
        container.querySelectorAll("button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        onPick(i);
      });
      container.appendChild(b);
    });
  }

  const partSrc = (key, i) => `assets/character/${key}-${i + 1}.png`;
  // גלילה עדינה למטה, כשהמשתתף סיים חלק במסך
  function glideDown(screen) {
    const body = document.querySelector(`.screen[data-step="${screen}"] .body`);
    if (body) setTimeout(() => body.scrollTo({ top: body.scrollHeight, behavior: "smooth" }), 350);
  }

  // ---------- ניווט ----------
  const enter = {};
  const growth = $("#growth");
  STEPS.forEach(() => growth.appendChild(el("li")));

  // היסטוריה לכפתור החזרה
  const hist = [];
  function go(step, opts) {
    opts = opts || {};
    if (!opts.back && state.step && state.step !== step) hist.push(state.step);
    if (state.step === "intro" && step !== "intro") { const v = $("#introVideo"); if (v) v.pause(); }
    if (state.step === "consent" && step !== "consent") $("#consentVideo").pause();
    document.querySelectorAll(".screen").forEach((s) => {
      s.classList.toggle("active", s.dataset.step === step);
      s.classList.toggle("back", Boolean(opts.back));
    });
    $("#backBtn").style.visibility = hist.length ? "visible" : "hidden";
    document.body.classList.toggle("on-cover", step === "cover");
    document.body.classList.toggle("on-film", step === "intro");
    document.body.classList.toggle("on-transition", step === "transition");
    document.body.classList.toggle("on-end", step === "end");
    // רקעי היער המונפשים: מתנגנים רק במסך הפעיל
    document.querySelectorAll(".screen .loop-bg").forEach((v) => {
      if (v.closest(".screen").dataset.step === step) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause();
    });
    const idx = STEPS.indexOf(step);
    if (idx >= 0) growth.querySelectorAll("li").forEach((li, i) => { li.className = i < idx ? "done" : i === idx ? "now" : ""; });
    state.step = step;
    state.stepEnteredAt = now();
    const body = document.querySelector(".screen.active .body");
    if (body) body.scrollTop = 0;
    if (enter[step]) enter[step]();
  }

  // ---------- חזרה (בראש כל מסך) ----------
  // סמוי: כל חזרה נרשמת: מאיפה, לאן, ומתי
  async function logNav(from, to) {
    if (state.sessionStart === null) return;
    await save("navigation", { from_step: from, to_step: to, at_ms: Math.round(now() - state.sessionStart) });
  }
  $("#backBtn").addEventListener("click", () => {
    if (state.step === "write" && state.q > 0) {
      closeQuestion();
      logNav("write-q" + (state.q + 1), "write-q" + state.q);
      openQuestion(state.q - 1); bump(true);
      return;
    }
    let prev = hist.pop();
    while (prev === "transition") prev = hist.pop();
    if (!prev) return;
    if (state.step === "write") closeQuestion();
    logNav(state.step === "write" ? "write-q" + (state.q + 1) : state.step, prev === "write" ? "write-q" + (state.q + 1) : prev);
    go(prev, { back: true });
  });

  // ---------- הסכמה ----------
  // האנימציה בראש המסך: מתנגנת כשנכנסים, נעצרת על הפריים האחרון, והקשה מנגנת שוב
  const consentVideo = $("#consentVideo");
  function playConsent() { consentVideo.currentTime = 0; const p = consentVideo.play(); if (p && p.catch) p.catch(() => {}); }
  enter.consent = playConsent;
  $("#consentHero").addEventListener("click", playConsent);
  $("#consentCheck").addEventListener("change", (e) => { $("#consentNext").disabled = !e.target.checked; });
  $("#consentNext").addEventListener("click", () => { state.consentMs = ms(state.stepEnteredAt); go("profile"); });

  // ---------- פרופיל ----------
  const by = $("#birthYear");
  for (let y = new Date().getFullYear() - 16; y >= 1940; y--) by.appendChild(el("option", { value: String(y), textContent: String(y) }));

  $("#profileForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const openness = f.querySelector('[data-name="openness"]').dataset.value;
    const visual = f.querySelector('[data-name="visual_thinker"]').dataset.value;
    const ok = f.gender.value && f.birth_year.value && f.journaling.value && openness && visual;
    $("#profileError").hidden = ok;
    if (!ok) return;
    state.gender = f.gender.value;
    if (state.participantSaved) { go("intro"); return; }  // חזרו לפרופיל: הרשומה הראשונה נשמרת
    state.participantSaved = true;
    state.sessionStart = now();
    const w = window.screen;
    await save("participants", {
      id: state.pid,
      gender: f.gender.value,
      birth_year: Number(f.birth_year.value),
      journaling: f.journaling.value,
      openness: Number(openness),
      visual_thinker: Number(visual),
      device: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "mobile" : "desktop",
      screen_w: w.width, screen_h: w.height,
      language: navigator.language,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      cover_ms: state.coverMs,
      opening_skipped: Boolean(state.openingSkipped),
      consent_ms: state.consentMs,
      profile_ms: ms(state.stepEnteredAt),
      is_test: IS_TEST
    });
    // השמירה של המשתתף מסתיימת לפני שאר הטבלאות, כי הן מפנות אליה
    go("intro");
  });
  // ---------- כריכה: פתיח מונפש, ואז "להאיר את הסיפור" ----------
  // סמוי: כמה זמן התעכבו על הכריכה, והאם דילגו על הפתיח
  const opening = $("#openingVideo");
  let revealed = false;
  let revealTimer = null;
  function revealCover() {
    if (revealed) return;
    revealed = true;
    clearTimeout(revealTimer);
    $("#coverActions").classList.add("shown");
    $("#replayOpening").hidden = opening.hidden;
  }
  function playOpening() {
    revealed = false;
    $("#coverActions").classList.remove("shown");
    $("#replayOpening").hidden = true;
    $("#tapStart").hidden = true;
    clearTimeout(revealTimer);
    opening.currentTime = 0;
    const p = opening.play();
    if (p && p.then) {
      p.then(() => { revealTimer = setTimeout(revealCover, 7000); })   // ליתר ביטחון, רק אחרי שהניגון התחיל
       .catch(askToStart);
    } else revealTimer = setTimeout(revealCover, 7000);
  }
  // הדפדפן חסם ניגון אוטומטי: מבקשים הקשה אחת, וההקשה מפעילה את הפתיח מההתחלה
  let asked = false;
  function askToStart() {
    if (!opening.paused) { revealTimer = setTimeout(revealCover, 7000); return; }   // התנגן בכל זאת
    if (asked) { showStill(); return; }                    // גם אחרי הקשה לא התנגן: מציגים את הכריכה
    asked = true;
    $("#tapStart").hidden = false;
  }
  $("#tapStart").addEventListener("click", (e) => { e.stopPropagation(); playOpening(); });
  $("#replayOpening").addEventListener("click", (e) => { e.stopPropagation(); playOpening(); });
  function showStill() { opening.hidden = true; $("#tapStart").hidden = true; $("#coverStill").hidden = false; revealCover(); }
  enter.cover = () => {
    if (revealed) return;
    // הפתיח מתחיל רק כשהעמוד באמת נראה, כדי שלא ירוץ ברקע ויגמר לפני שמסתכלים
    if (document.hidden) {
      document.addEventListener("visibilitychange", function once() {
        if (document.hidden) return;
        document.removeEventListener("visibilitychange", once);
        playOpening();
      });
    } else playOpening();
  };
  opening.addEventListener("ended", revealCover);
  opening.addEventListener("playing", () => { $("#tapStart").hidden = true; });
  opening.addEventListener("error", showStill);
  $('[data-step="cover"]').addEventListener("click", (e) => {
    if (revealed || e.target.closest("button") || !$("#tapStart").hidden) return;
    state.openingSkipped = true;                            // הקשה במהלך הפתיח מדלגת לסופו
    if (isFinite(opening.duration)) opening.currentTime = opening.duration;
    revealCover();
  });
  $("#coverEnter").addEventListener("click", () => { state.coverMs = ms(state.stepEnteredAt); go("consent"); });

  // ---------- 1 · סרט פתיחה ----------
  const video = $("#introVideo");
  const FILM = Boolean(CFG.introFilm);
  $("#storyMode").hidden = FILM;
  $("#filmMode").hidden = !FILM;
  $("#introSkip").hidden = !FILM;
  if (FILM) { video.src = "assets/intro.mp4"; video.preload = "metadata"; }
  enter.intro = () => {
    state.intro.start = now();
    const lines = $("#storyMode .story-lines");
    lines.classList.remove("play"); void lines.offsetWidth; lines.classList.add("play");
  };
  video.addEventListener("error", () => {
    state.intro.available = false;
    $("#videoFallback").hidden = false;
    $("#playBtn").hidden = true;
  });
  $("#playBtn").addEventListener("click", () => { video.play(); });
  video.addEventListener("play", () => { state.intro.played = true; $("#playBtn").hidden = true; });
  video.addEventListener("pause", () => { if (!video.ended) $("#playBtn").hidden = false; });
  video.addEventListener("timeupdate", () => { state.intro.maxTime = Math.max(state.intro.maxTime, video.currentTime); });
  video.addEventListener("ended", () => { $("#introNext").classList.add("pulse"); });

  async function leaveIntro(skipped) {
    video.pause();
    await save("intros", {
      mode: FILM ? "film" : "text",
      video_available: FILM ? state.intro.available : false,
      played: state.intro.played,
      watched_ms: Math.round(state.intro.maxTime * 1000),
      video_ms: isFinite(video.duration) ? Math.round(video.duration * 1000) : null,
      skipped: skipped,
      time_on_screen_ms: ms(state.intro.start)
    });
    go("character");
  }
  $("#introNext").addEventListener("click", () => leaveIntro(false));
  $("#introSkip").addEventListener("click", () => leaveIntro(true));

  // ---------- מסכי מעבר ----------
  // סמוי: כמה זמן נשארו על כל מסך מעבר לפני שהמשיכו
  const TRANSITIONS = {
    seed: { kicker: "הפרק הבא", title: (n, f) => `${n} ${f ? "מוכנה" : "מוכן"} לצאת לדרך`, sub: "עכשיו נבחר רגע קטן, ונשתול אותו כמו זרע." },
    imagery: { kicker: "הזרע באדמה", title: () => "מה עולה ממנו?", sub: "בואו נראה אילו דימויים מתעוררים כשחושבים על הרגע הזה." },
    write: { kicker: "מתחילים לכתוב", title: () => "שאלה אחת בכל פעם", sub: "ארבע שאלות קטנות. אפשר לדלג, ואפשר לעצור לנשום בכל רגע." },
    closing: { kicker: "הכתיבה הסתיימה", title: () => "כל הכבוד", sub: "נושמים רגע. עוד שלוש שאלות קצרות." },
    meaning: { kicker: "הסיפור ממשיך", title: () => "מה הדימויים אומרים לך?", sub: "אין תשובה נכונה. את המשמעות נותנים את/ה." }
  };
  let transitionNext = null;
  function transitionTo(next) {
    const t = TRANSITIONS[next];
    const ch = state.character.choice;
    $("#tKicker").textContent = t.kicker;
    $("#tTitle").textContent = t.title(PARTS[0].options[ch.figure], ch.figure >= 2); // שרך ובלוט בנים, ערבה ולוטוס בנות
    $("#tSub").textContent = isDream() ? t.sub.replace("הרגע הזה", "החלום הזה") : t.sub;
    $("#tFigure").src = partSrc("figure", ch.figure);
    $("#tCompanion").src = partSrc("companion", ch.companion);
    transitionNext = next;
    go("transition");
  }
  $("#tNext").addEventListener("click", async () => {
    const next = transitionNext;
    await save("transitions", { before_step: next, dwell_ms: ms(state.stepEnteredAt) });
    go(next);
  });

  // ---------- 2 · בניית דמות ----------
  const stage = $("#stage");
  function renderStage() {
    const ch = state.character.choice;
    stage.innerHTML = "";
    stage.appendChild(el("img", { alt: "", className: "bg", src: "assets/character/background.jpg" }));
    stage.appendChild(el("img", { alt: "", className: "companion", src: partSrc("companion", ch.companion) }));
    stage.appendChild(el("img", { alt: "", className: "figure", src: partSrc("figure", ch.figure) }));
    const prop = el("div", { className: "prop" });
    prop.appendChild(el("img", { alt: "", src: partSrc("object", ch.object) }));
    stage.appendChild(prop);
  }
  function closeTabTime() {
    const c = state.character;
    c.partMs[c.tab] += ms(c.tabSince);
    c.tabSince = now();
  }
  function renderPart(key) {
    const c = state.character;
    closeTabTime();
    c.tab = key;
    const part = PARTS.find((p) => p.key === key);
    $("#partTabs").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.key === key));
    const box = $("#partOptions");
    box.innerHTML = "";
    box.style.gridTemplateColumns = `repeat(${part.options.length}, minmax(0, 1fr))`;
    part.options.forEach((label, i) => {
      const b = el("button", { type: "button" });
      b.appendChild(el("img", { alt: "", src: partSrc(key, i) }));
      b.appendChild(el("span", { textContent: label }));
      if (c.choice[key] === i) b.classList.add("on");
      b.addEventListener("click", () => {
        if (c.choice[key] !== i) { c.choice[key] = i; c.changes[key]++; }
        c.touched = c.touched || new Set(); c.touched.add(key);
        if (c.touched.size === PARTS.length && !c.glided) { c.glided = true; glideDown("character"); }
        box.querySelectorAll("button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        renderStage();
      });
      box.appendChild(b);
    });
  }
  PARTS.forEach((p) => {
    const t = el("button", { type: "button", textContent: p.label });
    t.dataset.key = p.key;
    t.addEventListener("click", () => renderPart(p.key));
    $("#partTabs").appendChild(t);
  });
  chips($("#needChips"), NEEDS, (i) => {
    const c = state.character;
    if (c.need !== null && c.need !== i) c.needChanges++;
    c.need = i;
    $("#charNext").disabled = false;
  });
  enter.character = () => {
    state.character.start = now();
    state.character.tabSince = now();
    renderStage();
    renderPart("figure");
  };
  $("#charNext").addEventListener("click", async () => {
    const c = state.character;
    closeTabTime();
    const row = { need: NEEDS[c.need], need_changes: c.needChanges, total_ms: ms(c.start) };
    PARTS.forEach((p) => {
      row[p.key] = p.options[c.choice[p.key]];
      row[p.key + "_changes"] = c.changes[p.key];
      row[p.key + "_ms"] = Math.round(c.partMs[p.key]);
    });
    await save("characters", row);
    transitionTo("seed");
  });

  // ---------- 3 · שתילת הזרע ----------
  TOPICS.forEach((t, i) => {
    const b = el("button", { type: "button", className: "topic" }, `<img src="assets/seed-${t.id}.png" alt=""><span><strong>${t.title}</strong><small>${t.sub}</small></span>`);
    b.addEventListener("click", () => {
      const s = state.seed;
      if (s.topic !== null && s.topic !== i) s.topicChanges++;
      if (s.firstChoiceMs === null) s.firstChoiceMs = ms(s.start);
      s.topic = i;
      const hero = $("#seedHero");
      hero.src = `assets/seed-${t.id}.png`;
      hero.animate([{ transform: "scale(.85)", opacity: .4 }, { transform: "scale(1)", opacity: 1 }], { duration: 380, easing: "ease-out" });
      $("#topicList").querySelectorAll("button").forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      $("#seedNext").disabled = false;
    });
    $("#topicList").appendChild(b);
  });
  chips($("#intensityChips"), INTENSITY, (i) => {
    const s = state.seed;
    if (s.intensity !== null && s.intensity !== i) s.intensityChanges++;
    s.intensity = i;
    $("#seedNext").disabled = s.topic === null;
  });
  // ברירת מחדל: "לגעת קצת" מסומן מראש
  state.seed.intensity = 0;
  $("#intensityChips button").classList.add("on");
  enter.seed = () => { state.seed.start = now(); };
  $("#seedNext").addEventListener("click", async () => {
    const s = state.seed;
    await save("seeds", {
      topic: TOPICS[s.topic].id,
      intensity: INTENSITY[s.intensity].id,
      first_choice_ms: s.firstChoiceMs,
      decide_ms: ms(s.start),
      topic_changes: s.topicChanges,
      intensity_changes: s.intensityChanges
    });
    transitionTo("imagery");
  });

  // ---------- 4 · דימויים ----------
  const grid = $("#imageryGrid");
  function refreshOrder() {
    grid.querySelectorAll("button").forEach((b) => {
      const pos = state.imagery.selected.indexOf(b.dataset.id);
      b.classList.toggle("on", pos >= 0);
      b.querySelector(".order").textContent = pos >= 0 ? String(pos + 1) : "";
    });
    $("#imageryNext").disabled = state.imagery.selected.length === 0;
    if (state.imagery.selected.length === 3 && !state.imagery.glided) { state.imagery.glided = true; glideDown("imagery"); }
  }
  IMAGES.forEach((im) => {
    const b = el("button", { type: "button" }, `<span class="order"></span><img src="assets/imagery/${im.id}.png" alt=""><span>${im.label}</span>`);
    b.dataset.id = im.id;
    const m = state.imagery;
    m.dwell[im.id] = 0; m.toggles[im.id] = 0;
    // השתהות: זמן שהעכבר שוהה מעל התמונה (במחשב) או שהאצבע לוחצת עליה (בנייד)
    b.addEventListener("pointerenter", () => { m.hoverStart[im.id] = now(); });
    b.addEventListener("pointerleave", () => {
      if (m.hoverStart[im.id] != null) { m.dwell[im.id] += now() - m.hoverStart[im.id]; m.hoverStart[im.id] = null; }
    });
    b.addEventListener("click", () => {
      const sel = m.selected;
      const pos = sel.indexOf(im.id);
      m.toggles[im.id]++;
      if (pos >= 0) { sel.splice(pos, 1); m.deselects++; }
      else if (sel.length < 3) sel.push(im.id);
      else { b.animate([{ transform: "translateX(0)" }, { transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "translateX(0)" }], 220); return; }
      refreshOrder();
    });
    grid.appendChild(b);
  });
  enter.imagery = () => {
    state.imagery.start = now();
    $('[data-step="imagery"] .lead').textContent = isDream() ? "כשאת/ה חושב/ת על החלום, בחר/י עד שלוש." : "כשאת/ה חושב/ת על הרגע שבחרת, בחר/י עד שלוש.";
  };
  $("#imageryNext").addEventListener("click", async () => {
    const m = state.imagery;
    Object.keys(m.hoverStart).forEach((id) => {
      if (m.hoverStart[id] != null) { m.dwell[id] += now() - m.hoverStart[id]; m.hoverStart[id] = null; }
    });
    await save("imagery", IMAGES.map((im) => ({
      image: im.id,
      selected: m.selected.includes(im.id),
      select_order: m.selected.includes(im.id) ? m.selected.indexOf(im.id) + 1 : null,
      dwell_ms: Math.round(m.dwell[im.id]),
      toggles: m.toggles[im.id]
    })));
    const word = $("#freeWord").value.trim();
    await save("imagery_summary", {
      free_word: word || null,
      deselects: m.deselects,
      total_ms: ms(m.start)
    });
    state.q = 0;
    transitionTo("write");
  });

  // ---------- עידוד ----------
  let cheerTimer = null;
  function cheer(text) {
    const t = $("#toast");
    t.textContent = text || CHEERS[Math.floor(Math.random() * CHEERS.length)];
    t.classList.remove("show"); void t.offsetWidth; t.classList.add("show");
    clearTimeout(cheerTimer);
    cheerTimer = setTimeout(() => t.classList.remove("show"), 1600);
  }

  // ---------- 5 · שאלות: בחירה, וכתיבה אחת ----------
  const ta = $("#answer");
  const qChips = $("#qChips");
  function firstAction(a) { if (a.ms_to_first_key === null) a.ms_to_first_key = Math.round(now() - a.enteredAt); }
  function renderQChips(i) {
    const q = Qi(i), a = state.answers[i];
    qChips.innerHTML = "";
    (q.options || []).forEach((label) => {
      const b = el("button", { type: "button", textContent: label });
      if (a.choices.includes(label)) b.classList.add("on");
      b.addEventListener("click", () => {
        firstAction(a);
        const pos = a.choices.indexOf(label);
        if (pos >= 0) a.choices.splice(pos, 1);
        else if (q.max === 1) { if (a.choices.length) a.choiceChanges++; a.choices = [label]; }
        else if (a.choices.length < q.max) a.choices.push(label);
        else { b.animate([{ transform: "translateX(0)" }, { transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "translateX(0)" }], 220); return; }
        if (pos >= 0) a.choiceChanges++;
        renderQChips(i);
      });
      qChips.appendChild(b);
    });
  }
  function openQuestion(i) {
    state.q = i;
    const q = Qi(i), a = state.answers[i];
    a.visits++;
    a.enteredAt = now();
    a.lastInputAt = null;
    $("#qCount").textContent = `${i + 1} מתוך ${QUESTIONS.length}`;
    $("#qText").textContent = q.text;
    $("#qHint").textContent = q.hint;
    const isWrite = q.kind === "write";
    qChips.hidden = isWrite;
    if (!isWrite) renderQChips(i);
    $("#answerWrap").hidden = !isWrite && !q.extra;
    $("#answerLabel").textContent = isWrite ? "" : q.extra || "";
    ta.classList.toggle("short", !isWrite);
    ta.rows = isWrite ? 7 : 2;
    ta.placeholder = isWrite ? "אפשר משפט אחד, או כמה מילים." : "לא חובה";
    $("#privateNote").hidden = !isWrite && !q.extra;
    ta.value = a.text;
    a.lastLen = a.text.length;

    $("#qNext").textContent = i === QUESTIONS.length - 1 ? "סיום" : "המשך";
    if (isWrite) setTimeout(() => ta.focus({ preventScroll: true }), 350);
  }
  function closeQuestion() {
    const a = state.answers[state.q];
    a.total_ms += ms(a.enteredAt);
    a.text = ta.value;
  }
  ta.addEventListener("input", () => {
    const a = state.answers[state.q];
    const t = now();
    firstAction(a);
    if (a.lastInputAt !== null && t - a.lastInputAt > 3000) a.idle_pauses++;
    a.lastInputAt = t;
    const diff = ta.value.length - a.lastLen;
    if (diff > 0) a.chars_typed += diff; else a.chars_deleted += -diff;
    a.lastLen = ta.value.length;
  });
  enter.write = () => {
    $("#qAvatar").src = partSrc("figure", state.character.choice.figure);
    openQuestion(state.q);
  };
  enter.closing = () => { $("#closingHero").src = partSrc("companion", state.character.choice.companion); };
  async function nextQuestion() {
    closeQuestion();
    const answered = state.answers[state.q].choices.length > 0 || state.answers[state.q].text.trim().length > 0;
    if (state.q < QUESTIONS.length - 1) { openQuestion(state.q + 1); bump(); if (answered) cheer(); return; }
    {
      // נשמר בכל פעם שמסיימים את השאלה האחרונה; אם חזרו ושינו, הדשבורד לוקח את האחרון
      await save("answers", state.answers.map((a, i) => {
        const text = a.text.trim();
        return {
          q_index: i + 1,
          kind: QUESTIONS[i].kind,
          choices: a.choices.length ? a.choices.join("|") : null,
          choice_changes: a.choiceChanges,
          visits: a.visits,
          ms_to_first_key: a.ms_to_first_key,
          total_ms: Math.round(a.total_ms),
          chars_typed: a.chars_typed,
          chars_deleted: a.chars_deleted,
          idle_pauses: a.idle_pauses,
          final_len: text.length,
          word_count: text ? text.split(/\s+/).length : 0,
          skipped: text.length === 0 && a.choices.length === 0
        };
      }));
    }
    ta.value = "";
    transitionTo("closing");
  }
  $("#qNext").addEventListener("click", nextQuestion);
  $("#qSkip").addEventListener("click", () => {
    ta.value = ""; const a = state.answers[state.q]; a.lastLen = 0; a.choices = [];
    nextQuestion();
  });

  // אנימציית מעבר בין שאלות
  function bump(back) {
    const s = document.querySelector('[data-step="write"]');
    s.classList.toggle("back", Boolean(back));
    s.classList.remove("active"); void s.offsetWidth; s.classList.add("active");
  }

  // ---------- 6 · סגירה ----------
  let feeling = null, feelingChanges = 0;
  chips($("#feelingChips"), FEELINGS, (i) => { if (feeling !== null && feeling !== i) feelingChanges++; feeling = i; });
  $("#closingForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const ease = f.querySelector('[data-name="ease"]').dataset.value;
    const shared = f.querySelector('[data-name="shared"]').dataset.value;
    const ok = ease && shared && feeling !== null;
    $("#closingError").hidden = ok;
    if (!ok) return;
    await save("closings", {
      ease: Number(ease),
      shared: Number(shared),
      feeling: FEELINGS[feeling],
      rating_changes: Number(f.querySelector('[data-name="ease"]').dataset.changes || 0) + Number(f.querySelector('[data-name="shared"]').dataset.changes || 0) + feelingChanges,
      closing_ms: ms(state.stepEnteredAt),
      session_ms: ms(state.sessionStart)
    });
    state.shared = Number(shared);
    state.ease = Number(ease);
    state.sessionMs = ms(state.sessionStart);
    transitionTo("meaning");
  });

  // ---------- 7 · משמעויות (ריפריימינג) ----------
  // גלוי: איזו משמעות נבחרה לכל דימוי. סמוי: זמן עד הבחירה, והחלפות.
  const meaning = {};
  enter.meaning = () => {
    const box = $("#meaningList");
    box.innerHTML = "";
    const start = now();
    state.imagery.selected.forEach((id) => {
      const im = IMAGES.find((x) => x.id === id);
      const m = (meaning[id] = meaning[id] || { choice: null, custom: "", changes: 0, ms: null });
      const row = el("div", { className: "meaning-row" });
      row.innerHTML = `<img src="assets/imagery/${id}.png" alt=""><div><h3>${im.label}: מה זה אומר לך?</h3><div class="chips small"></div></div>`;
      const c = row.querySelector(".chips");
      const pick = (choice) => {
        if (m.choice !== null && m.choice !== choice) m.changes++;
        if (m.ms === null) m.ms = ms(start);
        m.choice = choice;
        draw();
      };
      // "משהו אחר" נפתח לשדה כתיבה במקום התגית
      function draw() {
        c.innerHTML = "";
        MEANINGS[id].forEach((label, i) => {
          const b = el("button", { type: "button", textContent: label });
          if (m.choice === i) b.classList.add("on");
          b.addEventListener("click", () => pick(i));
          c.appendChild(b);
        });
        if (m.choice === "other") {
          const inp = el("input", { type: "text", className: "other-input on", maxLength: 24, placeholder: "במילים שלך", value: m.custom, autocomplete: "off" });
          inp.setAttribute("enterkeyhint", "done");
          inp.setAttribute("aria-label", `${im.label}: משמעות במילים שלך`);
          inp.addEventListener("input", () => { m.custom = inp.value; });
          c.appendChild(inp);
          setTimeout(() => inp.focus({ preventScroll: true }), 30);
        } else {
          const b = el("button", { type: "button", textContent: "משהו אחר", className: "other" });
          b.addEventListener("click", () => pick("other"));
          c.appendChild(b);
        }
      }
      draw();
      box.appendChild(row);
    });
  };
  $("#meaningNext").addEventListener("click", async () => {
    const rows = state.imagery.selected.map((id) => {
      const m = meaning[id] || { choice: null, custom: "", changes: 0, ms: null };
      const isOther = m.choice === "other";
      return {
        image: id,
        meaning: m.choice === null ? null : isOther ? (m.custom.trim() || "משהו אחר") : MEANINGS[id][m.choice],
        is_custom: isOther && m.custom.trim().length > 0,
        meaning_changes: m.changes,
        ms_to_choice: m.ms
      };
    });
    if (rows.length) await save("meanings", rows);
    state.meanings = rows;
    if (rows.some((r) => r.meaning)) cheer("יפה. את המשמעות נתת את/ה");
    go("reflect");
  });

  // ---------- 8 · הסיפור ממשיך, ואיך הוא בנה אותך ----------
  const reflect = { cont: null, contChanges: 0, built: [], builtChanges: 0 };
  chips($("#continueChips"), CONTINUE, (i) => {
    if (reflect.cont !== null && reflect.cont !== i) reflect.contChanges++;
    reflect.cont = i;
  });
  BUILT.forEach((label) => {
    const b = el("button", { type: "button", textContent: label });
    b.addEventListener("click", () => {
      const pos = reflect.built.indexOf(label);
      if (pos >= 0) { reflect.built.splice(pos, 1); reflect.builtChanges++; b.classList.remove("on"); }
      else if (reflect.built.length < 2) { reflect.built.push(label); b.classList.add("on"); }
      else b.animate([{ transform: "translateX(0)" }, { transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "translateX(0)" }], 220);
    });
    $("#builtChips").appendChild(b);
  });
  $("#reflectNext").addEventListener("click", async () => {
    await save("reflections", {
      continuation: reflect.cont === null ? null : CONTINUE[reflect.cont],
      continuation_changes: reflect.contChanges,
      built: reflect.built.length ? reflect.built.join("|") : null,
      built_changes: reflect.builtChanges,
      note_len: $("#builtNote").value.trim().length,
      total_ms: ms(state.stepEnteredAt)
    });
    go("end");
  });

  // ---------- 7 · סוף ----------
  enter.end = () => {
    $("#helpBtn").hidden = true;
    const answers = state.answers.map((a, i) => ({
      q_index: i + 1, total_ms: a.total_ms, ms_to_first_key: a.ms_to_first_key,
      chars_typed: a.chars_typed, chars_deleted: a.chars_deleted,
      final_len: a.text.trim().length + a.choices.join(" ").length,
      skipped: a.text.trim().length === 0 && a.choices.length === 0
    }));
    buildCard();
    $("#myRoots").innerHTML = window.SpiritelerRoots.drawRoots({ answers: answers, share: state.shared, seed: 7 }, { label: "השורשים שלך" });
    buildMirror();
  };

  // ---------- שיקוף: אני ביחס לכולם ----------
  // הבחירות שלי מול הנתונים האנונימיים של כל המשתתפים (spiriteler_data). בלי חיבור: מול נתוני הדוגמה.
  async function loadEveryone() {
    if (LIVE) {
      try { const { data, error } = await sb.rpc("spiriteler_data"); if (!error && data) return { d: data, live: true }; } catch (e) { /* נופלים לדוגמה */ }
    }
    return { d: window.SPIRITELER_SAMPLE || null, live: false };
  }
  const lastByN = (rows) => { const m = new Map(); (rows || []).forEach((r) => m.set(r.n, r)); return [...m.values()]; };
  const pct = (k, n) => (n ? Math.round((100 * k) / n) : 0);
  function distRow(title, mine, mineLabel, options, counts, total, sentence) {
    const max = Math.max(...counts, 1);
    const bars = options.map((o, i) => `<div class="m-bar${o.id === mine ? " me" : ""}"><span class="m-name">${o.label}</span><span class="m-track"><i style="width:${(100 * counts[i]) / max}%"></i></span><span class="m-val">${pct(counts[i], total)}%</span></div>`).join("");
    return `<div class="m-row"><p class="m-title">${title}</p><p class="m-me">${sentence}</p><div class="m-bars">${bars}</div></div>`;
  }
  async function buildMirror() {
    const box = $("#mirrorAll"), note = $("#mirrorNote");
    const { d, live } = await loadEveryone();
    if (!d) { note.textContent = "לא הצלחנו לטעון את הנתונים של כולם."; return; }
    const chars = lastByN(d.characters), seeds = lastByN(d.seeds), closings = lastByN(d.closings);
    const imagery = new Map(); (d.imagery || []).forEach((r) => imagery.set(r.n + ":" + r.image, r));
    const selRows = [...imagery.values()].filter((r) => r.selected);
    // בלי חיבור, מוסיפים אותי לנתוני הדוגמה; עם חיבור, השורות שלי כבר נשמרו ונמצאות בתוך הנתונים
    const meFig = PARTS[0].options[state.character.choice.figure];
    const meTopic = TOPICS[state.seed.topic || 0].id;
    const meImgs = state.imagery.selected.slice();
    if (!live) {
      chars.push({ figure: meFig }); seeds.push({ topic: meTopic });
      if (state.ease) closings.push({ ease: state.ease, session_ms: state.sessionMs });
      meImgs.forEach((im) => selRows.push({ n: "me", image: im }));
    }
    const N = Math.max(chars.length, 1);
    const people = new Set(selRows.map((r) => r.n)).size || N;
    note.textContent = live
      ? `${N} משתתפים עד עכשיו, כולל אותך. אף אחד לא רואה מה כתבת.`
      : `בינתיים מול נתוני דוגמה של ${N - 1} משתתפים. כשהאפליקציה תתחבר, תראו כאן את כולם.`;

    const rows = [];
    // 1. הדמות
    const figOpts = PARTS[0].options.map((x) => ({ id: x, label: x }));
    const figCounts = figOpts.map((o) => chars.filter((c) => c.figure === o.id).length);
    const same = figCounts[figOpts.findIndex((o) => o.id === meFig)];
    rows.push(distRow("הדמות", meFig, meFig, figOpts, figCounts, N, `בחרת ב${meFig}. ${same - 1 > 0 ? `עוד ${same - 1} בחרו כמוך.` : "אף אחד אחר לא בחר בה עדיין."}`.replace("בה עדיין", state.character.choice.figure >= 2 ? "בה עדיין" : "בו עדיין")));
    // 2. הזרע
    const topOpts = TOPICS.map((t) => ({ id: t.id, label: t.seed.replace("זרע ", "") }));
    const topCounts = topOpts.map((o) => seeds.filter((s) => s.topic === o.id).length);
    const topMax = topOpts[topCounts.indexOf(Math.max(...topCounts))];
    rows.push(distRow("הזרע", meTopic, "", topOpts, topCounts, seeds.length || N, topMax.id === meTopic ? "שתלת את הזרע הכי נפוץ." : `שתלת ${TOPICS.find((t) => t.id === meTopic).seed}. הכי נפוץ: ${topMax.label}.`));
    // 3. הדימויים שלי
    if (meImgs.length) {
      const chips = meImgs.map((id) => {
        const k = selRows.filter((r) => r.image === id).length;
        const p = pct(k, people);
        const tag = p >= 40 ? "נפוץ" : p <= 15 ? "נדיר" : "";
        return `<div class="m-img"><img src="assets/imagery/${id}.png" alt=""><b>${p}%</b><span>${IMAGES.find((x) => x.id === id).label}</span>${tag ? `<em>${tag}</em>` : ""}</div>`;
      }).join("");
      rows.push(`<div class="m-row"><p class="m-title">הדימויים שלך</p><p class="m-me">כמה מכלל המשתתפים בחרו גם הם כל דימוי.</p><div class="m-imgs">${chips}</div></div>`);
    }
    // 4. כמה קל היה לכתוב
    if (state.ease) {
      const scale = [1, 2, 3, 4, 5].map((v) => ({ id: v, label: String(v) }));
      const eCounts = scale.map((o) => closings.filter((c) => Number(c.ease) === o.id).length);
      const avg = closings.reduce((s, c) => s + Number(c.ease || 0), 0) / (closings.length || 1);
      const cols = scale.map((o, i) => `<div class="m-col${o.id === state.ease ? " me" : ""}"><i style="height:${(100 * eCounts[i]) / Math.max(...eCounts, 1)}%"></i><span>${o.label}</span></div>`).join("");
      rows.push(`<div class="m-row"><p class="m-title">כמה קל היה לכתוב</p><p class="m-me">ענית ${state.ease}. הממוצע של כולם ${avg.toFixed(1)}.</p><div class="m-cols">${cols}</div><div class="m-ends"><span>קשה מאוד</span><span>קל מאוד</span></div></div>`);
    }
    // 5. כמה זמן לקח המסע
    if (state.sessionMs) {
      const times = closings.map((c) => Number(c.session_ms)).filter((x) => x > 0);
      const lo = Math.min(...times, state.sessionMs), hi = Math.max(...times, state.sessionMs);
      const x = (v) => (hi === lo ? 50 : 4 + (92 * (v - lo)) / (hi - lo));
      const avg = times.reduce((s, v) => s + v, 0) / (times.length || 1);
      const mins = (v) => Math.max(1, Math.round(v / 60000));
      const dots = times.map((v) => `<i style="right:${x(v)}%"></i>`).join("") + `<i class="me" style="right:${x(state.sessionMs)}%"></i>`;
      rows.push(`<div class="m-row"><p class="m-title">כמה זמן לקח המסע</p><p class="m-me">בערך ${mins(state.sessionMs)} דקות. הממוצע ${mins(avg)} דקות.</p><div class="m-strip">${dots}</div><div class="m-ends"><span>${mins(lo)} דק׳</span><span>${mins(hi)} דק׳</span></div></div>`);
    }
    box.innerHTML = rows.join("");
  }

  // ---------- הקלף האישי ----------
  // צד קדמי: סיכום לצד הילד/ה. צד אחורי: מסר לעתיד. הכול בנוי רק מהבחירות של המשתתף.
  let cardCanvas = null, backCanvas = null, endAt = null, flipped = false, flips = 0, backData = null;
  // צורת זכר/נקבה מפורשת: "{אתה|את}"
  const gf = (str, f) => String(str).replace(/\{([^|}]*)\|([^}]*)\}/g, (m, a, b) => (f ? b : a));
  // "מה הילד/ה רצה": הניסוח בשאלה בגוף ראשון, בקלף בגוף שלישי
  const WANT3 = { "שיראו אותי": "שיראו {אותו|אותה}" };
  // מסר לעתיד לפי מה שהילד/ה הכי צריך/ה (בחירה במסך הדמות)
  const FUTURE = {
    "ביטחון": "{אתה יודע|את יודעת} ליצור לעצמך מקום בטוח, והוא הולך איתך לכל מקום.",
    "שייכות": "יש לך מקום בעולם, ויש מי ששמח {שאתה|שאת} בו.",
    "חופש": "מותר לך לפתוח דלתות חדשות, בקצב שלך.",
    "שיראו אותו/ה": "מה {שאתה רואה ומרגיש|שאת רואה ומרגישה} חשוב. מגיע לך שיראו אותך.",
    "שקט": "השקט שלך הוא כוח, ואפשר לחזור אליו בכל רגע.",
    "הרפתקה": "הסקרנות שהייתה בך אז עדיין כאן, ומחכה לדרך הבאה."
  };
  async function buildCard() {
    endAt = now();
    const C = window.SpiritelerCard;
    const ch = state.character.choice;
    const childF = ch.figure >= 2;              // שרך ובלוט בנים, ערבה ולוטוס בנות
    const meF = state.gender === "female";
    const topic = TOPICS[state.seed.topic || 0];
    const name = PARTS[0].options[ch.figure];
    const child = childF ? "הילדה" : "הילד";
    const q2 = state.answers[1].choices, q3 = state.answers[2].choices;
    const chosen = (state.meanings || []).map((m) => ({ src: `assets/imagery/${m.image}.png`, label: IMAGES.find((x) => x.id === m.image).label, meaning: m.meaning && m.meaning !== "משהו אחר" ? m.meaning : null }));
    const meanings = chosen.filter((m) => m.meaning).map((m) => m.meaning);
    const parts = [];
    if (meanings.length) parts.push(`בסיפור שלך יש ${C.list(meanings)}.`);
    if (q3.length) parts.push(`${child} ${childF ? "רצתה" : "רצה"} ${C.g(gf(WANT3[q3[0]] || q3[0], childF), childF)}.`);
    if (q2.length) parts.push(`בגוף הרגשת ${C.list(q2)}.`);
    if (reflect.cont !== null) parts.push(`ובהמשך הסיפור, ${child} ${C.g(CONTINUE[reflect.cont], childF)}.`);
    const built = reflect.built.map((b) => C.g(b, meF));
    const date = new Date().toLocaleDateString("he-IL", { day: "numeric", month: "long", year: "numeric" });
    const d = {
      title: `הקלף של ${name}`,
      subtitle: `${topic.seed} · ${C.g(topic.title, meF)}`,
      figureSrc: partSrc("figure", ch.figure),
      companionSrc: partSrc("companion", ch.companion),
      seedSrc: `assets/seed-${topic.id}.png`,
      images: chosen,
      summary: parts.join(" ") || "הסיפור שלך נשתל היום.",
      built,
      footer: `מעבדת הסיפור · ${date}`
    };
    // הצד האחורי: מסר לעתיד
    const need = state.character.need !== null ? NEEDS[state.character.need] : null;
    const lines = [];
    lines.push(gf(FUTURE[need] || "הסיפור שלך שייך לך, ואפשר לחזור אליו בכל פעם.", meF));
    if (built.length) lines.push(`וכשיהיה קשה, ${gf("{תזכור|תזכרי}", meF)}: ${built[0]}.`);
    if (meanings.length) lines.push(`${gf("{קח|קחי}", meF)} איתך את מה שגילית היום: ${C.list(meanings)}.`);
    backData = {
      title: `${name} רוצה להגיד לך`,
      lines,
      sign: `${name}, ${child} שבתוכך`,
      footer: d.footer
    };
    $("#futureTitle").textContent = backData.title;
    $("#futureText").innerHTML = lines.map((l) => `<p>${l}</p>`).join("");
    $("#futureSign").textContent = backData.sign;
    try {
      cardCanvas = await C.draw(d);
      $("#storyCard").src = cardCanvas.toDataURL("image/png");
    } catch (e) { $("#cardHint").textContent = "לא הצלחנו לצייר את הקלף בדפדפן הזה."; }
  }

  // הפיכת הקלף
  const flipEl = $("#flip"), futureVideo = $("#futureVideo");
  function playV(v) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
  async function flipCard() {
    flipped = !flipped; flips++;
    flipEl.classList.toggle("flipped", flipped);
    flipEl.classList.add("seen");   // אחרי ההיפוך הראשון הרמז נעצר
    $("#flipBtn").textContent = flipped ? "לצד של הילד/ה" : "להפוך את הקלף";
    if (flipped) { futureVideo.currentTime = 0; playV(futureVideo); }
    if (flips === 1) await save("cards", { action: "flip", ms_after_end: endAt ? ms(endAt) : null });
  }
  flipEl.addEventListener("click", flipCard);
  flipEl.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flipCard(); } });
  $("#flipBtn").addEventListener("click", flipCard);

  $("#saveCard").addEventListener("click", async () => {
    // שומרים את הצד שפונה אל המשתתף
    let cv = cardCanvas;
    if (flipped) {
      try { backCanvas = backCanvas || await window.SpiritelerCard.drawBack(backData); cv = backCanvas; } catch (e) { cv = cardCanvas; }
    }
    if (!cv) return;
    const fname = flipped ? "spiriteler-message.png" : "spiriteler-card.png";
    let action = flipped ? "download_back" : "download";
    try {
      const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
      const file = new File([blob], fname, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        action = flipped ? "share_back" : "share";
        await navigator.share({ files: [file], title: "הקלף שלי · Spiriteler" });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = fname;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
      cheer(flipped ? "המסר נשמר" : "הקלף נשמר");
    } catch (e) {
      action = "failed";
      $("#cardHint").textContent = "אם השמירה לא נפתחה: לחיצה ארוכה על הקלף, ואז שמירת תמונה.";
    }
    // סמוי: האם שמרו את הקלף, איזה צד, וכמה זמן אחרי שהגיעו לסוף
    await save("cards", { action: action, ms_after_end: endAt ? ms(endAt) : null });
  });

  // ---------- עזרה ונשימה (זמין בכל מסך) ----------
  let breathTimer = null;
  $("#helpBtn").addEventListener("click", () => {
    state.pauseOpenAt = now();
    $("#breath").hidden = false;
    const bv = $("#breathVideo"); bv.currentTime = 0; const bp = bv.play(); if (bp && bp.catch) bp.catch(() => {});
    let inhale = true;
    $("#breathText").textContent = "נושמים פנימה";
    breathTimer = setInterval(() => { inhale = !inhale; $("#breathText").textContent = inhale ? "נושמים פנימה" : "ומוציאים לאט"; }, 4000);
  });
  $("#breathClose").addEventListener("click", async () => {
    $("#breath").hidden = true;
    $("#breathVideo").pause();
    clearInterval(breathTimer);
    const dur = ms(state.pauseOpenAt);
    if (state.sessionStart !== null) {
      await save("pauses", {
        screen: state.step === "write" ? "write-q" + (state.q + 1) : state.step,
        at_ms: Math.round(state.pauseOpenAt - state.sessionStart),
        duration_ms: dur
      });
    }
  });

  // ---------- התחלה ----------
  // התגית "הדגמה" כבר לא מוצגת; מצב ההדגמה עדיין מסומן בקונסול
  go("cover");
})();
