{
  const F=window.FG,L=F.studio,P=L.pipeline={}, {mean,sum,sequence,shuffle,fmt:f}=L;
  // Imported fields are indexed by position. Even a column named "__proto__" is just a string.
  function csv(text){
    if(text.length>1048576)throw Error("Use a sample up to 1 MB.");
    text=text.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n");
    // A copied spreadsheet range uses tabs. Ignore separators inside quoted headers.
    let delimiter=",",inside=false;
    for(const c of text){
      if(c==='"')inside=!inside;
      if(!inside&&c==="\n")break;
      if(!inside&&c==="\t"){delimiter="\t";break;}
    }
    const lines=[];let row=[],field="",quoted=false,closed=false;
    for(let i=0;i<=text.length;i++){
      const ch=text[i]??"\n";
      if(quoted){
        if(ch!=='"')field+=ch;
        else if(text[i+1]==='"'){field+='"';i++;}
        else{quoted=false;closed=true;}
      }else if(ch==="\n"||ch===delimiter){
        row.push(field.trim());field="";closed=false;
        if(row.length>60)throw Error("Choose at most 60 columns.");
        if(ch==="\n"){
          if(row.some(Boolean))lines.push(row);
          if(lines.length>3001)throw Error("Choose a sample with at most 3,000 records.");
          row=[];
        }
      }else if(closed){
        if(!/\s/.test(ch))throw Error("Unexpected text after a closing quote.");
      }else if(ch==='"'&&!field)quoted=true;
      else field+=ch;
    }
    if(quoted)throw Error("A quoted field has no closing quote.");
    const names=lines.shift();
    if(!names||names.length<2)throw Error("Include a header and at least two columns separated by commas or tabs.");
    if(names.some(k=>!k||k.length>100)||new Set(names).size!==names.length)throw Error("Give each column a unique name of 1–100 characters.");
    if(lines.length<4)throw Error("Include at least four data rows. More rows make comparisons more reliable.");
    const bad=lines.findIndex(r=>r.length!==names.length);
    if(bad!==-1)throw Error(`Record ${bad+1} has ${lines[bad].length} fields. Expected ${names.length}. Quote values containing commas.`);
    if(lines.some(r=>r.some(v=>v.length>1000)))throw Error("Remove long text fields over 1,000 characters.");
    return {names,rows:lines.map(r=>r.map(v=>/^(?:null|nan|n\/a)?$/i.test(v)?null:v)),name:"Local CSV"};
  }
  function sample(d){
    const names=Object.keys(d.rows[0]).filter(k=>k!=="prior_avg");
    const history=d.rows.map(()=>[]);
    for(const {id,period,value} of d.events)if(period<0)history[id-1].push({period,value});
    return {names,rows:d.rows.map(r=>names.map(k=>String(r[k]))),name:d.name,d,history};
  }
  const num=v=>v!=null&&/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(v)&&Math.abs(+v)<1e30?+v:null;
  const day=v=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return null;
    const t=Date.parse(v+"T00:00:00Z");
    return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v?t/86400000:null;
  };
  function profile(values,key){
    const obs=values.filter(v=>v!=null), unique=new Set(obs).size;
    const number=!!obs.length&&obs.every(v=>num(v)!==null);
    const date=!!obs.length&&obs.every(v=>day(v)!==null);
    const id=/(^|[\s_-])(id|uuid|identifier|email|phone|key|name)($|[\s_-])/i.test(key)||(!number&&!date&&unique>20&&unique===obs.length);
    const late=/after|future|outcome|result|cancel(?:led|lation)|refund|final_|next[_ ]|end_date/i.test(key);
    return {type:date?"date":number?"number":"category",unique,missing:values.length-obs.length,obs,id,late};
  }
  function setup(src,target){
    const {d,names,rows}=src;
    if(target===undefined){
      target=d?names.indexOf(d.label):names.findIndex(k=>/^(target|label|y|outcome|class|churn)$/i.test(k));
      if(target<0)target=names.length-1;
    }
    const pr=profile(rows.map(r=>r[target]),names[target]);
    const labels=[...new Set(pr.obs)].sort();
    const yes=labels.find(s=>/^(1|yes|true)$/i.test(s))??labels.at(-1);
    const roles=names.map((k,i)=>{
      if(i===target)return "target";
      if(!d)return "skip";
      if(k==="id")return "id";
      if([d.label,d.amount].includes(k))return "later";
      if(k==="segment")return "category";
      if(k==="variant"||k===d.features[4])return "skip";
      return "number";
    });
    return {src,target,roles,kind:pr.type==="number"&&labels.length!==2?"regression":"classification",labels,yes,
      mode:"shuffle",splitKey:names.findIndex((_,i)=>i!==target),seed:d?.seed||42,recipes:[],fill:"median",scaling:"standard",flags:true,
      unit:d?.unit||"",when:d?d.when??{fiber:"at the start of the quarter",retail:"before checkout",hockey:"before puck drop",homes:"on the listing date"}[d.key]:""};
  }
  function partition(b){
    const {src:{rows},target,seed,mode,splitKey}=b;
    const ids=sequence(rows.length,i=>i).filter(i=>rows[i][target]!==null);
    if(ids.length<4)throw Error("At least four rows need a known target. Missing targets are left out.");
    const rng=F.rng(seed+704);
    const split=order=>{
      const n=order.length, test=Math.max(1,Math.round(n*.2)),valid=Math.max(1,Math.round((n-test)*.2));
      return {train:order.slice(0,n-test-valid),valid:order.slice(n-test-valid,n-test),test:order.slice(n-test)};
    };
    if(mode!=="shuffle"){
      if(splitKey===target)throw Error("Use a separate column for splitting.");
      const groups=new Map();
      for(const i of ids){
        const x=rows[i][splitKey];
        if(x==null||mode==="time"&&day(x)==null)throw Error(mode==="time"?"Time splits need complete dates in YYYY-MM-DD format.":"Use a complete group identifier for a group split.");
        if(!groups.has(x))groups.set(x,[]);
        groups.get(x).push(i);
      }
      if(groups.size<3)throw Error("Use at least three separate groups or dates.");
      const keys=[...groups.keys()], parts=split(mode==="time"?keys.sort():shuffle(keys,rng));
      return Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,v.flatMap(id=>groups.get(id))]));
    }
    const parts=split(shuffle(ids,rng));
    if(b.kind==="classification"){
      const counts=new Map(), label=i=>rows[i][target];
      for(const i of parts.train)counts.set(label(i),(counts.get(label(i))||0)+1);
      for(const list of [parts.valid,parts.test])for(let k=0;k<list.length;k++){
        const missing=label(list[k]);if(counts.has(missing))continue;
        const j=parts.train.findIndex(i=>counts.get(label(i))>1);
        if(j<0)break;
        const outgoing=label(parts.train[j]);counts.set(outgoing,counts.get(outgoing)-1);
        counts.set(missing,1);
        [list[k],parts.train[j]]=[parts.train[j],list[k]];
      }
    }
    return parts;
  }
  const operations={
    ratio:["Ratio","÷","Divide a total by exposure, such as minutes per session. You cannot calculate a rate when exposure is zero.",(a,b)=>b===0?null:a/b],
    difference:["Difference","−","Subtract a reference in the same units. For a change put the newer measurement first.",(a,b)=>a-b],
    sum:["Sum","+","Combine non-overlapping counts observed by the cutoff.",(a,b)=>a+b],
    interaction:["Interaction","×","Multiply measurements when one may change the effect of the other. Compare against both alone.",(a,b)=>a*b],
    log:["Log of 1 + value","ln(1 + x)","Compress a long right tail. Zero maps to zero. Negative values are marked missing.",a=>a<0?null:Math.log1p(a)],
    threshold:["At least a cutoff","≥","Encode a rule as 1 or 0. Set the threshold before testing. You lose detail about magnitude.",(a,b)=>+(a>=b)],
    equal:["Equals a value","=","Flag one number, such as exactly two rest days. Compare with the original count.",(a,b)=>+(a===b)],
    days:["Days between dates","−","Subtract an earlier date from a later date known at the cutoff. Negative durations become missing.",(a,b)=>a>=b?a-b:null],
    pastMean:["Prior event mean","mean","Average events for this ID with period below 0. No history means a missing average."],
    pastCount:["Prior event count","count","Count earlier records for this ID. Without earlier events the count is zero."]
  };
  const unary=op=>["log","threshold","equal"].includes(op);
  const past=op=>op.startsWith("past");
  function describe(r,names){
    const [label,sign]=operations[r.op],x=names[r.a];
    if(past(r.op))return label;
    if(r.op==="log")return `ln(1 + ${x})`;
    return `${x} ${sign} ${unary(r.op)?r.value:names[r.b]}${r.op==="days"?" (days)":""}`;
  }
  function formula(r,row,history){
    if(past(r.op)){
      const x=(history??[]).map(e=>e.value);
      return r.op==="pastMean"?{val:x.length?mean(x):null,work:x.length?`(${x.join(" + ")}) / ${x.length}`:"No earlier events"}:{val:x.length,work:`Count of ${x.length} earlier events`};
    }
    const parse=r.op==="days"?day:num,x=parse(row[r.a]),y=unary(r.op)?r.value:parse(row[r.b]);
    const missing=x===null||(!unary(r.op)&&y===null);
    const v=missing?null:operations[r.op][3](x,y);
    const work=r.op==="log"?`ln(1 + ${row[r.a]??"missing"})`:`${row[r.a]??"missing"} ${operations[r.op][1]} ${unary(r.op)?r.value:(row[r.b]??"missing")}`;
    return {val:Number.isFinite(v)&&Math.abs(v)<1e60?v:null,work:work+(missing?" · missing operand":r.op==="ratio"&&y===0?" · cannot divide by zero":"")};
  }
  const safe=role=>["number","category","source"].includes(role);
  function canUse(b,r){
    if(past(r.op))return !!b.src.history;
    return [r.a,...unary(r.op)?[]:[r.b]].every(i=>safe(b.roles[i])&&i!==b.target);
  }
  Object.assign(P,{csv,sample,setup,num,day,profile,partition,operations,unary,past,describe,formula,safe,canUse});
}
{
  const F=window.FG,L=F.studio,P=L.pipeline,{mean,sum}=L,{num,profile,partition,past,canUse,unary,formula}=P;
  function prepare(b){
    const {src:{names,rows,d,history},roles,target,kind}=b;
    const parts=partition(b),{train,valid,test}=parts,all=[...train,...valid,...test];
    const profiles=names.map((k,j)=>{
      const values=train.map(i=>rows[i][j]);
      const p=profile(values,k);
      p.copy=j!==target&&values.every((v,i)=>v===rows[train[i]][target]);
      p.blocked=j===target||p.copy||b.mode==="group"&&j===b.splitKey||!!d&&[d.label,d.amount,"id"].includes(k);
      return p;
    });
    const regression=kind==="regression";
    if(regression&&all.some(i=>num(rows[i][target])==null))throw Error("Choose a numeric column or use classification for text labels.");
    if(!regression&&(b.labels.length>12||b.labels.length<2))throw Error("Use 2–12 classes. For a continuous quantity choose a numeric prediction.");
    const labels=regression?[]:b.labels.length===2?[b.labels.find(v=>v!==b.yes),b.yes]:b.labels;
    const counts=labels.map(l=>train.filter(i=>rows[i][target]===l).length);
    if(counts.some(n=>!n))throw Error("A class has no training rows. Choose another split or collect more examples.");
    const output=regression?"linear":labels.length===2?"sigmoid":"softmax";
    const actual=rows.map(r=>r[target]===null?null:regression?num(r[target]):labels.indexOf(r[target]));
    const t=train.map(i=>actual[i]),mu=regression?mean(t):0,sd=regression?Math.sqrt(L.ss(t,mu)/t.length):1;
    if(!sd)throw Error("The training target never changes. Pick another target or split.");
    const y=actual.map(v=>v===null?null:(v-mu)/sd);
    const notes=[],groups=[],columns=[];
    function add(label,values,category,source){
      const observed=train.map(i=>values[i]).filter(x=>x!=null),missing=train.length-observed.length;
      const levels=[...new Set(observed)].sort();
      const skip=message=>notes.push(`${label} · ${message} Excluded.`);
      if(!observed.length)return skip("No known training values.");
      if(category&&levels.length>20)return skip("More than 20 training categories. Check for identifiers.");
      if(levels.length===1&&(!missing||!category&&!b.flags))return skip("Constant in training.");
      const g={label,values,source,missing,category,first:columns.length,levels};
      const write=(name,encode,type)=>columns.push({name,encode,type,group:g});
      if(category){
        if(missing)levels.push(null);
        levels.forEach(v=>write(`${label} = ${v??"(missing)"}`,raw=>+(raw===v),"category"));
      }else{
        const sorted=observed.slice().sort((a,b)=>a-b);
        const fill=b.fill==="zero"?0:b.fill==="mean"?mean(observed):F.ml.quantile(sorted,.5);
        const complete=train.map(i=>values[i]??fill);
        const center=mean(complete),ss=L.ss(complete,center),scale=Math.sqrt(ss/train.length);
        const min=Math.min(...complete),max=Math.max(...complete);
        const offset=b.scaling==="raw"?0:b.scaling==="minmax"?min:center;
        const divisor=b.scaling==="raw"?1:b.scaling==="minmax"?max-min:scale;
        Object.assign(g,{fill,center,ss,scale,sorted,min,max,offset,divisor});
        if(scale>0&&levels.length>1)write(label,raw=>((raw??fill)-offset)/divisor,"number");
        if(b.flags&&missing)write(`${label} missing`,raw=>+(raw===null),"missing");
      }
      g.end=columns.length;
      if(g.end>64){columns.splice(g.first);return skip("This selection would exceed 64 inputs.");}
      groups.push(g);
    }
    roles.forEach((role,j)=>{
      if(!["number","category"].includes(role))return;
      if(profiles[j].blocked){notes.push(`${names[j]} is an ID, outcome or target copy. Excluded.`);return;}
      add(names[j],rows.map(r=>role==="number"?num(r[j]):r[j]),role==="category",{index:j});
    });
    b.recipes.forEach(r=>{
      if(!canUse(b,r)||(!past(r.op)&&(profiles[r.a].blocked||!unary(r.op)&&profiles[r.b].blocked))){
        notes.push(`${r.name} excluded because a source is unavailable.`);return;
      }
      add(r.name,rows.map((row,i)=>formula(r,row,history?.[i]).val),false,{recipe:r});
    });
    const encode=raw=>columns.map(col=>col.encode(raw(col.group)));
    const X=rows.map((_,i)=>encode(g=>g.values[i]));
    return {...parts,all,profiles,output,counts,labels,mu,sd,y,actual,X,groups,columns,notes,
      width:columns.length,out:output==="softmax"?labels.length:1,metric:regression?"RMSE":"Log loss",encode};
  }
  const modes={linear:"Linear",sigmoid:"Sigmoid",softmax:"Softmax",relu:"ReLU",tanh:"Tanh"};
  const presets={baseline:[],small:[4],stack:[8,4],wide:[16,8,4]};
  const architecture=key=>presets[key].map(width=>({width,act:"tanh"}));
  const defaults=()=>({lr:0.01,batch:32,optimizer:"adam",penalty:0.001});
  function decode(p,out){
    if(p.output==="linear")return out[0]*p.sd+p.mu;
    if(p.output==="sigmoid")return +(out[0]>=0.5);
    return out.indexOf(Math.max(...out));
  }
  function evaluate(p,ids,predict){
    let total=0,right=0;
    for(const i of ids){
      const output=predict(i),actual=p.actual[i],value=decode(p,output);
      if(p.output==="linear")total+=(value-actual)**2;
      else {
        total+=p.output==="sigmoid"?L.loss(output[0],actual):L.loss(output[actual],1);
        right+=+(actual===value);
      }
    }
    return {loss:p.output==="linear"?Math.sqrt(total/ids.length):total/ids.length,accuracy:p.output==="linear"?null:right/ids.length};
  }
  function constant(p){
    const probs=p.counts.map(n=>n/p.train.length);
    const out=p.output==="linear"?[0]:p.output==="sigmoid"?[probs[1]]:probs;
    return evaluate(p,p.valid,()=>out);
  }
  function fit(p,layers,options,seed,exclude=null){
    const X=exclude?p.X.map(x=>x.filter((_,j)=>j<exclude.first||j>=exclude.end)):p.X;
    const sizes=[X[p.train[0]].length,...layers.map(l=>l.width),p.out],activations=layers.map(l=>l.act);
    const net=L.network(sizes,activations,seed+311,p.output);
    if(!layers.length)for(const u of net.layers[0])u.w.fill(0);
    const rng=F.rng(seed+230),history=[];
    const predict=i=>net.forward(X[i]).at(-1);
    const score=ids=>evaluate(p,ids,predict);
    function record(){
      const train=score(p.train),valid=score(p.valid);
      if(!Number.isFinite(train.loss+valid.loss))throw Error("Unstable loss. Try a lower learning rate.");
      history.push({train,valid});
    }
    function epoch(){
      const order=L.shuffle(p.train,rng);
      for(let j=0;j<order.length;j+=options.batch){
        const end=Math.min(order.length,j+options.batch);
        for(let i=j;i<end;i++)net.accumulate(X[order[i]],p.y[order[i]]);
        net.apply(end-j,options);
      }
      record();
    }
    record();
    return {X,sizes,activations,net,history,epoch,score,predict};
  }
  const summary=run=>({epoch:run.history.length-1,best:run.history.reduce((a,h,i)=>h.valid.loss<run.history[a].valid.loss?i:a,0),...run.history.at(-1)});
  function trace(p,run,id,layer,unit){
    const values=run.net.forward(p.X[id]),out=values.at(-1),delta=Array(run.net.layers.length);
    delta[delta.length-1]=out.map((v,j)=>v-(p.output==="softmax"?+(p.y[id]===j):p.y[id]));
    for(let l=delta.length-2;l>=0;l--){
      delta[l]=values[l+1].map((a,j)=>{
        const slope={tanh:1-a*a,relu:+(a>0),sigmoid:a*(1-a)}[run.activations[l]];
        return slope*sum(run.net.layers[l+1].map((u,k)=>u.w[j]*delta[l+1][k]));
      });
    }
    const input=[...values[layer],1],weights=run.net.layers[layer][unit].w;
    return {values,out,input,weights,z:sum(input.map((x,k)=>x*weights[k])),a:values[layer+1][unit],error:delta[layer][unit],
      gradient:input.map(v=>v*delta[layer][unit]),outputError:delta.at(-1)};
  }
  function designCSV(p){
    const header=["record","split",...p.columns.map((_,i)=>"x"+(i+1)),"y"];
    return [header.join(","),...["train","valid","test"].flatMap(k=>p[k].map(i=>[i+1,k,...p.X[i],p.actual[i]].join(",")))].join("\r\n")+"\r\n";
  }
  Object.assign(P,{prepare,modes,presets,architecture,defaults,decode,evaluate,constant,fit,summary,trace,designCSV});
}
