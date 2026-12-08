

const rnd=(a,b)=>a+Math.random()*(b-a);
const $=(s,r=document)=>r.querySelector(s);
function layer(stage){let l=stage.querySelector('.fxLayer');if(!l){l=document.createElement('div');l.className='fxLayer';stage.appendChild(l);}return l;}

/* ---------- PNG 立繪（896x1200 原圖，畫面顯示 90x120） ---------- */
const HERO={w:90,h:120,tx0:53/896,tx1:850/896,ty0:56/1200,ty1:1176/1200};
function hero(st,pct,bottom){
  const img=document.createElement('img');
  img.className='hero'; img.alt=''; img.src='fx-assets/idle.png';
  img.style.left=pct+'%'; img.style.bottom=(bottom==null?8:bottom)+'px';
  st.appendChild(img); return img;
}
function pose(img,name,ms){
  const old='fx-assets/idle.png';
  img.src='fx-assets/'+name+'.png';
  setTimeout(()=>{img.src=old;},ms||200);
}
/* 由 PNG 實際顯示框反推：muzzle=炮口/腰水平、chest=胸口核心、hit=身位中心偏上、foot=腳底 */
function geom(st,img){
  const cx0=img.offsetLeft-HERO.w/2, y0=img.offsetTop;
  const vTop=y0+HERO.ty0*HERO.h, vBot=y0+HERO.ty1*HERO.h, vh=vBot-vTop;
  const vcx=cx0+HERO.w*(HERO.tx0+HERO.tx1)/2;
  return {vcx,vTop,vBot,vh,
    muzzle:{x:vcx+0.34*HERO.w,y:vTop+0.46*vh},
    chest:{x:vcx+0.01*HERO.w,y:vTop+0.36*vh},
    hit:{x:vcx+0.06*HERO.w,y:vTop+0.30*vh},
    foot:{x:vcx,y:vBot}};
}
const NAVI='<i class="sp-helm"></i><i class="sp-visor"></i><i class="sp-core"></i><i class="sp-fin"></i><i class="sp-arm l"></i><i class="sp-arm r"></i><i class="sp-leg l"></i><i class="sp-leg r"></i>';
function naviBig(st,pct,bottom){
  st.insertAdjacentHTML('beforeend','<div class="navi enemy big" style="left:'+pct+'%;bottom:'+(bottom==null?16:bottom)+'px">'+NAVI+'</div>');
}
function ep(st,pct,bottom){
  const H=st.clientHeight,W=st.clientWidth,b=(bottom==null?16:bottom),h=64*1.6;
  return {x:pct/100*W,y:H-b-h*0.42};
}
function shakeOnce(st){st.classList.remove('shaking');void st.offsetWidth;st.classList.add('shaking');}
/* 錐形能量彈：白熱核心 .cr + 能量外層 .bd + 拖尾 .tl + 速度線 .sl，隨本體一齊移除 */
function makeBolt(L,x,y,opts){
  const o=opts||{}, w=o.w||60, h=o.h||18;
  const b=document.createElement('div');
  b.className='bolt';
  b.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';
  b.innerHTML='<i class="tl"></i><i class="sl b"></i><i class="sl a"></i><i class="bd"></i><i class="cr"></i>';
  L.appendChild(b);
  b.querySelectorAll('.sl').forEach((s,i)=>{
    s.animate([{opacity:0,transform:'translateX(14px) scaleX(.5)'},
      {opacity:.85,offset:.16,transform:'translateX(0) scaleX(1)'},
      {opacity:.5,offset:.45},{opacity:0}],
      {duration:420,delay:i*55,easing:'ease-out',fill:'both'});
  });
  return b;
}
/* v3 粒子碎形：隨機揀一款不規則多邊形（碎片用） */
const DEBRIS_CLIP=['polygon(50% 0,100% 62%,20% 100%)',
  'polygon(12% 0,100% 22%,84% 100%,0 74%)',
  'polygon(0 0,100% 40%,60% 100%)',
  'polygon(30% 0,100% 50%,10% 100%)'];
/* 槍口微光：極短 70ms，不影響時間感 */
function muzzleFlash(L,g){
  const f=document.createElement('div');
  f.className='mflash';
  f.style.left=(g.muzzle.x+4)+'px'; f.style.top=g.muzzle.y+'px';
  L.appendChild(f);
  f.animate([{opacity:0,transform:'translate(-50%,-50%) scale(.4)'},
    {opacity:1,offset:.35,transform:'translate(-50%,-50%) scale(1)'},
    {opacity:0,transform:'translate(-50%,-50%) scale(1.5)'}],
    {duration:70,easing:'ease-out'}).onfinish=()=>f.remove();
}

