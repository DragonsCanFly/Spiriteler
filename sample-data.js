// נתונים לדוגמה (מומצאים) לשבעה משתתפים, באותו מבנה שהפונקציה spiriteler_data מחזירה.
// משמשים כשאין חיבור ל-Supabase, או כשמוסיפים ?sample לכתובת הדשבורד.
window.SPIRITELER_SAMPLE = (function () {
  let a = 20261206;
  const r = () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; };
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const between = (lo, hi) => Math.round(lo + r() * (hi - lo));

  const IMAGES = ["door", "window", "sea", "tree", "key", "moon", "sun", "bird", "house", "path", "rain", "lantern", "mountains"];
  // משיכה לבחירה ולהשתהות: יש תמונות שמסתכלים עליהן הרבה ובוחרים מעט
  const pull = { tree: [0.6, 1.0], house: [0.55, 0.9], sea: [0.45, 1.1], sun: [0.35, 0.7], door: [0.12, 2.2], window: [0.18, 1.9], key: [0.2, 1.4], path: [0.3, 1.2], moon: [0.2, 0.9], bird: [0.25, 0.8], rain: [0.1, 0.6], lantern: [0.15, 1.0], mountains: [0.25, 1.3] };
  const NEEDS = ["ביטחון", "שייכות", "חופש", "שיראו אותו/ה", "שקט", "הרפתקה"];
  const FEEL = ["רגוע/ה", "נוגע/ת", "שמח/ה", "מבולבל/ת", "מופתע/ת"];
  const data = { participants: [], genders: [], intros: [], characters: [], seeds: [], imagery: [], imagery_summary: [], answers: [], closings: [], pauses: [], transitions: [], meanings: [], reflections: [], cards: [], navigation: [] };
  const g = { female: 0, male: 0, other: 0 };

  for (let n = 1; n <= 7; n++) {
    const openness = between(1, 5);
    const visual = between(2, 5);
    const device = r() > 0.4 ? "desktop" : "mobile";
    g[pick(["female", "female", "male", "other"])]++;
    data.participants.push({ n, age_group: pick(["עד 24", "25–34", "25–34", "35–44"]), journaling: pick(["never", "sometimes", "often"]), openness, visual_thinker: visual, device });
    data.intros.push({ n, video_available: true, played: r() > 0.15, watched_ms: between(12000, 74000), video_ms: 74033, skipped: r() > 0.6, time_on_screen_ms: between(15000, 80000) });
    data.characters.push({ n, figure: pick(["שרך", "בלוט", "ערבה", "לוטוס"]), object: pick(["זרע מכונף", "פנס", "אבן חלקה"]), companion: pick(["שועל", "ינשוף", "חילזון"]), figure_changes: between(0, 4), object_changes: between(0, 2), companion_changes: between(0, 5), figure_ms: between(4000, 25000), object_ms: between(2000, 9000), companion_ms: between(3000, 22000), need: pick(NEEDS), need_changes: between(0, 2), total_ms: between(40000, 120000) });
    const intensity = r() > 0.5 ? "deep" : "light";
    data.seeds.push({ n, topic: pick(["moment", "object", "place", "learned", "dream"]), intensity, first_choice_ms: between(2000, 12000), decide_ms: between(6000, 30000), topic_changes: between(0, 2), intensity_changes: between(0, 1) });

    const chosen = [];
    IMAGES.forEach((im) => { if (chosen.length < 3 && r() < pull[im][0]) chosen.push(im); });
    if (!chosen.length) chosen.push("tree");
    IMAGES.forEach((im) => {
      const sel = chosen.includes(im);
      data.imagery.push({ n, image: im, selected: sel, select_order: sel ? chosen.indexOf(im) + 1 : null, dwell_ms: device === "desktop" ? Math.round(between(300, 1500) * pull[im][1] * (sel ? 1.3 : 1)) : 0, toggles: sel ? between(1, 2) : (r() > 0.8 ? 2 : 0) });
    });
    data.imagery_summary.push({ n, free_word: pick(["חום", "בית", "ריח של לחם", "אור", "סבתא", "ים", "שקט"]), deselects: between(0, 3), total_ms: between(15000, 60000) });

    // שאלות 1–3 בחירה, שאלה 4 כתיבה. שאלה 3 (מה הילד רצה) לוקחת יותר זמן והחלפות
    const Q = [
      ["בבית", "בחצר או בגינה", "בטבע", "אצל סבא וסבתא", "בגן או בבית הספר", "בדרך, בנסיעה"],
      ["חום", "קלילות", "דופק מהיר", "רוגע", "פרפרים בבטן", "צחוק", "צמרמורת", "כובד"],
      ["שזה לא ייגמר", "שיראו אותי", "להיות קרוב/ה למישהו", "להצליח לבד", "לגלות עוד", "שיהיה שקט"]
    ];
    let written = 0;
    for (let q = 1; q <= 3; q++) {
      const k = q === 2 ? between(1, 3) : 1;
      const ch = []; while (ch.length < k) { const x = pick(Q[q - 1]); if (!ch.includes(x)) ch.push(x); }
      const extra = q !== 2 && r() > 0.6 ? between(8, 40) : 0;
      data.answers.push({ n, q_index: q, kind: "chips", choices: ch.join("|"), choice_changes: q === 3 ? between(0, 3) : between(0, 1), visits: 1, ms_to_first_key: Math.round(between(1500, 5000) * (q === 3 ? 1.8 : 1)), total_ms: Math.round(between(6000, 18000) * (q === 3 ? 1.6 : 1)), chars_typed: extra + (extra ? between(0, 8) : 0), chars_deleted: extra ? between(0, 8) : 0, idle_pauses: 0, final_len: extra, word_count: Math.round(extra / 5.5), skipped: false });
    }
    {
      const skipped = r() < 0.08;
      const w = (intensity === "deep" ? 1.5 : 1) * (0.6 + openness / 6);
      const finalLen = skipped ? 0 : Math.round(between(60, 220) * w);
      const deleted = skipped ? between(0, 10) : Math.round(finalLen * (0.1 + r() * 0.5));
      written = finalLen;
      data.answers.push({ n, q_index: 4, kind: "write", choices: null, choice_changes: 0, visits: r() > 0.85 ? 2 : 1, ms_to_first_key: skipped ? null : between(4000, 16000), total_ms: Math.round(between(40000, 110000) * w), chars_typed: finalLen + deleted, chars_deleted: deleted, idle_pauses: between(1, 6), final_len: finalLen, word_count: Math.round(finalLen / 5.5), skipped });
    }
    const MEAN = { door: ["מעבר", "הזדמנות", "מקום מוגן"], window: ["אור", "געגוע"], sea: ["חופש", "רוגע"], tree: ["יציבות", "משפחה", "צמיחה"], key: ["סוד", "פתרון"], moon: ["חלומות", "שקט של לילה"], sun: ["חום", "שמחה"], bird: ["חופש", "קלילות"], house: ["ביטחון", "משפחה", "שייכות"], path: ["התחלה", "כיוון"], rain: ["התחדשות"], lantern: ["תקווה", "סקרנות"], mountains: ["אתגר", "כוח"] };
    chosen.forEach((im) => data.meanings.push({ n, image: im, meaning: r() > 0.1 ? pick(MEAN[im]) : null, meaning_changes: between(0, 1), ms_to_choice: between(1500, 7000) }));
    const BUILT = ["אני שם/ה לב לדברים קטנים", "אני סקרן/ית", "אני יודע/ת לבקש עזרה", "אני יודע/ת ליצור לעצמי מקום בטוח", "אני לא מוותר/ת", "אני אוהב/ת להיות קרוב/ה לאנשים", "אני מוצא/ת שמחה בדברים פשוטים"];
    const b1 = pick(BUILT); let b2 = pick(BUILT); if (b2 === b1) b2 = null;
    data.reflections.push({ n, continuation: pick(["ממשיך/ה לשחק", "הולך/ת לגלות עוד", "מספר/ת למישהו קרוב", "חוזר/ת הביתה רגוע/ה", "נח/ה ומסתכל/ת"]), continuation_changes: between(0, 1), built: [b1, b2].filter(Boolean).join("|"), built_changes: between(0, 2), note_len: r() > 0.7 ? between(10, 60) : 0, total_ms: between(15000, 45000) });
    data.closings.push({ n, ease: Math.max(1, Math.min(5, openness + between(-1, 2))), shared: Math.max(1, Math.min(5, Math.round(written / 160) + between(0, 1))), feeling: pick(FEEL), rating_changes: between(0, 2), closing_ms: between(8000, 25000), session_ms: between(380000, 820000) });
    [["seed", 2500, 6000], ["imagery", 2000, 5000], ["write", 4000, 14000], ["closing", 2500, 8000]].forEach(([k, lo, hi]) => data.transitions.push({ n, before_step: k, dwell_ms: between(lo, hi) }));
    if (r() > 0.6) data.navigation.push({ n, from_step: pick(["write-q4", "write-q3", "imagery", "meaning"]), to_step: "back", at_ms: between(200000, 500000) });
    if (r() > 0.35) data.cards.push({ n, action: r() > 0.5 ? "share" : "download", ms_after_end: between(4000, 40000) });
    if (r() > 0.55) data.pauses.push({ n, screen: pick(["write-q3", "write-q3", "write-q2", "imagery"]), at_ms: between(200000, 500000), duration_ms: between(15000, 60000) });
  }
  Object.keys(g).forEach((k) => { if (g[k]) data.genders.push({ gender: k, count: g[k] }); });
  return data;
})();
