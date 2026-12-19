"use strict";
/* 911 DISPATCH - offline edition. Systems: map/routing, units, calls/dialogue, decisions, scoring, save (IndexedDB). */
const $=s=>document.querySelector(s),rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
/* ---------- CITY + ROUTING ---------- */
const COLS=10,ROWS=7,G=120,O=80,W=O*2+G*(COLS-1),H=O*2+G*(ROWS-1);
const RN=["Harbor Rd","Main St","Oak Ave","Market St","Pine St","Mill Rd","Shore Dr"];
const px=n=>O+(n%COLS)*G,py=n=>O+Math.floor(n/COLS)*G,rowOf=n=>Math.floor(n/COLS);
const addr=n=>`${(n%COLS+1)*100+rowOf(n)*10} ${RN[rowOf(n)]}`;
const hash=n=>{n=Math.imul(n+7,2654435761)>>>0;return (n^(n>>>13))>>>0};
function district(n){const r=rowOf(n),c=n%COLS;if(c>=8)return"Waterfront";if(c>=6&&r>=4)return"Industrial";if(r<=1&&c>=3)return"Shopping District";if(c>=3&&c<=5&&r>=2&&r<=4)return"Downtown";if(c<=2)return"Residential";return"Old Town"}
const adj=Array.from({length:COLS*ROWS},()=>[]),edges=[];
const link=(a,b,m)=>{const w=Math.hypot(px(a)-px(b),py(a)-py(b));adj[a].push({to:b,w});adj[b].push({to:a,w});edges.push([a,b,m])};
for(let n=0;n<COLS*ROWS;n++){const r=rowOf(n),c=n%COLS;if(c<COLS-1)link(n,n+1,r%3==0);if(r<ROWS-1){const m=c%4==0;if(m||hash(n)%3)link(n,n+COLS,m)}}
function route(a,b){const d=new Map([[a,0]]),pv={},q=[a],done=new Set();while(q.length){q.sort((x,y)=>d.get(x)-d.get(y));const u=q.shift();if(u==b)break;if(done.has(u))continue;done.add(u);for(const e of adj[u]){const nd=d.get(u)+e.w;if(!d.has(e.to)||nd<d.get(e.to)){d.set(e.to,nd);pv[e.to]=u;q.push(e.to)}}}const p=[b];while(p[0]!=a)p.unshift(pv[p[0]]);return p}
const HOSP=24,PDS=45,FDS=32;
const TYPES={A:{n:"Ambulance",sp:85,c:"#ffffff"},P:{n:"Police",sp:95,c:"#4d8dff"},F:{n:"Fire",sp:72,c:"#ff4d4d"}};
const CATC={M:"#ff5a5a",P:"#4d8dff",F:"#ff9a2e"};
const WX=["Clear","Rain","Heavy rain","Fog","Storm"],WM=[1,.9,.75,.85,.7];
/* ---------- SCENARIOS (30) ---------- */
const SC=[
["M","Heart attack",3,"A","My husband is clutching his chest and can't breathe!","He's awake, gray and sweating. Nothing else is wrong here.",""],
["M","Unconscious person",3,"A","Someone collapsed on the sidewalk and won't wake up!","He's breathing weakly. It's safe around him.",""],
["M","Road accident",2,"A","A car hit a pole outside my house, people are hurt!","Traffic is still rushing past the wreck!","P"],
["M","Allergic reaction",2,"A","My daughter ate a cookie with nuts and her face is swelling!","She's wheezing, no other danger.",""],
["M","Food poisoning",1,"A","I think I ate something bad. My stomach hurts and I'm starting to see things.","I'm alone at home, nothing dangerous.",""],
["M","Severe bleeding",3,"A","I cut my arm on broken glass, there's blood everywhere!","The glass is all over the floor.",""],
["M","Fall from ladder",2,"A","My neighbour fell off a ladder and can't move his leg.","The ladder is leaning on a power line, it's sparking!","F"],
["M","Overdose",3,"A","My roommate took a bunch of pills and isn't responding.","He was acting violent earlier.","P"],
["M","Drowning at waterfront",3,"A","A kid fell off the pier into the water!","The water is rough and cold, the pier is unstable.","F"],
["M","Seizure",2,"A","My coworker is shaking on the floor and won't stop!","We moved the chairs away. She's safe.",""],
["P","Robbery",3,"P","A man with a weapon just robbed the store and ran off!","He ran toward the street, he may still be near.","A"],
["P","Burglary",1,"P","Somebody broke into my house. The back door is smashed.","I don't think they're still inside.",""],
["P","Domestic disturbance",2,"P","My neighbours are screaming and things are breaking next door.","I think he's been hitting her.","A"],
["P","Missing person",1,"P","My little brother never came home from school. It's been hours.","No danger here, we're just worried.",""],
["P","Suspicious activity",1,"P","There's a man checking car door handles on my street.","He hasn't noticed me watching.",""],
["P","Traffic incident",1,"P","Two cars collided, drivers are arguing, nobody's hurt.","Cars are blocking the lane.",""],
["P","Assault",2,"P","Two guys are fighting outside the bar and one is on the ground!","They're still fighting, a crowd is gathering.","A"],
["P","Armed man",3,"PP","A man is waving a gun around in the parking lot!","He's shouting, people are hiding in cars!",""],
["P","Vandalism",1,"P","Kids are smashing windows at the shop on the corner.","Nobody's in danger.",""],
["P","Stolen vehicle",1,"P","Someone just drove off with my car! I saw them!","They went down the main road.",""],
["F","House fire",3,"FF","My house is on fire! Smoke is pouring out of the windows!","It's spreading to the roof! My mother is still inside!","A"],
["F","Building fire",3,"FF","The apartment building is on fire, people are on the balconies!","Flames on the third floor, people are trapped!","A"],
["F","Vehicle fire",2,"F","A car is burning on the road, flames from the engine!","It's right next to a gas station!","P"],
["F","Electrical fire",2,"F","Sparks and smoke are coming from the electrical panel!","The smell is strong, power is still on.",""],
["F","Industrial fire",3,"FF","There's a fire at the warehouse, chemical barrels inside!","Barrels are exploding! The block needs clearing!","P"],
["F","Smoke report",1,"F","I smell smoke in the hallway and the alarm is chirping.","I can't see any flames.",""],
["F","Gas leak",2,"FP","I smell gas all over the street!","It's getting stronger, people are coughing.","A"],
["F","Kitchen fire",2,"F","My oven caught fire and the curtains are burning!","I got out, but it's spreading.",""],
["F","Elevator rescue",1,"F","We're stuck in an elevator between floors!","It's hot but we're fine.",""],
["F","Brush fire",2,"F","The park hedge is on fire and wind is pushing it to the houses!","The wind is blowing it towards houses.","P"]
].map(a=>({c:a[0],n:a[1],s:a[2],need:a[3],line:a[4],d:a[5],x:a[6]}));
const CALLERS={panicked:{n:"Panicked caller",w:s=>"Oh god, please hurry! "+s},calm:{n:"Calm caller",w:s=>s},confused:{n:"Confused caller",w:s=>"Um… I'm not sure… "+s},angry:{n:"Angry caller",w:s=>"Just send someone already! "+s},injured:{n:"Injured caller",w:s=>"*gasping* "+s},child:{n:"Child caller",w:s=>"H-hi… "+s}};
const QS=["Can you describe what you see?","What's the exact address?","Is anyone in immediate danger?","Is anyone injured?","Give safety instructions"];
const TIPS={M:"Keep them still and calm until help arrives.",P:"Lock the door and stay away from the area.",F:"Get out and stay out of the building."};
const ACH=[["first","First Save","Resolve your first emergency",s=>s.stats.res>=1],["ten","Veteran","Resolve 10 emergencies",s=>s.stats.res>=10],["thirty","Guardian","Resolve 30 emergencies",s=>s.stats.res>=30],["multi","Multitasker","Handle 3 open emergencies at once",s=>s.flags.multi],["clean","Perfect Shift","Finish a day with 0 failures and 3+ saves",s=>s.flags.clean],["d5","Survivor","Reach Day 5",s=>s.day>=5]];
/* ---------- STATE + SAVE ---------- */
const mkUnits=()=>[["AMB-01","A",HOSP],["AMB-02","A",HOSP],["PD-01","P",PDS],["PD-02","P",PDS],["FD-01","F",FDS],["FD-02","F",FDS]].map(a=>({id:a[0],t:a[1],home:a[2],node:a[2],x:px(a[2]),y:py(a[2]),st:"AVAILABLE",path:[],dest:null,inc:null,d:0,ws:0,sp:TYPES[a[1]].sp}));
const fresh=set=>({day:1,clk:360,spd:1,paused:false,sel:null,weather:0,score:0,units:mkUnits(),incs:[],nid:1,spawnT:6,wxT:240,dayRes:0,dayFail:0,dayScore:0,stats:{res:0,fail:0,missed:0,cas:0,days:0,best:0},ach:[],flags:{},set:set||{vol:.7,mute:false}});
let S=fresh(),ringT=0,selInc=null,saved=null;
const DB=()=>new Promise((ok,no)=>{const r=indexedDB.open("d911",1);r.onupgradeneeded=()=>r.result.createObjectStore("s");r.onsuccess=()=>ok(r.result);r.onerror=no});
const dbSet=async(k,v)=>{try{const d=await DB();return new Promise(ok=>{const t=d.transaction("s","readwrite");t.objectStore("s").put(v,k);t.oncomplete=ok;t.onerror=ok})}catch(e){}};
const dbGet=async k=>{try{const d=await DB();return new Promise(ok=>{const q=d.transaction("s").objectStore("s").get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>ok()})}catch(e){}};
const save=(t)=>{if(!inGame)return;dbSet("save",JSON.parse(JSON.stringify(S)));if(t)toast("Game saved","#34c27a")};
/* ---------- SOUND ---------- */
let AC;const snd=(f,d=.12,ty="sine",v=.15,dl=0)=>{if(S.set.mute||!AC)return;const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+dl,a=v*S.set.vol;o.type=ty;o.frequency.value=f;o.connect(g);g.connect(AC.destination);g.gain.setValueAtTime(a,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.start(t);o.stop(t+d+.02)};
const staticN=()=>{if(S.set.mute||!AC)return;const b=AC.createBuffer(1,4410,44100),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=(Math.random()*2-1)*.5;const s=AC.createBufferSource(),g=AC.createGain();g.gain.value=.06*S.set.vol;s.buffer=b;s.connect(g);g.connect(AC.destination);s.start()};
const sfx={click:()=>snd(500,.05,"square",.05),ring:()=>{snd(880,.15,"sine",.2);snd(660,.15,"sine",.2,.2)},conf:()=>{snd(600,.1,"triangle");snd(900,.12,"triangle",.15,.1)},note:()=>{snd(740,.1);snd(988,.18,"sine",.15,.12)},siren:()=>{snd(700,.2,"sawtooth",.04);snd(900,.2,"sawtooth",.04,.2)},conn:()=>snd(300,.2,"square",.06)};
/* ---------- HELPERS ---------- */
const fmt=m=>String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(Math.floor(m%60)).padStart(2,"0");
const inc_=id=>S.incs.find(i=>i.id==id),openInc=()=>S.incs.filter(i=>i.st=="OPEN"||i.st=="RING");
const radioL=[];function radio(from,t,d){radioL.push({from,t,d});if(radioL.length>40)radioL.shift();if(!d)staticN();$("#radio").innerHTML=radioL.slice(-5).map(r=>`<div class="${r.d?"d":""}"><b>${r.from}:</b> ${r.t}</div>`).join("")}
function toast(t,c){const e=document.createElement("div");e.className="t";e.style.setProperty("--c",c||"#5b8cff");e.textContent=t;$("#toasts").append(e);setTimeout(()=>e.remove(),5500)}
/* ---------- UNITS ---------- */
function eta(u){if(!u.path.length)return 0;let d=0,x=u.x,y=u.y;for(const n of u.path){d+=Math.hypot(px(n)-x,py(n)-y);x=px(n);y=py(n)}return d/(u.sp*WM[S.weather])}
function send(u,node,inc){if(u.st=="UNAVAILABLE"){toast(u.id+" is unavailable","#f0b429");return false}
 const mv=(u.st=="EN_ROUTE"||u.st=="RETURNING")&&u.path.length;const old=inc_(u.inc);if(old)old.units=old.units.filter(x=>x!=u.id);
 u.path=mv?route(u.path[0],node):route(u.node,node).slice(1);u.dest=node;u.inc=inc?inc.id:null;if(inc&&!inc.units.includes(u.id))inc.units.push(u.id);
 u.st=mv?"EN_ROUTE":"DISPATCHED";u.d=1.2;radio("Dispatch",`${u.id}, proceed to ${addr(node)}.`,1);radio(u.id,`Copy dispatch, responding to ${addr(node)}.`);sfx.conf();sfx.siren();return true}
function arrive(u){const inc=inc_(u.inc);
 if(u.st=="RETURNING"){u.st=u.t=="F"?"UNAVAILABLE":"AVAILABLE";u.ws=12;u.inc=null;radio(u.id,u.st=="AVAILABLE"?"Back at base, available.":"Back at base, restocking equipment.");return}
 if(inc&&inc.st=="OPEN"){u.st="ON_SCENE";radio(u.id,"Dispatch, we're arriving on scene.");radio("Dispatch",`Copy, ${u.id}. Provide an update when assessment is complete.`,1);sfx.note()}
 else{u.st="AVAILABLE";u.inc=null;radio(u.id,"Arrived at position, standing by.")}}
function goHome(u){u.inc=null;u.dest=u.home;u.path=route(u.node,u.home).slice(1);u.st="RETURNING";if(!u.path.length)arrive(u)}
function moveUnit(u,dt){
 if(u.st=="UNAVAILABLE"){u.ws-=dt;if(u.ws<=0)u.st="AVAILABLE";return}
 if(u.st=="DISPATCHED"){u.d-=dt;if(u.d<=0)u.st="EN_ROUTE";return}
 if(u.st!="EN_ROUTE"&&u.st!="RETURNING")return;let m=u.sp*WM[S.weather]*dt;
 while(m>0&&u.path.length){const n=u.path[0],dx=px(n)-u.x,dy=py(n)-u.y,d=Math.hypot(dx,dy);if(d<=m){u.x=px(n);u.y=py(n);u.node=n;u.path.shift();m-=d}else{u.x+=dx/d*m;u.y+=dy/d*m;m=0}}
 if(!u.path.length)arrive(u)}
/* ---------- INCIDENTS ---------- */
function newCall(){const pool=SC.filter(s=>s.s<=(S.day<3?2:3));const sc=pool[Math.floor(Math.random()*pool.length)];
 const inc={id:S.nid++,k:SC.indexOf(sc),node:Math.floor(rnd(0,COLS*ROWS)),sev:sc.s,t:0,lim:sc.s==3?150:sc.s==2?210:290,st:"RING",ring:0,need:sc.need,known:{},ask:{},log:[],units:[],caller:pick(Object.keys(CALLERS)),work:0,sceneT:0,xk:0,tip:0,worse:0,backup:0,first:1};
 if(inc.node==HOSP||inc.node==PDS||inc.node==FDS)inc.node+=1;S.incs.push(inc);sfx.ring();toast("☎ Incoming 911 call","#3fe0a0")}
function resolve(inc){inc.st="DONE";S.stats.res++;S.dayRes++;const pts=100*inc.sev+(inc.backup?0:50)+(inc.t<inc.lim*.4?50:0)-(inc.worse?40:0);S.score+=pts;S.dayScore+=pts;
 inc.units.forEach(id=>{const u=S.units.find(x=>x.id==id);if(u&&u.st=="ON_SCENE"){radio(u.id,"Scene is secure, returning to base.");goHome(u)}});toast(`✔ ${SC[inc.k].n} resolved (+${pts})`,"#34c27a");sfx.note();chk()}
function failInc(inc,why){inc.st="FAIL";S.stats.fail++;S.dayFail++;if(why=="missed")S.stats.missed++;if(inc.sev>=2)S.stats.cas+=inc.sev-1;const p=60*inc.sev;S.score=Math.max(0,S.score-p);S.dayScore-=p;
 inc.units.forEach(id=>{const u=S.units.find(x=>x.id==id);if(u&&(u.st=="ON_SCENE"||u.inc==inc.id))goHome(u)});toast(why=="missed"?"✖ Call missed":`✖ ${SC[inc.k].n} failed — casualties/damage reported`,"#ff5a5a")}
function incUpdate(inc,dt){
 if(inc.st=="RING"){inc.ring+=dt;if(inc.ring>45)failInc(inc,"missed");return}
 if(inc.st!="OPEN")return;inc.t+=dt;const sc=SC[inc.k];
 if(inc.t>inc.lim*.6&&!inc.worse&&inc.sev<3){inc.worse=1;inc.sev++;toast(`⚠ ${sc.n} is getting worse (severity ${inc.sev})`,"#f0b429");sfx.note()}
 if(inc.t>inc.lim){failInc(inc);return}
 const on=inc.units.map(id=>S.units.find(u=>u.id==id)).filter(u=>u&&u.st=="ON_SCENE");
 if(on.length){inc.sceneT+=dt;if(!inc.xk&&sc.x&&inc.sceneT>14){inc.xk=1;inc.backup=1;inc.need+=sc.x;radio(on[0].id,`Dispatch, we need additional ${TYPES[sc.x].n} on scene! Situation is worse than reported.`);radio("Dispatch",`Copy ${on[0].id}, sending support.`,1);toast("Backup requested: "+TYPES[sc.x].n,"#f0b429");sfx.note()}}
 const pool=on.slice();let ok=true;for(const ch of inc.need){const i=pool.findIndex(u=>u.t==ch);if(i<0){ok=false;break}pool.splice(i,1)}
 if(ok){inc.work+=dt;if(inc.work>=18+8*inc.sev)resolve(inc)}else inc.work=0}
function chk(){const o=openInc().filter(i=>i.st=="OPEN").length;if(o>=3)S.flags.multi=1;
 for(const a of ACH)if(!S.ach.includes(a[0])&&a[3](S)){S.ach.push(a[0]);toast("🏆 Achievement: "+a[1],"#f0b429");sfx.note()}}
/* ---------- TICK ---------- */
function tick(dt){S.clk+=dt;chk();
 S.spawnT-=dt;if(S.spawnT<=0){const lim=S.day<2?2:S.day<4?4:5;if(openInc().length<lim)newCall();S.spawnT=Math.max(20,rnd(32,62)-S.day*3)}
 S.wxT-=dt;if(S.wxT<=0){S.weather=Math.random()<.5?0:Math.floor(rnd(0,5));S.wxT=rnd(200,320)}
 S.units.forEach(u=>moveUnit(u,dt));S.incs.forEach(i=>incUpdate(i,dt));
 if(S.incs.length>40)S.incs=S.incs.filter(i=>i.st=="OPEN"||i.st=="RING"||i.id>S.nid-15);
 if(S.clk>=1320)endDay()}
function endDay(){S.paused=true;S.stats.days++;openInc().forEach(i=>failInc(i));if(S.dayFail==0&&S.dayRes>=3)S.flags.clean=1;S.stats.best=Math.max(S.stats.best,S.dayScore);chk();
 const tot=S.dayRes+S.dayFail,acc=tot?Math.round(S.dayRes/tot*100):0,g=acc>=90?"S":acc>=75?"A":acc>=60?"B":acc>=40?"C":"D";save();
 modal(`<h3>📋 Day ${S.day} Report</h3><div class="kv"><span>Resolved</span><b>${S.dayRes}</b></div><div class="kv"><span>Failed / missed</span><b>${S.dayFail}</b></div><div class="kv"><span>Accuracy</span><b>${acc}%</b></div><div class="kv"><span>Day score</span><b>${S.dayScore}</b></div><div class="kv"><span>Total score</span><b>${S.score}</b></div><div class="kv"><span>Response rating</span><b style="font-size:24px;color:#f0b429">${g}</b></div>${S.day==2?"<p>🔓 Day 3 unlocks severe emergencies (armed man, building & industrial fires…).</p>":""}<p><button class="btn go" id="nextday">Start Day ${S.day+1}</button></p>`);
 $("#nextday").onclick=()=>{S.day++;S.clk=360;S.dayRes=S.dayFail=S.dayScore=0;S.weather=Math.floor(rnd(0,5));S.incs=[];S.units=mkUnits();S.spawnT=5;S.paused=false;closeModal();save();chk()}}
/* ---------- MODAL + CALL DIALOG ---------- */
const modalOn=()=>$("#modal").classList.contains("on");
function modal(h){$("#mbox").innerHTML=h;$("#modal").classList.add("on")}
function closeModal(){$("#modal").classList.remove("on");callId=null}
let callId=null;
function openCall(inc){callId=inc.id;if(inc.st=="RING"){inc.st="OPEN";sfx.conn();const sc=SC[inc.k];inc.log.push(["d","911, what's your emergency?"],["c",CALLERS[inc.caller].w(sc.line)])}renderCall()}
function renderCall(){const inc=inc_(callId),sc=SC[inc.k],loc=inc.known.loc;
 modal(`<h3>INCOMING CALL · ${CALLERS[inc.caller].n} <small style="float:right;color:#9ad;font:14px monospace">${fmt(inc.t/1*0.5).slice(3)}</small></h3><div class="row"><div class="log" id="log">${inc.log.map(l=>l[0]=="d"?`<div>- ${l[1]}</div>`:l[0]=="c"?`<div class="c">- ${l[1]}</div>`:`<div class="n">${l[1]}</div>`).join("")}</div>
 <div class="qs">${QS.map((q,i)=>`<button class="q ${inc.ask[i]?"used":""}" data-q="${i}">${q}</button>`).join("")}<div class="addr">ADDRESS:<br><b>${loc?addr(inc.node)+" · "+district(inc.node):"—"}</b></div></div></div>
 <p style="margin:10px 0 4px;font-size:12px;color:#9aa8c4">DECISION — send the nearest available unit:</p><div class="row"><button class="btn go" data-d="A" ${loc?"":"disabled"}>🚑 Ambulance</button><button class="btn go" data-d="P" ${loc?"":"disabled"}>🚓 Police</button><button class="btn go" data-d="F" ${loc?"":"disabled"}>🚒 Fire</button><button class="btn" data-d="end">End call</button></div>`);
 const l=$("#log");l.scrollTop=l.scrollHeight}
$("#mbox").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;sfx.click();const inc=inc_(callId);if(!inc)return;
 if(b.dataset.q!=null){const q=+b.dataset.q,sc=SC[inc.k],w=CALLERS[inc.caller].w,n=inc.ask[q]||0;inc.ask[q]=n+1;inc.log.push(["d",QS[q]]);let a;
  if(n>0)a=inc.caller=="angry"?"I ALREADY told you that!":"Like I said before…";
  else if(q==0){a=`It looks like a ${sc.n.toLowerCase()}.`;inc.known.what=1}
  else if(q==1){if((inc.caller=="confused"||inc.caller=="child")){inc.ask[1]=0;inc.ask.c=(inc.ask.c||0)+1}
   if((inc.caller=="confused"||inc.caller=="child")&&inc.ask.c<2)a=`I don't know the street… it's somewhere in ${district(inc.node)}.`;
   else{a=`It's ${addr(inc.node)}.`;inc.known.loc=1;inc.ask[1]=1;toast(`🚨 ${sc.n} · ${addr(inc.node)}`,CATC[sc.c]);sfx.note()}}
  else if(q==2){a=sc.d;inc.known.dang=1;if(sc.x&&!inc.xk){inc.xk=1;inc.need+=sc.x;inc.log.push(["n",`[Additional ${TYPES[sc.x].n} unit will be required]`])}}
  else if(q==3){a=inc.sev>=3?"Yes — it's serious, someone is badly hurt!":inc.sev==2?"One person is hurt but talking.":"No, nobody is hurt.";inc.known.inj=1}
  else{a=TIPS[sc.c]+" Okay… doing it.";if(!inc.tip){inc.tip=1;inc.lim+=40;inc.log.push(["n","[Time to critical +40s]"])}}
  inc.log.push(["c",w(a)]);renderCall()}
 else if(b.dataset.d=="end"){closeModal();if(!inc.known.loc)toast("Location unknown — call back from the call button","#f0b429")}
 else if(b.dataset.d){const t=b.dataset.d,cand=S.units.filter(u=>u.t==t&&(u.st=="AVAILABLE"||u.st=="RETURNING")).map(u=>({u,e:route(u.path.length?u.path[0]:u.node,inc.node).length}));cand.sort((a,c)=>a.e-c.e);
  if(!cand.length){inc.log.push(["n",`[No ${TYPES[t].n} units available]`])}else{send(cand[0].u,inc.node,inc);inc.log.push(["d",`Copy. Sending ${cand[0].u.id}. Help is on the way.`]);if(inc.known.what!=1)inc.known.what=1}
  renderCall()}});
