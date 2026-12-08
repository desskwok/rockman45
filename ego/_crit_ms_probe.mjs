// 挑刺用一次性 probe：量三種 moveStyle 嘅實際位移特徵（只讀 state，唔改生產檔）
const task = await taskSpace("crit-ms-" + Date.now());
const page = task.page("p1");
await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await page.waitForTimeout(300);
await page.evaluate("(() => __t.startBattle())()");
await page.evaluate("(() => __t.setAuto(false))()");

async function probe(id, settleMs, spanMs) {
  const expr = "async () => {"
    + "var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};"
    + "__t.setOpp(" + JSON.stringify(id) + "); __t.setAuto(false);"
    + "await wait(" + settleMs + ");"
    + "var S=[],t0=performance.now();"
    + "while(performance.now()-t0<" + spanMs + "){var e=__t.state().e;S.push({t:Math.round(performance.now()-t0),c:e.c,r:e.r});await wait(40);}"
    + "var cset={},fwd=0,back=0,seq=[],rt=[];"
    + "for(var i=0;i<S.length;i++){cset[S[i].c]=1;if(i&&S[i].c<S[i-1].c)fwd++;if(i&&S[i].c>S[i-1].c)back++;if(i&&S[i].r!==S[i-1].r){seq.push(S[i].r);rt.push(S[i].t);}}"
    + "var iv=[];for(var j=1;j<rt.length;j++)iv.push(rt[j]-rt[j-1]);"
    + "return {id:__t.state().e.defId, cStart:S[0].c,cEnd:S[S.length-1].c,cSet:Object.keys(cset).join(','),fwd:back?fwd:fwd,back:back,rowMoves:rt.length,rowSeq:seq.slice(0,14),ivs:iv.slice(0,8)};"
    + "}";
  return await page.evaluate("(" + expr + ")()");
}

const out = {};
out.met = await probe("met", 2700, 6000);      // turtle
out.guts = await probe("guts", 2700, 6000);    // rush
out.quick = await probe("quick", 2700, 6000);  // rhythm
out.wood = await probe("wood", 2700, 5000);    // turtle moveMs 1300
console.log(JSON.stringify(out, null, 1));

