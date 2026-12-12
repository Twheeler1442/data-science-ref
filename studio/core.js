{
  // All experiments use the same deterministic rows. A seed fixes the cohort,
  // independent of any random draws made while fitting or resampling.
  const F = window.FG,
    L = (F.studio = {});
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const mean = (a) => sum(a) / a.length;
  const ss = (a, m = mean(a)) => sum(a.map((x) => (x - m) ** 2));
  const variance = (a, ddof = 1) => ss(a) / (a.length - ddof);
  const sd = (a) => Math.sqrt(variance(a));
  const sigmoid = (x) => 1 / (1 + Math.exp(-x));
  const round = (x, d = 2) => +x.toFixed(d);
  const sequence = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  function shuffle(a, random) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
  }
  const datasets = {
    fiber: {
      name: "Fiber customers",
      unit: "account",
      groups: ["Urban", "Suburban", "Rural"],
      treatment: "a loyalty credit",
      history: "prior monthly data use in GB",
      vars: {
        months: "Tenure in months",
        bill: "Monthly bill in dollars",
        tickets: "Recent support tickets",
        speed: "Download speed in Mbps",
        visits: "Portal visits (random noise)",
      },
      amount: "revenue",
      value: "Next quarter’s revenue in dollars",
      label: "churn",
      event: "Left within 90 days",
      draw({ u, g, b, k, h }) {
        const months = 1 + Math.floor(72 * u()),
          speed = [100, 300, 500, 1000][Math.floor(u() * 4)];
        const tickets = Math.floor(u() ** 2 * 6),
          bill = round(45 + speed * 0.049 + 12 * u() + k * 3);
        const z = -0.9 - 0.029 * months + 0.55 * tickets + 0.027 * (bill - 72) - 0.5 * b - 0.32 * h;
        const churn = +(u() < sigmoid(z));
        return {
          months,
          bill,
          tickets,
          speed,
          visits: Math.floor(20 * u()),
          revenue: round(Math.max(0, (3 - 1.9 * churn) * bill - 12 * b + 13 * g())),
          churn,
        };
      },
    },
    retail: {
      name: "Online shoppers",
      unit: "shopper",
      groups: ["Search", "Social", "Direct"],
      treatment: "a checkout reminder",
      history: "previous basket values in dollars",
      vars: {
        sessions: "Store visits",
        minutes: "Minutes on site",
        cart: "Items in cart",
        recency: "Days since last order",
        refreshes: "Page refreshes (random noise)",
      },
      amount: "spend",
      value: "Next 30 days of spend in dollars",
      label: "purchased",
      event: "Placed an order",
      draw({ u, g, b, k, h }) {
        const sessions = 1 + Math.floor(u() * 12),
          minutes = round(sessions * (2 + u() * 5)),
          cart = Math.floor(u() * 8),
          recency = Math.floor(100 * u());
        const purchased = +(
          u() < sigmoid(-2 + 0.05 * minutes + 0.38 * cart - 0.024 * recency + 0.55 * b + 0.15 * k + 0.38 * h)
        );
        return {
          sessions,
          minutes,
          cart,
          recency,
          refreshes: Math.floor(18 * u()),
          spend: purchased ? round(Math.max(5, 28 + cart * 14 + 12 * h + g() * 22)) : 0,
          purchased,
        };
      },
    },
    hockey: {
      name: "Hockey matchups",
      unit: "independent matchup",
      groups: ["Home", "Away", "Neutral"],
      treatment: "an aggressive forecheck",
      history: "previous game shot counts",
      vars: {
        shots: "Recent shots per game",
        save_pct: "Goalie save percentage",
        rest: "Days of rest",
        opp_xg: "Opponent’s recent expected goals",
        jersey: "Jersey number (random noise)",
      },
      amount: "goals",
      value: "Goals scored in this game",
      label: "won",
      event: "Won this game",
      draw({ u, g, b, k, h }) {
        const shots = round(20 + 19 * u()),
          save_pct = round(88 + 6 * u()),
          rest = 1 + Math.floor(u() * 5),
          opp_xg = round(1.6 + 2.8 * u());
        const goals = Math.max(
          0,
          Math.round(2.7 + 0.13 * (shots - 30) + 0.42 * b + 0.35 * h + 0.55 * (rest === 2) + 1.28 * g()),
        );
        const against = Math.max(0, Math.round(opp_xg - 0.3 * (save_pct - 91) + 0.18 * b + 1.27 * g()));
        const won = +(goals > against || (goals === against && u() < [0.58, 0.42, 0.5][k]));
        return { shots, save_pct, rest, opp_xg, jersey: 1 + Math.floor(98 * u()), goals, won };
      },
    },
    homes: {
      name: "Home listings",
      unit: "listing",
      groups: ["North", "Central", "South"],
      treatment: "professional staging",
      history: "nearby sales in thousands of dollars",
      vars: {
        sqft: "Area in square feet",
        age: "Years since construction",
        distance: "Miles to downtown",
        beds: "Number of bedrooms",
        photos: "Photo count (random noise)",
      },
      amount: "price_k",
      value: "Eventual sale price in $1,000s",
      label: "sold_fast",
      event: "Sold within 30 days",
      draw({ u, g, b, k, h }) {
        const sqft = 700 + Math.floor(2800 * u()),
          age = Math.floor(80 * u()),
          distance = round(1 + 24 * u()),
          beds = Math.max(1, Math.round(sqft / 610 + g() * 0.55));
        const price_k = round(
          Math.max(
            60,
            180 + sqft * 0.145 + 68 * Math.exp(-distance / 6) - 0.95 * age + 30 * k + 35 * h + 16 * b + g() * 32,
          ),
        );
        const sold_fast = +(
          u() < sigmoid(-0.15 + 0.55 * b - 0.025 * age + 0.48 * beds - 0.08 * distance + 0.6 * h)
        );
        return { sqft, age, distance, beds, photos: Math.floor(30 * u()), price_k, sold_fast };
      },
    },
  };
  const defaults = { key: "fiber", n: 320, seed: 42 };
  function generate({ key, n, seed }) {
    const spec = datasets[key],
      u = F.rng(seed),
      g = () => F.gauss(u),
      events = [];
    const rows = sequence(n, (i) => {
      const id = i + 1,
        k = Math.floor(3 * u()),
        b = +(u() < 0.5),
        h = g();
      const count = Math.floor(u() * 6);
      for (let j = 0; j < count; j++) {
        const scale = { fiber: 400, hockey: 30, retail: 65, homes: 400 }[key];
        const value = round(Math.max(1, scale * (1 + 0.22 * h + 0.12 * g())));
        events.push({ id, period: j - count, value });
      }
      return { id, segment: spec.groups[k], variant: b, ...spec.draw({ u, g, b, k, h }) };
    });
    const fields = {
      id: "Unique row key",
      segment: "Group observed before assignment",
      variant: `Random assignment, 0 = control and 1 = ${spec.treatment}`,
      ...spec.vars,
      [spec.amount]: spec.value,
      [spec.label]: spec.event + " (1 = yes, 0 = no)",
    };
    const features = [...Object.keys(spec.vars), "variant"];
    return {
      ...spec,
      rows,
      events,
      fields,
      features,
      key,
      n,
      seed,
      numeric: [spec.amount, ...features, spec.label],
    };
  }
  // Map the verified SQL result back by key, never by positional alignment.
  function attachFeature(d, values) {
    const byId = new Map(values);
    d.rows.forEach((r) => (r.prior_avg = byId.get(r.id)));
    d.fields.prior_avg = "Mean prior event value, or 0 without history";
    if (!d.features.includes("prior_avg")) d.features.push("prior_avg");
    if (!d.numeric.includes("prior_avg")) d.numeric.push("prior_avg");
  }
  const signature = (d) => `${d.key}.${d.n}.${d.seed}`;
  function cohort() {
    const s = F.S().cohort || defaults;
    const d = generate({
      key: Object.hasOwn(datasets, s.key) ? s.key : defaults.key,
      n: sizes.includes(s.n) ? s.n : defaults.n,
      seed: Number.isInteger(s.seed) && s.seed > 0 && s.seed <= 999999 ? s.seed : 42,
    });
    if (F.S().prior === signature(d)) {
      const bins = new Map();
      for (const e of d.events) {
        if (!bins.has(e.id)) bins.set(e.id, []);
        bins.get(e.id).push(e.value);
      }
      attachFeature(
        d,
        d.rows.map(({ id }) => [id, bins.has(id) ? mean(bins.get(id)) : 0]),
      );
    }
    return d;
  }
  const sizes = [80, 160, 320, 640, 1200];
  Object.assign(L, {
    datasets,
    generate,
    cohort,
    sizes,
    defaults,
    signature,
    attachFeature,
    sequence,
    round,
    sum,
    mean,
    ss,
    variance,
    sd,
    sigmoid,
    shuffle,
  });
}