/* ---------- MAP RENDER ---------- */
const cv=$("#cv"),cx=cv.getContext("2d"),cam={x:0,y:0,z:1};let off,dpr=1;
function buildMap(){off=document.createElement("canvas");off.width=W*2;off.height=H*2;const c=off.getContext("2d");c.scale(2,2);c.fillStyle="#09111f";c.fillRect(0,0,W,H);c.fillStyle="#0c2a47";c.fillRect(W-50,0,50,H);
 const DC={Residential:"#101c30",Downtown:"#152440","Shopping District":"#17233d","Old Town":"#121b2e",Industrial:"#1b1a2a",Waterfront:"#0f2338"};
 for(let r=0;r<ROWS-1;r++)for(let k=0;k<COLS-1;k++){const n=r*COLS+k,x=px(n),y=py(n);c.fillStyle=DC[district(n)];c.fillRect(x+8,y+8,G-16,G-16);
  if(hash(n)%7==0){c.fillStyle="#0e2d24";c.fillRect(x+10,y+10,G-20,G-20);c.fillStyle="#17533d";for(let i=0;i<9;i++)c.fillRect(x+18+hash(n+i)%80,y+18+hash(n*3+i)%80,6,6)}
  else for(let i=0;i<3;i++)for(let j=0;j<3;j++){const h=hash(n*9+i*3+j);c.fillStyle=h%5==0?"#243a60":"#1b2c4b";c.fillRect(x+16+i*30,y+16+j*30,22+h%6,20+h%8)}}
 c.lineCap="round";for(const e of edges){c.strokeStyle="#2b4068";c.lineWidth=e[2]?12:7;c.beginPath();c.moveTo(px(e[0]),py(e[0]));c.lineTo(px(e[1]),py(e[1]));c.stroke()}
 c.strokeStyle="#3f5a8c";c.lineWidth=1;c.setLineDash([6,8]);for(const e of edges){c.beginPath();c.moveTo(px(e[0]),py(e[0]));c.lineTo(px(e[1]),py(e[1]));c.stroke()}c.setLineDash([]);
 c.fillStyle="#7d8fb3";c.font="bold 11px sans-serif";c.textAlign="center";[["Downtown",4*G+O+60,2*G+O+60],["Residential",O+G,O+3*G],["Industrial",O+6.5*G,O+5*G],["Shopping",O+5*G,O+G*.5],["Old Town",O+3.5*G,O+4.6*G],["Waterfront",O+8.6*G,O+3*G]].forEach(a=>c.fillText(a[0].toUpperCase(),a[1]-60+60,a[2]));
 [[HOSP,"#e33","✚","City Hospital"],[PDS,"#2b6fe0","★","Police Station"],[FDS,"#f26a1a","🔥","Fire Station"]].forEach(a=>{c.fillStyle=a[1];c.fillRect(px(a[0])-13,py(a[0])-30,26,22);c.fillStyle="#fff";c.font="14px sans-serif";c.fillText(a[2],px(a[0]),py(a[0])-14);c.font="9px sans-serif";c.fillText(a[3],px(a[0]),py(a[0])-34)})}
