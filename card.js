// הקלף האישי: סיכום המסע לצד הילד/ה, כתמונה שאפשר לשמור.
// כל מה שכתוב בקלף בא מהבחירות של המשתתף. האפליקציה רק מחברת אותן למשפטים.
(function () {
  "use strict";
  const W = 1080, H = 1620;
  const SERIF = '"Noto Sans Hebrew", "Arial Hebrew", sans-serif';
  const SANS = '"Noto Sans Hebrew", "Arial Hebrew", sans-serif';
  const C = { ivory: "#f6f1e5", paper: "#fbf8f1", moss: "#434c33", soft: "#6b6c5a", amber: "#b7832e", gold: "#c9a45a" };

  // צורת זכר/נקבה: "יודע/ת" → "יודעת" או "יודע"
  function g(text, female) {
    return String(text).replace(/([֐-׿]+)\/([֐-׿]+)/g, (m, a, b) => (female ? a + b : a));
  }
  // רשימה בעברית: "א, ב וג"
  function list(items) {
    if (items.length <= 1) return items.join("");
    return items.slice(0, -1).join(", ") + " ו" + items[items.length - 1];
  }
  function loadImg(src) {
    return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function cover(ctx, img, x, y, w, h, alignY) {
    const s = Math.max(w / img.width, h / img.height);
    const sw = w / s, sh = h / s;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) * (alignY == null ? 0.5 : alignY), sw, sh, x, y, w, h);
  }
  function fit(ctx, img, cx, bottom, maxW, maxH) {
    if (!img) return;
    const s = Math.min(maxW / img.width, maxH / img.height);
    const w = img.width * s, h = img.height * s;
    ctx.drawImage(img, cx - w / 2, bottom - h, w, h);
  }
  // שורות טקסט ממורכזות מימין לשמאל, עם שבירת שורות
  function wrap(ctx, text, cx, y, maxW, lineH, maxLines) {
    const words = text.split(" ");
    const lines = [];
    let line = "";
    words.forEach((w) => {
      const t = line ? line + " " + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    });
    if (line) lines.push(line);
    lines.slice(0, maxLines || 99).forEach((l, i) => ctx.fillText(l, cx, y + i * lineH));
    return Math.min(lines.length, maxLines || 99) * lineH;
  }

  async function draw(d) {
    try {
      await Promise.all(["300", "400"].map((w) => document.fonts.load(`${w} 32px "Noto Sans Hebrew"`, "אבג")));
      await document.fonts.ready;
    } catch (e) { /* ממשיכים עם גופן ברירת מחדל */ }
    const [bg, fig, comp, seed, ...imgs] = await Promise.all([
      loadImg("assets/transition.jpg"), loadImg(d.figureSrc), loadImg(d.companionSrc), loadImg(d.seedSrc),
      ...d.images.map((m) => loadImg(m.src))
    ]);
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    // קלף מעוגל עם מסגרת זהב
    roundRect(ctx, 0, 0, W, H, 56); ctx.clip();
    ctx.fillStyle = C.ivory; ctx.fillRect(0, 0, W, H);

    // הסצנה: החורשה, הילד/ה, החיה והזרע
    const sceneH = 880;
    if (bg) cover(ctx, bg, 0, 0, W, sceneH, 0.92);
    let grad = ctx.createLinearGradient(0, 0, 0, 380);
    grad.addColorStop(0, "rgba(28, 36, 24, .62)"); grad.addColorStop(1, "rgba(28, 36, 24, 0)");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, 380);
    ctx.save();
    ctx.shadowColor = "rgba(20, 28, 14, .45)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 16;
    fit(ctx, comp, 230, 840, 260, 210);
    fit(ctx, fig, W / 2, 850, 420, 540);
    fit(ctx, seed, 850, 845, 190, 190);
    ctx.restore();

    ctx.fillStyle = "#f1d9a4";
    ctx.font = `400 30px ${SANS}`;
    ctx.fillText("הקלף שלך", W / 2, 96);
    ctx.fillStyle = "#fbf8f1";
    ctx.font = `400 76px ${SERIF}`;
    ctx.fillText(d.title, W / 2, 186);
    ctx.font = `300 38px ${SANS}`;
    ctx.fillText(d.subtitle, W / 2, 244);

    // הלוח התחתון
    roundRect(ctx, 0, 830, W, H - 830, 48);
    ctx.fillStyle = C.paper; ctx.fill();
    let y = 892;

    // הדימויים והמשמעות שנבחרה לכל אחד
    if (d.images.length) {
      ctx.fillStyle = C.amber; ctx.font = `400 28px ${SANS}`;
      ctx.fillText("הדימויים שלך והמשמעויות שנתת להם", W / 2, y);
      y += 24;
      const n = d.images.length, slot = 280, x0 = W / 2 + ((n - 1) * slot) / 2;
      d.images.forEach((m, i) => {
        const cx = x0 - i * slot;
        if (imgs[i]) fit(ctx, imgs[i], cx, y + 130, 130, 130);
        ctx.fillStyle = C.moss; ctx.font = `400 32px ${SANS}`;
        ctx.fillText(m.label, cx, y + 172);
        if (m.meaning) { ctx.fillStyle = C.amber; ctx.font = `300 29px ${SANS}`; ctx.fillText(m.meaning, cx, y + 210); }
      });
      y += 262;
    }

    // הסיכום: משפטים שמחברים את הבחירות
    ctx.strokeStyle = C.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W / 2 - 160, y - 18); ctx.lineTo(W / 2 + 160, y - 18); ctx.stroke();
    ctx.fillStyle = C.moss; ctx.font = `300 34px ${SERIF}`;
    y += 34;
    y += wrap(ctx, d.summary, W / 2, y, 900, 48, 4) + 22;

    if (d.built.length) {
      ctx.fillStyle = C.amber; ctx.font = `400 28px ${SANS}`;
      ctx.fillText("הסיפור בנה בך", W / 2, y);
      y += 50;
      ctx.fillStyle = C.moss; ctx.font = `400 36px ${SANS}`;
      d.built.forEach((b) => { ctx.fillText(b, W / 2, y); y += 50; });
    }

    ctx.fillStyle = C.soft; ctx.font = `300 24px ${SANS}`;
    ctx.fillText(d.footer, W / 2, H - 44);

    // מסגרת
    ctx.strokeStyle = C.gold; ctx.lineWidth = 6;
    roundRect(ctx, 22, 22, W - 44, H - 44, 40); ctx.stroke();
    return cv;
  }

  // הצד האחורי: מסר לעתיד, מעל עץ המבחנות
  async function drawBack(d) {
    try { await document.fonts.ready; } catch (e) { /* */ }
    const top = await loadImg("assets/future-last.jpg");
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    ctx.direction = "rtl"; ctx.textAlign = "center";
    roundRect(ctx, 0, 0, W, H, 56); ctx.clip();
    ctx.fillStyle = C.moss; ctx.fillRect(0, 0, W, H);
    // האנימציה בחלק העליון, מקצה לקצה: הפריים האחרון
    const topH = H / 2;
    if (top) cover(ctx, top, 0, 0, W, topH, 0.55);
    // לוח נקי בצבע נייר לטקסט
    const panelY = topH;
    let y = panelY + 70;
    ctx.fillStyle = "#f1d9a4"; ctx.font = `400 30px ${SANS}`;
    ctx.fillText("מסר לעתיד", W / 2, y); y += 74;
    ctx.fillStyle = C.paper; ctx.font = `400 58px ${SERIF}`;
    ctx.fillText(d.title, W / 2, y); y += 76;
    ctx.fillStyle = C.paper; ctx.font = `300 37px ${SANS}`;
    d.lines.forEach((l) => { y += wrap(ctx, l, W / 2, y, 800, 54, 3) + 16; });
    const sy = Math.min(y + 24, H - 120);
    ctx.strokeStyle = C.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W / 2 - 150, sy - 44); ctx.lineTo(W / 2 + 150, sy - 44); ctx.stroke();
    ctx.fillStyle = "#f1d9a4"; ctx.font = `400 32px ${SANS}`;
    ctx.fillText(d.sign, W / 2, sy);
    ctx.fillStyle = "rgba(251, 248, 241, .6)"; ctx.font = `300 24px ${SANS}`;
    ctx.fillText(d.footer, W / 2, H - 44);
    ctx.strokeStyle = C.gold; ctx.lineWidth = 6;
    roundRect(ctx, 22, 22, W - 44, H - 44, 40); ctx.stroke();
    return cv;
  }

  window.SpiritelerCard = { draw: draw, drawBack: drawBack, g: g, list: list };
})();
