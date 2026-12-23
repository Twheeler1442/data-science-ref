(() => {
  const F=window.FG, M=F.visualMath;
  const colors=["var(--plot0)","var(--plot1)","var(--plot2)","var(--plot4)"];
  const fmt=(x,d=2)=>Number(x.toFixed(d)).toString();
  const pct=x=>fmt(100*x,1)+"%";
  const line=(x,y,a,b,i,extra="")=>`<line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="${colors[i]||"var(--line)"}" stroke-width="${i==null?1:2}" ${extra}/>`;
  const dot=(x,y,i=0,r=5)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${colors[i]}" stroke="var(--bg)" stroke-width="1.5"/>`;
  const label=(x,y,t,i,anchor="middle")=>`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${colors[i]||"var(--muted)"}">${t}</text>`;
  const range=n=>Array.from({length:n},(_,i)=>i);
  const grid=range(5).map(i=>line(40,26+i*48,456,26+i*48)).join("");
  const routes=[[1,18],[2,25],[3,22],[4,32],[5,36],[6,34],[7,43],[8,48]];
  const cases=[[8,0],[14,0],[23,1],[28,0],[32,0],[42,1],[47,0],[55,0],[61,1],[70,1],[79,0],[87,1],[96,1]];
  const points=[5,6,7,8,22,24,26,28,65,66,68,69];
  const cloud=[[4,2],[3,3],[2,.5],[1,1.8],[.6,-.8],[3.6,1.2]].flatMap(([x,y])=>[[x,y],[-x,-y]]);
  const topics=[
    {
      id:"influence", title:"Regression & outliers", level:"Beginner", lesson:"least-squares", lab:"ridge",
      lead:"Can one unusual delivery change the estimate for every driver?",
      try:"Move the ninth route from 5 stops to 11. Keep its time high and watch the prediction for a short route.",
      controls:[["Stops on route 9",1,11,1,10],["Minutes on route 9",5,85,1,79]],
      draw([n,y]){
        const rows=[...routes,[n,y]], base=M.fit(routes), fit=M.fit(rows);
        const X=x=>40+x*36, Y=y=>218-2.2*y;
        const model=(m,i,style)=>line(X(0),Y(m.predict(0)),X(11),Y(m.predict(11)),i,style);
        const chart=grid+label(40,17,"Minutes",null,"start")+label(432,252,"Stops")+
          [0,2,4,6,8,10].map(x=>label(X(x),237,x)).join("")+
          [0,20,40,60,80].map(y=>label(22,Y(y)+5,y)).join("")+
          model(base,2,'stroke-dasharray="6 5"')+model(fit,0)+
          rows.map(([a,b],i)=>line(X(a),Y(b),X(a),Y(fit.predict(a)),1)+dot(X(a),Y(b),i===8?1:0,i===8?8:5)).join("");
        return [chart,"Dashed line · first 8 routes   /   Solid line · all 9",[
          ["Minutes at 3 stops",fmt(fit.predict(3))],["Min per stop",fmt(fit.slope)],["MSE (min²)",fmt(fit.mse)]],
          `The original estimate at three stops was ${fmt(base.predict(3))} minutes. Route 9 changes it by ${fmt(fit.predict(3)-base.predict(3))} minutes. The orange gaps measure errors in time.`,
          `Prediction = intercept + slope × stops. The slope divides the sum of centered cross-products by the sum of squared deviations in stops. The intercept makes the line pass through the two means.<br>Route 9 → ${fmt(fit.intercept)} + (${fmt(fit.slope)} × ${n}) ≈ ${fmt(fit.predict(n))} min. Its squared error contributes ${fmt((y-fit.predict(n))**2/9)} min² to the mean. Check whether an extreme trip was recorded correctly before excluding it.`];
      },
      quiz:["Which route has more leverage on the slope?","One near the mean stop count","One far from the mean stop count",1,"Leverage depends on the input position. A high-leverage point on the original line can still leave the fit unchanged."]
    },
    {
      id:"optimizers",title:"Optimizer race",level:"Intermediate",lesson:"gradient-descent",lab:"gradient-descent",
      lead:"How do gradient descent, momentum and Adam approach the same minimum?",
      try:"Set the learning rate to 2 and step forward. Track the blue weight as it crosses zero.",
      controls:[["Learning rate",.05,2,.05,.45],["Training step",0,40,1,10]], step:1,
      draw([rate,t]){
        const history=M.race(rate,t), last=history[t], X=i=>40+i*10.4,Y=w=>122-w*21;
        const chart=grid+line(40,122,456,122,0,'stroke-dasharray="3 5"')+label(38,17,"Weight",null,"start")+
          [-4,-2,0,2,4].map(w=>label(22,Y(w)+5,w)).join("")+
          [0,10,20,30,40].map(i=>label(X(i),240,i)).join("")+label(245,257,"Update")+
          last.map((w,j)=>`<polyline points="${history.map((row,i)=>X(i)+","+Y(row[j])).join(" ")}" fill="none" stroke="${colors[j]}" stroke-width="2.5" stroke-dasharray="${["none","7 3","2 3"][j]}"/>`+dot(X(t),Y(w),j)).join("");
        return [chart,"Solid · GD     /     Long dash · Momentum     /     Dots · Adam",
          ["GD","Momentum","Adam"].map((name,i)=>[name+" loss",fmt(last[i]**2/2,5)]),
          `The target weight is zero. After ${t} updates, the weights are ${last.map(w=>fmt(w,4)).join(", ")} in legend order. Equal learning rates give different step sizes. A displayed zero may reflect rounding.`,
          `Loss L = w²/2 has gradient w. From the current weight, plain descent takes w ← w − ηw = ${fmt(last[0],4)} × ${fmt(1-rate)} ≈ ${fmt(last[0]*(1-rate),4)}. At η = 2 the sign flips with no loss reduction.<br>Momentum accumulates v ← 0.8v + w, then subtracts ηv. Adam uses moving averages of w and w² with decay 0.9 and 0.999. It corrects their initial bias and divides the first by the square root of the second plus 10⁻⁸ before scaling by η. This single bowl cannot rank optimizers for every task.`];
      },
      quiz:["What does plain descent do at a rate of 1 here?","Reaches zero in one update","Oscillates forever",0,"Subtracting the entire gradient cancels this particular weight. A different curvature changes the ideal step."]
    },
    {
      id:"cost",title:"The cost of a cutoff",level:"Beginner",lesson:"thresholds",lab:"threshold",
      lead:"Which churn scores justify a call when missing a cancellation costs more than a false alarm?",
      try:"Raise the cost of a miss. Find a threshold that minimizes the bill on these 13 past accounts.",
      controls:[["Call at or above (%)",0,100,1,50],["Missed cancellation ($)",0,200,5,75],["False alarm ($)",0,100,5,20]],
      draw([t,m,a]){
        const X=x=>42+x*4, result=M.costs(cases,t,m,a);
        const bills=range(101).map(i=>M.costs(cases,i,m,a).total), best=Math.min(...bills);
        const chart=label(42,28,"Cancelled",1,"start")+label(42,132,"Stayed",0,"start")+
          line(42,72,442,72)+line(42,168,442,168)+
          cases.map(([s,y])=>dot(X(s),y?72:168,y,8)+label(X(s),y?99:195,s)).join("")+
          line(X(t),35,X(t),208,2)+label(X(t),226,t+"%",2)+label(242,252,"Lower score   ←   Call to the right   →   Higher score");
        return [chart,"Above · cancellations   /   Below · retained accounts",[
          ["Misses",result.fn],["False alarms",result.fp],["Total cost","$"+result.total]],
          `At ${t}%, call ${cases.filter(([s])=>s>=t).length} accounts. The lowest cost across integer thresholds is $${best}, reached at ${bills.indexOf(best)}% among possible ties.`,
          `Count cancelled accounts left of the line and retained accounts on or right of it. Cost = ${result.fn} × $${m} + ${result.fp} × $${a} = $${result.total}. Correct decisions cost zero in this example. Select a threshold on validation data and check it once on fresh cases. These scores alone cannot tell you whether calling prevents cancellation.`];
      },
      quiz:["Lowering the cutoff can increase which count?","Missed cancellations","False alarms",1,"More accounts qualify. Some new calls can go to customers who would have stayed."]
    },
    {
      id:"seeds",title:"K-means starting points",level:"Intermediate",lesson:"kmeans",lab:"segments",
      lead:"Can the same twelve observations settle into different clusters?",
      try:"Compare both starting layouts at round 5. See which one spends two centers on the far right.",
      controls:[["Starting centers",["5 · 22 · 65","5 · 65 · 69"],0],["Update round",0,5,1,0]], step:1,
      draw([seed,t]){
        const initial=seed?[5,65,69]:[5,22,65];
        const {centers,labels,error}=M.cluster(points,initial,t);
        const X=x=>32+x*6;
        const chart=label(32,23,"Centers",null,"start")+line(32,198,452,198)+
          points.map((x,i)=>line(X(x),176-i%4*16,X(centers[labels[i]]),67,labels[i])+dot(X(x),176-i%4*16,labels[i],6)).join("")+
          centers.map((c,j)=>dot(X(c),67,j,9)+label(X(c),j===1?46:96,"ABC"[j],j)).join("")+
          range(8).map(i=>label(X(i*10),222,i*10)).join("")+label(242,249,"Order value ($)");
        const group=points.filter((_,i)=>labels[i]===0);
        return [chart,"Each line joins an order to its nearest center. Only horizontal distance counts.",
          [["Centers",centers.map(x=>fmt(x,1)).join(" / ")],["Squared error",fmt(error)]],
          `Cluster A contains ${group.length} orders. Its next center is $${fmt(group.reduce((a,b)=>a+b)/group.length)}. Compare the error with the other start at this same round.`,
          `Assign each value to the nearest center, breaking ties toward A then B. Replace each center with its group mean, then assign again. For A, (${group.join(" + ")}) ÷ ${group.length} is the next mean.<br>Sum the squared distances across all groups. The first order contributes (5 − ${fmt(centers[0])})² ≈ ${fmt((5-centers[0])**2)}. Multiple starts help find lower error because updates can stop at a local minimum.`];
      },
      quiz:["If no center moves, have we found the global minimum?","Yes, convergence proves it","No, try more initializations",1,"Each update can be locally optimal while a different partition has lower total error."]
    },
    {
      id:"projection",title:"PCA reconstruction",level:"Intermediate",lesson:"ml-pca",lab:"segments",
      lead:"How much of a two-dimensional pattern survives when you keep just one number per row?",
      try:"Rotate the axis until the orange reconstruction errors shrink. Compare your angle with the optimal direction.",
      controls:[["Axis angle (°)",-90,90,1,0]],
      draw([angle]){
        const r=M.project(cloud,angle), X=x=>240+24*x,Y=y=>130-24*y;
        const t=angle*Math.PI/180, dx=118*Math.cos(t),dy=118*Math.sin(t);
        const chart=line(100,130,380,130)+line(240,8,240,252)+line(240-dx,130+dy,240+dx,130-dy,2)+
          label(398,135,"x")+label(258,19,"y")+
          cloud.map(([x,y],i)=>{
            const [a,b]=r.projected[i];
            return line(X(x),Y(y),X(a),Y(b),1)+dot(X(x),Y(y),0,6)+dot(X(a),Y(b),2,4);
          }).join("");
        return [chart,"Blue · original   /   Violet · reconstructed   /   Orange · error",
          [["Variance kept",pct(r.fraction)],["Squared loss",fmt(r.lost)],["Best angle",fmt(r.best,1)+"°"]],
          `Row 1 starts at (4, 2). Store one score, ${fmt(r.dots[0])}, then recover (${r.projected[0].map(x=>fmt(x)).join(", ")}). You lose the perpendicular part of the original point.`,
          `The points already have mean zero. Take the unit direction u = (cos θ, sin θ). Row 1 scores 4 × ${fmt(Math.cos(t),3)} + 2 × ${fmt(Math.sin(t),3)} ≈ ${fmt(r.dots[0])}. Multiply the score by u to reconstruct the row.<br>Divide the sum of squared scores by the sum of squared distances from the origin. The direction maximizing this ratio is the leading eigenvector of the covariance matrix. Rescaling one column can rotate that direction.`];
      },
      quiz:["Does keeping 95% of variance guarantee good predictions?","No, a small direction may carry the signal","Yes, almost all information survives",0,"PCA sees the inputs alone. It can discard a low-variance feature that predicts your target."]
    },
    {
      id:"attention",title:"Inside self-attention",level:"Advanced",lesson:"ml-transformers",lab:"neuron-step",
      lead:"When a model reads “river bank”, how could the surrounding words change the representation of “bank”?",
      try:"Switch the query from river to money context. Raise the temperature and compare how concentrated the weights are.",
      controls:[["Query context",["River [2, 0]","Money [0, 2]","Neutral [1, 1]"],0],["Temperature",.2,3,.1,1]],
      draw([context,temp]){
        const q=[[2,0],[0,2],[1,1]][context], keys=[[2,0],[1,1],[0,2]], values=[-1,0,1];
        const {scores,weights,output}=M.attention(q,keys,values,temp);
        const chart=label(30,28,"Token",null,"start")+label(140,28,"Key")+label(280,28,"Attention weight")+label(440,28,"Value")+
          weights.map((w,i)=>{
            const y=77+i*65;
            return label(30,y,["river","bank","money"][i],i,"start")+label(140,y,"["+keys[i]+"]")+
              `<rect x="189" y="${y-14}" width="150" height="16" rx="4" fill="var(--surface2)"/><rect x="189" y="${y-14}" width="${150*w}" height="16" rx="4" fill="${colors[i]}"/>`+label(373,y,pct(w),i)+label(440,y,values[i]);
          }).join("");
        return [chart,"One illustrative head with hand-picked vectors and scalar values.",
          [["River score",fmt(scores[0])],["Bank weight",pct(weights[1])],["Output",fmt(output,3)]],
          `The query [${q}] compares with each key. The output mixes the values from −1 (river) to +1 (money). The bank token contributes zero directly but still takes a share of the weight.`,
          `Scaled dot product for river = (${q[0]} × 2 + ${q[1]} × 0) ÷ (√2 × ${temp}) ≈ ${fmt(scores[0])}. Softmax exponentiates each score and divides by the sum of all three exponentials. Subtracting the same maximum before exponentiation keeps the calculation stable.<br>Output ≈ −1 × ${fmt(weights[0],3)} + 0 × ${fmt(weights[1],3)} + 1 × ${fmt(weights[2],3)} ≈ ${fmt(output,3)}. A transformer learns projections for queries, keys and values. Temperature here is an extra teaching control.`];
      },
      quiz:["What happens when all three scores match?","Bank gets the full weight","Each token gets one third",1,"Equal scores have equal exponentials. Dividing by their sum gives three equal shares."]
    }
  ];

  function plot(chart,title){
    return `<svg viewBox="0 0 480 264" role="img" aria-label="${title}">${chart}</svg>`;
  }
  const defaults=topic=>topic.controls.map(c=>c.at(-1));
  function directory(view){
    view.innerHTML=`<div class="wrap vx"><a href="#labs">← All labs</a> · <a href="#model-map">Explore the model map →</a>
      <h1>Visual ML</h1><p class="vx-lead">Change a model, follow the numbers and test your intuition. Each experiment starts with a small dataset you can check by hand.</p>
      <div class="vx-tools"><input type="search" aria-label="Search visual experiments" placeholder="Search topics or methods…">
      <select aria-label="Difficulty"><option>All levels</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></div>
      <div class="vx-list"></div></div>`;
    const search=view.querySelector("input"), level=view.querySelector("select");
    function filter(){
      const matches=topics.filter(item=>(!level.selectedIndex||level.value===item.level)&&
        search.value.trim().toLowerCase().split(/\s+/).every(term=>item.text.toLowerCase().includes(term)));
      view.querySelector(".vx-list").innerHTML=matches.map(item=>
        `<a class="vx-card" href="#visual-${item.id}"><h2>${item.title}</h2><div class="vx-plot" aria-hidden="true">${plot(item.draw(defaults(item))[0],item.title)}</div>
        <p>${item.lead}</p><footer><small>${item.level}</small><span>Open experiment →</span></footer></a>`).join("")||"<p>No matches. Clear the search or select All levels.</p>";
    }
    search.oninput=level.onchange=filter;
    filter();
  }

  function show(view,item,index){
    const state=defaults(item), next=topics[index+1];
    const [question,a,b,answer,why]=item.quiz;
    view.innerHTML=`<article class="wrap vx">
      <div class="vx-top"><a href="#visual">← All visual experiments</a><small>${item.level} · ${index+1} / ${topics.length}</small></div>
      <h1>${item.title}</h1><p class="vx-lead">${item.lead}</p>
      <div class="vx-stage"><div class="vx-figure"><div class="vx-plot"></div><div class="vx-stats"></div></div>
      <section class="vx-knobs"><h2>Try it</h2><p>${item.try}</p>
      ${item.controls.map(([name,min,max,step,value],i)=>`<label>${name}${Array.isArray(min)?
        `<select>${min.map((option,j)=>`<option value="${j}">${option}</option>`).join("")}</select>`:
        `<output></output><input type="range" min="${min}" max="${max}" step="${step}" value="${value}">`}</label>`).join("")}
      <div class="row">${item.step!=null?'<button class="btn pri sm vx-step">Step +1</button>':""}<button class="btn sm vx-reset">Reset</button></div></section></div>
      <div class="vx-notes"><section><h2>Read the result</h2><p class="vx-read"></p><details open><summary>Follow the math</summary><p class="vx-math"></p></details></section>
      <section class="vx-check"><small>Quick check</small><h2>${question}</h2>
      <button>${a}</button><button>${b}</button><p role="status"></p></section></div>
      <div class="vx-top"><a href="#lesson-${item.lesson}">Related lesson</a><a href="#lab-${item.lab}">Practice lab</a>
      <a href="${next?"#visual-"+next.id:"#visual"}">${next?"Next · "+next.title:"All experiments"} →</a></div></article>`;
    const el=s=>view.querySelector(s);
    const inputs=[...view.querySelectorAll(".vx-knobs input,.vx-knobs select")];
    function update(){
      inputs.forEach((input,i)=>{
        input.value=state[i];
        if(input.type==="range") input.previousElementSibling.value=state[i];
      });
      if(item.step!=null) el(".vx-step").disabled=state[item.step]>=item.controls[item.step][2];
      const [chart,key,stats,read,math]=item.draw(state);
      el(".vx-plot").innerHTML=plot(chart,item.title+". "+read)+"<div>"+key+"</div>";
      el(".vx-stats").innerHTML=stats.map(([name,value])=>`<div>${name}<strong>${value}</strong></div>`).join("");
      el(".vx-read").textContent=read;
      el(".vx-math").innerHTML=math;
    }
    inputs.forEach((input,i)=>input.oninput=()=>{state[i]=Number(input.value); update();});
    if(item.step!=null) el(".vx-step").onclick=()=>{state[item.step]++; update();};
    el(".vx-reset").onclick=()=>{
      state.splice(0,state.length,...defaults(item));
      el('[role="status"]').textContent="";
      view.querySelectorAll(".vx-check button").forEach(btn=>btn.removeAttribute("data-result"));
      update();
    };
    view.querySelectorAll(".vx-check button").forEach((btn,i)=>btn.onclick=()=>{
      const ok=i===answer;
      btn.dataset.result=ok?"yes":"no";
      el('[role="status"]').textContent=(ok?"Correct. ":"Try again. ")+why;
    });
    update();
  }
  F.routes.visual=directory;
  topics.forEach((item,i)=>{
    item.text=[item.title,item.lead,item.try,item.lesson,...item.controls.map(c=>c[0])].join(" ");
    F.routes["visual-"+item.id]=view=>show(view,item,i);
  });
  F.visuals=topics;
})();