function fit(){const w=innerWidth,h=innerHeight-60;cam.z=Math.min(w/W,h/H);cam.x=(w-W*cam.z)/2;cam.y=60+(h-H*cam.z)/2}
function resize(){dpr=devicePixelRatio||1;cv.width=innerWidth*dpr;cv.height=innerHeight*dpr}
const STC={AVAILABLE:"#34c27a",DISPATCHED:"#f0b429",EN_ROUTE:"#f0b429",ON_SCENE:"#ff5a5a",RETURNING:"#5b8cff",UNAVAILABLE:"#777"};
function draw(now){const w=innerWidth,h=innerHeight;cx.setTransform(dpr,0,0,dpr,0,0);cx.fillStyle="#060a13";cx.fillRect(0,0,w,h);cx.save();cx.translate(cam.x,cam.y);cx.scale(cam.z,cam.z);cx.drawImage(off,0,0,W,H);
 for(const u of S.units){if(u.path.length&&(u.id==S.sel||u.st=="EN_ROUTE"||u.st=="RETURNING"||u.st=="DISPATCHED")){cx.strokeStyle=u.st=="RETURNING"?"#5b8cff88":u.id==S.sel?"#fff":"#ffffffaa";cx.lineWidth=u.id==S.sel?4:2.5;cx.setLineDash([8,6]);cx.beginPath();cx.moveTo(u.x,u.y);u.path.forEach(n=>cx.lineTo(px(n),py(n)));cx.stroke();cx.setLineDash([]);
  if(u.st!="RETURNING"){const e=u.dest!=null?u.dest:u.path[u.path.length-1];cx.fillStyle="#fff";cx.font="bold 11px sans-serif";cx.textAlign="center";cx.fillText(Math.ceil(eta(u))+"s",px(e)+22,py(e)+26)}}}
 for(const i of S.incs){if(i.st!="OPEN"||!i.known.loc)continue;const sc=SC[i.k],x=px(i.node),y=py(i.node),c=CATC[sc.c],p=1+.15*Math.sin(now/220+i.id);cx.fillStyle=c+"33";cx.beginPath();cx.arc(x,y,24*p,0,7);cx.fill();cx.fillStyle="#0a0f1c";cx.strokeStyle=c;cx.lineWidth=3;cx.beginPath();cx.arc(x,y,15,0,7);cx.fill();cx.stroke();
  cx.strokeStyle=i.t>i.lim*.7?"#f33":"#fff";cx.lineWidth=3;cx.beginPath();cx.arc(x,y,20,-1.57,-1.57+6.28*(1-i.t/i.lim));cx.stroke();cx.fillStyle="#fff";cx.font="bold 14px sans-serif";cx.textAlign="center";cx.fillText(sc.c=="M"?"✚":sc.c=="P"?"★":"▲",x,y+5);
  cx.font="bold 10px sans-serif";cx.fillStyle="#0a0f1ce0";const t=(i.known.what?sc.n:"Emergency")+" · "+addr(i.node);cx.fillRect(x-cx.measureText(t).width/2-4,y-44,cx.measureText(t).width+8,15);cx.fillStyle="#fff";cx.fillText(t,x,y-33);if(selInc==i.id){cx.strokeStyle="#fff";cx.lineWidth=2;cx.strokeRect(x-28,y-28,56,56)}}
 S.units.forEach((u,ix)=>{const c=TYPES[u.t].c,x=u.x,y=u.y,fl=(u.st=="EN_ROUTE"||u.st=="DISPATCHED")&&Math.floor(now/200)%2;if(u.id==S.sel){cx.strokeStyle="#f0b429";cx.lineWidth=3;cx.beginPath();cx.arc(x,y,20,0,7);cx.stroke()}
  cx.fillStyle=u.st=="UNAVAILABLE"?"#555":c;cx.strokeStyle=fl?"#ff3":STC[u.st];cx.lineWidth=3;cx.beginPath();cx.roundRect(x-15,y-9,30,18,4);cx.fill();cx.stroke();cx.fillStyle=u.t=="A"?"#d22":"#fff";cx.font="bold 8px sans-serif";cx.textAlign="center";cx.fillText(u.id,x,y+3);cx.fillStyle=STC[u.st];cx.beginPath();cx.arc(x+14,y-9,4,0,7);cx.fill()});
 cx.restore();
 const hr=S.clk/60%24,dk=hr>=19?Math.min(.45,(hr-19)*.15):hr<7?.3-(hr-6)*.25:0;if(dk>0){cx.fillStyle=`rgba(0,8,40,${Math.max(0,dk)})`;cx.fillRect(0,0,w,h)}
 if(S.weather==3){cx.fillStyle="rgba(150,170,190,.18)";cx.fillRect(0,0,w,h)}
 if(S.weather==1||S.weather==2||S.weather==4){cx.strokeStyle="#9bd4ff55";cx.lineWidth=1;cx.beginPath();const n=S.weather==1?60:140;for(let i=0;i<n;i++){const x=(i*97+now*.4)%w,y=(i*53+now*.9)%h;cx.moveTo(x,y);cx.lineTo(x-3,y+12)}cx.stroke();if(S.weather==4&&Math.random()<.01){cx.fillStyle="#fff4";cx.fillRect(0,0,w,h)}}}
