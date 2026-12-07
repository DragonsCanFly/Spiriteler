// דשבורד מעבדת הסיפור: מחשב הכול בדפדפן מתוך הנתונים שנטענו.
(function () {
  "use strict";
  const CFG = window.SPIRITELER_CONFIG || {};
  const LIVE = Boolean(CFG.supabaseUrl && CFG.supabaseKey && window.supabase);
  const sb = LIVE ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey) : null;
  const params = new URLSearchParams(location.search);
  const $ = (s) => document.querySelector(s);

  const QUESTION_NAMES = ["איפה זה קרה", "מה הרגשת בגוף", "מה הילד/ה רצה", "הרגע עצמו (כתיבה)"];
  const IMAGE_NAMES = { door: "דלת", window: "חלון", sea: "ים", tree: "עץ", key: "מפתח", moon: "ירח", sun: "שמש", bird: "ציפורים", house: "בית", path: "שביל", rain: "גשם", lantern: "פנס", mountains: "הרים" };
  const INTENSITY_NAMES = { light: "רק לגעת קצת", deep: "לכתוב בהרחבה" };
  const TOPIC_NAMES = { moment: "רגע קטן", object: "חפץ חשוב", place: "מקום אהוב", learned: "משהו שלמדתי", dream: "חלום" };
  const GENDER_NAMES = { female: "אישה", male: "גבר", other: "אחר", na: "לא צוין" };
  const JOURNAL_NAMES = { never: "אף פעם", sometimes: "לפעמים", often: "לעיתים קרובות" };
  const SCREEN_NAMES = { consent: "פתיחה", intro: "סרט", character: "דמות", seed: "זרע", imagery: "דימויים", closing: "סגירה", "write-q1": "שאלה 1", "write-q2": "שאלה 2", "write-q3": "שאלה 3", "write-q4": "שאלה 4", profile: "פרופיל", meaning: "משמעויות", reflect: "הסיפור ממשיך", end: "סיום" };

  // ---------- חישובים ----------
  const median = (xs) => {
    const v = xs.filter((x) => x !== null && x !== undefined && !isNaN(x)).sort((a, b) => a - b);
    if (!v.length) return null;
    const m = Math.floor(v.length / 2);
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  };
  const sum = (xs) => xs.reduce((s, x) => s + (x || 0), 0);
  const mean = (xs) => (xs.length ? sum(xs) / xs.length : null);
  const sec = (msv) => (msv === null ? "–" : (msv / 1000).toFixed(1).replace(/\.0$/, "") + " ש׳");
  const pct = (x) => (x === null ? "–" : Math.round(x * 100) + "%");
  const byN = (rows) => rows.reduce((m, r) => { (m[r.n] = m[r.n] || []).push(r); return m; }, {});

  function ranks(xs) {
    const idx = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]);
    const r = new Array(xs.length);
    for (let i = 0; i < idx.length;) {
      let j = i;
      while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
      for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return r;
  }
  function spearman(xs, ys) {
    if (xs.length < 3) return null;
    const rx = ranks(xs), ry = ranks(ys);
    const mx = mean(rx), my = mean(ry);
    let num = 0, dx = 0, dy = 0;
    for (let i = 0; i < xs.length; i++) { num += (rx[i] - mx) * (ry[i] - my); dx += (rx[i] - mx) ** 2; dy += (ry[i] - my) ** 2; }
    return dx && dy ? num / Math.sqrt(dx * dy) : null;
  }
  function describe(rho, up, down) {
    if (rho === null) return "אין עדיין מספיק משתתפים כדי לומר";
    if (rho > 0.3) return up + ` (ρ = ${rho.toFixed(2)})`;
    if (rho < -0.3) return down + ` (ρ = ${rho.toFixed(2)})`;
    return `אין קשר ברור (ρ = ${rho.toFixed(2)})`;
  }

  // ---------- טעינה ----------
  function fromLocal() {
    try {
      const raw = JSON.parse(localStorage.getItem("spiriteler-demo-v1") || "{}");
      if (!raw.participants || !raw.participants.length) return null;
      const nOf = {};
      const year = new Date().getFullYear();
      const data = { genders: [] };
      const g = {};
      data.participants = raw.participants.filter((p) => !p.is_test).map((p, i) => {
        nOf[p.id] = i + 1;
        g[p.gender] = (g[p.gender] || 0) + 1;
        const age = year - p.birth_year;
        return { n: i + 1, age_group: age < 25 ? "עד 24" : age < 35 ? "25–34" : age < 45 ? "35–44" : "45+", journaling: p.journaling, openness: p.openness, visual_thinker: p.visual_thinker, device: p.device };
      });
      Object.keys(g).forEach((k) => data.genders.push({ gender: k, count: g[k] }));
      ["intros", "characters", "seeds", "imagery", "imagery_summary", "answers", "closings", "pauses", "transitions", "meanings", "reflections", "cards", "navigation"].forEach((t) => {
        data[t] = (raw[t] || []).filter((r) => nOf[r.participant_id]).map((r) => {
          const o = Object.assign({}, r, { n: nOf[r.participant_id] });
          delete o.participant_id;
          return o;
        });
      });
      return data;
    } catch (e) { return null; }
  }

  async function load() {
    if (LIVE && !params.has("sample")) {
      const { data, error } = await sb.rpc("spiriteler_data");
      if (!error && data) return { data, source: "live" };
      return { data: window.SPIRITELER_SAMPLE, source: "error", error: error ? error.message : "" };
    }
    if (!params.has("sample")) {
      const local = fromLocal();
      if (local) return { data: local, source: "local" };
    }
    return { data: window.SPIRITELER_SAMPLE, source: "sample" };
  }

  // ---------- ניקוי: אחרי חזרה אחורה אותה שאלה יכולה להישמר פעמיים; לוקחים את האחרונה ----------
  function lastBy(rows, key) {
    const m = new Map();
    (rows || []).forEach((r) => m.set(key(r), r));
    return [...m.values()];
  }
  function tidy(d) {
    d = Object.assign({}, d);
    ["intros", "characters", "seeds", "imagery_summary", "closings", "reflections"].forEach((t) => { d[t] = lastBy(d[t], (r) => r.n); });
    d.answers = lastBy(d.answers, (r) => r.n + ":" + r.q_index);
    d.imagery = lastBy(d.imagery, (r) => r.n + ":" + r.image);
    const sel = new Set(d.imagery.filter((r) => r.selected).map((r) => r.n + ":" + r.image));
    d.meanings = lastBy(d.meanings, (r) => r.n + ":" + r.image).filter((r) => sel.has(r.n + ":" + r.image));
    d.navigation = d.navigation || [];
    return d;
  }

  // ---------- רכיבי תצוגה ----------
  function bars(container, rows, opt) {
    opt = opt || {};
    if (!rows.length) { container.innerHTML = '<p class="empty">אין עדיין נתונים.</p>'; return; }
    const max1 = opt.max || Math.max(...rows.map((r) => r.v || 0), 1);
    const max2 = opt.max2 || Math.max(...rows.map((r) => r.v2 || 0), 1);
    const fmt = opt.fmt || ((x) => String(Math.round(x)));
    const fmt2 = opt.fmt2 || fmt;
    container.innerHTML = `<div class="bars">${rows.map((r) => {
      const b1 = `<div class="bar-line"><div class="bar" style="width:${(100 * (r.v || 0)) / max1 * 0.85}%"></div><span class="bar-val">${r.v === null ? "–" : fmt(r.v)}</span></div>`;
      const b2 = "v2" in r ? `<div class="bar-line"><div class="bar b2" style="width:${(100 * (r.v2 || 0)) / max2 * 0.85}%"></div><span class="bar-val">${r.v2 === null ? "–" : fmt2(r.v2)}</span></div>` : "";
      return `<div class="bar-row"><span class="name">${r.name}</span><div class="bar-stack">${b1}${b2}</div></div>`;
    }).join("")}</div>`;
  }

  function scatter(container, pts, opt) {
    if (pts.length === 0) { container.innerHTML = '<p class="empty">אין עדיין נתונים.</p>'; return; }
    const W = 420, H = 260, L = 46, R = 14, T = 14, B = 34;
    const yMax = opt.yMax || Math.max(...pts.map((p) => p.y), 1) * 1.1;
    const X = (x) => L + ((x - 1) / 4) * (W - L - R);
    const Y = (y) => H - B - (y / yMax) * (H - T - B);
    const seen = {};
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${opt.label}">`;
    [0, 0.5, 1].forEach((f) => {
      const y = Y(yMax * f);
      s += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="#e4dece"/><text x="${L - 6}" y="${y + 4}" font-size="11" fill="#6c6a58" text-anchor="end" direction="ltr">${opt.yFmt(yMax * f)}</text>`;
    });
    for (let x = 1; x <= 5; x++) s += `<text x="${X(x)}" y="${H - 12}" font-size="12" fill="#6c6a58" text-anchor="middle">${x}</text>`;
    pts.forEach((p) => {
      const key = p.x + ":" + Math.round(p.y / (yMax / 20));
      const k = (seen[key] = (seen[key] || 0) + 1) - 1;
      const cx = X(p.x) + (k ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 14 : 0);
      s += `<circle cx="${cx}" cy="${Y(p.y)}" r="11" fill="#6f6d3c" opacity=".88"/><text x="${cx}" y="${Y(p.y) + 4}" font-size="11" fill="#fff" text-anchor="middle" font-weight="700">${p.n}</text>`;
    });
    s += "</svg>";
    container.innerHTML = `<div class="scatter">${s}</div>`;
  }

  // ---------- רינדור ----------
  function render(res) {
    const d = tidy(res.data);
    const src = $("#source");
    src.className = "source" + (res.source === "live" ? "" : " sample");
    src.textContent = { live: "נתונים אמיתיים · מתעדכן כל 20 שניות", local: "מצב הדגמה · מפגשים מהדפדפן הזה", sample: "נתונים לדוגמה (מומצאים)", error: "החיבור נכשל · מוצגים נתונים לדוגמה" }[res.source];
    if (res.source === "error") console.warn("spiriteler_data:", res.error);

    const P = d.participants;
    const ansBy = byN(d.answers);
    const closeBy = byN(d.closings);
    const seedBy = byN(d.seeds);
    const imgBy = byN(d.imagery);
    const sumBy = byN(d.imagery_summary);
    const written = (n) => sum((ansBy[n] || []).map((a) => a.final_len));
    const typed = (n) => sum((ansBy[n] || []).map((a) => a.chars_typed));
    const deleted = (n) => sum((ansBy[n] || []).map((a) => a.chars_deleted));

    // משבצות
    const completed = d.closings.length;
    const usedPause = new Set(d.pauses.map((p) => p.n)).size;
    $("#tiles").innerHTML = [
      [P.length, "משתתפים"],
      [completed, "סיימו את כל המסע"],
      [median(d.closings.map((c) => c.session_ms)) === null ? "–" : Math.round(median(d.closings.map((c) => c.session_ms)) / 60000) + " דק׳", "חציון משך המפגש"],
      [median(P.map((p) => written(p.n))) === null ? "–" : Math.round(median(P.map((p) => written(p.n)))), "חציון תווים שנכתבו"],
      [P.length ? pct(usedPause / P.length) : "–", "עצרו לנשום לפחות פעם אחת"],
      [P.length ? pct(new Set(d.navigation.map((x) => x.n)).size / P.length) : "–", "חזרו אחורה לפחות פעם אחת"],
      [completed ? pct(new Set((d.cards || []).filter((c) => c.action && c.action !== "failed" && c.action !== "flip").map((c) => c.n)).size / completed) : "–", "מהמסיימים שמרו את הקלף"]
    ].map(([v, l]) => `<div class="tile"><div class="v">${v}</div><div class="l">${l}</div></div>`).join("");

    // שאלות
    const qRows = [1, 2, 3, 4].map((q) => {
      const rows = d.answers.filter((a) => a.q_index === q);
      return { name: QUESTION_NAMES[q - 1], v: median(rows.map((a) => a.total_ms)), v2: median(rows.map((a) => a.ms_to_first_key)), skip: rows.filter((a) => a.skipped).length, del: sum(rows.map((a) => a.chars_deleted)) / Math.max(1, sum(rows.map((a) => a.chars_typed))) };
    });
    const qMax = Math.max(...qRows.map((r) => r.v || 0), 1);
    bars($("#questionBars"), qRows, { fmt: sec, fmt2: sec, max: qMax, max2: qMax });

    // דימויים
    const iRows = Object.keys(IMAGE_NAMES).map((id) => {
      const rows = d.imagery.filter((r) => r.image === id);
      return { id, name: IMAGE_NAMES[id], v: rows.filter((r) => r.selected).length, v2: sum(rows.map((r) => r.dwell_ms)) };
    }).sort((a, b) => b.v - a.v || b.v2 - a.v2);
    bars($("#imageryBars"), iRows, { fmt: (x) => String(x), fmt2: sec });

    // עוצמה מול כתיבה
    bars($("#intensityBars"), ["light", "deep"].map((k) => {
      const ns = d.seeds.filter((s) => s.intensity === k).map((s) => s.n);
      return { name: `${INTENSITY_NAMES[k]} (${ns.length})`, v: median(ns.map(written)) };
    }), { fmt: (x) => Math.round(x) + " תווים" });

    // צרכים
    const needCounts = {};
    d.characters.forEach((c) => { needCounts[c.need] = (needCounts[c.need] || 0) + 1; });
    bars($("#needBars"), Object.keys(needCounts).map((k) => ({ name: k, v: needCounts[k] })).sort((a, b) => b.v - a.v));

    // החלפות בדמות
    bars($("#changeBars"), [["figure", "דמות"], ["object", "חפץ"], ["companion", "חיה מלווה"]].map(([k, name]) => ({ name, v: mean(d.characters.map((c) => c[k + "_changes"] || 0)) })), { fmt: (x) => x.toFixed(1) });

    // הפסקות
    const pc = {};
    d.pauses.forEach((p) => { pc[p.screen] = (pc[p.screen] || 0) + 1; });
    bars($("#pauseBars"), Object.keys(pc).map((k) => ({ name: SCREEN_NAMES[k] || k, v: pc[k] })).sort((a, b) => b.v - a.v));

    // בחירות בשאלות
    const tally = (list) => {
      const c = {};
      list.forEach((v) => { if (v) String(v).split("|").forEach((x) => { c[x] = (c[x] || 0) + 1; }); });
      return Object.keys(c).map((k) => ({ name: k, v: c[k] })).sort((a, b) => b.v - a.v);
    };
    [1, 2, 3].forEach((q) => bars($("#q" + q + "Bars"), tally(d.answers.filter((a) => a.q_index === q).map((a) => a.choices))));
    const mRows = (d.meanings || []).filter((m) => m.meaning).map((m) => (IMAGE_NAMES[m.image] || m.image) + " · " + m.meaning);
    bars($("#meaningBars"), tally(mRows));
    bars($("#continueBars"), tally((d.reflections || []).map((r) => r.continuation)));
    bars($("#builtBars"), tally((d.reflections || []).map((r) => r.built)));

    // מסכי מעבר
    const TR = { seed: "לפני הזרע", imagery: "לפני הדימויים", write: "לפני הכתיבה", closing: "לפני הסגירה" };
    const tr = d.transitions || [];
    bars($("#transitionBars"), Object.keys(TR).map((k) => ({ name: TR[k], v: median(tr.filter((t) => t.before_step === k).map((t) => t.dwell_ms)) })).filter((r) => r.v !== null), { fmt: sec });

    // פיזור: הצהרה מול התנהגות
    scatter($("#scatterOpen"), P.filter((p) => ansBy[p.n]).map((p) => ({ n: p.n, x: p.openness, y: written(p.n) })), { label: "פתיחות מוצהרת מול תווים שנכתבו", yFmt: (y) => String(Math.round(y)) });
    scatter($("#scatterEase"), P.filter((p) => closeBy[p.n] && typed(p.n) > 0).map((p) => ({ n: p.n, x: closeBy[p.n][0].ease, y: deleted(p.n) / typed(p.n) })), { label: "קלות מוצהרת מול יחס מחיקות", yMax: 1, yFmt: (y) => Math.round(y * 100) + "%" });

    // שורשים
    const maxMs = Math.max(60000, ...d.answers.map((a) => a.total_ms || 0));
    $("#rootsGrid").innerHTML = P.filter((p) => ansBy[p.n]).map((p) => {
      const chosen = (imgBy[p.n] || []).filter((r) => r.selected).sort((a, b) => a.select_order - b.select_order).map((r) => IMAGE_NAMES[r.image]).join(", ");
      const seed = (seedBy[p.n] || [])[0];
      const word = (sumBy[p.n] || [])[0];
      const share = closeBy[p.n] ? closeBy[p.n][0].shared : 0;
      const svg = window.SpiritelerRoots.drawRoots({ answers: ansBy[p.n], share, seed: p.n }, { maxMs, label: "שורשים של משתתף/ת " + p.n });
      return `<div class="root-card">${svg}<h3>משתתף/ת ${p.n}</h3><p>${seed ? TOPIC_NAMES[seed.topic] + " · " + INTENSITY_NAMES[seed.intensity] : ""}</p><p>${chosen ? "דימויים: " + chosen : ""}${word && word.free_word ? " · מילה: " + escapeHtml(word.free_word) : ""}</p></div>`;
    }).join("") || '<p class="empty">אין עדיין משתתפים שכתבו.</p>';

    // תובנות
    const ins = [];
    const longest = qRows.slice().sort((a, b) => (b.v || 0) - (a.v || 0))[0];
    if (longest && longest.v) ins.push(`השאלה שלקחה הכי הרבה זמן היא <b>${longest.name}</b>: חציון ${sec(longest.v)}, ועד ההקשה הראשונה ${sec(longest.v2)}.`);
    const mostDel = qRows.slice().sort((a, b) => b.del - a.del)[0];
    if (mostDel && mostDel.del > 0) ins.push(`הכי הרבה מחיקות היו בשאלה <b>${mostDel.name}</b>: ${pct(mostDel.del)} מהמוקלד נמחק.`);
    const withDwell = iRows.filter((r) => r.v2 > 0);
    if (withDwell.length) {
      const looked = withDwell.slice().sort((a, b) => b.v2 / (b.v + 1) - a.v2 / (a.v + 1))[0];
      const top = iRows[0];
      ins.push(`הדימוי שנבחר הכי הרבה הוא <b>${top.name}</b> (${top.v}). הדימוי שמשך הכי הרבה מבט ביחס למספר הבחירות הוא <b>${looked.name}</b>: ${sec(looked.v2)} של השתהות ו-${looked.v} בחירות.`);
    }
    const withAns = P.filter((p) => ansBy[p.n]);
    ins.push("פתיחות מוצהרת מול כמה נכתב: " + describe(spearman(withAns.map((p) => p.openness), withAns.map((p) => written(p.n))), "מי שהצהירו שקל להם לדבר על עצמם גם כתבו יותר", "מי שהצהירו שקל להם דווקא כתבו פחות") + ".");
    const withClose = withAns.filter((p) => closeBy[p.n] && typed(p.n) > 0);
    ins.push("קלות מוצהרת מול מחיקות: " + describe(spearman(withClose.map((p) => closeBy[p.n][0].ease), withClose.map((p) => deleted(p.n) / typed(p.n))), "מי שאמרו שהיה קל מחקו יותר", "מי שאמרו שהיה קל גם מחקו פחות, כלומר ההצהרה וההתנהגות מתיישבות") + ".");
    const topBuilt = tally((d.reflections || []).map((r) => r.built))[0];
    if (topBuilt) ins.push(`הבחירה הנפוצה ב"איך הסיפור בנה אותי": <b>${escapeHtml(topBuilt.name)}</b> (${topBuilt.v}).`);
    const chipQs = d.answers.filter((a) => a.kind === "chips");
    const changes = sum(chipQs.map((a) => a.choice_changes || 0));
    if (chipQs.length) ins.push(`בשאלות הבחירה היו ${changes} החלפות בחירה בסך הכול. מי שמחליף הרבה אולי מתלבט, גם אם דירג שהיה קל.`);
    if (d.navigation.length) {
      const from = {};
      d.navigation.forEach((x) => { from[x.from_step] = (from[x.from_step] || 0) + 1; });
      const top = Object.keys(from).sort((a, b) => from[b] - from[a])[0];
      ins.push(`היו ${d.navigation.length} חזרות אחורה. הכי הרבה חזרו מהמסך <b>${escapeHtml(SCREEN_NAMES[top] || top)}</b> (${from[top]}).`);
    }
    ins.push(`<span class="small">עם ${P.length} משתתפים אלה רמזים לשיחה, לא מסקנות.</span>`);
    $("#insights").innerHTML = ins.map((t) => `<li>${t}</li>`).join("");

    // מי השתתף
    const count = (rows, key, names) => {
      const c = {};
      rows.forEach((r) => { const k = r[key]; c[k] = (c[k] || 0) + 1; });
      return Object.keys(c).map((k) => ({ name: (names && names[k]) || k, v: c[k] })).sort((a, b) => b.v - a.v);
    };
    $("#who").innerHTML = '<div><h3>גיל</h3><div id="w1"></div></div><div><h3>מגדר</h3><div id="w2"></div></div><div><h3>כתיבת יומן</h3><div id="w3"></div></div><div><h3>מכשיר</h3><div id="w4"></div></div>';
    bars($("#w1"), count(P, "age_group"));
    bars($("#w2"), d.genders.map((g) => ({ name: GENDER_NAMES[g.gender] || g.gender, v: g.count })));
    bars($("#w3"), count(P, "journaling", JOURNAL_NAMES));
    bars($("#w4"), count(P, "device", { mobile: "נייד", desktop: "מחשב" }));

    window.__data = d;
  }

  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  // ---------- הורדה ----------
  const TABLES = { participants: "משתתפים", answers: "תשובות (מדדים)", imagery: "דימויים", seeds: "זרעים", characters: "דמויות", closings: "סגירה", intros: "סרט פתיחה", imagery_summary: "מילה אחת", pauses: "הפסקות", transitions: "מסכי מעבר", meanings: "משמעויות", reflections: "הסיפור ממשיך", cards: "שמירת הקלף", navigation: "חזרות אחורה" };
  Object.keys(TABLES).forEach((k) => $("#dlTable").appendChild(Object.assign(document.createElement("option"), { value: k, textContent: TABLES[k] })));
  $("#dlBtn").addEventListener("click", () => {
    const t = $("#dlTable").value;
    const rows = (window.__data && window.__data[t]) || [];
    const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    const cell = (v) => { if (v === null || v === undefined) return ""; const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const csv = "﻿" + [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `spiriteler-${t}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  async function refresh() { render(await load()); }
  refresh();
  if (LIVE && !params.has("sample")) setInterval(refresh, 20000);
})();
