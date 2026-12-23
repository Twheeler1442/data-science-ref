// Deterministic examples shared by the figures, worked numbers and Node tests.
(() => {
  const sum = a => a.reduce((s, x) => s + x, 0);
  const mean = a => sum(a) / a.length;

  function fit(rows) {
    const x = mean(rows.map(p => p[0])), y = mean(rows.map(p => p[1]));
    const slope = sum(rows.map(([a,b]) => (a-x)*(b-y))) / sum(rows.map(([a]) => (a-x)**2));
    const predict = a => y + slope*(a-x);
    return { slope, predict, intercept: predict(0), mse: mean(rows.map(([a,b]) => (b-predict(a))**2)) };
  }

  // L = w²/2. Momentum uses unnormalized velocity, Adam uses bias correction.
  function race(rate, steps) {
    let g = 4, m = 4, a = 4, v = 0, first = 0, second = 0;
    const history = [[g,m,a]];
    for (let t=1; t<=steps; t++) {
      g -= rate*g;
      v = 0.8*v + m;
      m -= rate*v;
      first = 0.9*first + 0.1*a;
      second = 0.999*second + 0.001*a*a;
      a -= rate*(first/(1-0.9**t))/(Math.sqrt(second/(1-0.999**t))+1e-8);
      history.push([g,m,a]);
    }
    return history;
  }

  function costs(cases, threshold, miss, alarm) {
    let fn=0, fp=0;
    for (const [score, actual] of cases) {
      if (score >= threshold && !actual) fp++;
      if (score < threshold && actual) fn++;
    }
    return { fn, fp, total: fn*miss+fp*alarm };
  }

  function cluster(points, initial, rounds) {
    let centers = initial.slice();
    const assign = () => points.map(x => {
      const distances = centers.map(c => Math.abs(c-x));
      return distances.indexOf(Math.min(...distances));
    });
    let labels = assign();
    for (let i=0; i<rounds; i++) {
      centers = centers.map((c,j) => {
        const group = points.filter((_,k) => labels[k] === j);
        return group.length ? mean(group) : c;
      });
      labels = assign();
    }
    return { centers, labels, error: sum(points.map((x,i) => (x-centers[labels[i]])**2)) };
  }

  // Input is centered. The leading eigenvector angle follows from maximizing u' S u.
  function project(points, degrees) {
    const t=degrees*Math.PI/180, c=Math.cos(t), s=Math.sin(t);
    const dots = points.map(([x,y]) => x*c+y*s);
    const total = sum(points.map(([x,y]) => x*x+y*y));
    const kept = sum(dots.map(d => d*d));
    const best = Math.atan2(2*sum(points.map(([x,y]) => x*y)),
      sum(points.map(([x,y]) => x*x-y*y)))*90/Math.PI;
    return { projected: dots.map(d => [d*c,d*s]), dots, fraction: kept/total, lost: total-kept, best };
  }

  function attention(query, keys, values, temperature) {
    const scores = keys.map(key => sum(key.map((k,i) => k*query[i]))/Math.sqrt(query.length)/temperature);
    const max = Math.max(...scores);
    const exps = scores.map(s => Math.exp(s-max));
    const weights = exps.map(e => e/sum(exps));
    return { scores, weights, output: sum(weights.map((w,i) => w*values[i])) };
  }

  const math = { fit, race, costs, cluster, project, attention };
  if (typeof module !== "undefined" && module.exports) module.exports = math;
  else window.FG.visualMath = math;
})();