/* ---------- UI ---------- */
function ui(){const o=S.incs.filter(i=>i.st=="OPEN"||i.st=="RING"),rings=S.incs.filter(i=>i.st=="RING"),cb=S.incs.filter(i=>i.st=="OPEN"&&!i.known.loc),av=S.units.filter(u=>u.st=="AVAILABLE").length;
 $("#ncall").textContent=o.length?o.length+" active calls":"No incoming calls";$("#nun").textContent=av+"/6 units available";$("#wx").textContent=WX[S.weather];$("#clk").textContent=`DAY ${S.day} · ${fmt(S.clk)}`;
 $("#pst").textContent=modalOn()?"GAME PAUSED · ON CALL":S.paused?"PAUSED":"";$("#b-p").textContent=S.paused?"▶":"❚❚";[["#b-1",1],["#b-15",1.5],["#b-2",2]].forEach(a=>$(a[0]).classList.toggle("on",S.spd==a[1]));
 const cbtn=$("#callb");cbtn.className=rings.length?"ring":cb.length?"":"none";cbtn.innerHTML=rings.length?`NEW CALL <small>CLICK TO ANSWER (${rings.length})</small>`:cb.length?`CALLBACK <small>LOCATION UNKNOWN</small>`:`NO CALLS <small>STANDING BY</small>`;
 $("#incs").innerHTML=S.incs.filter(i=>i.st=="OPEN"&&i.known.loc).map(i=>{const sc=SC[i.k],us=i.units.map(id=>S.units.find(u=>u.id==id)).filter(Boolean),on=us.filter(u=>u.st=="ON_SCENE").length,er=us.filter(u=>u.st=="EN_ROUTE"||u.st=="DISPATCHED"),e=er.length?Math.ceil(Math.min(...er.map(eta))):0;
  return `<div class="ic" data-i="${i.id}" style="--c:${CATC[sc.c]}"><b>${i.known.what?sc.n.toUpperCase():"EMERGENCY"} · ${"★".repeat(i.sev)}</b>${addr(i.node)}<br>On scene: ${on} · En route: ${er.length}${e?" · ETA "+e+"s":""}<br><em>${on?"Units working…":er.length?"Units on the way":"No units assigned"}</em><div class="bar"><i style="width:${Math.max(0,100-i.t/i.lim*100)}%"></i></div></div>`}).join("");
 if(!$("#units").hidden)$("#units").innerHTML=S.units.map((u,k)=>`<div class="ur ${u.id==S.sel?"sel":""}" data-u="${u.id}"><span>${k+1}. <b>${u.id}</b></span><span style="color:${STC[u.st]}">${u.st.replace("_"," ")}${u.path.length&&u.st!="RETURNING"?" · "+Math.ceil(eta(u))+"s":""}</span></div>`).join("")}
