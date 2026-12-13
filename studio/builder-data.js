{
  const F=window.FG,L=F.studio,P=L.pipeline,{esc,tableMini:table}=F,{fmt:f,pct,mean}=L;
  const {pick,button,box,math,note,rows,count,raw,cols}=P.ui;
  const notes=p=>p.notes.length?`<div class="ds-caution">${p.notes.map(x=>`<p>${esc(x)}</p>`).join("")}</div>`:"";
  function textField(label,key,value,placeholder){
    return `<label class="ds-field"><span>${esc(label)}</span><input type="text" maxlength="90" data-text="${key}" value="${esc(value)}" placeholder="${esc(placeholder)}"></label>`;
  }
  function lesson(b){
    const {src:{d,names},target}=b,name=esc(names[target]);
    if(!d)return `Write a question in this form. <b>For each ${esc(b.unit)||"unit"}, using only information available ${esc(b.when)||"at the cutoff"}, predict ${name}.</b> Verify that the proposed target is the answer you learn later.`;
    if(d.lessons)return `${esc(L.prompts[d.key][names[target]===d.label?0:1])} Make the prediction ${esc(d.when)}. Use one row per ${esc(d.unit)}. You can already measure ${esc(d.features[0])} at that time.`;
    const event=target===names.indexOf(d.label);
    return {
      fiber:`At the start of the quarter, can we predict ${event?"which accounts will leave within 90 days":"each account’s next-quarter revenue"}? A support ticket from last week is available. A cancellation recorded next month would give away the answer.`,
      hockey:`Before puck drop, can we predict ${event?"a win":"how many goals the team will score"}? Recent shot volume is available. Shots from this game arrive too late.`,
      retail:`Before checkout, can we predict ${event?"whether a shopper will place an order":"the shopper’s spend over the next 30 days"}? The cart is visible. Future orders are off limits.`,
      homes:`At listing time, can we predict ${event?"whether a home will sell within 30 days":"the eventual sale price"}? We know the size and location. We do not know the closing price.`,
    }[d.key];
  }
  P.pages[0]=(b,p)=>{
    const {src:{names,rows:data,d},target,kind,labels}=b;
    const output=kind==="regression"?"one estimated number":labels.length===2?"one event probability":`${labels.length} class probabilities`;
    const choices=cols(names).filter(([i,k])=>!d||[d.label,d.amount].includes(k));
    const source=pick("Start with data","source",[...!d?[["csv","Your local CSV"]]:[],...Object.entries(L.datasets).map(([k,v])=>[k,v.name])],d?.key??"csv");
    const task=pick("Answer column · y","target",choices,target)+pick("What should it predict?","kind",[["classification","A category or event"],["regression","A numeric amount"]],kind);
    const seedOptions=[...new Set([b.seed,42,7,106,2026])].sort((a,b)=>a-b);
    const split=pick("How are rows related?","mode",[["shuffle","Independent · shuffle"],["group","Repeated units · group"],["time","Ordered by date · future"]],b.mode);
    const view=p?.train.slice(0,3)??data.slice(0,3).map((_,i)=>i);
    const inputs=d?`<div><small>One row</small><b>${esc(d.unit)}</b></div><div><small>Prediction moment</small><b>${esc(b.when)}</b></div>`:textField("One row represents…","unit",b.unit,"one account")+textField("Predict when?","when",b.when,"before renewal");
    const details=p?`<div class="ds-meters">${count("Fit inputs and weights",p.train.length+" train")}${count("Compare choices",p.valid.length+" validation")}${count("Final evaluation",p.test.length+" test")}</div>
      <p class="ds-sub">About 64% / 16% / 20% of ${b.mode==="shuffle"?"labeled rows":b.mode==="time"?"distinct dates":"distinct groups"}. ${data.length-p.all.length} rows without an answer excluded. ${p.train.length<30?"Small sample. Use the results to learn the calculation only.":""}</p>`:`<p class="msg bad">${esc(b.error)}</p>`;
    return `<p class="ds-lead">Choose a practice table, open a CSV file, or paste cells from a spreadsheet. Each row is one example. Put the name of each variable at the top of its column.</p>
      <div class="ds-source ds-row">${source}<label class="btn sm pri ds-file">Open CSV<input type="file" id="ds-file" accept=".csv,text/csv"></label>
      <span>${data.length} records · ${names.length} columns · stays in this tab</span></div>
      <details class="ds-paste"><summary>Type or paste rows from Excel, Sheets or CSV</summary><p>Copy the column names and at least four rows with answers. Paste here or try the example. Each line is one row. Separate columns with tabs or commas.</p><p>In the example, <b>60,100,3,1</b> means a $60 bill, 100 Mbps, 3 support tickets and a cancellation (1). The last column, <b>churn</b>, is the answer. Change any number and select <b>Use pasted rows</b>.</p><p> Blanks, N/A, NaN and NULL count as missing. Use plain numbers and dates like 2026-01-31. Up to 1 MB, 3,000 records and 60 columns. Use a de-identified sample. Imported rows clear on reload.</p><textarea id="ds-paste" rows="5" aria-label="Paste CSV" placeholder="hours,practice,passed&#10;2,3,no&#10;6,5,yes&#10;1,2,no&#10;5,6,yes"></textarea><div class="ds-row">${button("sampleRows","Fill with example rows")}${button("paste","Use pasted rows","pri")}</div></details>
      <div class="ds-grid">
      ${box("Define one example",`<div class="ds-form">${inputs}${task}
      ${kind==="classification"&&labels.length===2?pick("Which label means yes (1)?","yes",labels.map(x=>[x,x]),b.yes):""}</div>
      <p>${d?esc(d.fields[names[target]])+".":"Choose the column you would hide from the model when asking it to predict."} Changing the target restarts input selection.</p>${button("step:1","Choose input variables →","pri")}`)}
      ${box("Separate the answer from the clues",`<p>${lesson(b)}</p>
      <div class="ds-pair"><b>X</b><div><strong>Inputs or features</strong><p>Numbers the model reads at prediction time. A column can supply one number or several.</p></div></div>
      <div class="ds-pair"><b>y</b><div><strong>${esc(names[target])} · target</strong><p>The known answer used for learning. At prediction time the model returns ${esc(output)}.</p></div></div>`,"ds-tint")}</div>
      <details class="ds-box"><summary>How do I make a target if I only have raw events?</summary>
        <p>For a churn model, make a row for every active account on April 1. Set the cutoff to midnight. Use earlier records to build X. To create the training label y, look ahead 90 days and mark 1 if the account cancels in that window. Mark 0 only if you observed the entire window without a cancellation. Leave incomplete outcomes blank.</p>
        <p>To predict an amount, sum the account’s revenue over that same future window. Store the amount as the target and choose a numeric prediction. Both the future amount and any future cancellation date stay out of X.</p>
        <p>For your own file, prepare that answer column before import. Choose a category for a yes/no event or an unordered label, even if the labels are stored as numbers. Choose a numeric amount when the size of an error matters.</p>
      </details>
      ${box("Read the raw records",`<p>Each row is an example. Each column is a measurement or label. Cover the answer column. Which cells could you fill in before the outcome?</p>
        ${table(["Row",...names.map((n,j)=>j===target?"y · "+n:n)],view.map(i=>[i+1,...data[i]]))}`)}
      ${box("Set aside data before learning",`<div class="ds-form">${split}${pick("Split and training seed","seed",seedOptions,b.seed)}${b.mode!=="shuffle"?pick(b.mode==="group"?"Group ID":"Date (YYYY-MM-DD)","splitKey",cols(names).filter(([i])=>i!==target),b.splitKey):""}</div>
      <p>The seed lets you repeat a run. Changing it keeps the raw table, restarts training and reshuffles random splits. Date order stays fixed.</p><p>${b.mode==="shuffle"?"Use this for independent examples. The seed fixes the split. When necessary we swap rows to represent each class in training.":b.mode==="time"?"Earlier dates train the model. Newer dates check it. Equal dates stay together. Verify that training labels would be known by the validation date.":"All records for one ID stay together. Otherwise a customer appearing twice could leak information across sets."}</p>${details}`)}`;
  };
  const roleLabels={skip:"Leave out",number:"Known · use number",category:"Known · use category",source:"Known · formula only",id:"Identifier",later:"Recorded too late"};
  function reason(b,j,pr){
    const {d,names}=b.src,k=names[j];
    if(j===b.target)return "This is the answer. Feeding it in would let the model copy the result.";
    if(d&&[d.amount,d.label].includes(k))return "The other outcome is measured later. Even a perfect historical association would be unusable at prediction time.";
    if(b.mode==="group"&&j===b.splitKey)return "This key keeps the same unit together in one split. Leave it out so the model cannot memorize group names.";
    if(pr.copy)return "This column exactly copies the target in training. Investigate leakage. It is excluded here.";
    if(pr.id||k==="id")return "A key identifies a record. Use it for joins or grouping. A model can memorize IDs.";
    if(!pr.obs.length)return "No known training values. You cannot learn a typical value from this sample.";
    if(pr.unique===1)return "Only one observed value. It cannot distinguish rows. Missingness might still carry information.";
    if(d){
      if(k==="segment")return "Recorded before assignment. Use one indicator per segment to avoid inventing an order between groups.";
      if(k===d.features[4])return "Random noise by design. Include it as a control to see whether an apparent gain holds up.";
      if(d.reasons?.[k])return d.reasons[k];
      if(L.inputReasons[k])return L.inputReasons[k];
    }
    if(pr.late)return "The name suggests later information. Verify its timestamp and how it was recorded.";
    if(pr.type==="date")return "Mark this date for a formula and calculate days since an earlier event.";
    if(pr.type==="category"&&pr.unique>20)return "More than 20 categories. Consider grouping or a prior count.";
    if(pr.type==="number"&&pr.unique===2)return "Two values. Is this a flag or an arbitrary code? The distance between codes may be meaningless.";
    if(pr.type==="number")return "Explain why a larger value might change the answer. If a difference of one has no meaning, this may be a code or ID.";
    return "Check when these labels were assigned. Represent unordered groups with separate yes/no columns.";
  }
  function evidence(b,p,j){
    const pr=p.profiles[j];
    if(pr.blocked||pr.unique<2||pr.id)return "";
    const ids=p.train.filter(i=>b.src.rows[i][j]!==null);
    const vals=ids.map(i=>b.src.rows[i][j]);
    if(pr.type==="number"&&p.output!=="softmax"){
      const y=ids.map(i=>p.actual[i]),corr=L.correlation(vals.map(Number),y)?.r;
      return Number.isFinite(corr)?`Training correlation with ${p.output==="linear"?"y":"the event"} · ${f(corr,3)}. ${Math.abs(corr)>.95?"Check for a disguised answer.":""}`:"";
    }
    if(pr.type==="category"&&pr.unique<=10){
      const group=vals[0],ys=ids.filter((_,i)=>vals[i]===group).map(i=>p.actual[i]);
      return `Within ${group} (n = ${ys.length}) · ${p.output==="linear"?"mean y "+f(mean(ys)):`${p.labels.at(-1)} share ${pct(mean(ys.map(v=>+(v===p.labels.length-1))))}`}.`;
    }
    return "";
  }
  // A hypothesis gives a reason to look for an input before looking at y.
  const ideas={
    fiber:["Cost pressure","Monthly bill and contracted speed on the account snapshot","bill ÷ speed","A higher price per Mbps might make a rival plan attractive. A final invoice would arrive too late."],
    retail:["Engagement","Visits and minutes observed before the checkout decision","minutes ÷ sessions","A shopper who stays longer per visit might be comparing products. End the last visit at the cutoff."],
    hockey:["Recovery","Dates of the last completed game and the scheduled game","1 if rest = 2, else 0","The simulation rewards two days of rest. A single slope cannot make two days better than both one and three."],
    homes:["Layout","Floor area and bedroom count on the original listing","sqft ÷ beds","Two homes of equal area may have very different layouts. Exclude later renovations."],
    csv:["Recent activity","Events with a timestamp and a customer key","count events in [cutoff − 30 days, cutoff)","A recent burst of activity might predict renewal. Use a left join so people with no activity remain in the data."]
  };
  function plan(b){
    const first=b.src.d?.lessons?.[0];
    const [idea,source,calc,why]=first?[first.title,first.source,first.keys.join(" ÷ "),first.why]:ideas[b.src.d?.key??"csv"];
    return box("How do I find a useful input?",`<p>Work backward from <b>${esc(b.src.names[b.target])}</b>. Name something that might help predict it. Find a measurement you could have recorded in time, then specify its units and time window.</p>
      ${note(idea,`<b>Look for</b> · ${source}.<br><b>Calculate</b> · ${calc}.<br>${why}`)}
      <details class="ds-solution"><summary>What if the field I need is missing?</summary>
      <p>Suppose you have one account per row and a separate log of support tickets. You suspect that unresolved problems precede churn. Define a measurement before opening the outcome column.</p>
      ${table(["Decision","Worked example"],[
        ["When to predict","At the start of April 1. Predict who leaves over the following 90 days."],
        ["Where to look","Match by account ID. Use ticket creation times and IDs. A later resolution date can leak the answer."],
        ["How to calculate","In the previous 30 days, count distinct tickets opened from March 2 through March 31 inclusive. Two March tickets plus one on April 2 give a count of 2."],
        ["How to join","Group by account and cutoff first. Left join one total back to each account. Check that the row count has not changed."],
        ["How to handle a gap","Use zero when the log is complete and there were no tickets. Use missing if the log was unavailable."],
        ["How to test","Compare validation loss with and without this count. Also try a binary flag for at least two tickets. Avoid picking the time window on test rows."]
      ])}
      <p>If you have only the outcomes and an ID, look for a source recorded earlier. A formula cannot recover measurements that were never collected.</p></details>`);
  }
  P.pages[1]=(b,p)=>{
    const {src:{d,names}}=b;
    const cards=names.map((k,j)=>{
      const pr=p.profiles[j],sample=[...new Set(pr.obs)].slice(0,3).map(v=>v.length>32?v.slice(0,32)+"…":v);
      const roles=Object.entries(roleLabels).filter(([id])=>id!=="number"||pr.type==="number");
      return `<div class="ds-column ${P.safe(b.roles[j])&&!pr.blocked?"ds-selected":""}">
      <div><b>${esc(k)}</b>${d?`<small>${esc(d.fields[k])}</small>`:""}
      <span class="ds-tag">${pr.type} · ${pr.unique} distinct · ${pr.missing} missing</span>
      <small>${sample.map(esc).join(" · ")}</small></div>
      <div><p>${esc(reason(b,j,pr))}</p>${d&&(d.sources?.[k]||L.inputSources[k])?`<small><b>Example source</b> · ${esc(d.sources?.[k]||L.inputSources[k])}</small>`:""}<small>${esc(evidence(b,p,j))}</small></div>
      ${pr.blocked?`<strong class="ds-tag">${j===b.target?"Target y":pr.copy?"Target copy":k==="id"||b.mode==="group"&&j===b.splitKey?"ID":"Future"}</strong>`:pick("Role of "+k,"role:"+j,roles,b.roles[j])}</div>`;
    }).join("");
    return `<p class="ds-lead">Imagine predicting ${esc(names[b.target])} ${esc(b.when||"before the outcome")}. Which fields can you collect for the next ${esc(b.unit||"example")}?</p>
    ${note("A useful input passes three checks",`<b>Available?</b> Check timestamps and how the field was made. <b>Plausible?</b> Explain what it adds. <b>Helpful?</b> In step 5, remove it and compare validation loss. A weak correlation can hide an interaction. A strong one can reveal leakage.`)}
    ${note("How to add a variable",`<b>Already in the table?</b> Find its column below. Change its role from Leave out to Known · use number or Known · use category. This includes it in every row.<br><b>Need to calculate it?</b> Set the source columns to Known · formula only to keep just the result, or choose Known · use number to keep the originals too. Then select <b>+ Add variable</b>.`)}
    <div class="ds-row">${button("step:2","+ Add variable","pri")}<b>${p.width} inputs selected</b></div>
    ${box(d?"Challenge the starting choices":"Review your columns",`<p>${d?"Start with measurements available before the outcome. We leave out random noise and the intervention, which may still be undecided. The example sources show how you might measure the simulated fields in real records.":"All predictors start off. Select Known only for fields available at the cutoff. A name or correlation cannot prove availability."} Use <b>number</b> for a measurement where differences matter, <b>category</b> for an unordered label such as region, and <b>formula only</b> for a source like a date. Keep record keys for joins. Mark information you learn afterward as <b>recorded too late</b>.</p>${cards}`)}
    ${plan(b)}
    ${box("What you selected",`<p>${esc(p.groups.map(g=>g.label).join(", ")||"No inputs selected yet.")}</p><p>${p.groups.length} usable fields produce <b>${p.width} numeric inputs</b>. A category can expand into several columns. This lab uses up to 20 levels per category and 64 inputs in total. Profiles and correlations use training rows only.</p>${notes(p)}`)}`;
  };
}
{
  const F=window.FG,L=F.studio,P=L.pipeline,{esc,tableMini:table}=F,{fmt:f,pct}=L;
  const {pick,button,box,math,note,rows,raw,cols}=P.ui;
  const recipes={
    fiber:[["threshold","tickets",2,"repeated_tickets","Two or more requests can signal a recurring issue. Test this hypothesis against the original count."],["ratio","bill","speed","cost_per_mbps","Compare price per unit of service. Verify that speeds use the same units."]],
    retail:[["ratio","minutes","sessions","minutes_per_visit","More visits alone can raise total time. Divide by visits to measure typical engagement."],["threshold","cart",1,"has_items","Separate an empty basket from an active one. All positive sizes get the same flag."]],
    hockey:[["equal","rest",2,"two_days_rest","Two rest days give a scoring boost in the simulation. A straight slope alone can miss this peak."],["interaction","shots","rest","shots_times_rest","Test whether shot volume matters differently with more rest. Keep the separate terms for comparison."]],
    homes:[["ratio","sqft","beds","area_per_bedroom","Different layouts can have the same area. Compare area per bedroom while keeping home size available."],["log","distance",null,"log_distance","The simulated price premium changes fastest near downtown. Compress long distances to let a linear model bend."]]
  };
  function suggestions(b){
    const {d,names}=b.src;if(!d)return [];
    const choices=d.lessons?.map(r=>[r.op==="÷"?"ratio":"threshold",r.keys[0],r.cut??r.keys[1],r.name,r.why])??recipes[d.key];
    return [...choices.map(([op,a,v,name,why])=>({op,name,why,a:names.indexOf(a),b:P.unary(op)?-1:names.indexOf(v),value:P.unary(op)?v:0})),
      {name:"prior_mean",op:"pastMean",why:`Use ${d.history} recorded before prediction. Aggregate to one number per ID instead of duplicating the target across joined rows.`},
      {name:"event_count",op:"pastCount",why:"Preserve how many observations support the mean. Distinguish a missing history from measured zero."}];
  }
  const choices=(b,p,op)=>cols(b.src.names).filter(([j])=>P.safe(b.roles[j])&&!p.profiles[j].blocked&&p.profiles[j].type===(op==="days"?"date":"number"));
  P.getRecipe=(b,p,arg)=>{
    if(arg!==undefined){
      const r=suggestions(b)[+arg];return P.canUse(b,r)?r:null;
    }
    const r={...b.draft};const fields=choices(b,p,r.op).map(([j])=>j);
    if(!P.past(r.op)&&(!fields.includes(r.a)||!P.unary(r.op)&&(!fields.includes(r.b)||r.a===r.b)))return null;
    if(["equal","threshold"].includes(r.op)&&!Number.isFinite(r.value))throw Error("Enter a finite cutoff.");
    r.name=r.name.trim()||P.describe(r,b.src.names);
    return r;
  };
  function sampleCalc(b,r){
    const {src,row}=b;
    const item=P.formula(r,src.rows[row],src.history?.[row]);
    return math(`${P.describe(r,src.names)}\n${item.work} → ${item.val==null?"missing":f(item.val,5)}`);
  }
  P.sampleCalc=sampleCalc;
  function pastEvents(b){
    const sql=`SELECT o.id, h.prior_mean, COALESCE(h.n, 0) AS event_count
FROM observations o
LEFT JOIN (
  SELECT id, AVG(value) AS prior_mean, COUNT(*) AS n
  FROM events WHERE period < 0 GROUP BY id
) h ON h.id = o.id`;
    return `<details class="ds-box"><summary>How do I calculate prior history in SQL?</summary><p>Filter to earlier events, then group by ID to keep one row per prediction. Here is the selected record’s history.</p>
    ${table(["ID","Prior period","Value"],b.src.history[b.row].map(e=>[b.row+1,e.period,e.value]))}
    ${L.code(sql,"sql")}<a href="#lab-sql-features">Practice the join in SQLite →</a></details>`;
  }
  P.pages[2]=(b,p)=>{
    const {src:{names,d}}=b;
    const picks=suggestions(b);
    const r=b.draft??={op:"ratio",a:-1,b:-1,value:1,name:""};
    const fields=choices(b,p,r.op),two=!P.unary(r.op)&&!P.past(r.op);
    if(!fields.some(([i])=>i===r.a))r.a=fields[0]?.[0]??-1;
    if(!fields.some(([i])=>i===r.b)||r.a===r.b)r.b=fields.find(([i])=>i!==r.a)?.[0]??-1;
    const ok=P.past(r.op)||fields.length>=(two?2:1);
    const chooser=Object.entries(P.operations).filter(([k])=>d||!P.past(k)).map(([k,[name]])=>[k,name]);
    const custom=`<div class="ds-form">${pick("Calculation","recipe:op",chooser,r.op)}
    ${!P.past(r.op)&&fields.length?pick(r.op==="days"?"Later date":"First input","recipe:a",fields,r.a):""}
    ${two&&ok?pick(r.op==="days"?"Earlier date":"Second input","recipe:b",fields.filter(([i])=>i!==r.a),r.b):""}
    ${["threshold","equal"].includes(r.op)?`<label class="ds-field"><span>Comparison value</span><input data-param="recipe:value" type="number" step="any" value="${esc(r.value)}"></label>`:""}
    <label class="ds-field"><span>Name (optional)</span><input id="ds-name" placeholder="e.g. visits_per_month" maxlength="48" value="${esc(r.name)}"></label></div>`;
    const cards=picks.map((v,j)=>{
      const add=!P.canUse(b,v)?button("step:1","Review source roles"):b.recipes.some(o=>o.name===v.name)?"<b>Added ✓</b>":button("add:"+j,"Add this input");
      return box(v.name,`<p>${esc(v.why)}</p>${sampleCalc(b,v)}${add}`);
    }).join("");
    const compute=ok?'<div id="ds-preview">'+sampleCalc(b,r)+'</div>'+button("add","Add calculated input","pri"):`<p>Open Inputs and choose Known · formula only or Known · use number for ${two?"two different":"one"} ${r.op==="days"?"date":"numeric"} ${two?"columns":"column"}. Formula only keeps the raw value out of the model.</p>${button("step:1","Review sources")}`;
    const added=b.recipes.map((a,i)=>`<div class="exp-spread ds-rule"><span><b>${esc(a.name)}</b> · ${esc(P.describe(a,names))}</span>${button("remove:"+i,"Remove")}</div>`).join("");
    return `<p class="ds-lead">If the useful clue is missing from the table, build it from earlier observations. Ratios measure rates, differences measure changes, and counts summarize events.</p>
    ${note("Try a new input",d?"Choose Add this input on a worked example, or use Build a formula below to design your own. The preview uses one row. We apply the same rule to all rows.":"For a cost per unit, choose Ratio. Pick the total cost first and the quantity second. Give the result a name, then select Add calculated input. With the example rows, choose bill then speed. The first row gives $60 ÷ 100 Mbps = $0.60 per Mbps.")}
    ${rows(b,p)}${cards?`<div class="ds-grid">${cards}</div>`:""}
    ${box("Build a formula",`${custom}<p>${esc(P.operations[r.op][2])}</p>${compute}`)}
    ${d?pastEvents(b):""}
    ${box("Calculated inputs",`${added||"<p>No formulas added. A model can use just the original measurements.</p>"}${p.notes.map(esc).join("<br>")}`)}`;
  };
  function calculate(b,p){
    const {axis:j,row:i}=b, col=p.columns[j],g=col.group,x=g.values[i],value=p.X[i][j];
    let explanation=g.source.recipe?sampleCalc(b,g.source.recipe):math(`${g.label} in row ${i+1} → ${raw(x)}`);
    let work;
    if(col.type==="category"){
      explanation+="<p>One-hot encoding creates one input per category seen in training. A match gets 1 and all others get 0. This avoids imposing a numeric order.</p>";
      work=math(g.levels.map((v,k)=>`x${g.first+k+1} · ${raw(x)} matches ${raw(v)}? ${+(x===v)}`).join("\n"))+
        "<p>Unseen labels produce all zeros. Missing gets a separate column only if training included one.</p>";
    }else if(col.type==="missing"){
      explanation+="<p>A missing indicator is calculated before filling gaps. The model can distinguish a filled value from a real measurement with that same number.</p>";
      work=math(`${g.missing} of ${p.train.length} training values missing.\nMissing on this row? ${x===null?"Yes → 1":"No → 0"}`);
    }else{
      const ordered=g.sorted,n=ordered.length,k=Math.floor(n/2),middle=n%2?f(ordered[k],5):`(${f(ordered[k-1],5)} + ${f(ordered[k],5)}) ÷ 2`;
      const fill=b.fill==="median"?`Middle of ${n} sorted values = ${middle}`:b.fill==="zero"?"Fill with zero":`Sum ${f(L.sum(ordered),5)} ÷ ${n} known values`;
      explanation+=`<p>1. Fill gaps using the training set. ${b.fill==="median"?"A median resists extreme values.":b.fill==="mean"?"A mean preserves the center but is sensitive to extreme values.":"Use zero only when that matches the meaning of a missing observation."}</p>`+math(`${fill} → ${f(g.fill,5)}\nRow ${i+1} · ${x==null?"missing, use "+f(g.fill,5):"observed, keep "+f(x,5)}`);
      const z=x??g.fill,train=p.train.length,first=g.values[p.train[0]]??g.fill;
      work=`<p>2. Calculate the training mean μ. For every filled training value, subtract μ and square the difference. Average those squares to get variance. Take its square root for standard deviation σ.</p>`+
        math(`μ = ${f(g.center*train,4)} ÷ ${train} ≈ ${f(g.center,5)}\nFirst squared deviation = (${f(first,4)} − ${f(g.center,4)})² ≈ ${f((first-g.center)**2,4)}\nVariance = ${f(g.ss,4)} ÷ ${train} ≈ ${f(g.ss/train,5)}\nσ = √variance ≈ ${f(g.scale,5)}`)+
        `<p>3. Standardize this row with those same training values. We divide by n because we are describing the fitted training data. Standardization puts different measurement units on a common scale.</p>`+
        math(`x${j+1} = (${f(z,5)} − ${f(g.center,5)}) ÷ ${f(g.scale,5)} ≈ ${f(value,5)}`)+`<p>This value is ${f(Math.abs(value),3)} training SDs ${value<0?"below":value>0?"above":"from"} the center.</p>`;
    }
    if(col.type==="number"&&b.scaling!=="standard"){
      const z=x??g.fill;
      work=b.scaling==="raw"?math(`Keep ${f(z,6)} in the original units.`):
      `<p>Find the smallest and largest values on the training rows. Subtract the minimum from this value, then divide by the full distance from minimum to maximum.</p>`+
      math(`Minimum = ${f(g.min,6)} · Maximum = ${f(g.max,6)}\nRange = ${f(g.max,6)} − ${f(g.min,6)} = ${f(g.divisor,6)}\nx${j+1} = (${f(z,6)} − ${f(g.min,6)}) ÷ ${f(g.divisor,6)} ≈ ${f(value,6)}`)+
      "<p>0 means the smallest training value and 1 means the largest. A new record can go outside that range.</p>";
    }
    const gap=[...p.train,...p.valid].find(r=>g.values[r]===null);
    return box("Reconstruct one input",`<div class="ds-row">${pick("Input coordinate","calcAxis",p.columns.map((v,k)=>[k,`x${k+1} · ${v.name}`]),j)}${gap==null?"":button("row:"+gap,"Show a missing value")}</div>${explanation}
      <div class="ds-row"><label class="ds-field"><span>Calculate x${j+1} yourself</span><input id="ds-answer" type="number" step="any" placeholder="Within 0.01"></label>${button("check","Check my answer")}</div>
      <div id="ds-feedback" role="status"></div><details class="ds-solution" open><summary>Show each calculation</summary>${work}</details><div class="ds-row">${button("connect:"+j,`Follow x${j+1} into the first neuron →`,"pri")}</div>`);
  }
  P.pages[3]=(b,p)=>{
    const i=b.row,ids=[...new Set([i,...p.train.slice(0,4)])].slice(0,4);
    const j=b.axis,col=p.columns[j],g=col.group,x=g.values[i]??g.fill;
    const compare=col.type==="number"?`<div class="teach-values">
      <div><small>Raw</small><strong>${f(x,4)}</strong></div>
      <div><small>0–1 scale</small><strong>${f((x-g.min)/(g.max-g.min),4)}</strong></div>
      <div><small>Standardized</small><strong>${f((x-g.center)/g.scale,4)}</strong></div></div>`:"<p>This input is a yes or no indicator. It stays 0 or 1. Select a measurement to see three scales.</p>";
    const norm=box("How does normalization work?",`<p>Suppose three bills are $40, $60 and $80. On a 0–1 scale the lowest becomes 0 and the highest becomes 1. The middle is ($60 − $40) ÷ ($80 − $40) = 0.5. That is halfway along the range, not a 50% chance of anything.</p>
    <div class="ds-form">${pick("Which value should we follow?","axis",p.columns.map((c,k)=>[k,c.name]),j)}
    ${pick("Scale used for training","scaling",[["raw","Raw · keep original units"],["minmax","Normalize · 0 to 1"],["standard","Standardize · average at 0"]],b.scaling)}</div>
    ${compare}<p><b>Row ${i+1}</b> · The network receives <b>${f(p.X[i][j],5)}</b> for ${esc(col.name)}.</p>
    <p>${b.scaling==="raw"?"Raw values are easy to read. Large numbers can dominate distance calculations or make a network harder to train.":b.scaling==="minmax"?"Normalize to compare positions within a range. One extreme value can squeeze most rows close together.":"Standardization asks how far a number sits above or below average. One unit is one standard deviation, a measure of the typical spread. This is a useful starting point for neural networks and distance comparisons."}</p>
    <small>Changing the scale rebuilds the inputs and resets training. All three use only training rows to learn the conversion. Keep it fixed for future records.</small>`);
    const controls=pick("Missing numbers","fill",[["median","Training median"],["mean","Training mean"],["zero","Zero"]],b.fill)+
      `<label class="ds-tick"><input type="checkbox" data-param="flags" ${b.flags?"checked":""}> Include missing flags</label>`;
    const assigned=p.output==="linear"?`For stable training, scale the numeric answer too. (${f(p.actual[i],4)} − ${f(p.mu,4)}) ÷ ${f(p.sd,4)} ≈ ${f(p.y[i],5)}. Convert it back before scoring.`:`${p.labels.map((k,i)=>`${k} → ${i}`).join(" · ")}. ${p.output==="softmax"?"Each class gets its own output.":"Predict the probability of class 1."}`;
    const codes=p.columns.map((col,j)=>`<button data-do="axis:${j}" aria-pressed="${j===b.axis}" class="ds-cell"><small>x${j+1} · ${esc(col.name)}</small><b>${f(p.X[i][j],4)}</b></button>`).join("");
    return `<p class="ds-lead">An input vector is one row of numbers in a fixed order. Stack those rows to get X. The target y stays separate. Select any number to see how it was made.</p>
    ${norm}
    ${rows(b,p)}
    ${box(`Row ${i+1} · ${p.width} model inputs`,`<div class="ds-vector">${codes}</div><p><b>Target ${esc(b.src.names[b.target])}</b> · ${esc(assigned)}</p><div class="ds-row">${controls}</div>
    <p class="ds-sub">Changing a fill rule or flag rebuilds the matrix and resets training. Calculations use full precision.</p>`)}
    <div id="ds-calc">${calculate(b,p)}</div>
    ${box(`X train · ${p.train.length} rows × ${p.width} columns`, `<p>This preview includes your traced row and examples from training. The final column is the answer.</p>${table(["Record",...p.columns.map((_,j)=>"x"+(j+1)),"y"],ids.map(id=>[`${id+1} · ${p.train.includes(id)?"train":"valid"}`,...p.X[id].map(v=>f(v,4)),p.actual[id]]))}
    <p>${button("export","Download numeric matrix")}</p><small>Includes all labeled rows. Leave test rows untouched until you’ve chosen a model. Record and split are metadata.</small>`)}`;
  };
  P.pages[4]=(b,p)=>{
    const group=p.groups[b.focus], name=esc(group.label), result=b.evidence;
    const stat=p.output==="linear"?"RMSE is the square root of the mean squared prediction error, in original units. A few large misses matter a lot.":"Log loss is the average negative log probability assigned to the correct class. Confident mistakes cost more.";
    const model={linear:"linear regression",sigmoid:"logistic regression",softmax:"multinomial logistic regression"}[p.output];
    let body=note("Make a prediction first",`Would removing <b>${name}</b> raise or lower validation ${p.metric}? Think about whether another field contains the same information. Then run the experiment.`);
    if(result){
      const a=P.summary(result.withAll),c=P.summary(result.without),diff=c.valid.loss-a.valid.loss;
      const row=(name,train,valid)=>[name,train?f(train.loss,5):"—",f(valid.loss,5),...(p.output==="linear"?[]:[pct(valid.accuracy)])];
      body=box("Compare the same validation rows",table(["Model","Train "+p.metric,"Validation "+p.metric,...p.output==="linear"?[]:["Validation accuracy"]],[
        row("Constant baseline",null,result.base),row("All chosen inputs",a.train,a.valid),row("Without "+group.label,c.train,c.valid)])+
        math(`Change on removal = ${f(c.valid.loss,5)} − ${f(a.valid.loss,5)} ≈ ${f(diff,5)}`)+
        `<p>${diff>0?`Removing ${name} increased error. Keep it as a candidate if available at the cutoff.`:diff<0?`Removing ${name} reduced error on this split. Try leaving it out.`:"Both models tied. Prefer the simpler input set if the tie persists."} ${a.valid.loss>=result.base.loss?"The full model has yet to beat the constant prediction.":""}</p>`+
        `<p>A small difference may be noise. A redundant predictor can look unimportant alone. An input that helps only through interactions may look weak in this simple model.</p>`);
    }
    return `<p class="ds-lead">Compare two otherwise identical models. This is a feature ablation. It tests whether a field contributes useful information given the other inputs.</p>
      ${box("Remove one feature at a time",`<div class="ds-row">${pick("Feature to test","focus",p.groups.map((v,i)=>[i,v.label]),b.focus)}${button("audit","Compare with and without","pri")}</div>
      <p>Remove ${group.end-group.first} column(s) for <b>${name}</b>, including indicators. Separately engineered features stay in both models, even if they use that source.</p>${P.running}`)}
      ${body}
      ${box("Why compare this way?",`<p>Start with ${model} and no hidden layers. Both models start at zero, train on the same ${p.train.length} examples and take 40 full-batch Adam updates with learning rate 0.04 and L2 penalty 0.01. Keeping settings fixed makes changes easier to interpret.</p>
      <p>${stat} Lower is better. The baseline uses the training ${p.output==="linear"?"mean":"class frequencies"} for every prediction.</p><p>Use validation to choose inputs. Repeatedly selecting the best validation result can itself overfit. Reserve a final test.</p>${button("step:1","Change inputs")}`)}`;
  };
}
