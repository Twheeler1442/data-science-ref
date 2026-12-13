{
  const F=window.FG,L=F.studio,P=L.pipeline,{esc,tableMini:table}=F,{fmt:f,pct}=L;
  const {pick,button,box,math,note,rows,count}=P.ui;
  const activations={
    tanh:"tanh compresses scores to −1…1. With centered inputs it can represent a signed response. Large magnitudes flatten the curve and shrink gradients.",
    sigmoid:"An activation converts a score into the value passed on. Sigmoid squashes scores to 0…1. Useful as a soft gate. At either extreme its small slope can slow learning through many layers.",
    relu:"ReLU keeps a positive score and turns a negative one into zero. It can represent a threshold with a bend. A unit that stays negative stops receiving a gradient."
  };
  function head(p){
    if(p.output==="linear")return "One linear output estimates the scaled number. Minimize half squared error, then convert predictions to the original units and report RMSE.";
    if(p.output==="sigmoid")return `One sigmoid output estimates the probability of ${esc(p.labels[1])}. Its complement gives the other probability. Binary cross-entropy rewards assigning probability to the observed outcome.`;
    return `${p.out} output units produce one score per category. Softmax converts the scores into probabilities adding to one. Categorical cross-entropy rewards probability assigned to the observed class.`;
  }
  function label(b,p,index){
    return index<0?"Inputs":index===b.layers.length?`Output · ${P.modes[p.output]}`:`Hidden ${index+1}`;
  }
  function geometry(b,p,trace){
    const {sizes,net}=b.run;
    const h=254,w=130+Math.max(400,125*sizes.length),gap=(w-250)/(sizes.length-1);
    const max=8,visible=sizes.map(n=>Math.min(n,max));
    const point=(i,j)=>[190+gap*i,40+(j+.5)*185/visible[i]];
    const selected=(i,j)=>i===b.layer+1&&j===b.unitIndex;
    // Bound preview size and always show the selected neuron.
    const shown=sizes.map((n,i)=>{
      const focus=i===b.layer+1?b.unitIndex:i===b.layer&&b.weight<n?b.weight:0;
      return L.sequence(visible[i],j=>j===max-1?Math.max(j,focus):j);
    });
    let paths="",hot="",nodes="";
    shown.forEach((units,i)=>{
      const top=i===0?"Input":i===sizes.length-1?"Output":"Hidden "+i;
      nodes+=`<text x="${point(i,0)[0]}" y="18">${top} · ${sizes[i]}</text>`;
      if(sizes[i]>max)nodes+=`<text x="${point(i,0)[0]}" y="246">8 of ${sizes[i]}</text>`;
      units.forEach((u,j)=>{
        const [x,y]=point(i,j),value=trace.values[i][u];
        if(i>0)shown[i-1].forEach((from,k)=>{
          const [a,c]=point(i-1,k),weight=net.layers[i-1][u].w[from];
          const emphasis=selected(i,u)||selected(i-1,from);
          const edge=`<line x1="${a}" y1="${c}" x2="${x}" y2="${y}" stroke="var(--plot${weight<0?1:0})" opacity="${emphasis?0.86:0.12}" stroke-width="${emphasis?1.2+Math.min(3,Math.abs(weight)*1.8):1}"/>`;
          if(emphasis)hot+=edge;else paths+=edge;
        });
        const num=f(value,2),title=`${i===0?p.columns[u].name:top+" "+(u+1)} · ${f(value,5)}`;
        if(i===0){
          const name=p.columns[u].name;
          const short=name.length>19?name.slice(0,18)+"…":name;
          nodes+=`<text x="${x-36}" y="${y+4}" style="text-anchor:end;font-size:10px">x${u+1} ${esc(short)}</text>`;
        }
        nodes+=`<g data-do="${i?`node:${i-1}:${u}`:`input:${u}`}"><title>${esc(title)}</title>
          <rect x="${x-29}" y="${y-10}" width="58" height="20" rx="9" stroke="${selected(i,u)?"var(--gold)":"var(--line)"}" stroke-width="${selected(i,u)?3:1}" fill="${selected(i,u)?"var(--navy)":"var(--bg)"}"/>
          <text x="${x}" y="${y+4}" style="fill:${selected(i,u)?"white":"var(--ink)"}">${esc(num.length>8?value.toExponential(1):num)}</text></g>`;
      });
    });
    return `<div class="ds-graph"><svg role="img" aria-label="Current activations by layer, with connections to the chosen neuron highlighted" viewBox="0 0 ${w} ${h}" style="min-width:${w}px">${paths}${hot}${nodes}</svg></div>
    <div class="ds-sub"><span class="ds-dot"></span> Positive weight <span class="ds-dot ds-neg"></span> Negative weight. Thicker highlighted lines mean larger absolute weights. Scroll across wider networks. Tap an input to see its calculation, or a neuron to trace it. Up to eight values are visible per layer. The menus include every unit.</div>`;
  }
  function summaryTable(b,p){
    const sizes=b.run.sizes,params=sizes.slice(1).map((n,i)=>(sizes[i]+1)*n);
    return table(["Stage","Values per row","Weights + biases","Learned parameters"],sizes.map((n,i)=>[label(b,p,i-1),n,i?`${sizes[i-1]} × ${n} + ${n}`:"Only data",i?params[i-1]:0]))+
      math(`One row · ${sizes.join(" → ")}\nTrainable values · ${params.join(" + ")} = ${L.sum(params)}\nTraining examples · ${p.train.length}`)+
      `<p>A weight controls one connection. A bias shifts a unit’s score even when its inputs are zero. The optimizer learns these numbers. You set the layer count, widths and activations in advance, so they’re called hyperparameters.</p>`;
  }
  function presets(){
    const presets=[["baseline","No hidden layers"],["small","4 units"],["stack","8 → 4"],["wide","16 → 8 → 4"]];
    return `<div class="ds-row">${presets.map(([id,title])=>button("preset:"+id,title)).join("")}</div>
      <p class="ds-sub">Pick a hidden-layer layout. Changing it restarts training and keeps the split. Edit individual layers below the diagram.</p>`;
  }
  function stageControl(b,p){
    const expl=b.layers.length===0?"A weighted sum alone is a useful baseline. It can fit a straight relationship or linear class boundary. Scale up only if validation performance supports it.":"A layer is a group of units computed in parallel. In a dense layer, each unit uses every number from the preceding layer. An activation is the rule that turns its score into a value for the next layer. Without nonlinear activations, stacking dense layers would still give a single linear transformation plus a bias.";
    const cards=b.layers.map(({width,act},i)=>{
      const n=b.run.sizes[i];
      const why=i===0?`Here ${width} ${width===1?"unit learns a weighted combination":"units can learn different combinations"} of ${n} features. Each has ${n} incoming weights and a bias. Random weights allow units to specialize. A first layer with four units is a small trial you can compare with a linear model.`:`Each unit combines responses from hidden layer ${i}. ${width<n?"Narrowing compresses those patterns and can discard useful detail.":width>n?"Widening gives more room for combinations at the cost of extra weights.":"Equal width adds another transformation without reducing the number of values."}`;
      return box(`Hidden layer ${i+1} · ${n} in, ${width} out`,`
        <div class="ds-form">${pick("Width · units","width:"+i,[1,2,3,4,6,8,12,16,24,32],width)}${pick("Activation","act:"+i,[["tanh","tanh"],["relu","ReLU"],["sigmoid","Sigmoid"]],act)}</div>
        <p>${why}</p><p>${activations[act]}</p>`);
    }).join("");
    return `${note("Input layer · "+p.width+" numbers",`One position for each encoded column of X. With a batch of ${b.settings.batch} records, a full input matrix is ${b.settings.batch} × ${p.width}. Input width comes from the data. Hidden width is your design choice.`)}
      <p>${expl}</p><div class="ds-grid">${cards}</div>
      <div class="ds-row">${b.layers.length<4?button("push","+ Add hidden layer"):""}${b.layers.length?button("pop","Remove last hidden layer"):""}</div>
      ${note(`Output layer · ${P.modes[p.output]}`,head(p))}`;
  }
  function inspect(b,p,t){
    const {layer:l,unitIndex:u,weight:j}=b;
    const final=l===b.layers.length,fn=final?p.output:b.layers[l].act;
    const inputNames=l===0?p.columns.map(col=>col.name):t.input.slice(0,-1).map((_,j)=>`Hidden ${l} · unit ${j+1}`);
    inputNames.push("Bias");
    const source=pick("Layer","layer",b.run.sizes.slice(1).map((n,i)=>[i,label(b,p,i)]),l);
    const unit=pick("Neuron","unitIndex",b.run.net.layers[l].map((_,k)=>[k,final&&p.output==="softmax"?p.labels[k]:`Unit ${k+1}`]),u);
    const weights=pick("Connection","weight",inputNames.map((s,i)=>[i,s]),j);
    const map={sigmoid:"1 / (1 + exp(−z))",tanh:"tanh(z)",relu:"max(0, z)",linear:"z",softmax:"exp(z) / Σ exp(scores)"};
    const body=table(["Source","Value","Weight","Product"],t.input.map((x,k)=>[inputNames[k],f(x,5),f(t.weights[k],5),f(x*t.weights[k],5)]),{rowCls:r=>r[0]===inputNames[j]?"ds-hot":""});
    const score=t.input[j]*t.weights[j],target=p.y[b.row],out=t.out;
    const actualLoss=p.output==="linear"?.5*(out[0]-target)**2:p.output==="sigmoid"?L.loss(out[0],target):L.loss(out[target],1);
    const error=p.output==="softmax"?"class probability minus its 0/1 indicator":"prediction minus target";
    return box("Trace a single connection",`<div class="ds-form">${source}${unit}${weights}</div>
      ${l===0&&j<p.width?button("input:"+j,"Rebuild x"+(j+1)+" from the raw row"):""}
      <p>Multiply one incoming value by its weight. A positive product raises the score. A negative product lowers it. The bias uses a constant input of 1.</p>
      ${math(`${inputNames[j]} · ${f(t.input[j],5)} × ${f(t.weights[j],5)} ≈ ${f(score,5)}\nSum of all products including the bias → z ≈ ${f(t.z,5)}\n${P.modes[fn]} · ${map[fn]} ≈ ${f(t.a,5)}`)}
      <p>${final?head(p):`The value ${f(t.a,5)} is one learned feature. It becomes input ${u+1} to every neuron in the next layer. Hidden units have no assigned meaning like “loyalty.” Their weights come from reducing prediction errors.`}</p>
      <details class="ds-solution" open><summary>Every input to this neuron</summary>${body}</details>
      <details class="ds-solution"><summary>How does this connection learn?</summary>
      <p>The final error signal is ${error}. At a hidden neuron, sum the downstream errors multiplied by the connection weights and multiply by the activation’s slope. This is backpropagation.</p>
      ${math(`Row loss ≈ ${f(actualLoss,6)}\nOutput error · [${t.outputError.map(v=>f(v,4)).join(", ")}]\nSelected neuron’s error δ ≈ ${f(t.error,5)}\nWeight gradient = δ × input = ${f(t.input[j],5)} × ${f(t.error,5)} ≈ ${f(t.gradient[j],6)}`)}
      <p>For plain SGD on this row alone, without a penalty, the new weight would be ${f(t.weights[j],5)} − ${b.settings.lr} × (${f(t.gradient[j],5)}) ≈ <b>${f(t.weights[j]-b.settings.lr*t.gradient[j],5)}</b>. The real optimizer uses training batches. ${p.valid.includes(b.row)?"This validation example is never used for an update.":""}</p></details>`);
  }
  const reference=()=>`<details class="ds-box"><summary>When would I use other types of layers?</summary>
    <p>This builder trains fully connected networks for tables. These other choices depend on the structure of the data.</p>
    ${table(["Layer","What it does","When to consider it"],[
      ["Dense","Combines every input with learned weights.","A row of account features or a final prediction."],
      ["Convolution","Reuses filters at different positions.","Local patterns in images or adjacent readings. Ordinary column order usually has no spatial meaning."],
      ["Pooling","Summarizes neighboring values.","Keep a maximum or local average while reducing a spatial grid."],
      ["Embedding","Looks up a learned vector for each category.","Many repeated categories such as products. A unique row ID is easy to memorize."],
      ["LSTM or GRU","Updates memory one observation at a time.","Ordered events when earlier events change the meaning of later ones."],
      ["Self-attention","Learns which other positions to combine for each item.","Longer sequences with important distant relationships. Mask future events when predicting the next one."],
      ["Dropout","Randomly zeros a fraction of activations during training.","Regularization when training error falls but validation error worsens. Disabled for prediction."],
      ["Batch normalization","Rescales activations with batch statistics, then learns a scale and offset.","Deeper networks with representative batches. Prediction uses accumulated statistics."]])}</details>`;
  function follow(b,p,t){
    const l=b.layer,j=b.weight,final=l===b.layers.length;
    const bias=t.weights.at(-1),isBias=j===t.input.length-1;
    const title=final?"Output · make a prediction":`Hidden layer ${l+1} · ${l?"combine earlier signals":"combine the inputs"}`;
    const start=isBias?"Bias":l===0?p.columns[j].name:`Neuron ${j+1} of layer ${l}`;
    const clue=l?`This neuron receives all ${t.input.length-1} signals from the previous layer. Each one carries a combination of earlier inputs.`:
      `This neuron reads ${p.width} numbers from row ${b.row+1}. For each one, multiply its value in the Matrix by the weight on that connection. Add those pieces together.`;
    const activation=final?p.output:b.layers[l].act;
    const explain={
      tanh:"Tanh keeps the sign and squeezes the sum between −1 and 1.",
      relu:"ReLU sends zero for a negative sum and keeps a positive sum.",
      sigmoid:"Sigmoid turns the sum into a value between zero and one.",
      softmax:"Softmax compares all the final scores and divides the probability among the classes.",
      linear:"The last neuron passes the sum through unchanged. We trained on answers measured in standard deviations, so we need to undo that step."
    };
    const predicted=p.output==="linear"?`${f(t.out[0],5)} × ${f(p.sd,5)} + ${f(p.mu,5)} ≈ ${f(P.decode(p,t.out),4)}. Multiply by the training spread and add the training average to recover the original units.`:
      `The model estimates ${pct(t.a,2)} for ${esc(b.src.names[b.target])} = ${esc(p.labels[p.output==="sigmoid"?1:b.unitIndex])}.`;
    const next=final?"Next · Train the model →":l+1===b.layers.length?"Follow it to the output →":`Follow it to hidden layer ${l+2} →`;
    const from=t.input[j]*t.weights[j];
    return `<div id="ds-path">${box(title,`
      <p>${clue} A bias is an extra starting value that can shift the sum even when the inputs are zero.</p>
      ${math(`Row ${b.row+1} · ${start} → neuron ${b.unitIndex+1}\n${isBias?"":`${f(t.input[j],5)} × weight (${f(t.weights[j],5)}) ≈ ${f(from,5)}\nOther inputs together ≈ ${f(t.z-bias-from,5)}\n`}Total from inputs ${f(t.z-bias,5)} + bias (${f(bias,5)}) ≈ ${f(t.z,5)}\n${P.modes[activation]} → ${f(t.a,5)}`)}
      <p>${explain[activation]} ${final?predicted:`The result, <b>${f(t.a,5)}</b>, goes to every neuron in the next layer. Follow it to see how the next neuron uses it.`}</p>
      <div class="ds-row">${l?button("walk:"+(l-1),"← Previous layer"):button("input:"+(isBias?0:j),"← See the input")}
      ${button(final?"step:6":"walk:"+(l+1),next,"pri")}</div>`,"ds-tint")}</div>`;
  }
  P.pages[5]=(b,p)=>{
    const t=P.trace(p,b.run,b.row,b.layer,b.unitIndex);
    return `<p class="ds-lead">Read from left to right. Each column is a layer and each number is its value for one row. Your matrix fixes the input count and your question fixes the output count. You choose the hidden layers.</p>
      ${box("Follow one forward pass",presets()+rows(b,p)+geometry(b,p,t)+`<div class="ds-row"><b>Epoch ${b.run.history.length-1}</b>${!b.final?button("train:1","Train one epoch","pri"):"Test scored"}${button("reset","Reset weights")}</div>${P.running}
        ${note("A prediction for row "+(b.row+1),`${b.run.history.length===1?"These weights are untrained. Train an epoch to see what changes. ":""}${p.output==="linear"?`Multiply ${f(t.out[0],5)} by the training target SD (${f(p.sd,4)}) and add its mean (${f(p.mu,4)}) to get ${f(P.decode(p,t.out),4)}.`:p.output==="sigmoid"?`The last number estimates a ${pct(t.out[0],2)} chance of ${esc(b.src.names[b.target])} = ${esc(p.labels[1])}. The other class gets ${pct(1-t.out[0],2)}.`:p.labels.map((v,i)=>esc(v)+" "+pct(t.out[i],2)).join(" · ")}`)}`)}
      ${follow(b,p,t)}
      ${box("Design the network",stageControl(b,p))}
      <div id="ds-connection">${inspect(b,p,t)}</div>
      ${box("Count what the network must learn",summaryTable(b,p))}${reference()}
      ${box("How many hidden layers should I use?",`Start with no hidden layer. Add one small layer if a threshold or interaction seems plausible. A second layer can combine several learned patterns. Compare the same validation rows. When the deeper network improves training alone, keep the simpler one or try stronger regularization. <div>${button("step:6","Compare networks in Training →")}</div>`)}`;
  };
}
{
  const F=window.FG,L=F.studio,P=L.pipeline,{esc,tableMini:table}=F,{fmt:f,pct}=L;
  const {pick,button,box,math,note,rows,count}=P.ui;
  function compare(b,p){
    const trials=b.compare;
    const top=trials?.reduce((best,v)=>v.valid.loss<best.valid.loss?v:best);
    return box("Do additional layers help?",`<p>Compare a linear score, one hidden layer of four units, and two hidden layers of eight and four. Start small because each extra weight must be estimated from the same examples. Each uses the same inputs, split, optimizer and 10 epochs. Hidden layers use tanh.</p>
      ${button("compare","Run three architectures","pri")}
      ${trials?table(["Shape","Weights + biases","Training "+p.metric,"Validation "+p.metric],trials.map(t=>[t.sizes.join(" → "),L.sum(t.sizes.slice(1).map((n,i)=>n*(t.sizes[i]+1))),f(t.train.loss,5),f(t.valid.loss,5)]))+
        `<p><b>${top.sizes.join(" → ")}</b> has the lowest validation loss on this run. Prefer a simpler model if scores are close. Check several seeds and more data before treating a small margin as reliable.</p>
        <div class="ds-row">${trials.map((t,i)=>t.run?button("use:"+i,"Use "+t.sizes.join(" → ")):"").join("")}</div><small>Choose a shape to load its trained weights into your current model.</small>`:""}`);
  }
  P.pages[6]=(b,p)=>{
    const {run,settings:s}=b,{epoch,best,train,valid}=P.summary(run),u=run.net.lastUpdate;
    const batches=Math.ceil(p.train.length/s.batch);
    const experiment=box("Watch the loss",`<div class="ds-meters">${count("Epoch",epoch)}${count("Train "+p.metric,f(train.loss,4))}${count("Validation "+p.metric,f(valid.loss,4))}</div>
      <div class="ds-row">${!b.final?[1,5,20].map(n=>button("train:"+n,`+${n} epoch${n===1?"":"s"}`,n===1?"pri":"")).join(""):"Scored on test rows"}${button("reset","Reset weights")}</div>
      <div class="ds-chart">${epoch?L.lines(["train","valid"].map(k=>run.history.map((h,i)=>[i,h[k].loss])),"Epoch",p.metric,["Training","Validation"]):"<p>The initial measurement uses untrained weights. Start with one epoch.</p>"}</div>
      ${note(`Best validation · epoch ${best} at ${f(run.history[best].valid.loss,5)}`,`Lower is better. If training loss keeps falling but validation worsens for several epochs, stop. To recover a previous epoch, reset and replay the same settings. The final test uses your current weights.`)}`);
    const config=box("What determines an update?",`<div class="ds-form">
      ${pick("Optimizer","setting:optimizer",[["adam","Adam"],["sgd","Mini-batch SGD"]],s.optimizer)}
      ${pick("Learning rate η","setting:lr",[.001,.005,.01,.03,.1],s.lr)}
      ${pick("Batch size","setting:batch",[4,8,16,32,64],s.batch)}
      ${pick("L2 penalty λ","setting:penalty",[0,.001,.01,.1],s.penalty)}</div>
      <p><b>Optimizer.</b> ${s.optimizer==="adam"?"Adam uses running averages of gradients and squared gradients, adapting each weight’s step.":"SGD takes a step opposite the batch’s average gradient after adding the penalty."}</p>
      <p><b>Learning rate.</b> Start at 0.01 for a visible change. Lower it if loss oscillates. Too small a step needs more epochs.</p>
      <p><b>Batch.</b> Average gradients over up to ${s.batch} rows before updating. A full pass over ${p.train.length} shuffled training rows takes ${batches} updates. Larger batches smooth the direction but give fewer updates.</p>
      <p><b>L2.</b> Add λ × weight to each weight gradient. This discourages large weights. Too much shrinkage can erase useful signal. Biases are exempt.</p>
      <small>Changing settings restarts training and clears comparisons.</small>`);
    return `<p class="ds-lead">${run.sizes.join(" → ")} · Fit on training rows. Use validation to decide which settings are worth keeping. Leave the test rows closed.</p>
      ${P.running}<div class="ds-grid">${experiment}${config}</div>
      ${u?box("Follow a real weight change",`<p>For each batch, run the inputs forward, measure errors, send gradients backward and update the weights. This is the latest update for the connection from ${esc(p.columns[0].name)} to the first unit.</p>`+math(`Update ${u.t} · ${u.n} training rows\nGradient = ${f(u.dataGrad,6)} + (${s.penalty} × ${f(u.before,6)}) ≈ ${f(u.dataGrad+s.penalty*u.before,6)}\nWeight = ${f(u.before,6)} − ${s.lr} × (${f(u.direction,6)}) ≈ ${f(u.after,6)}`)+`<p>${s.optimizer==="adam"?"Adam divides its bias-corrected first moment by the square root of the corrected second moment plus ε. This changes the direction’s magnitude.":"SGD uses the gradient directly."}</p>${button("step:5","Trace the updated layers")}`):""}
      ${compare(b,p)}`;
  };
  function predict(b,p){
    const id=b.row,example=b.src.rows[id],row=b.custom??=example.slice();
    const used=new Set();
    for(const g of p.groups){
      const {index,recipe:r}=g.source;
      if(!r)used.add(index);
      else if(!P.past(r.op)){used.add(r.a);if(!P.unary(r.op))used.add(r.b);}
    }
    const controls=Array.from(used).map(j=>{
      const pr=p.profiles[j],label=b.src.names[j],key="custom:"+j;
      if(pr.type==="category"&&pr.unique<=20){
        const options=[...new Set([row[j],...pr.obs])].filter(v=>v!=null);
        return pick(label,key,[["","Missing"],...options.map(v=>[v,v])],row[j]??"");
      }
      return `<label class="ds-field"><span>${esc(label)}</span><input data-param="${key}" type="${pr.type==="date"?"date":pr.type==="number"?"number":"text"}" step="any" placeholder="Missing" value="${esc(row[j]??"")}"></label>`;
    }).join("");
    return box("Change one observation",rows(b,p)+
      `<p>Start from a real row in this experiment. Edit a value to recalculate the derived inputs. The training statistics, historical events and weights stay fixed. Hold everything else constant and interpret the difference as a sensitivity check. It cannot establish causation.</p><div class="ds-form">${controls}</div>
      <div id="ds-prediction">${P.prediction(b,p)}</div>`);
  }
  P.prediction=(b,p)=>{
    const row=b.custom,id=b.row;
    const x=p.encode(g=>{
      const {index,recipe}=g.source;
      if(recipe)return P.formula(recipe,row,b.src.history?.[id]).val;
      return g.category?row[index]:P.num(row[index]);
    });
    const out=b.run.net.forward(x).at(-1);
    const show=v=>p.output==="linear"?f(P.decode(p,v),4):p.output==="sigmoid"?`${pct(v[0],2)} for ${p.labels[1]}`:`${p.labels[P.decode(p,v)]} (${pct(Math.max(...v),2)})`;
    const values=x.map((v,j)=>[p.columns[j].name,f(p.X[id][j],5),f(v,5)]);
    return `<div class="ds-meters">${count("Original prediction",show(b.run.predict(id)))}${count("Edited prediction",show(out))}</div>
      <p>${button("rowReset","Restore original values")}</p>
      ${p.output==="softmax"?table(["Class","Probability"],p.labels.map((k,j)=>[k,pct(out[j],2)])):""}
      <details class="ds-solution"><summary>Which model inputs changed?</summary>${table(["Input","Original","Edited"],values)}</details>`;
  };
  P.pages[7]=(b,p)=>{
    const epoch=b.run.history.length-1;
    const result=b.final?`<div class="ds-meters">${count("Rows",p.test.length)}${count("Test "+p.metric,f(b.final.loss,5))}${p.output!=="linear"?count("Accuracy",pct(b.final.accuracy)):""}</div>`:epoch?button("score",`Freeze and score ${p.test.length} test rows`,"pri"):button("step:6","Train before scoring","pri");
    return `<p class="ds-lead">Predict ${esc(b.src.names[b.target])} from ${p.width} numerical inputs. ${epoch?`Weights trained for ${epoch} epochs.`:"The weights are untrained. Treat these predictions as illustrations only."}</p>
    ${predict(b,p)}
    ${box("Estimate performance on unseen rows",`<p>Choose inputs and layers first. Score once to estimate generalization. Once you tune on this test score, use a fresh independent sample for a final estimate.</p>${result}${b.seen&&!b.final?"<p>You have already inspected test performance for this data. Further tests are exploratory.</p>":""}`)}
    ${box("Reproduce the forward pass",`<p>Download the numeric matrix and a plain Python script containing the current weights. Save both together and run <code>python predict.py</code>. It prints each layer’s values on the traced row. The matrix contains transformed records. The script includes field names and class labels. Keep both private if they came from your own data.</p><div class="ds-row">${button("export","Download matrix")}${button("python","Download predict.py")}</div>`)}`;
  };
  P.python=(b,p)=>{
    // JSON is embedded as a single quoted data literal. User text is never executable code.
    const spec={names:p.columns.map(c=>c.name),labels:p.labels,mu:p.mu,sd:p.sd,record:b.row+1,
      layers:b.run.net.layers.map((units,i)=>({weights:units.map(u=>u.w),activation:b.run.activations[i]??p.output}))};
    const literal=JSON.stringify(JSON.stringify(spec)).replace(/[\u0085\u2028\u2029]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
    return `"""Inspect a trained or initialized network on the exported numeric matrix."""
import csv
import json
import math
from pathlib import Path

model = json.loads(${literal})
with Path(__file__).with_name("model_matrix.csv").open(newline="", encoding="utf-8") as src:
    row = next(r for r in csv.DictReader(src) if int(r["record"]) == model["record"])
x = [float(row[f"x{j+1}"]) for j in range(len(model["names"]))]
print("Model inputs", list(zip(model["names"], x)))

def sigmoid(z):
    if z < 0:
        return math.exp(z) / (1 + math.exp(z))
    return 1 / (1 + math.exp(-z))

for layer in model["layers"]:
    # The last weight multiplies the bias input of 1.
    z = [sum(a * w for a, w in zip(x, weights[:-1])) + weights[-1]
         for weights in layer["weights"]]
    kind = layer["activation"]
    if kind == "softmax":
        exp = [math.exp(v - max(z)) for v in z]
        x = [v / sum(exp) for v in exp]
    else:
        activate = {"relu": lambda v: max(v, 0), "tanh": math.tanh,
                    "sigmoid": sigmoid, "linear": lambda v: v}[kind]
        x = [activate(v) for v in z]
    print(kind, x)

if kind == "linear":
    print("Predicted value", model["mu"] + model["sd"] * x[0])
else:
    probabilities = [1 - x[0], x[0]] if kind == "sigmoid" else x
    print("Class probabilities", list(zip(model["labels"], probabilities)))
`;
  };
}
