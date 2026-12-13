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
        const scale = spec.historyScale ?? { fiber: 400, hockey: 30, retail: 65, homes: 400 }[key];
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
{
  // Descriptions, times and recipes travel with the sample so the same row can
  // be followed through statistics, SQLite, prediction and the dataset builder.
  const L = window.FG.studio,
    { round, sigmoid } = L;
  function add(
    key,
    name,
    unit,
    groups,
    treatment,
    history,
    historyScale,
    when,
    columns,
    amount,
    value,
    label,
    event,
    draw,
    recipe,
    flag,
  ) {
    const vars = Object.fromEntries(columns.map(([k, v]) => [k, v]));
    const sources = Object.fromEntries(columns.map(([k, , source]) => [k, source]));
    const reasons = Object.fromEntries(columns.map(([k, , , why]) => [k, why]));
    const [id, a, b, units, title, why, check] = recipe;
    const [name2, k, cut, title2, why2] = flag;
    const lessons = [
      { name: id, keys: [a, b], op: "÷", unit: units, title, why, check, source: sources[a] + " " + sources[b] },
      {
        name: name2,
        keys: [k],
        op: "≥",
        cut,
        unit: "yes or no flag",
        title: title2,
        why: why2,
        source: sources[k],
        check: `${k} at ${cut} or above gives 1. Anything lower gives 0. This is a rule to test, so compare it with keeping the original number.`,
      },
    ];
    L.datasets[key] = {
      name,
      unit,
      groups,
      treatment,
      history,
      historyScale,
      when,
      vars,
      amount,
      value,
      label,
      event,
      draw,
      sources,
      reasons,
      lessons,
    };
  }
  add(
    "students",
    "Students and exams",
    "student",
    ["Morning", "Afternoon", "Evening"],
    "an optional review packet",
    "previous quiz scores",
    70,
    "the day before the exam",
    [
      [
        "study_hours",
        "Hours studied this week",
        "Add study minutes from the previous seven days and divide by 60.",
        "More time can help up to a point. Try separating time from how it was spread out.",
      ],
      [
        "study_days",
        "Days with study activity",
        "Count distinct calendar days with at least one study session.",
        "Several short sessions may differ from one long session. Everyone here studied at least once.",
      ],
      [
        "practice",
        "Practice questions completed",
        "Count distinct practice problems attempted before the exam.",
        "Practice creates feedback even when total hours look similar.",
      ],
      [
        "absences",
        "Classes missed",
        "Count missed class meetings before exam day.",
        "Missed instruction could mean less exposure to the material.",
      ],
      ["seat", "Seat number (random noise)", "Use the assigned seat number.", "Seats were randomly assigned."],
    ],
    "score",
    "Exam score out of 100",
    "passed",
    "Scored at least 70 on the exam",
    ({ u, g, b, h }) => {
      const study_days = 1 + Math.floor(u() * 7),
        study_hours = round(study_days * (0.35 + 2 * u())),
        practice = Math.floor(u() * 55),
        absences = Math.floor(u() * 6);
      const score = round(
        Math.min(
          100,
          Math.max(
            0,
            56 + 1.1 * study_hours + 1.6 * study_days + 0.26 * practice - 2.5 * absences + 6 * h + 3 * b + 7 * g(),
          ),
        ),
      );
      return {
        study_hours,
        study_days,
        practice,
        absences,
        seat: 1 + Math.floor(u() * 40),
        score,
        passed: +(score >= 70),
      };
    },
    [
      "hours_per_day",
      "study_hours",
      "study_days",
      "hours per study day",
      "How long is a study day?",
      "Six hours could be one long session or several shorter ones. Divide by active days to compare study intensity.",
      "6 hours ÷ 3 study days = 2 hours per active day.",
    ],
    [
      "missed_two",
      "absences",
      2,
      "Did they miss several classes?",
      "Try a flag for repeated absences to distinguish an isolated absence from a pattern.",
    ],
  );
  add(
    "ads",
    "Marketing campaigns",
    "campaign",
    ["Search", "Social", "Video"],
    "a new ad design",
    "prior weekly leads",
    26,
    "before next week’s ads run",
    [
      [
        "clicks",
        "Clicks last week",
        "Count recorded ad clicks in the last completed week.",
        "Clicks indicate interest but also reflect how often the ad was seen.",
      ],
      [
        "impressions",
        "Ad views last week",
        "Sum served ad views over those same dates.",
        "More exposure gives an ad more chances to earn a click.",
      ],
      [
        "budget",
        "Planned weekly budget in dollars",
        "Read the approved budget before launch.",
        "Scale matters when predicting total orders.",
      ],
      [
        "creative_age",
        "Days since the design launched",
        "Subtract the first publication date from today.",
        "People may pay less attention to familiar creative.",
      ],
      ["ad_slot", "Random tracking slot", "Read the assigned tracking slot.", "This code is assigned randomly."],
    ],
    "orders",
    "Next week’s order count",
    "hit_goal",
    "Reached 20 orders next week",
    ({ u, g, b, h, k }) => {
      const impressions = 800 + Math.floor(9200 * u()),
        clicks = Math.round(impressions * (0.01 + 0.09 * u())),
        budget = 80 + Math.floor(720 * u()),
        creative_age = Math.floor(90 * u());
      const orders = Math.max(
        0,
        Math.round(
          2 +
            0.021 * budget +
            (170 * clicks) / impressions -
            0.09 * creative_age +
            3 * h +
            2 * b +
            1.5 * k +
            5 * g(),
        ),
      );
      return {
        clicks,
        impressions,
        budget,
        creative_age,
        ad_slot: Math.floor(u() * 30),
        orders,
        hit_goal: +(orders >= 20),
      };
    },
    [
      "click_rate",
      "clicks",
      "impressions",
      "clicks per view",
      "How often does a view earn a click?",
      "A large ad can collect more clicks just by being seen more often. Divide clicks by views to compare ads of different sizes.",
      "50 clicks ÷ 1,000 views = 0.05. Multiply by 100 to read it as 5%.",
    ],
    [
      "old_ad",
      "creative_age",
      30,
      "Is the design at least a month old?",
      "Try treating older designs as a group to see whether response changes after about a month.",
    ],
  );
  add(
    "routes",
    "Delivery routes",
    "delivery route",
    ["City", "Suburb", "Rural"],
    "a new route planner",
    "earlier trip durations in minutes",
    100,
    "before dispatch",
    [
      [
        "miles",
        "Planned route miles",
        "Sum planned distances between stops before departure.",
        "More miles usually take longer.",
      ],
      [
        "stops",
        "Scheduled drop-offs",
        "Count unique delivery addresses.",
        "Drivers spend time at each address even on short trips.",
      ],
      [
        "parcels",
        "Packages to deliver",
        "Count package labels on the manifest.",
        "Several packages at one stop can add handling time.",
      ],
      [
        "traffic",
        "Expected traffic delay in minutes",
        "Read the traffic forecast at dispatch.",
        "Actual delays arrive too late. The forecast is available before departure.",
      ],
      ["van_code", "Random van code", "Read the assigned van code.", "The van code is randomly assigned."],
    ],
    "trip_minutes",
    "Total trip minutes",
    "late",
    "Took over 120 minutes",
    ({ u, g, b, h, k }) => {
      const stops = 4 + Math.floor(u() * 26),
        miles = round(5 + u() * 37 + k * 5),
        parcels = stops + Math.floor(24 * u()),
        traffic = Math.floor(u() * 32);
      const trip_minutes = round(
        Math.max(12, 1.9 * miles + 2.5 * stops + 0.45 * parcels + traffic - 8 * b + 5 * h + 9 * g()),
      );
      return {
        miles,
        stops,
        parcels,
        traffic,
        van_code: Math.floor(u() * 40),
        trip_minutes,
        late: +(trip_minutes > 120),
      };
    },
    [
      "miles_per_stop",
      "miles",
      "stops",
      "miles per stop",
      "How spread out are the stops?",
      "Two routes can cover 30 miles. Divide by stops to tell a dense route from a spread-out one.",
      "30 miles ÷ 10 stops = 3 miles per stop.",
    ],
    [
      "many_stops",
      "stops",
      20,
      "Is this a high-stop route?",
      "Try a separate group for busy routes to see whether stop time adds up differently.",
    ],
  );
  add(
    "machines",
    "Factory equipment",
    "machine",
    ["Line A", "Line B", "Line C"],
    "an added inspection",
    "earlier idle minutes per shift",
    20,
    "at the start of a shift",
    [
      [
        "idle",
        "Unplanned idle minutes last week",
        "Sum logged interruptions during scheduled production.",
        "Repeated interruptions can be an early sign of future delay.",
      ],
      [
        "scheduled",
        "Scheduled minutes last week",
        "Add up planned production minutes in the same week.",
        "A heavily scheduled machine has more chances to stop.",
      ],
      [
        "service_days",
        "Days since service",
        "Subtract the last service date from the start of this shift.",
        "Longer gaps could make interruptions more likely.",
      ],
      [
        "load_pct",
        "Recent average load in percent",
        "Average load readings from the last complete shift.",
        "A high workload can change how quickly equipment wears.",
      ],
      ["tag_color", "Random inventory color code", "Read the inventory label.", "The tag is random."],
    ],
    "downtime",
    "Idle minutes in the next shift",
    "long_stop",
    "Lost at least 25 minutes next shift",
    ({ u, g, b, h }) => {
      const scheduled = 600 + Math.floor(2400 * u()),
        idle = Math.floor(scheduled * 0.18 * u()),
        service_days = Math.floor(130 * u()),
        load_pct = 40 + Math.floor(60 * u());
      const downtime = round(
        Math.max(
          0,
          (120 * idle) / scheduled + 0.13 * service_days + 0.16 * load_pct + 8 * g() + 4 * h - 5 * b - 4,
        ),
      );
      return {
        idle,
        scheduled,
        service_days,
        load_pct,
        tag_color: Math.floor(10 * u()),
        downtime,
        long_stop: +(downtime >= 25),
      };
    },
    [
      "idle_share",
      "idle",
      "scheduled",
      "idle minutes per scheduled minute",
      "How much scheduled time was lost?",
      "A longer schedule gives a machine more time to stop. Divide downtime by scheduled time for a fairer comparison.",
      "60 minutes ÷ 1,200 minutes = 0.05, or 5% of planned time.",
    ],
    [
      "service_gap",
      "service_days",
      90,
      "Has it been 90 days since service?",
      "Test whether grouping long service gaps helps beyond the exact number of days.",
    ],
  );
  add(
    "cafes",
    "Coffee shop sales",
    "shop",
    ["Campus", "Downtown", "Station"],
    "a pastry promotion",
    "previous daily sales in dollars",
    900,
    "before opening today",
    [
      [
        "sales",
        "Yesterday’s sales in dollars",
        "Add yesterday’s completed receipts in dollars.",
        "Past sales reflect both the number of people and what they bought.",
      ],
      [
        "receipts",
        "Yesterday’s transaction count",
        "Count distinct receipt IDs from those same sales.",
        "A count helps distinguish many small purchases from fewer large ones.",
      ],
      [
        "open_hours",
        "Hours planned today",
        "Subtract opening time from planned closing time.",
        "Staying open longer can create more opportunities to sell.",
      ],
      [
        "preorders",
        "Orders placed before opening",
        "Count orders already placed when the shop opens.",
        "Advance orders give a clue about demand before the day starts.",
      ],
      ["shelf", "Random shelf number", "Read the shelf number.", "Shelf assignments are random."],
    ],
    "today_sales",
    "Today’s total sales in dollars",
    "busy",
    "Earned at least $1,000 today",
    ({ u, g, b, h, k }) => {
      const receipts = 50 + Math.floor(140 * u()),
        sales = round(receipts * (4 + u() * 7)),
        open_hours = 6 + Math.floor(u() * 8),
        preorders = Math.floor(u() * 30);
      const today_sales = round(
        Math.max(50, 0.65 * sales + 24 * open_hours + 7 * preorders + 50 * b + 70 * h + 35 * k + 110 * g()),
      );
      return {
        sales,
        receipts,
        open_hours,
        preorders,
        shelf: Math.floor(30 * u()),
        today_sales,
        busy: +(today_sales >= 1000),
      };
    },
    [
      "average_order",
      "sales",
      "receipts",
      "dollars per receipt",
      "How much did each order bring in?",
      "Divide sales by receipts to distinguish a higher average purchase from more transactions.",
      "$900 ÷ 100 receipts = $9 per receipt.",
    ],
    [
      "head_start",
      "preorders",
      15,
      "Did we start with many orders?",
      "Try a flag for a high number of preorders instead of assuming each extra order matters equally.",
    ],
  );
  add(
    "racing",
    "Race car qualifying",
    "qualifying run",
    ["Dry", "Damp", "Wet"],
    "a different tire strategy",
    "prior lap times in seconds",
    92,
    "before the qualifying lap",
    [
      [
        "practice_time",
        "Total practice seconds",
        "Sum timed seconds over the completed practice laps.",
        "Total practice time alone mixes pace with the number of laps.",
      ],
      [
        "laps",
        "Practice laps timed",
        "Count the completed laps used for that total.",
        "More laps give a larger sample of pace.",
      ],
      [
        "tire_laps",
        "Laps already on these tires",
        "Count prior laps on this set before qualifying.",
        "Worn tires might change pace.",
      ],
      [
        "fuel",
        "Fuel on board in kg",
        "Read the recorded fuel mass at the start.",
        "Additional weight can affect lap time.",
      ],
      ["garage", "Random garage number", "Read the assigned garage.", "The garage number is random."],
    ],
    "lap_time",
    "Qualifying time in seconds",
    "fast_lap",
    "Finished in under 92 seconds",
    ({ u, g, b, h, k }) => {
      const laps = 3 + Math.floor(12 * u()),
        practice_time = round(laps * (87 + 6 * u() + 1.4 * k)),
        tire_laps = Math.floor(20 * u()),
        fuel = 4 + Math.floor(u() * 16);
      const lap_time = round(practice_time / laps + 0.06 * tire_laps + 0.04 * fuel - 0.65 * b + 0.6 * h + g());
      return {
        practice_time,
        laps,
        tire_laps,
        fuel,
        garage: Math.floor(30 * u()),
        lap_time,
        fast_lap: +(lap_time < 92),
      };
    },
    [
      "pace",
      "practice_time",
      "laps",
      "seconds per lap",
      "What was the average practice pace?",
      "A longer session might simply include more laps. Divide total seconds by completed laps to compare pace.",
      "450 seconds ÷ 5 laps = 90 seconds per lap. A smaller number means a faster lap.",
    ],
    [
      "used_tires",
      "tire_laps",
      10,
      "Have these tires done ten laps?",
      "A flag lets you test whether pace changes after several laps on one set.",
    ],
  );
}
