const test=require("node:test");
const assert=require("node:assert/strict");
const M=require("../studio/visual-math.js");
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-7, x+" ≠ "+y);

test("OLS passes through the centroid and fits an exact line",()=>{
  const m=M.fit([[1,4],[2,7],[3,10]]);
  close(m.predict(4),13);
  close(m.mse,0);
  close(M.fit([[1,4],[2,2],[3,12]]).predict(2),6);
});
test("optimizer first steps, momentum recurrence and oscillation",()=>{
  const h=M.race(1,2);
  close(h[1][0],0);
  close(h[2][1],-3.2);
  close(h[1][2],3);
  close(M.race(2,40)[40][0],4);
});
test("classification calls on equality and prices both errors",()=>{
  assert.deepEqual(M.costs([[50,0],[51,1],[49,1]],50,8,2),{fn:1,fp:1,total:10});
});
test("different starts can converge to different local optima",()=>{
  const x=[5,6,7,8,22,24,26,28,65,66,68,69];
  assert.ok(M.cluster(x,[5,22,65],5).error<M.cluster(x,[5,65,69],5).error);
});
test("PCA preserves all centered collinear variation along the leading axis",()=>{
  const x=[[-1,-2],[1,2]];
  const r=M.project(x,0);
  close(r.lost,8);
  close(M.project(x,r.best).fraction,1);
});
test("attention normalizes large equal logits and preserves value order",()=>{
  const keys=[[1,0],[0,1]];
  close(M.attention([500,500],keys,[1,3],.2).output,2);
  assert.ok(M.attention([1,0],keys,[1,3],1).output<2);
});
