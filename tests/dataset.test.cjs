const {test}=require("node:test")
const assert=require("node:assert/strict")
const vm=require("node:vm")
const fs=require("node:fs")
const path=require("node:path")
const os=require("node:os")
const {execFileSync}=require("node:child_process")
const FG={routes:{},labs:[],esc:String,md:String,hl:String}
const context=vm.createContext({
  window:{FG,innerWidth:1200},
  document:{createElement:()=>({style:{}}),documentElement:{appendChild(){}}}
})
for(const name of ["engine","studio/core","studio/fit","studio/inference","studio/charts","studio/workspace","studio/catalog","studio/network","studio/pipeline","studio/builder","studio/builder-data","studio/builder-layers"]){
  vm.runInContext(fs.readFileSync(path.join(__dirname,"..",name+".js"),"utf8"),context,{filename:name})
}
const L=FG.studio,P=L.pipeline
const close=(x,y,eps=1e-9)=>assert.ok(Math.abs(x-y)<eps,`${x} vs ${y}`)
const sample=(key="fiber")=>P.sample(L.generate({key,n:320,seed:42}))
const custom=(rows,header)=>P.setup(P.csv([header,...rows].join("\n")))
test("CSV quotes, line breaks, missing markers and validation",()=>{
  const src=P.csv('\uFEFF"full,name",x,y\r\n"a,b",NULL,yes\r\n"c ""d""",N/A,no\r\n"x\ny",,yes\r\nz,6,no')
  assert.equal(src.names[0],"full,name")
  assert.equal(src.rows[0][0],"a,b")
  assert.equal(src.rows[1][0],'c "d"')
  assert.equal(src.rows[2][0],"x\ny")
  assert.ok(src.rows.slice(0,3).every(r=>r[1]===null))
  assert.throws(()=>P.csv('a,b\n"x,y'),/closing quote/)
  assert.throws(()=>P.csv("a,a\nx,y"),/unique/)
  assert.throws(()=>P.csv("a,b\n1,2\n3,4\n5,6\n7,8,9"),/fields/)
  assert.throws(()=>P.csv("a,b\n"+"1,2\n".repeat(3001)),/3,000/)
  assert.throws(()=>P.csv("a,b\n"+"1".repeat(1048576)),/1 MB/)
})
test("train-only medians, standardization, flags, novel classes and leakage checks",()=>{
  const b=custom(Array.from({length:20},(_,i)=>`2026-02-${String(i+1).padStart(2,"0")},${i===1?"":i},${i%2?"A":"B"},${i%2},${i%2}`),"day,x,group,copy,y")
  assert.equal(P.prepare(b).width,0)
  b.mode="time"
  b.roles[1]="number";b.roles[2]="category";b.roles[3]="number"
  const p=P.prepare(b)
  assert.equal(p.train.length,13)
  assert.equal(p.groups[0].fill,6.5)
  assert.equal(p.X[1][1],1)
  assert.equal(p.profiles[3].copy,true)
  assert.equal(p.width,4)
  const z=p.train.map(i=>p.X[i][0])
  close(L.mean(z),0)
  close(L.ss(z)/z.length,1)
  for(const i of [...p.valid,...p.test]){b.src.rows[i][1]="999";b.src.rows[i][2]="future"}
  const after=P.prepare(b)
  assert.equal(after.groups[0].fill,6.5)
  assert.equal(after.groups[0].scale,p.groups[0].scale)
  assert.deepEqual(Array.from(after.X[19].slice(2)),[0,0])
  assert.ok(p.train.every(i=>JSON.stringify(p.X[i])===JSON.stringify(after.X[i])))
  b.src.rows[19][4]=null
  assert.equal(P.prepare(b).all.includes(19),false)
})
test("group and time splits respect repeated units and dates",()=>{
  const b=custom(Array.from({length:60},(_,i)=>`${i%10},2025-10-${String(i%10+1).padStart(2,"0")},${i%3}`),"id,day,y")
  b.roles[0]="number"
  for(const [mode,col] of [["group",0],["time",1]]){
    b.mode=mode;b.splitKey=col
    const p=P.prepare(b)
    const splits=[p.train,p.valid,p.test].map(ids=>new Set(ids.map(i=>b.src.rows[i][col])))
    assert.equal(splits.reduce((n,g)=>n+g.size,0),10)
    assert.equal(new Set(p.all).size,60)
    if(mode==="time")assert.deepEqual([...splits[0]],[...splits[0]].sort())
    else assert.equal(p.width,0)
  }
  b.src.rows[4][1]="2025-02-31"
  assert.throws(()=>P.prepare(b),/complete dates/)
})
test("engineered features use eligible, correctly timed inputs",()=>{
  const calc=(op,a,b)=>P.formula({op,a:0,b:1,value:2},[a,b]).val
  assert.equal(calc("ratio","120","40"),3)
  assert.equal(calc("ratio","120","0"),null)
  assert.equal(calc("ratio",null,"2"),null)
  assert.equal(calc("days","2024-03-01","2024-02-28"),2)
  assert.equal(calc("threshold","2"),1)
  assert.equal(calc("equal","3"),0)
  assert.equal(calc("log","-4"),null)
  assert.equal(P.formula({op:"pastCount"},[],[]).val,0)
  assert.equal(P.formula({op:"pastMean"},[],[]).val,null)
  const b=P.setup(sample())
  assert.ok(b.src.history.flat().every(e=>e.period<0))
  assert.equal(P.prepare(b).width,7)
  b.recipes.push(P.getRecipe(b,P.prepare(b),"1"))
  const p=P.prepare(b)
  assert.equal(p.width,8)
  const g=p.groups.at(-1)
  assert.equal(g.label,"cost_per_mbps")
  close(g.values[0],b.src.d.rows[0].bill/b.src.d.rows[0].speed)
  b.roles[g.source.recipe.a]="later"
  assert.ok(P.prepare(b).notes.some(s=>s.includes("unavailable")))
})
function make(kind){
  if(kind==="softmax"){
    const b=custom(Array.from({length:65},(_,i)=>`${i%5},${i%4},${["red","green","blue"][i%3]}`),"__proto__,<b>text</b>,y")
    b.roles[0]="number";b.roles[1]="category"
    return b
  }
  const src=sample()
  return P.setup(src,src.names.indexOf(kind==="linear"?"revenue":"churn"))
}
for(const kind of ["linear","sigmoid","softmax"]){
  test(`${kind} gradients match neuron trace, backprop and finite differences`,()=>{
    const b=make(kind),p=P.prepare(b)
    assert.equal(p.output,kind)
    const run=P.fit(p,[{width:3,act:"tanh"},{width:2,act:"sigmoid"}],P.defaults(),42)
    const i=p.train[0],y=p.y[i]
    const loss=()=>{
      const out=run.predict(i)
      if(kind==="linear")return .5*(out[0]-y)**2
      return kind==="sigmoid"?L.loss(out[0],y):L.loss(out[y],1)
    }
    run.net.accumulate(p.X[i],y)
    run.net.layers.forEach((layer,l)=>layer.forEach((unit,u)=>{
      const t=P.trace(p,run,i,l,u)
      unit.w.forEach((w,j)=>{
        const eps=1e-5
        unit.w[j]=w+eps
        const high=loss()
        unit.w[j]=w-eps
        const low=loss()
        unit.w[j]=w
        close(t.gradient[j],unit.grad[j])
        close((high-low)/(2*eps),unit.grad[j],1e-6)
      })
    }))
    if(kind==="softmax")close(L.sum(run.predict(i)),1)
  })
  test(`${kind} Python export reproduces browser forward pass`,t=>{
    const b=make(kind),p=P.prepare(b)
    b.row=p.valid[0]
    b.run=P.fit(p,P.architecture("stack"),P.defaults(),42)
    b.run.epoch()
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),"guide-test-"))
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
    p.columns[0].name='x")\\\nraise Exception("untrusted")\n#\u2028'
    fs.writeFileSync(path.join(dir,"model_matrix.csv"),P.designCSV(p))
    fs.writeFileSync(path.join(dir,"predict.py"),P.python(b,p))
    const result=execFileSync("python3",["predict.py"],{cwd:dir,encoding:"utf-8"})
    const line=result.split("\n").find(s=>s.startsWith(kind+" "))
    const output=JSON.parse(line.slice(kind.length))
    output.forEach((v,j)=>close(v,b.run.predict(b.row)[j]))
    if(kind==="linear")close(+result.trim().split(" ").at(-1),P.decode(p,b.run.predict(b.row)))
  })
}
test("all ten demo datasets support the preset features and both outputs",()=>{
  for(const key of Object.keys(L.datasets)){
    const src=sample(key)
    for(const target of [src.d.label,src.d.amount]){
      const b=P.setup(src,src.names.indexOf(target)),p=P.prepare(b)
      for(let i=0;i<4;i++)b.recipes.push(P.getRecipe(b,p,String(i)))
      const full=P.prepare(b)
      assert.equal(full.notes.length,0)
      const fit=P.fit(full,P.architecture("small"),P.defaults(),b.seed)
      fit.epoch()
      assert.ok(Number.isFinite(fit.score(p.valid).loss))
    }
  }
})
test("pasted spreadsheet rows use tabs, including headers and values with commas",()=>{
  const src=P.csv('days\t"sales, gross"\tanswer\r\n4\t10\tno\r\n3\t20\tyes\r\n6\t\tno\r\n2\t33\tyes')
  assert.equal(src.names[1],"sales, gross")
  assert.equal(src.rows[2][1],null)
  assert.equal(src.rows[3][2],"yes")
  assert.equal(P.csv('"sales\tgroup",ok\n11,1\n12,0\n13,0\n14,1').names.length,2)
})
test("normalization learns only from training rows and does not rescale flags",()=>{
  const b=custom(Array.from({length:20},(_,i)=>`2026-02-${String(i+1).padStart(2,"0")},${i===1?"":i},${i%2}`),"day,x,y")
  b.mode="time";b.roles[1]="number";b.scaling="minmax";
  const p=P.prepare(b)
  assert.equal(p.width,2)
  assert.equal(p.train.length,13)
  close(p.X[0][0],0)
  close(p.X[12][0],1)
  close(p.X[1][0],6.5/12)
  assert.equal(p.X[1][1],1)
  assert.equal(p.X[2][1],0)
  close(p.X[19][0],19/12)
  b.src.rows[19][1]="999"
  const next=P.prepare(b)
  close(next.X[19][0],999/12)
  assert.deepEqual(next.X.slice(0,13),p.X.slice(0,13))
  b.scaling="raw"
  const raw=P.prepare(b)
  close(raw.X[19][0],999)
  close(raw.X[1][0],6.5)
})
