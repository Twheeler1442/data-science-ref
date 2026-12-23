(() => {
  const F = window.FG;
  const families = F.mapFamilies;
  const models = families.flatMap(([family, , tasks], fi) =>
    tasks.flatMap(([task, , ref, leaves], ti) =>
      leaves.map(([id, name, idea, question, answer, other, why, lab]) =>
        ({ id, name, idea, question, answer, other, why, lab, family, task, ref, fi, ti }))
    )
  );
  F.modelMap = models;
  const done = new Set();
  const open = new Set();
  let query = "", returnTo = "";
  const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[-–]/g," ");
  const route = m => "model-" + m.id;
  const key = m => m.fi + "-" + m.ti;
  const count = (list) => list.filter(m => done.has(m.id)).length;

  function map(view) {
    view.innerHTML = `<div class="wrap mm">
      <div class="mm-head"><a href="#ml">← Machine learning</a><a href="#visual">Visual experiments →</a></div>
      <h1>Machine learning map</h1>
      <p class="mm-lead">Follow a branch from the learning problem to a method. Open a method to work through a prediction or decision. Some methods fit several tasks.</p>
      <div class="mm-tools">
        <input type="search" aria-label="Find a model or task" placeholder="Find a model or task…">
        <button class="btn sm" data-expand>Expand all</button><button class="btn sm" data-reset>Reset map</button>
        <span role="status"></span>
      </div>
      <div class="mm-tree"></div>
      <p class="mm-foot">Checks stay marked until you reload the page. <a href="#choosing-a-model-when-to-use-what">Compare methods by use case →</a></p>
    </div>`;
    const root = view.querySelector(".mm-tree");
    const input = view.querySelector(".mm-tools input");
    const expand = view.querySelector("[data-expand]");
    const keys = [...new Set(models.map(key))];
    input.value = query;

    function draw() {
      const terms = query.trim().split(/\s+/).map(norm);
      const matches = models.filter(m => {
        const label = norm([m.name,m.family,m.task,m.id].join(" "));
        return terms.every(t => label.includes(t));
      });
      view.querySelector(".mm-tools [role=status]").textContent =
        matches.length + " of " + models.length + " methods · " + done.size + " checked";
      const all = keys.every(k => open.has(k));
      expand.textContent = all ? "Collapse all" : "Expand all";
      expand.disabled = !!query.trim();
      if (!matches.length) {
        root.innerHTML = "<p>No matches. Try a shorter name or reset the map.</p>";
        return;
      }
      const branches = families.map(([family, intro, tasks], fi) => {
        const group = matches.filter(m => m.fi === fi);
        if (!group.length) return "";
        const children = tasks.map(([task, info, ref], ti) => {
          const rows = group.filter(m => m.ti === ti);
          if (!rows.length) return "";
          const k = key(rows[0]);
          const links = rows.map(m =>
            `<a class="mm-leaf" href="#${route(m)}">${done.has(m.id) ? "✓ " : ""}${F.esc(m.name)}<span aria-hidden="true">↗</span></a>`
          ).join("");
          return `<details class="mm-task" data-key="${k}" ${query.trim() || open.has(k) ? "open" : ""}>
            <summary>${F.esc(task)} <small>${count(rows)}/${rows.length}</small></summary>
            <div><p>${F.esc(info)}</p><div class="mm-leaves">${links}</div>
            <a class="mm-ref" href="#${ref}">Read the reference →</a></div></details>`;
        }).join("");
        return `<section class="mm-branch mm-c${fi}">
          <div class="mm-family"><button data-family="${fi}" aria-expanded="${!!query.trim() || group.every(m => open.has(key(m)))}">${F.esc(family)}<span aria-hidden="true"></span></button>
          <p>${F.esc(intro)}</p></div><div class="mm-tasks">${children}</div></section>`;
      }).join("");
      root.innerHTML = `<div class="mm-origin"><a href="#machine-learning-in-one-page">Machine learning <span>Start here ↗</span></a></div>
        <div class="mm-branches">${branches}</div>`;
      for (const branch of root.querySelectorAll(".mm-branch")) {
        const button = branch.querySelector("button");
        const tasks = [...branch.querySelectorAll("details")];
        const sync = () => {
          button.setAttribute("aria-expanded", String(tasks.every(d => d.open)));
          if (!query.trim()) {
            for (const d of tasks) d.open ? open.add(d.dataset.key) : open.delete(d.dataset.key);
            expand.textContent = keys.every(k => open.has(k)) ? "Collapse all" : "Expand all";
          }
        };
        button.onclick = () => {
          const state = !tasks.every(d => d.open);
          for (const d of tasks) d.open = state;
          sync();
        };
        for (const d of tasks) d.ontoggle = () => { if (d.isConnected) sync(); };
      }
    }
    input.oninput = () => { query = input.value; draw(); };
    expand.onclick = () => {
      if (keys.every(k => open.has(k))) open.clear();
      else keys.forEach(k => open.add(k));
      draw();
    };
    view.querySelector("[data-reset]").onclick = () => { open.clear(); input.value = query = ""; draw(); input.focus(); };
    draw();
    if (returnTo) {
      const link = root.querySelector('a[href="#model-' + returnTo + '"]');
      returnTo = "";
      if (link) requestAnimationFrame(() => {
        if (link.isConnected) { link.focus({preventScroll:true}); link.scrollIntoView({block:"center"}); }
      });
    }
  }

  function lesson(view,m) {
    returnTo = m.id;
    open.add(key(m));
    if (!query.trim().split(/\s+/).every(t => norm([m.name,m.family,m.task,m.id].join(" ")).includes(norm(t)))) query = "";
    const siblings = models.filter(x => key(x) === key(m));
    const next = siblings[(siblings.indexOf(m)+1) % siblings.length];
    const answers = [m.answer,m.other];
    if (Math.random() < 0.5) answers.reverse();
    view.innerHTML = `<article class="wrap mm mm-detail mm-c${m.fi}">
      <div class="mm-head"><a href="#model-map">← Model map</a><a href="#${m.ref}">Reference →</a></div>
      <nav class="mm-path" aria-label="Model family"><a href="#model-map" data-filter="${F.esc(m.family)}">${F.esc(m.family)}</a> / <a href="#model-map" data-filter="${F.esc(m.task)}">${F.esc(m.task)}</a></nav>
      <h1>${F.esc(m.name)}</h1><p class="mm-lead">${F.esc(m.idea)}</p>
      <section class="mm-example"><h2>Try an example</h2><p>${F.esc(m.question)}</p>
        <div class="mm-options">${answers.map(a => `<button>${F.esc(a)}</button>`).join("")}</div>
        <p role="status"></p><details><summary>Show the reasoning</summary><p>${F.esc(m.why)}</p></details>
      </section>
      <div class="mm-head">${m.lab ? `<a class="btn pri" href="#${m.lab}">Practice this concept →</a>` : '<a href="#model-map">Back to this branch</a>'}
      <a href="#${route(next)}">Compare with ${F.esc(next.name)} →</a></div>
    </article>`;
    for (const a of view.querySelectorAll("[data-filter]")) a.onclick = () => { query = a.dataset.filter; returnTo = ""; };
    const status = view.querySelector(".mm-example [role=status]");
    for (const b of view.querySelectorAll(".mm-options button")) b.onclick = () => {
      const ok = b.textContent === m.answer;
      b.dataset.result = ok ? "yes" : "no";
      status.textContent = ok ? "Correct. " + m.why : "Try again, or open the reasoning below.";
      if (ok) {
        done.add(m.id);
        view.querySelector(".mm-example details").hidden = true;
        view.querySelectorAll(".mm-options button").forEach(x => x.disabled = true);
      }
    };
  }
  F.routes["model-map"] = map;
  models.forEach(m => { F.routes[route(m)] = view => lesson(view,m); });
})();