let inGame=false,last=0,uiT=0,saveT=0;
function frame(now){const dt=Math.min(.1,(now-last)/1000);last=now;
 if(inGame){const rings=S.incs.some(i=>i.st=="RING");ringT-=dt;if(rings&&ringT<=0){sfx.ring();ringT=2.2}
  if(!S.paused&&!modalOn())tick(dt*S.spd);uiT-=dt;if(uiT<=0){ui();uiT=.25}saveT+=dt;if(saveT>10){save();saveT=0}draw(now)}
 requestAnimationFrame(frame)}
function startGame(){$("#menu").hidden=true;$("#game").hidden=false;inGame=true;resize();fit();ui()}
function toMenu(){save();inGame=false;$("#game").hidden=true;$("#menu").hidden=false;menuInfo()}
async function menuInfo(){saved=await dbGet("save");$("#m-cont").disabled=!saved;$("#m-cont small").textContent=saved?`Resume Day ${saved.day}`:"No saved game";$("#achc").textContent=`${(saved?saved.ach.length:0)} / ${ACH.length} unlocked`}
/* ---------- INPUT ---------- */
const ptrs=new Map();let drag=0,pd=0;
const zoomAt=(f,x,y)=>{const nz=Math.max(.35,Math.min(3.5,cam.z*f));cam.x=x-(x-cam.x)*nz/cam.z;cam.y=y-(y-cam.y)*nz/cam.z;cam.z=nz};
cv.addEventListener("pointerdown",e=>{AC=AC||new(window.AudioContext||window.webkitAudioContext)();cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});drag=0;if(ptrs.size==2){const[a,b]=[...ptrs.values()];pd=Math.hypot(a.x-b.x,a.y-b.y)}});
cv.addEventListener("pointermove",e=>{const p=ptrs.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;
 if(ptrs.size==2){p.x=e.clientX;p.y=e.clientY;const[a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pd)zoomAt(d/pd,(a.x+b.x)/2,(a.y+b.y)/2);pd=d;drag=9;return}
 if(Math.abs(dx)+Math.abs(dy)>0){drag+=Math.abs(dx)+Math.abs(dy);if(drag>6){cam.x+=dx;cam.y+=dy}}p.x=e.clientX;p.y=e.clientY});
