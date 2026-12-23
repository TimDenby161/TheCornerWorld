// The Corner World: the year's temperatures as a small line chart, for a place's panel on the map (assets/app.js)
// and its own page (scripts/build-pages.mjs). Months with great weather are shaded.
// climateChart(months) takes weather.json's twelve [high, low, rain, rating] and gives a list of SVG parts,
// [tag, attributes, text], drawn in a box of climateChart.box. The colours are the cl- classes in styles.css.
globalThis.climateChart = Object.assign((months) => {
  const W = 340, H = 148, left = 18, step = (W - left * 2) / 11, top = 24, bottom = 104;
  const max = Math.max(...months.map((m) => m[0])), min = Math.min(...months.map((m) => m[1]));
  const x = (i) => Math.round((left + i * step) * 10) / 10;
  const y = (t) => Math.round((bottom - (t - min) / Math.max(max - min, 8) * (bottom - top)) * 10) / 10;
  const line = (k) => months.map((m, i) => `${i ? "L" : "M"}${x(i)} ${y(m[k])}`).join("");
  const parts = months.flatMap((m, i) => (m[3] === "G" ? [["rect", { class: "cl-great", x: x(i) - step / 2 + 0.75, y: 4, width: step - 1.5, height: H - 8, rx: 7 }]] : []));
  parts.push(["path", { class: "cl-low", d: line(1) }], ["path", { class: "cl-high", d: line(0) }]);
  months.forEach((m, i) => {
    parts.push(["circle", { class: "cl-high-dot", cx: x(i), cy: y(m[0]), r: 2.6 }], ["circle", { class: "cl-low-dot", cx: x(i), cy: y(m[1]), r: 2.2 }],
      ["text", { class: "cl-t", x: x(i), y: y(m[0]) - 7 }, `${m[0]}°`], ["text", { class: "cl-t cl-soft", x: x(i), y: y(m[1]) + 14 }, `${m[1]}°`],
      ["text", { class: "cl-m", x: x(i), y: H - 11 }, "JFMAMJJASOND"[i]]);
  });
  return parts;
}, { box: "0 0 340 148" });
