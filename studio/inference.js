{
  const F = window.FG,
    L = F.studio;
  const { mean, variance, ss, sum, sequence, shuffle, sd } = L;
  // Lanczos log-gamma on positive arguments. The beta fraction below uses
  // modified Lentz iteration and flips tails to avoid cancellation.
  function logGamma(z) {
    const c = [
      676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.507343278686905,
      -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7,
    ];
    const t = z + 6.5;
    return (
      0.5 * Math.log(2 * Math.PI) +
      (z - 0.5) * Math.log(t) -
      t +
      Math.log(c.reduce((a, v, i) => a + v / (z + i), 0.99999999999980993))
    );
  }
  function fraction(x, a, b) {
    const nz = (v) => (Math.abs(v) < 1e-30 ? 1e-30 : v);
    let c = 1,
      d = 1 / nz(1 - ((a + b) * x) / (a + 1)),
      h = d;
    for (let m = 1; m <= 256; m++) {
      const v = a + 2 * m;
      const terms = [(m * (b - m) * x) / ((v - 1) * v), (-(a + m) * (a + b + m) * x) / (v * (v + 1))];
      let ratio;
      for (const t of terms) {
        d = 1 / nz(1 + t * d);
        c = nz(1 + t / c);
        ratio = d * c;
        h *= ratio;
      }
      if (Math.abs(ratio - 1) < 2e-14) return h;
    }
    throw new Error("Beta integral failed to converge");
  }
  function beta(x, a, b) {
    if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
    const w = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x));
    return x < (a + 1) / (a + b + 2) ? (w * fraction(x, a, b)) / a : 1 - (w * fraction(1 - x, b, a)) / b;
  }
  const tTail = (t, df) => beta(df / (df + t * t), df / 2, 0.5);
  const tDensity = (t, df) =>
    Math.exp(
      logGamma((df + 1) / 2) -
        logGamma(df / 2) -
        0.5 * Math.log(df * Math.PI) -
        ((df + 1) / 2) * Math.log1p((t * t) / df),
    );
  function critical(alpha, df) {
    let lo = 0,
      hi = 1;
    while (tTail(hi, df) > alpha && hi < 1e5) hi *= 2;
    for (let i = 0; i < 55; i++) {
      const mid = (lo + hi) / 2;
      if (tTail(mid, df) > alpha) lo = mid;
      else hi = mid;
    }
    return hi;
  }
  function welch(a, b, alpha = 0.05) {
    const x = variance(a) / a.length,
      y = variance(b) / b.length;
    const diff = mean(b) - mean(a),
      se = Math.sqrt(x + y);
    if (!se || a.length < 2 || b.length < 2) return null;
    const df = (x + y) ** 2 / ((x * x) / (a.length - 1) + (y * y) / (b.length - 1)),
      t = diff / se;
    const c = critical(alpha, df);
    return { diff, se, df, t, p: tTail(t, df), c, low: diff - c * se, high: diff + c * se };
  }
  const normTail = (z) => Math.min(1, 2 * F.ml.Phi(-Math.abs(z)));
  const zCritical = (a) => ({ 0.1: 1.644853627, 0.05: 1.959963985, 0.01: 2.575829304 })[a];
  function rates(a, b, alpha) {
    const x = mean(a),
      y = mean(b),
      pool = (sum(a) + sum(b)) / (a.length + b.length);
    const se = Math.sqrt(pool * (1 - pool) * (1 / a.length + 1 / b.length)),
      diff = y - x;
    if (!se) return null;
    const z = diff / se,
      half = zCritical(alpha) * Math.sqrt((x * (1 - x)) / a.length + (y * (1 - y)) / b.length);
    return {
      x,
      y,
      pool,
      se,
      diff,
      z,
      p: normTail(z),
      low: diff - half,
      high: diff + half,
      small: [
        sum(a),
        sum(b),
        a.length - sum(a),
        b.length - sum(b),
        Math.min(pool, 1 - pool) * Math.min(a.length, b.length),
      ].some((v) => v < 10),
    };
  }
  function anova(groups) {
    const all = groups.flat(),
      m = mean(all),
      between = sum(groups.map((g) => g.length * (mean(g) - m) ** 2)),
      within = sum(groups.map((g) => ss(g)));
    const df1 = groups.length - 1,
      df2 = all.length - groups.length;
    if (!within || groups.some((g) => g.length < 2)) return null;
    const f = between / df1 / (within / df2);
    return {
      m,
      between,
      within,
      df1,
      df2,
      f,
      p: beta(df2 / (df2 + df1 * f), df2 / 2, df1 / 2),
      eta: between / (between + within),
    };
  }
  function permutation(a, b, n, seed) {
    const random = F.rng(seed),
      all = [...a, ...b],
      obs = mean(b) - mean(a);
    const diffs = sequence(n, () => {
      const sample = shuffle(all, random);
      return mean(sample.slice(a.length)) - mean(sample.slice(0, a.length));
    });
    const extreme = diffs.filter((x) => Math.abs(x) >= Math.abs(obs) - 1e-10).length;
    return { diffs, obs, extreme, p: (extreme + 1) / (n + 1) };
  }
  function resample(x, n, reps, seed, stat = mean) {
    const random = F.rng(seed);
    return sequence(reps, () => stat(sequence(n, () => x[Math.floor(random() * x.length)])));
  }
  function correlation(x, y) {
    const mx = mean(x),
      my = mean(y),
      xx = ss(x),
      yy = ss(y);
    if (!xx || !yy) return null;
    const xy = sum(x.map((a, i) => (a - mx) * (y[i] - my)));
    const slope = xy / xx,
      r = xy / Math.sqrt(xx * yy);
    return { mx, my, xx, yy, xy, slope, intercept: my - slope * mx, r, cov: xy / (x.length - 1) };
  }
  function power(delta, sigma, n, alpha) {
    const cutoff = zCritical(alpha),
      se = sigma * Math.sqrt(2 / n),
      shift = delta / se;
    const rejection = (d) => F.ml.Phi(-cutoff - d) + F.ml.Phi(d - cutoff);
    let lo = 1,
      hi = 1;
    if (delta) {
      while (rejection(shift * Math.sqrt(hi / n)) < 0.8) hi *= 2;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (rejection(shift * Math.sqrt(mid / n)) >= 0.8) hi = mid;
        else lo = mid + 1;
      }
    }
    return { cutoff, se, shift, power: rejection(shift), needed: delta ? lo : null };
  }
  Object.assign(L, {
    tTail,
    tDensity,
    critical,
    welch,
    rates,
    anova,
    permutation,
    resample,
    correlation,
    power,
    zCritical,
  });
}