cv.addEventListener("pointerup",e=>{ptrs.delete(e.pointerId);if(drag<=6&&ptrs.size==0)mapClick(e.clientX,e.clientY)});cv.addEventListener("pointercancel",e=>ptrs.delete(e.pointerId));
cv.addEventListener("wheel",e=>{e.preventDefault();zoomAt(e.deltaY<0?1.15:1/1.15,e.clientX,e.clientY)},{passive:false});
function mapClick(sx,sy){if(modalOn())return;const wx=(sx-cam.x)/cam.z,wy=(sy-cam.y)/cam.z,sd=(x,y)=>Math.hypot(x-wx,y-wy)*cam.z;
 const hi=S.incs.find(i=>i.st=="OPEN"&&i.known.loc&&sd(px(i.node),py(i.node))<28),hu=S.units.find(u=>sd(u.x,u.y)<22),sel=S.units.find(u=>u.id==S.sel);
 if(sel&&!hu){let n=hi?hi.node:null;if(n==null){let b=1e9;for(let k=0;k<COLS*ROWS;k++){const d=Math.hypot(px(k)-wx,py(k)-wy);if(d<b){b=d;n=k}}if(b*cam.z>70){S.sel=null;return}}
  const at=hi||S.incs.find(i=>i.st=="OPEN"&&i.known.loc&&i.node==n);if(send(sel,n,at)){selInc=at?at.id:null}S.sel=null;ui();return}
 if(hu){S.sel=hu.id;sfx.click();ui();return}if(hi){selInc=hi.id;sfx.click();return}S.sel=null;selInc=null}