const FX={
smooth:{
  title:'子彈飛行（格跳 vs 平滑）',tag:'核心',tall:true,
  note:'上排係<b>而家</b>（每格先跳一次）；下排係<b>改後</b>（連續飛）。v2 保留原樣，呢個就係「一格一格行」嘅真兇 <code>Math.round</code>。',
  build(st){
    st.insertAdjacentHTML('beforeend',
      '<div class="lane a"><span class="lbl l">而家 · 格跳</span><span class="bul e snap"></span></div>'+
      '<div class="lane b"><span class="lbl l">改後 · 平滑</span><span class="bul p smooth"></span></div>');
    const snap=st.querySelector('.snap'), sm=st.querySelector('.smooth');
    let t0=0,raf=0;
    const W=()=>st.clientWidth;
    function run(ts){
      if(!t0)t0=ts; const el=(ts-t0)/1000, dur=2.4, k=(el%dur)/dur;
      sm.style.left=(k*W())+'px';
      const cell=W()/6; snap.style.left=(Math.floor(k*6)*cell+cell/2)+'px';
      raf=requestAnimationFrame(run);
    }
    cancelAnimationFrame(raf); t0=0; raf=requestAnimationFrame(run);
  }
},
spark:{
  title:'命中火花',tag:'小爆',char:true,
  note:'v3 粒子改真實形狀：<b>18 粒</b>＝約 2/3 火星光條（12-16×3-4px，沿飛行方向拉長、尾端透明漸變）＋ 1/3 不規則碎片（clip-path 多邊形、翻滾 180-540°），中心白光閃 40ms 同短拖尾照留。',
  build(st){
    hero(st,30);
    naviBig(st,72,16);
    layer(st);
    return ()=>{
      const L=layer(st), p=ep(st,72,16), g=geom(st,st.querySelector('.hero'));
      /* 中心白光閃 40ms */
      const wf=document.createElement('div'); wf.className='whiteflash';
      wf.style.cssText='left:'+(p.x-30)+'px;top:'+(p.y-30)+'px;width:60px;height:60px';
      L.appendChild(wf);
      wf.animate([{opacity:.95,transform:'scale(.55)'},{opacity:0,transform:'scale(1.3)'}],
        {duration:40,fill:'forwards'}).onfinish=()=>wf.remove();
      /* 短拖尾光點：由角色方向衝埋去命中點 */
      const tr=document.createElement('div'); tr.className='tracer';
      const len=Math.max(34,Math.min(80,(p.x-g.muzzle.x)*0.5));
      tr.style.cssText='left:'+(p.x-len)+'px;top:'+(p.y-1)+'px;width:'+len+'px';
      L.appendChild(tr);
      tr.animate([{opacity:0,transform:'translateX(-14px) scaleX(.4)',transformOrigin:'right'},
        {opacity:1,transform:'translateX(0) scaleX(1)',offset:.5,transformOrigin:'right'},
        {opacity:0,transform:'translateX(6px) scaleX(.7)',transformOrigin:'right'}],
        {duration:180,easing:'ease-out'}).onfinish=()=>tr.remove();
      /* 18 粒：約 2/3 火星光條（沿飛行方向拉長）＋ 1/3 翻滾碎片 */
      for(let i=0;i<18;i++){
        const c=['#fff5c2','#ffd94a','#ff9a3c','#ff6a3c'][i%4];
        const a=rnd(0,Math.PI*2), d=rnd(34,86), dur=rnd(340,520), deg=a*180/Math.PI;
        if(i%3===2){
          const s=document.createElement('span'); s.className='spark debris';
          const sz=rnd(7,10);
          s.style.width=s.style.height=sz+'px';
          s.style.background=c; s.style.boxShadow='0 0 6px '+c;
          s.style.clipPath=DEBRIS_CLIP[i%DEBRIS_CLIP.length];
          s.style.left=p.x+'px'; s.style.top=p.y+'px'; L.appendChild(s);
          const spin=rnd(0,360), spin2=spin+rnd(180,540)*(i%2?-1:1);
          s.animate([
            {transform:'translate(-50%,-50%) rotate('+spin+'deg)',opacity:1},
            {transform:'translate('+(Math.cos(a)*d-6)+'px,'+(Math.sin(a)*d-6)+'px) rotate('+spin2+'deg) scale(.3)',opacity:0}
          ],{duration:dur,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=()=>s.remove();
        }else{
          const s=document.createElement('span'); s.className='spark streak';
          s.style.setProperty('--pc',c);
          s.style.width=rnd(12,16)+'px'; s.style.height=rnd(3,4)+'px';
          s.style.background='linear-gradient(90deg,rgba(255,255,255,0),'+c+' 68%,#fff)';
          s.style.boxShadow='0 0 8px '+c;
          s.style.left=p.x+'px'; s.style.top=p.y+'px'; L.appendChild(s);
          s.animate([
            {transform:'translate(-50%,-50%) rotate('+deg+'deg) scaleX(1.2)',opacity:1},
            {transform:'translate('+(Math.cos(a)*d-6)+'px,'+(Math.sin(a)*d-6)+'px) rotate('+deg+'deg) scaleX(.3)',opacity:0}
          ],{duration:dur,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=()=>s.remove();
        }
      }
    };
  }
},
boom:{
  title:'死亡爆炸',tag:'大朵',tall:true,
  note:'內芯膨脹 + 擴散火環 + 30 粒碎屑（火星光條＋翻滾碎片混合）+ 微震。敵人死嗰下用。',
  build(st){
    layer(st);
    return ()=>{
      const x=st.clientWidth/2, y=st.clientHeight/2, L=layer(st);
      const core=document.createElement('div'); core.className='core';
      core.style.cssText='left:'+x+'px;top:'+y+'px;width:26px;height:26px;margin:-13px 0 0 -13px';
      L.appendChild(core);
      core.animate([{transform:'scale(.3)',opacity:1},{transform:'scale(3.4)',opacity:0}],
        {duration:520,easing:'cubic-bezier(.2,.8,.3,1)'}).onfinish=()=>core.remove();
      for(let i=0;i<3;i++){
        const r=document.createElement('div'); r.className='ring';
        r.style.cssText='left:'+x+'px;top:'+y+'px;width:20px;height:20px;margin:-10px 0 0 -10px;border-color:'+(i?'rgba(255,170,80,.7)':'rgba(255,245,200,.95)');
        L.appendChild(r);
        r.animate([{transform:'scale(.4)',opacity:.95},{transform:'scale('+(4+i*2.2)+')',opacity:0}],
          {duration:420+i*140,delay:i*60,easing:'cubic-bezier(.15,.7,.3,1)'}).onfinish=()=>r.remove();
      }
      for(let i=0;i<30;i++){
        const c=['#fff7d6','#ffd94a','#ff9a3c','#ff4d3c','#9fe6c0'][i%5];
        const a=rnd(0,Math.PI*2), d=rnd(50,150), dur=rnd(500,900), deg=a*180/Math.PI;
        if(i%3===2){
          const p=document.createElement('span'); p.className='spark debris';
          const sz=rnd(7,12);
          p.style.width=p.style.height=sz+'px';
          p.style.background=c; p.style.boxShadow='0 0 6px '+c;
          p.style.clipPath=DEBRIS_CLIP[(i+1)%DEBRIS_CLIP.length];
          p.style.left=x+'px'; p.style.top=y+'px'; L.appendChild(p);
          const spin=rnd(0,360), spin2=spin+rnd(180,540)*(i%2?-1:1);
          p.animate([
            {transform:'translate(-50%,-50%) rotate('+spin+'deg)',opacity:1},
            {transform:'translate('+(Math.cos(a)*d-4)+'px,'+(Math.sin(a)*d-4)+'px) rotate('+spin2+'deg) scale(.3)',opacity:0}
          ],{duration:dur,easing:'cubic-bezier(.1,.75,.3,1)'}).onfinish=()=>p.remove();
        }else{
          const p=document.createElement('span'); p.className='spark streak';
          p.style.setProperty('--pc',c);
          p.style.width=rnd(12,17)+'px'; p.style.height=rnd(3,4.5)+'px';
          p.style.background='linear-gradient(90deg,rgba(255,255,255,0),'+c+' 66%,#fff)';
          p.style.boxShadow='0 0 8px '+c;
          p.style.left=x+'px'; p.style.top=y+'px'; L.appendChild(p);
          p.animate([
            {transform:'translate(-50%,-50%) rotate('+deg+'deg) scaleX(1.3)',opacity:1},
            {transform:'translate('+(Math.cos(a)*d-4)+'px,'+(Math.sin(a)*d-4)+'px) rotate('+deg+'deg) scaleX(.28)',opacity:0}
          ],{duration:dur,easing:'cubic-bezier(.1,.75,.3,1)'}).onfinish=()=>p.remove();
        }
      }
      shakeOnce(st);
    };
  }
},
flash:{
  title:'受擊閃白',tag:'回饋',char:true,
  note:'v2 改用 PNG：主角切 <code>hit.png</code> 120ms + 白膜疊一層；敵人中招部件轉白。即時知道「打中咗」。',
  build(st){
    const me=hero(st,30);
    naviBig(st,72,16);
    const foeEl=st.querySelector('.navi.enemy');
    return ()=>{
      pose(me,'hit',150);
      const L=layer(st), g=geom(st,me);
      const w=document.createElement('div');
      w.style.cssText='position:absolute;left:'+(g.vcx-34)+'px;top:'+(g.vTop-6)+'px;width:68px;height:'+(g.vh+10)+'px;border-radius:14px;pointer-events:none;background:radial-gradient(circle,rgba(255,255,255,.85),rgba(255,255,255,0) 70%)';
      L.appendChild(w);
      w.animate([{opacity:0},{opacity:.9,offset:.15},{opacity:0}],{duration:220}).onfinish=()=>w.remove();
      foeEl.classList.add('flash');
      setTimeout(()=>foeEl.classList.remove('flash'),120);
    };
  }
},
dmgnum:{
  title:'傷害數字',tag:'回饋',char:true,
  note:'上飄 + 淡出，同格 800ms 內疊上去（唔會疊埋一齊）。v2 數字由 PNG 敵人身位頂升起。',
  build(st){
    hero(st,30);
    naviBig(st,70,16);
    layer(st);
    let n=0;
    return ()=>{
      const L=layer(st), p=ep(st,70,16);
      const el=document.createElement('div'); el.className='dmg';
      el.textContent=(n%4===3)?'-40':'-'+(n%4===0?10:n%4===1?12:15);
      if(n%4===3)el.style.color='#ffd94a';
      el.style.left=(p.x+rnd(-10,24))+'px';
      el.style.top=(p.y-42-(n%3)*18)+'px';
      L.appendChild(el); n++;
      el.animate([{transform:'translateY(0)',opacity:1},{transform:'translateY(-40px)',opacity:0}],
        {duration:900,easing:'cubic-bezier(.2,.8,.3,1)'}).onfinish=()=>el.remove();
    };
  }
},
shake:{
  title:'畫面震動',tag:'衝擊',char:true,
  note:'受重擊／爆炸嗰下成個戰鬥區抖 0.42s。v2 主角／敵人換 PNG，睇得到同一個畫面嘅比例。',
  build(st){
    hero(st,30);
    naviBig(st,72,16);
    return ()=>{shakeOnce(st);};
  }
},
vig:{
  title:'暗角警示',tag:'警示',char:true,
  note:'血低／中彈嗰下四邊紅暗角閃一下。v2 主角用 PNG 立繪，紅光同角色比例對得住。',
  build(st){
    hero(st,50);
    layer(st);
    const v=document.createElement('div'); v.className='vig'; st.appendChild(v);
    return ()=>{
      v.animate([{opacity:0},{opacity:1,offset:.18},{opacity:0}],{duration:620,easing:'ease-out'});
    };
  }
},
slash:{
  title:'斬擊特效',tag:'新',isNew:true,char:true,
  note:'v3 <b>凝聚 → 劏落 → 餘韻</b>：SVG 路徑以 stroke-dashoffset 由 0 逐段畫出（180→420ms，全程連住），3 層殘影隔 50ms 跟同一條弧，420→750ms 整段淡出。',
  build(st){
    const me=hero(st,26);
    naviBig(st,72,16);
    layer(st);
    return ()=>{
      const L=layer(st), g=geom(st,me), p=ep(st,72,16);
      const x0=g.muzzle.x-6, y0=g.vTop+g.vh*0.12;
      const cx=x0+(p.x-x0)*0.55, cy=Math.min(y0,p.y)-34;
      const d='M '+x0.toFixed(1)+' '+y0.toFixed(1)+' Q '+cx.toFixed(1)+' '+cy.toFixed(1)+' '+p.x.toFixed(1)+' '+p.y.toFixed(1);
      /* 起手 0-180ms：細光凝聚（未出劍） */
      const cond=document.createElement('div');
      cond.className='cond';
      cond.style.cssText='left:'+x0+'px;top:'+y0+'px';
      L.appendChild(cond);
      cond.animate([{opacity:0,transform:'translate(-50%,-50%) scale(.2)'},
        {opacity:.8,transform:'translate(-50%,-50%) scale(.9)',offset:.75},
        {opacity:.3,transform:'translate(-50%,-50%) scale(1.15)'}],
        {duration:180,easing:'ease-in'}).onfinish=()=>{
        cond.remove();
        /* 劏落 180-420ms：同一條弧由 0 畫到全長，3 層殘影隔 50ms */
        const NS='http://www.w3.org/2000/svg';
        const svg=document.createElementNS(NS,'svg');
        svg.setAttribute('class','slashSvg');
        const grp=document.createElementNS(NS,'g');
        svg.appendChild(grp); L.appendChild(svg);
        [[14,'rgba(110,205,255,.28)'],[7.5,'rgba(185,236,255,.72)'],[3,'#ffffff']].forEach((ly,i)=>{
          const path=document.createElementNS(NS,'path');
          path.setAttribute('d',d);
          path.setAttribute('pathLength','1000');
          path.setAttribute('stroke',ly[1]);
          path.setAttribute('stroke-width',String(ly[0]));
          path.style.strokeDasharray='1000';
          path.style.strokeDashoffset='1000';
          grp.appendChild(path);
          path.animate([{strokeDashoffset:1000},{strokeDashoffset:0}],
            {duration:220,delay:i*45,fill:'both',easing:'cubic-bezier(.35,.05,.3,1)'});
        });
        /* 收：畫完先開始淡出，全長弧一路睇得住 */
        svg.animate([{opacity:1},{opacity:1,offset:.55},{opacity:0,offset:1,transform:'scale(1.03)'}],
          {duration:540,fill:'both',easing:'ease-in'}).onfinish=()=>svg.remove();
        setTimeout(()=>{
          for(let i=0;i<10;i++){
            const s=document.createElement('span'); s.className='spark';
            s.style.width=s.style.height=rnd(6,10)+'px';
            s.style.background=i%2?'#fff':'#bfe9ff';
            s.style.boxShadow='0 0 9px #7df9ff';
            s.style.left=p.x+'px'; s.style.top=p.y+'px'; L.appendChild(s);
            const a=rnd(-2.4,-0.5), dd=rnd(26,66);
            s.animate([{transform:'translate(-50%,-50%) scale(1.4)',opacity:1},
              {transform:'translate('+(Math.cos(a)*dd-4)+'px,'+(Math.sin(a)*dd-4)+'px) scale(.15)',opacity:0}],
              {duration:rnd(260,400),easing:'cubic-bezier(.2,.8,.3,1)'}).onfinish=()=>s.remove();
          }
          shakeOnce(st);
        },240);
      };
    };
  }
},
charge:{
  title:'集氣炮發射',tag:'大招',char:true,
  note:'零前搖：撳即射。細長<b>錐形能量彈</b>（白熱核心＋能量外層＋漸隱拖尾＋速度線）即時飛出，480ms 後連殘骸一齊清走。',
  build(st){
    const me=hero(st,24);
    layer(st);
    return ()=>{
      const L=layer(st), g=geom(st,me);
      pose(me,'shoot',240);
      muzzleFlash(L,g);
      const bolt=makeBolt(L,g.muzzle.x+10,g.muzzle.y,{w:60,h:18});
      const dist=st.clientWidth*0.72;
      bolt.animate([
        {transform:'translate(-50%,-50%) scaleX(.72)',opacity:0},
        {transform:'translate(-50%,-50%) scaleX(1)',opacity:1,offset:.10},
        {transform:'translate(calc(-50% + '+dist+'px),-50%) scaleX(1)',opacity:1,offset:.92},
        {transform:'translate(calc(-50% + '+(dist+18)+'px),-50%) scaleX(1.06)',opacity:0}
      ],{duration:480,easing:'cubic-bezier(.25,.55,.35,1)'}).onfinish=()=>bolt.remove();
    };
  }
},
chargeup:{
  title:'集氣（儲氣過程）',tag:'新',isNew:true,char:true,
  note:'新卡：<b>9 粒</b>能量由外螺旋收埋去胸口，中心光球漸亮，儲滿嗰下微微一漲。同第 9 項「發射」分開睇。',
  build(st){
    const me=hero(st,50);
    layer(st);
    const core=document.createElement('div'); core.className='core';
    st.appendChild(core); core.style.opacity='0';
    return ()=>{
      const L=layer(st), g=geom(st,me), cx=g.chest.x, cy=g.chest.y;
      core.style.cssText='left:'+cx+'px;top:'+cy+'px;width:26px;height:26px;margin:-13px 0 0 -13px;opacity:1';
      core.animate([{transform:'scale(.2)',opacity:.15},{transform:'scale(.9)',opacity:.85,offset:.75},
        {transform:'scale(1.5)',opacity:1,offset:.9},{transform:'scale(.2)',opacity:0}],
        {duration:900,easing:'cubic-bezier(.4,0,.5,1)'}).onfinish=()=>{core.style.opacity='0';};
      for(let i=0;i<9;i++){
        const s=document.createElement('span'); s.className='spiral';
        const c=i%2?'#7df9ff':'#ffd94a';
        s.style.background=c; s.style.boxShadow='0 0 10px '+c;
        s.style.left=cx+'px'; s.style.top=cy+'px'; L.appendChild(s);
        const a0=i/9*Math.PI*2+rnd(-.2,.2), r=rnd(46,72);
        const sx=Math.cos(a0)*r, sy=Math.sin(a0)*r;
        const piv=document.createElement('span');
        s.animate([
          {transform:'translate('+sx+'px,'+sy+'px) scale(.4)',opacity:0},
          {transform:'translate('+(sx*.62)+'px,'+(sy*.62)+'px) scale(1)',opacity:1,offset:.3},
          {transform:'translate(0,0) scale(.25)',opacity:0}
        ],{duration:rnd(560,760),delay:i*45,easing:'cubic-bezier(.5,0,.7,1)'}).onfinish=()=>s.remove();
      }
      /* 儲滿微漲 */
      setTimeout(()=>{
        const ring=document.createElement('div'); ring.className='ring';
        ring.style.cssText='left:'+cx+'px;top:'+cy+'px;width:24px;height:24px;margin:-12px 0 0 -12px;border-color:rgba(160,240,255,.9)';
        L.appendChild(ring);
        ring.animate([{transform:'scale(.5)',opacity:.9},{transform:'scale(2.6)',opacity:0}],
          {duration:420,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=()=>ring.remove();
      },820);
    };
  }
},
throw:{
  title:'投擲飛镖',tag:'新',isNew:true,char:true,
  note:'新卡：角色掟出旋轉飛镖 — 拋物線上升再落、自轉 720°，落地彈兩下先停。中距離攻擊用。',
  build(st){
    const me=hero(st,24);
    naviBig(st,74,16);
    layer(st);
    return ()=>{
      const L=layer(st), g=geom(st,me), p=ep(st,74,16);
      pose(me,'shoot',200);
      const x0=g.muzzle.x, y0=g.muzzle.y-10, x1=p.x, yK=Math.min(g.vTop+26,p.y-70);
      const item=document.createElement('div'); item.className='throwitem';
      item.style.left=x0+'px'; item.style.top=y0+'px'; L.appendChild(item);
      const ground=st.clientHeight-16;
      item.animate([
        {transform:'translate(-50%,-50%) rotate(0deg) scale(.7)',opacity:0},
        {transform:'translate('+((x1-x0)*.45)+'px,'+(yK-y0)+'px) rotate(330deg) scale(1)',opacity:1,offset:.42},
        {transform:'translate('+(x1-x0)+'px,'+(p.y-y0)+'px) rotate(720deg) scale(1)',opacity:1,offset:.72},
        {transform:'translate('+(x1-x0+26)+'px,'+(ground-20-y0)+'px) rotate(840deg) scale(.95)',opacity:1,offset:.84},
        {transform:'translate('+(x1-x0+52)+'px,'+(ground-13-y0)+'px) rotate(900deg) scale(.85)',opacity:.9,offset:.93},
        {transform:'translate('+(x1-x0+70)+'px,'+(ground-11-y0)+'px) rotate(940deg) scale(.8)',opacity:0}
      ],{duration:900,easing:'cubic-bezier(.35,.05,.6,1)'}).onfinish=()=>item.remove();
      /* 落地揚塵 */
      [.72,.86].forEach((t,k)=>setTimeout(()=>{
        const dust=document.createElement('span'); dust.className='spark';
        dust.style.width=dust.style.height='6px';
        dust.style.background='#c8d6ee'; dust.style.boxShadow='0 0 6px #c8d6ee';
        dust.style.left=(x1+18+k*24)+'px'; dust.style.top=(st.clientHeight-18)+'px';
        L.appendChild(dust);
        dust.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:.8},
          {transform:'translate(-50%,-140%) scale(.3)',opacity:0}],
          {duration:340}).onfinish=()=>dust.remove();
      },900*t));
    };
  }
},
terrain:{
  title:'地形改變（地磚隆起）',tag:'新',isNew:true,char:true,
  note:'新卡：地面 5 塊地磚由 <code>scaleY 0</code> 用回彈 curve 彈起、裂紋線閃現、塵土向上飄。打穿地板／落石用。',
  build(st){
    hero(st,26);
    layer(st);
    return ()=>{
      const L=layer(st), W=st.clientWidth, H=st.clientHeight;
      const n=5, gap=6;
      const startX=Math.max(10,W*0.56);
      const avail=Math.max(60,W-startX-8);
      const bw=Math.max(16,Math.min(38,(avail-(n-1)*gap)/n));
      for(let i=0;i<n;i++){
        const t=document.createElement('div'); t.className='tile';
        const h=rnd(14,26)+Math.abs(2-i)*3;
        t.style.left=(startX+i*(bw+gap))+'px'; t.style.width=bw+'px'; t.style.height=h+'px';
        L.appendChild(t);
        t.animate([
          {transform:'scaleY(0)',opacity:0},
          {transform:'scaleY(1.28)',opacity:1,offset:.6},
          {transform:'scaleY(.94)',opacity:1,offset:.8},
          {transform:'scaleY(1)',opacity:1}
        ],{duration:350,delay:i*45,easing:'cubic-bezier(.22,1.5,.4,1)'});
      }
      setTimeout(()=>{
        for(let i=0;i<3;i++){
          const c=document.createElement('div'); c.className='crack';
          const cw=rnd(26,50);
          c.style.left=(startX+rnd(0,n*(bw+gap)-cw))+'px';
          c.style.top=(H-rnd(18,40))+'px'; c.style.width=cw+'px';
          c.style.transform='rotate('+rnd(-22,18)+'deg)';
          L.appendChild(c);
          c.animate([{opacity:0},{opacity:.95,offset:.3},{opacity:0}],
            {duration:520,delay:i*70}).onfinish=()=>c.remove();
        }
        for(let i=0;i<10;i++){
          const d=document.createElement('span'); d.className='spark';
          d.style.width=d.style.height=rnd(4,7)+'px';
          d.style.background='#b9c6df'; d.style.boxShadow='0 0 6px #b9c6df';
          d.style.left=(startX+rnd(0,n*(bw+gap)))+'px'; d.style.top=(H-rnd(10,28))+'px';
          L.appendChild(d);
          d.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:.85},
            {transform:'translate('+rnd(-16,16)+'px,-'+rnd(30,60)+'px) scale(.2)',opacity:0}],
            {duration:rnd(380,620),easing:'ease-out'}).onfinish=()=>d.remove();
        }
      },140);
    };
  }
},
heal:{
  title:'回血',tag:'新',isNew:true,char:true,
  note:'新卡：10 粒青綠粒子由腳底慢慢升＋左右搖擺，中心 <b>+</b> 放大淡出，角色底部泛綠光。食補血包／技能用。',
  build(st){
    const me=hero(st,50);
    layer(st);
    const glow=document.createElement('div'); glow.className='footGlow';
    st.appendChild(glow);
    return ()=>{
      const L=layer(st), g=geom(st,me);
      glow.style.cssText='left:'+(g.vcx-48)+'px;bottom:2px;width:96px;height:26px;opacity:1';
      glow.animate([{opacity:0},{opacity:.85,offset:.3},{opacity:0}],{duration:1100}).onfinish=()=>{glow.style.opacity='0';};
      const plus=document.createElement('div'); plus.className='plus'; plus.textContent='+';
      plus.style.left=(g.vcx-11)+'px'; plus.style.top=(g.vTop-30)+'px';
      L.appendChild(plus);
      plus.animate([{transform:'translateY(6px) scale(.4)',opacity:0},
        {transform:'translateY(-6px) scale(1.15)',opacity:1,offset:.35},
        {transform:'translateY(-26px) scale(1.35)',opacity:0}],
        {duration:1000,easing:'cubic-bezier(.2,.8,.3,1)'}).onfinish=()=>plus.remove();
      for(let i=0;i<10;i++){
        const p=document.createElement('span'); p.className='healP';
        const sz=rnd(8,12);
        p.style.width=p.style.height=sz+'px';
        const x0=g.vcx+rnd(-26,26), y0=g.vBot-rnd(0,10);
        p.style.left=x0+'px'; p.style.top=y0+'px'; L.appendChild(p);
        p.animate([
          {transform:'translate(-50%,-50%) translateX(0) scale(.6)',opacity:0},
          {transform:'translate(-50%,-50%) translateX('+rnd(-12,12)+'px) translateY(-40px) scale(1)',opacity:1,offset:.35},
          {transform:'translate(-50%,-50%) translateX('+rnd(-22,22)+'px) translateY(-'+rnd(78,120)+'px) scale(.35)',opacity:0}
        ],{duration:rnd(900,1300),delay:i*70,easing:'cubic-bezier(.3,0,.6,1)'}).onfinish=()=>p.remove();
      }
    };
  }
},
shield:{
  title:'護罩',tag:'新',isNew:true,char:true,
  note:'新卡：能量罩由小到大展開（scale .4→1，0.3s），表面流光掃過；被扑嗰下罩面白光漣漪一閃。',
  build(st){
    const me=hero(st,50);
    layer(st);
    const sh=document.createElement('div'); sh.className='shield';
    st.appendChild(sh);
    sh.style.cssText='width:134px;height:152px;border-radius:50%;left:50%;bottom:6px;margin-left:-67px;opacity:0';
    return ()=>{
      const L=layer(st), g=geom(st,me);
      sh.style.opacity='1';
      sh.style.width='134px'; sh.style.height='152px';
      sh.style.left=g.vcx+'px'; sh.style.bottom='6px'; sh.style.marginLeft='-67px';
      sh.animate([{transform:'scale(.4)',opacity:0},{transform:'scale(1)',opacity:1}],
        {duration:300,easing:'cubic-bezier(.2,1.4,.4,1)'}).onfinish=()=>{};
      /* 被擊漣漪 */
      setTimeout(()=>{
        sh.classList.add('hit');
        const rg=document.createElement('div'); rg.className='ring';
        rg.style.cssText='left:'+(g.vcx+18)+'px;top:'+(g.chest.y+6)+'px;width:20px;height:20px;margin:-10px 0 0 -10px;border-color:rgba(210,246,255,.95)';
        L.appendChild(rg);
        rg.animate([{transform:'scale(.4)',opacity:.95},{transform:'scale(2.4)',opacity:0}],
          {duration:420,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=()=>rg.remove();
        setTimeout(()=>sh.classList.remove('hit'),240);
      },420);
    };
  }
}
};

const order=['smooth','spark','boom','flash','dmgnum','shake','vig','slash','charge','chargeup','throw','terrain','heal','shield'];
const grid=$('#grid'); const picked=new Set();
order.forEach((k,i)=>{
  const f=FX[k];
  const c=document.createElement('div'); c.className='card'; c.dataset.k=k;
  c.innerHTML='<div class="hd"><span class="no">'+(i+1)+'</span><span class="nm">'+f.title+'</span>'+
    '<span class="tag '+(f.isNew?'new':'')+'">'+f.tag+'</span></div>'+
    '<div class="stage '+(f.tall?'tall':'')+(f.char?' char':'')+'"></div>'+
    '<div class="ctl"><button class="go">▶ 試</button><button class="re">↻ 重播</button>'+
    '<button class="pick">揀咗</button></div>'+
    '<div class="note">'+f.note+'</div>';
  grid.appendChild(c);
  const st=$('.stage',c);
  const fire=f.build(st);
  const play=()=>{try{fire&&fire();}catch(e){console.warn(k,e);}};
  $('.go',c).onclick=play; $('.re',c).onclick=play;
  $('.stage',c).onclick=play;
  $('.pick',c).onclick=()=>{
    const on=c.classList.toggle('on');
    on?picked.add(i+1):picked.delete(i+1);
    $('.pick',c).textContent=on?'✓ 揀咗':'揀咗';
    const s=[...picked].sort((a,b)=>a-b);
    $('#picked').innerHTML=s.length?('已揀：<b>'+s.join('、')+'</b>（共 '+s.length+' 個）'):'未揀任何效果';
  };
  new IntersectionObserver((es,o)=>{es.forEach(e=>{if(e.isIntersecting){play();o.disconnect();}});},{threshold:.5}).observe(c);
});

