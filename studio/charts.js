{
  const F = window.FG,
    L = F.studio;
  const { esc } = F,
    { sequence, round } = L;
  const fmt = (v, k = 2) => {
    if (!Number.isFinite(v)) return "—";
    if (v !== 0 && Math.abs(v) < 0.5 * 10 ** -k) return v.toExponential(2);
    return v.toLocaleString("en-US", { maximumFractionDigits: k });
  };
  const pct = (v, k = 1) => (Number.isFinite(v) ? fmt(100 * v, k) + "%" : "—");
  const prob = (p) => (p < 0.0001 ? "< 0.0001" : fmt(p, 4));
  const tone = (i) => `var(--plot${i})`;
  const point = (x, y) => `${round(x)},${round(y)}`;
  const line = (x1, y1, x2, y2, color = "var(--line)", width = 1, dash = "") =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
  const text = (x, y, s, align = "middle", size = 12) =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${align}" fill="var(--muted)">${esc(s)}</text>`;
  const dot = (x, y, c = 0, r = 3, label = "", opacity = 0.85) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${tone(c)}" fill-opacity="${opacity}">${label ? `<title>${esc(label)}</title>` : ""}</circle>`;
  function bounds(values, margin = 0.05) {
    const lo = Math.min(...values),
      hi = Math.max(...values);
    const span = hi - lo;
    return span ? [lo - margin * span, hi + margin * span] : [lo - 1, hi + 1];
  }
  const legend = (names) =>
    `<div class="exp-key">${names.map((s, i) => (s ? `<span style="--dot:${tone(i)}">${esc(s)}</span>` : "")).join("")}</div>`;
  function svg(w, h, body, alt) {
    return `<svg class="exp-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(alt)}">${body}</svg>`;
  }
  function tick(v) {
    return Math.abs(v) >= 10000 ? fmt(v / 1000, 1) + "k" : fmt(v, Math.abs(v) > 10 ? 1 : 2);
  }
  // All marks, including highlighted observations, use the same axis transforms.
  function plot({ x, y, xLabel, yLabel, draw, keys = [], alt }) {
    const small = window.innerWidth < 600,
      w = small ? 348 : 684,
      h = small ? 249 : 266;
    const l = small ? 51 : 66,
      r = w - (small ? 20 : 32),
      t = 28,
      b = h - 49;
    const X = (v) => l + ((v - x[0]) * (r - l)) / (x[1] - x[0]),
      Y = (v) => b - ((v - y[0]) * (b - t)) / (y[1] - y[0]);
    const path = (list, c = 0, dash = "") =>
      `<polyline fill="none" stroke="${tone(c)}" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6" stroke-dasharray="${dash}" points="${list.map((p) => point(X(p[0]), Y(p[1]))).join(" ")}"/>`;
    const mark = (v, c = 1) => line(X(v), b, X(v), t, tone(c), 2, "5 4");
    const ticks = (n, range) => sequence(n + 1, (i) => range[0] + (i * (range[1] - range[0])) / n);
    const grid = ticks(4, y)
      .map((v) => line(l, Y(v), r, Y(v)) + text(l - 9, Y(v) + 4, tick(v), "end", 11.5))
      .join("");
    const labels = ticks(small ? 4 : 6, x)
      .map((v, i, arr) => text(X(v), b + 18, tick(v), i === arr.length - 1 ? "end" : i ? "middle" : "start", 11.5))
      .join("");
    return (
      svg(
        w,
        h,
        grid +
          labels +
          text(l, 14, yLabel, "start") +
          text((l + r) / 2, h - 5, xLabel) +
          draw({ X, Y, l, r, t, b, path, mark }),
        alt || `${yLabel} by ${xLabel}`,
      ) + legend(keys)
    );
  }
  function histogram(xs, label, marks = [], bins = 18, extreme = null) {
    const [lo, hi] = bounds(xs, 0),
      step = (hi - lo) / bins;
    const counts = sequence(bins, () => [0, 0]);
    xs.forEach((v) => counts[Math.min(bins - 1, Math.floor((v - lo) / step))][extreme?.(v) ? 1 : 0]++);
    const highest = Math.max(...counts.map(([a, b]) => a + b));
    return plot({
      x: bounds([lo, hi, ...marks.map((m) => m[0])], 0.015),
      y: [0, Math.ceil(highest / 4) * 4],
      xLabel: label,
      yLabel: "Count",
      keys: ["Observations", ...marks.map((m) => m[1]), ...(extreme ? ["As extreme or further"] : [])],
      draw: ({ X, Y, b, mark }) =>
        counts
          .map(([a, z], i) => {
            const x = lo + step * i,
              width = Math.max(0.5, X(x + step) - X(x) - 1.7);
            return `<g><title>${fmt(x)} to ${fmt(x + step)} · ${a + z} observations</title><rect x="${X(x)}" width="${width}" y="${Y(a)}" height="${b - Y(a)}" rx="2" fill="${tone(0)}"/>${z ? `<rect x="${X(x)}" width="${width}" y="${Y(a + z)}" height="${Y(a) - Y(a + z)}" fill="${tone(2)}"/>` : ""}</g>`;
          })
          .join("") + marks.map(([v], i) => mark(v, i + 1)).join(""),
    });
  }
  function lines(series, xLabel, yLabel, keys, range) {
    const points = series.flat();
    return plot({
      x: bounds(
        points.map((p) => p[0]),
        0,
      ),
      y:
        range ||
        bounds(
          points.map((p) => p[1]),
          0.08,
        ),
      xLabel,
      yLabel,
      keys,
      draw: ({ X, Y, path }) =>
        series
          .map(
            (s, c) =>
              path(s, c) +
              s
                .filter((_, i) => s.length <= 20 || i === s.length - 1)
                .map(([x, y]) => dot(X(x), Y(y), c, 4, `${keys[c]} · ${fmt(x)} → ${fmt(y, 4)}`))
                .join(""),
          )
          .join(""),
    });
  }
  function scatter(points, xLabel, yLabel, keys, fit = [], focus) {
    const all = points.concat(fit);
    return plot({
      x: bounds(all.map((p) => p[0])),
      y: bounds(all.map((p) => p[1])),
      xLabel,
      yLabel,
      keys,
      draw: ({ X, Y, path }) =>
        points
          .map(([a, b, c = 0, id], i) =>
            dot(X(a), Y(b), c, i === focus ? 6 : 3.6, `${id ?? i + 1} · ${fmt(a)}, ${fmt(b)}`, 0.58),
          )
          .join("") +
        (fit.length ? path(fit, 1) : "") +
        (Number.isInteger(focus)
          ? `<circle cx="${X(points[focus][0])}" cy="${Y(points[focus][1])}" r="9" stroke="var(--ink)" stroke-width="2" fill="none"/>`
          : ""),
    });
  }
  function density(fn, threshold, shift = null) {
    const xmax = Math.max(4.2, Math.abs(threshold) + 1, Math.abs(shift || 0) + 3.3);
    const xs = sequence(401, (i) => (i / 200 - 1) * xmax);
    const curves = [xs.map((x) => [x, fn(x)])];
    if (shift !== null) curves.push(xs.map((x) => [x, fn(x - shift)]));
    return plot({
      x: [-xmax, xmax],
      y: [0, 0.44],
      xLabel: shift === null ? "Welch t statistic" : "Standardized difference (z)",
      yLabel: "Density",
      keys:
        shift === null
          ? ["Null distribution", "Two-sided p-value area"]
          : ["Under H₀", "Critical values", "Under H₁", "Power"],
      draw: ({ X, Y, path, mark, b }) => {
        const areas = [-1, 1]
          .map((s) => {
            const pts = sequence(161, (i) => s * (Math.abs(threshold) + (i * (xmax - Math.abs(threshold))) / 160));
            const poly = pts.map((x) => point(X(x), Y(fn(x - (shift || 0)))));
            return `<polygon points="${point(X(pts[0]), b)} ${poly.join(" ")} ${point(X(pts.at(-1)), b)}" fill="${tone(shift === null ? 1 : 3)}" opacity=".65"/>`;
          })
          .join("");
        return (
          areas +
          path(curves[0], 0) +
          (curves[1] ? path(curves[1], 2) : "") +
          mark(-Math.abs(threshold)) +
          mark(Math.abs(threshold))
        );
      },
    });
  }
  function bars(labels, values, unit = "") {
    const max = Math.max(...values.map(Math.abs), 1e-10);
    return `<div class="exp-bars">${labels.map((k, i) => `<div><span>${esc(k)}</span><span><i style="width:${(100 * Math.abs(values[i])) / max}%;background:${tone(values[i] < 0 ? 1 : 0)}"></i></span><b>${fmt(values[i], 3)}${unit}</b></div>`).join("")}</div>`;
  }
  Object.assign(L, {
    fmt,
    pct,
    prob,
    tone,
    svg,
    legend,
    point,
    dot,
    text,
    line,
    bounds,
    plot,
    histogram,
    lines,
    scatter,
    density,
    bars,
  });
}