document.addEventListener("keydown",e=>{if(!inGame||modalOn())return;const k=+e.key;if(k>=1&&k<=6){S.sel=S.units[k-1].id;ui()}if(e.key==" "){S.paused=!S.paused;e.preventDefault()}if(e.key=="Escape")S.sel=null});
$("#units").addEventListener("click",e=>{const r=e.target.closest(".ur");if(r){S.sel=r.dataset.u;sfx.click();ui()}});
$("#incs").addEventListener("click",e=>{const r=e.target.closest(".ic");if(!r)return;const i=inc_(+r.dataset.i);selInc=i.id;cam.x=innerWidth/2-px(i.node)*cam.z;cam.y=innerHeight/2-py(i.node)*cam.z});
$("#ub").onclick=()=>{const u=$("#units");u.hidden=!u.hidden;$("#ub").textContent=u.hidden?"▸ SHOW UNITS":"▾ HIDE UNITS";ui()};
$("#callb").onclick=()=>{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const i=S.incs.find(i=>i.st=="RING")||S.incs.find(i=>i.st=="OPEN"&&!i.known.loc);if(i)openCall(i)};
$("#b-p").onclick=()=>{S.paused=!S.paused;if(S.paused)save()};$("#b-1").onclick=()=>S.spd=1;$("#b-15").onclick=()=>S.spd=1.5;$("#b-2").onclick=()=>S.spd=2;
$("#b-zi").onclick=()=>zoomAt(1.25,innerWidth/2,innerHeight/2);$("#b-zo").onclick=()=>zoomAt(.8,innerWidth/2,innerHeight/2);$("#b-fit").onclick=fit;$("#b-menu").onclick=()=>{S.paused=true;toMenu()};
addEventListener("resize",()=>{resize()});document.addEventListener("visibilitychange",()=>{if(document.hidden)save()});
/* ---------- MENU ---------- */
document.querySelectorAll(".mb").forEach(b=>b.style.setProperty("--c",b.dataset.c));
const win=h=>{modal(h+`<p><button class="btn" id="mclose">Close</button></p>`);$("#mclose").onclick=()=>{closeModal();if(inGame)ui()}};
$("#m-cont").onclick=()=>{if(!saved)return;AC=AC||new(window.AudioContext||window.webkitAudioContext)();S=Object.assign(fresh(),saved);S.paused=false;S.sel=null;startGame()};
$("#m-new").onclick=()=>{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const go=()=>{S=fresh(S.set);S.paused=false;save();startGame();closeModal()};if(saved){win(`<h3>Start a new career?</h3><p>Your current progress will be overwritten.</p><button class="btn go" id="yes">Yes, new game</button>`);$("#yes").onclick=go}else go()};
$("#m-set").onclick=async()=>{if(saved&&!inGame)S.set=Object.assign(S.set,saved.set);win(`<h3>Settings</h3><div class="kv"><span>Volume</span><input id="vol" type="range" min="0" max="1" step=".05" value="${S.set.vol}"></div><div class="kv"><span>Mute all sound</span><input id="mute" type="checkbox" ${S.set.mute?"checked":""}></div><p><button class="btn" id="msave">Manual save</button> <button class="btn" id="mreset">Reset all progress</button> <button class="btn" id="minst" hidden>Install app</button></p>`);
 $("#vol").oninput=e=>{S.set.vol=+e.target.value;snd(600,.08)};$("#mute").onchange=e=>S.set.mute=e.target.checked;$("#msave").onclick=()=>{if(inGame)save(1);else toast("Start a game first","#f0b429")};
 $("#mreset").onclick=async()=>{const d=await DB();d.transaction("s","readwrite").objectStore("s").clear();S=fresh(S.set);saved=null;inGame=false;menuInfo();toast("Progress reset","#f0b429")};
 if(inst){$("#minst").hidden=false;$("#minst").onclick=()=>inst.prompt()}};
