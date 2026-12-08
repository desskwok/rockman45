const BASE='http://127.0.0.1:9222';
const list=await (await fetch(BASE+'/json/list')).json();
const t=list.find(x=>x.type==='page');
console.log('target',t.url);
const ws=new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
let id=0;
function send(method,params){return new Promise((res,rej)=>{const i=++id;const h=(m)=>{const o=JSON.parse(m.data);if(o.id===i){ws.removeEventListener('message',h);o.error?rej(new Error(method+': '+o.error.message)):res(o.result)}};ws.addEventListener('message',h);ws.send(JSON.stringify({id:i,method,params:params||{}}))})}
for(const m of ['Page.enable','Runtime.enable']){try{await send(m,{});console.log('ok',m)}catch(e){console.log('FAIL',e.message)}}
try{await send('Emulation.setDeviceMetricsOverride',{width:1200,height:900,deviceScaleFactor:1,mobile:false});console.log('ok metrics')}catch(e){console.log('FAIL metrics',e.message)}
try{const r=await send('Runtime.evaluate',{expression:'document.title',returnByValue:true});console.log('title',r.result.value)}catch(e){console.log('FAIL eval',e.message)}
process.exit(0);
