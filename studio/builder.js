{
  const F=window.FG,L=F.studio,P=L.pipeline,{esc,$,$$}=F;
  const stages=["Question","Inputs","Formulas","Matrix","Evidence","Layers","Training","Prediction"];
  const heads=["What are you trying to predict?","Which columns can you use?","How do you make a new input?","How does one record become numbers?","Does an input earn its place?","What does each layer learn?","How do you choose a model?","What does the trained model predict?"];
  const pick=(label,key,items,value)=>`<label class="ds-field"><span>${esc(label)}</span><select data-param="${esc(key)}">${L.options(items,value)}</select></label>`;
  const button=(action,label,cls="")=>`<button type="button" class="btn sm ${cls}" data-do="${esc(action)}">${esc(label)}</button>`;
  const box=(title,body,cls="")=>`<section class="ds-box ${cls}"><h3>${esc(title)}</h3>${body}</section>`;
  const note=(title,body)=>`<div class="ds-note"><b>${esc(title)}</b><p>${body}</p></div>`;
  const math=s=>`<div class="ds-eq">${esc(s)}</div>`;
  const count=(key,value)=>`<div><small>${esc(key)}</small><strong>${esc(value)}</strong></div>`;
  const raw=v=>v==null?"missing":String(v);
  const rows=(b,p)=>{
    const ids=[...p.train,...p.valid];
    const j=ids.indexOf(b.row);
    return `<div class="ds-row ds-record">${pick("Trace a record","row",ids.map((i,k)=>[i,`${k<p.train.length?"Train":"Validation"} · row ${i+1}`]),b.row)}
      ${button("row:"+ids[(j+1)%ids.length],"Next row →")}
      <span class="ds-tag">${esc(b.src.names[b.target])} = ${esc(raw(b.src.rows[b.row][b.target]))}</span></div>`;
  };
  const cols=names=>names.map((k,i)=>[i,k]);
  function download(name,content){
    const url=URL.createObjectURL(new Blob([content],{type:"text/plain;charset=utf-8"}));
    const a=document.createElement("a");
    a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  Object.assign(P,{ui:{pick,button,box,math,note,rows,count,raw,cols},pages:[]});
  function create(src,target){
    const b=P.setup(src,target);
    Object.assign(b,{page:0,axis:0,focus:0,layers:P.architecture("small"),settings:P.defaults(),draft:null});
    prepare(b);return b;
  }
  function reset(b){
    b.run=null;b.final=null;b.custom=null;b.layer=0;b.unitIndex=0;b.weight=0;
  }
  function prepare(b){
    b.error="";b.evidence=null;b.compare=null;b.draft=null;
    reset(b);
    try{b.p=P.prepare(b);}
    catch(e){b.p=null;b.error=e.message;return;}
    if(!b.p.train.includes(b.row)&&!b.p.valid.includes(b.row))b.row=b.p.train[0];
    b.axis=Math.min(b.axis,Math.max(0,b.p.width-1));
    b.focus=Math.min(b.focus,Math.max(0,b.p.groups.length-1));
  }
  function fit(b){return b.run??=P.fit(b.p,b.layers,b.settings,b.seed);}
  let active;
  function render(view,start){
    let b=active??create(P.sample(L.cohort()));
    if(L.openBuild){
      const src=P.sample(L.generate(L.openBuild.cohort));
      b=create(src,src.names.indexOf(L.openBuild.target));
      L.openBuild=null;
    }
    if(start===3&&b.p?.width)b.axis=Math.max(0,b.p.columns.findIndex(col=>col.type==="number"));
    if(start!==undefined)b.page=start;
    active=b;
    view.innerHTML='<div class="wrap ds" id="build-root"></div>';
    const root=$("#build-root",view);
    let disposed=false,cancel=false,busy=false;
    L.dispose=()=>{disposed=cancel=true;L.dispose=null;};
    const warning=message=>{const out=$(".ds-warning",root);out.textContent=message;out.hidden=false;out.scrollIntoView({block:"center"});};
    function paint(scroll=false,focusKey){
      if(disposed)return;
      const p=b.p;
      if(!p)b.page=0;
      else if(b.page>2&&!p.width)b.page=1;
      const {src,page}=b;
      if(page>=5)fit(b);
      const link=(i,label,cls="")=>button(`step:${i}`,label,cls);
      const navigation=stages.map((name,i)=>`<button data-do="step:${i}" ${page===i?'aria-current="step"':""}><span>${i+1}</span>${name}</button>`).join("");
      root.innerHTML=`<div class="exp-spread ds-top"><div class="exp-kicker"><a href="#start">Choose a question</a> / <a href="#labs">Labs</a></div>
        <div class="ds-row"><span>${esc(src.name)} · ${src.rows.length} rows</span>${!src.d?button("clear","Clear CSV"):page?link(0,"Change data"):""}</div></div>
        <h1>From dataset to model</h1>
        <nav class="ds-nav" aria-label="Build a model">${navigation}</nav>
        <div id="ds-step" tabindex="-1"><div class="exp-spread"><h2>${page+1}. ${heads[page]}</h2>
        ${page&&p?`<span class="ds-tag">${p.width} inputs → ${esc(src.names[b.target])}</span>`:""}</div></div>
        <div class="ds-warning msg bad" role="alert" hidden></div>
        <div class="ds-stage">${P.pages[page](b,p)}</div>
        <div class="ds-foot">${page?link(page-1,"← "+stages[page-1]):'<a href="#labs">All labs</a>'}
        ${page===7?link(0,"Return to data"):link(page+1,`Next · ${stages[page+1]} →`,"pri")}</div>`;
      if(scroll){
        $("#ds-step",root).focus({preventScroll:true});
        $(".ds-nav",root).scrollIntoView({block:"start"});
      }
      if(focusKey)$$("[data-param]",root).find(el=>el.dataset.param===focusKey)?.focus({preventScroll:true});
    }
    function newData(src){active=b=create(src);paint(true);}
    function refreshPrediction(el){
      const idx=+el.dataset.param.split(":")[1];
      b.custom[idx]=el.value.trim()||null;
      $("#ds-prediction",root).innerHTML=P.prediction(b,b.p);
    }
    function input(el){
      const key=el.dataset.param;
      if(!key||busy)return;
      const [k,n]=key.split(":"),x=el.value,v=+x;
      if(k==="source")return newData(P.sample(L.generate({key:x,seed:b.seed,n:b.src.d?.n??320})));
      if(k==="target"){
        const old=b;active=b=create(b.src,v);b.unit=old.unit;b.when=old.when;
      }else if(k==="role"){
        b.roles[+n]=x;prepare(b);
      }else if(["kind","yes","mode","splitKey","flags","fill","seed","scaling"].includes(k)){
        b[k]=k==="splitKey"||k==="seed"?v:k==="flags"?el.checked:x;prepare(b);
      }else if(k==="calcAxis"){b.axis=v;
      }else if(["axis","row","unitIndex","weight","focus","layer"].includes(k)){
        b[k]=v;
        if(k==="layer"){b.unitIndex=0;b.weight=0;}
        if(k==="focus")b.evidence=null;
        if(k==="row")b.custom=null;
      }else if(k==="recipe"){
        b.draft[n]=n==="op"?x:v;
        if(n==="op")b.draft.name="";
      }else if(k==="width"||k==="act"){
        b.layers[n][k]=k==="width"?v:x;reset(b);b.layer=+n;
      }else if(k==="setting"){
        b.settings[n]=n==="optimizer"?x:v;reset(b);b.compare=null;
      }else if(k==="custom"){
        return refreshPrediction(el);
      }
      paint(false,key);
    }
    async function animate(total,action){
      busy=true;cancel=false;
      const status=$(".ds-running",root);status.hidden=false;
      for(const el of $$("button,select,input",root))if(el.dataset.do!=="stop")el.disabled=true;
      try{
        let tick=0;
        for(let i=0;i<total&&!cancel;i++){
          if(performance.now()-tick>34||i===0){
            $("span",status).textContent=`Working · ${i} / ${total}`;
            await new Promise(r=>setTimeout(r,0));tick=performance.now();
          }
          if(disposed||cancel)return false;
          action(i);
        }
        return !cancel;
      }finally{busy=false;if(!disposed)paint();}
    }
    async function act(cmd){
      const [k,arg]=cmd.split(":"),n=+arg,p=b.p;
      if(k==="stop"){cancel=true;return;}
      if(busy)return;
      if(k==="step"){
        if(n>0&&!p)return warning(b.error);
        if(n>2&&!p.width)return warning("Choose an available input in Inputs or build a feature in Formulas.");
        if(n===5&&b.page!==5&&b.layer===0)b.weight=b.axis;
        b.page=n;paint(true);return;
      }
      if(k==="clear")return newData(P.sample(L.cohort()));
      if(k==="sampleRows"){
        const area=$("#ds-paste",root);
        if(area.value.trim())return warning("The example needs an empty box. Clear the box or use your current rows.");
        area.value="bill,speed,tickets,churn\n60,100,3,1\n60,300,0,0\n80,500,1,0\n45,100,4,1\n95,1000,0,0\n75,300,1,1\n90,500,2,1\n55,100,0,0\n65,300,2,0\n70,100,1,1\n90,1000,0,0\n50,100,3,1";
        area.focus();return;
      }
      if(k==="paste")return newData(P.csv($("#ds-paste",root).value));
      if(k==="row"){b.row=n;b.custom=null;}
      const reveal=selector=>{paint();$(selector,root).scrollIntoView({block:"start"});};
      if(k==="input"||k==="axis"){b.axis=n;b.page=3;return reveal("#ds-calc");}
      if(k==="connect"){b.page=5;b.layer=0;b.unitIndex=0;b.weight=n;return reveal("#ds-connection");}
      if(k==="add"){
        const r=P.getRecipe(b,p,arg);
        if(!r)throw Error("Choose eligible sources in Inputs first.");
        if(b.recipes.some(v=>v.name===r.name)||b.src.names.includes(r.name))throw Error("That name is already in use. Choose a new input name.");
        if(b.recipes.length>=12)throw Error("Remove a calculated field before adding another. Limit 12.");
        b.recipes.push(r);prepare(b);b.axis=Math.max(0,b.p.width-1);
        b.focus=Math.max(0,b.p.groups.length-1);
      }
      if(k==="remove"){b.recipes.splice(n,1);prepare(b);}
      if(k==="check"){
        const response=$("#ds-answer",root).value;
        const right=p.X[b.row][b.axis],correct=response.trim()&&Number.isFinite(+response)&&Math.abs(+response-right)<=.01;
        $("#ds-feedback",root).textContent=correct?"Correct to within 0.01. Try another input.":`Try again. ${p.columns[b.axis].type==="number"?(b.scaling==="raw"?"Use the filled value as it is.":b.scaling==="minmax"?"Subtract the training minimum, then divide by the training range.":"Subtract the training mean, then divide by the fitted SD."):"Use 1 for a match and 0 otherwise."}`;return;
      }
      if(k==="export"){download("model_matrix.csv",P.designCSV(p));return;}
      if(k==="python"){download("predict.py",P.python(b,p));return;}
      if(k==="audit"){
        const opts={...P.defaults(),lr:.04,batch:p.train.length,penalty:.01};
        const withAll=P.fit(p,[],opts,b.seed),without=P.fit(p,[],opts,b.seed,p.groups[b.focus]);
        if(!await animate(40,()=>{withAll.epoch();without.epoch();}))return;
        b.evidence={withAll,without,base:P.constant(p)};
      }
      if(k==="preset"){b.layers=P.architecture(arg);reset(b);}
      if(k==="push"&&b.layers.length<4){b.layers.push({width:4,act:"relu"});reset(b);b.layer=b.layers.length-1;}
      if(k==="pop"&&b.layers.length){b.layers.pop();reset(b);}
      if(k==="walk"){
        b.weight=n>b.layer?b.unitIndex:n===0?b.axis:0;
        b.layer=n;b.unitIndex=0;return reveal("#ds-path");
      }
      if(k==="layer"){b.layer=n;b.unitIndex=0;b.weight=0;}
      if(k==="node"){b.layer=n;b.unitIndex=+cmd.split(":")[2];b.weight=0;return reveal("#ds-connection");}
      if(k==="reset")reset(b);
      if(k==="train"){
        if(b.final)return;
        const run=fit(b),epochs=Math.min(n,200-run.history.length+1);
        if(epochs<=0)throw Error("This run reached 200 epochs. Reset or compare a new architecture.");
        try{if(!await animate(epochs,()=>run.epoch()))return;}
        catch(e){reset(b);paint();throw e;}
      }
      if(k==="compare"){
        const names=["baseline","small","stack"];
        const runs=names.map(key=>P.fit(p,P.architecture(key),b.settings,b.seed));
        if(!await animate(30,i=>runs[i%runs.length].epoch()))return;
        b.compare=runs.map((run,i)=>({key:names[i],sizes:run.sizes,...P.summary(run),run}));
      }
      if(k==="use"){
        b.layers=P.architecture(b.compare[n].key);reset(b);
        b.run=b.compare[n].run;b.compare[n].run=null;
      }
      if(k==="score"){b.final=fit(b).score(p.test);b.seen=true;}
      if(k==="rowReset")b.custom=null;
      paint();
    }
    root.addEventListener("input",e=>{
      if(e.target.dataset.param?.startsWith("custom:"))refreshPrediction(e.target);
      if(e.target.dataset.text)b[e.target.dataset.text]=e.target.value;
      if(e.target.id==="ds-name")b.draft.name=e.target.value;
      if(e.target.dataset.param==="recipe:value"){
        b.draft.value=e.target.valueAsNumber;
        const preview=$("#ds-preview",root);
        if(preview)preview.innerHTML=Number.isFinite(b.draft.value)?P.sampleCalc(b,b.draft):"Enter a cutoff.";
      }
    });
    root.addEventListener("change",async e=>{
      try{
        if(e.target.id==="ds-file"){
          const file=e.target.files[0];if(!file)return;
          if(file.size>1048576)throw Error("Choose a sample up to 1 MB.");
          const source=P.csv(await file.text());if(!disposed)newData(source);
        }else if(e.target.dataset.param!=="recipe:value"&&!e.target.dataset.param?.startsWith("custom:"))input(e.target);
      }catch(error){warning(error.message);}
    });
    root.addEventListener("click",e=>{
      const cmd=e.target.closest("[data-do]")?.dataset.do;
      if(cmd)act(cmd).catch(error=>warning(error.message));
    });
    paint();
  }
  P.running='<div class="ds-running" hidden role="status"><span></span>'+button("stop","Stop")+"</div>";
  F.routes.build=view=>render(view,0);
  F.routes.layers=view=>render(view,5);
  F.routes.scale=view=>{
    render(view,3);
    if(!F.zmScaleCompare)return;
    const w=document.createElement("div");w.className="wrap";w.id="scale-compare";
    w.innerHTML='<div class="panel"><h2>Compare every scaling method on one outlier</h2><p>Five incomes, one of them a top earner. Switch methods and drag the top income to see which methods keep the four typical incomes apart.</p><div id="zmbox"></div><p class="small"><a href="#lesson-b-scalers">Lesson: Nine ways to scale, one outlier</a> · <a href="#scaling-methods-compared">Reference: scaling methods compared</a></p></div>';
    view.appendChild(w);F.zmScaleCompare(w.querySelector("#zmbox"));
    const sync=()=>{w.hidden=active?.page!==3;};sync();
    new MutationObserver(sync).observe(view.querySelector("#build-root"),{childList:true});
  };
}