$("#m-stat").onclick=()=>{const s=(saved||S).stats,t=s.res+s.fail;win(`<h3>Statistics</h3>${[["Days completed",s.days],["Emergencies resolved",s.res],["Failed",s.fail],["Calls missed",s.missed],["Casualties (fictional)",s.cas],["Accuracy",t?Math.round(s.res/t*100)+"%":"—"],["Best day score",s.best],["Total score",(saved||S).score]].map(a=>`<div class="kv"><span>${a[0]}</span><b>${a[1]}</b></div>`).join("")}`)};
$("#m-ach").onclick=()=>{const a=(saved||S).ach;win(`<h3>Achievements</h3>${ACH.map(x=>`<div class="kv"><span>${a.includes(x[0])?"🏆":"🔒"} <b>${x[1]}</b><br><small>${x[2]}</small></span></div>`).join("")}`)};
$("#m-exit").onclick=()=>{window.close();win(`<h3>Shift ended</h3><p>You can safely close this tab. Progress is saved automatically.</p>`)};
let inst;addEventListener("beforeinstallprompt",e=>{e.preventDefault();inst=e});
if("serviceWorker"in navigator)navigator.serviceWorker.register("service-worker.js").catch(()=>{});
buildMap();resize();menuInfo();requestAnimationFrame(frame);
