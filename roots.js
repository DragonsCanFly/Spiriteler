// שורשים: ציור אלגוריתמי של התנהגות הכתיבה של משתתף/ת אחד/ת.
// כל שורש הוא שאלה אחת בכתיבה המודרכת.
//   אורך השורש  = הזמן שהוקדש לשאלה
//   פיתולים     = יחס המחיקות (כמה מהכתוב נמחק)
//   עובי        = אורך הטקסט הסופי
//   קטע מנוקד   = ההשתהות לפני ההקשה הראשונה
//   שורש מקווקו = שאלה שדילגו עליה
//   עלים בנבט   = כמה שיתפו (דירוג בסוף)
(function () {
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function drawRoots(p, opts) {
    opts = opts || {};
    const W = 300, H = 260, cx = 150, groundY = 74;
    const maxMs = opts.maxMs || 120000;
    const rand = rng((p.seed || 1) * 9973);
    const moss = "#6f6d3c", amber = "#d6a453", soil = "#e9e2cd";
    let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${opts.label || "שורשים"}">`;
    out += `<rect x="0" y="${groundY}" width="${W}" height="${H - groundY}" fill="${soil}" rx="10"/>`;
    out += `<line x1="12" y1="${groundY}" x2="${W - 12}" y2="${groundY}" stroke="#bdb59a" stroke-width="1.5"/>`;

    // נבט: גובה ועלים לפי דירוג השיתוף
    const share = p.share || 0;
    const stemH = 18 + share * 7;
    out += `<path d="M${cx} ${groundY} C ${cx - 4} ${groundY - stemH / 2}, ${cx + 4} ${groundY - stemH / 2}, ${cx} ${groundY - stemH}" stroke="${moss}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    for (let i = 0; i < share; i++) {
      const y = groundY - 10 - i * 7;
      const side = i % 2 === 0 ? 1 : -1;
      out += `<ellipse cx="${cx + side * 8}" cy="${y}" rx="8" ry="3.6" fill="#b9bf9c" transform="rotate(${side * -28} ${cx + side * 8} ${y})"/>`;
    }

    const answers = (p.answers || []).slice().sort((a, b) => a.q_index - b.q_index);
    const n = Math.max(answers.length, 1);
    answers.forEach((a, i) => {
      const spread = n === 1 ? 0 : -58 + (116 * i) / (n - 1);
      const ang = ((90 + spread) * Math.PI) / 180;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const px = -dy, py = dx;
      let x = cx + dx * 4, y = groundY + 2 + dy * 4;

      if (a.skipped) {
        const ex = x + dx * 26, ey = y + dy * 26;
        out += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${moss}" stroke-width="1.4" stroke-dasharray="3 4" stroke-linecap="round"/>`;
        return;
      }

      // השתהות לפני ההקשה הראשונה: קטע מנוקד
      const hes = Math.min(36, ((a.ms_to_first_key || 0) / 1000) * 2.2);
      if (hes > 2) {
        const hx = x + dx * hes, hy = y + dy * hes;
        out += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="${moss}" stroke-width="1.6" stroke-dasharray="1 4" stroke-linecap="round"/>`;
        x = hx; y = hy;
      }

      const len = 24 + 150 * Math.sqrt(Math.min(1, (a.total_ms || 0) / maxMs));
      const delRatio = a.chars_typed > 0 ? Math.min(1, (a.chars_deleted || 0) / a.chars_typed) : 0;
      const amp = 1.5 + 16 * delRatio;
      const freq = 0.18 + rand() * 0.1;
      const phase = rand() * Math.PI * 2;
      const width = 1.4 + Math.min(5, (a.final_len || 0) / 50);
      const steps = Math.max(4, Math.round(len / 5));
      let pts = [];
      for (let s = 0; s <= steps; s++) {
        const t = (s / steps) * len;
        const fade = Math.min(1, s / 4);
        const off = (Math.sin(t * freq + phase) * amp + (rand() - 0.5) * amp * 0.5) * fade;
        pts.push([x + dx * t + px * off, y + dy * t + py * off]);
      }
      const d = pts.map((pt, k) => (k ? "L" : "M") + pt[0].toFixed(1) + " " + pt[1].toFixed(1)).join(" ");
      out += `<path d="${d}" stroke="${moss}" stroke-width="${width.toFixed(1)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      // שורשונים קטנים לאורך השורש
      for (let s = 3; s < pts.length - 2; s += 5) {
        const [bx, by] = pts[s];
        const side = rand() > 0.5 ? 1 : -1;
        const bl = 6 + rand() * 8;
        out += `<line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${(bx + (dx * 0.6 + px * side) * bl).toFixed(1)}" y2="${(by + (dy * 0.6 + py * side) * bl).toFixed(1)}" stroke="${moss}" stroke-width="0.9" stroke-linecap="round" opacity=".7"/>`;
      }
      const tip = pts[pts.length - 1];
      out += `<circle cx="${tip[0].toFixed(1)}" cy="${tip[1].toFixed(1)}" r="2.6" fill="${amber}"/>`;
    });
    out += `</svg>`;
    return out;
  }

  window.SpiritelerRoots = { drawRoots: drawRoots };
})();
