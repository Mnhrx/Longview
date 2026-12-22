/* Home Time: core (storage, pay maths, 3D world, pages, payday) */
const KEY='home-time-v2';
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const G=window.gsap, T=window.THREE;
const ANIM=!!G && !RM;
const $=id=>document.getElementById(id);
const COLS=['#FFB020','#FF4D6D','#7B5CFF','#19D9A0','#3FB8FF','#FFFFFF'];
const R=Math.random;

/* ================= portrait only ================= */
try{ screen.orientation&&screen.orientation.lock&&screen.orientation.lock('portrait').catch(()=>{}); }catch(e){}

/* ================= no zooming ================= */
['gesturestart','gesturechange','gestureend'].forEach(ev=>document.addEventListener(ev,e=>e.preventDefault(),{passive:false}));
document.addEventListener('touchmove',e=>{ if(e.touches.length>1) e.preventDefault(); },{passive:false});
let lastTouch=0;
document.addEventListener('touchend',e=>{ const n=Date.now(); if(n-lastTouch<300&&!e.target.closest('input,select,textarea')) e.preventDefault(); lastTouch=n; },{passive:false});

/* ================= sound (all generated, no audio files) ================= */
const Sound=(function(){
  let ctx=null, master=null, sfx=null, amb=null, pad=null, want=null, twinkle=null, noiseBuf=null;
  const set=()=>(typeof state!=='undefined'&&state.settings)||{sfx:true,amb:true,vol:60};
  function init(){
    if(ctx) return true;
    const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return false;
    try{ if(navigator.audioSession) navigator.audioSession.type='ambient'; }catch(e){} // respects the silent switch, mixes with music
    try{ ctx=new AC(); }catch(e){ return false; }
    master=ctx.createGain(); master.connect(ctx.destination);
    sfx=ctx.createGain(); sfx.connect(master); amb=ctx.createGain(); amb.connect(master);
    const len=ctx.sampleRate*1.5; noiseBuf=ctx.createBuffer(1,len,ctx.sampleRate); const d=noiseBuf.getChannelData(0); for(let i=0;i<len;i++) d[i]=Math.random()*2-1;
    apply(); return true;
  }
  function apply(){
    if(!ctx) return; const s=set(), t=ctx.currentTime;
    master.gain.setTargetAtTime((+s.vol||0)/100*.9,t,.05);
    sfx.gain.setTargetAtTime(s.sfx?1:0,t,.05);
    amb.gain.setTargetAtTime(s.amb?1:0,t,.4);
    if(s.amb&&want&&!pad) zone(want,true);
  }
  const ok=()=>ctx&&ctx.state==='running'&&set().sfx;
  function tone(f,dur,{type='sine',gain=.2,when=0,to=null,attack=.005}={}){
    const t=ctx.currentTime+when, o=ctx.createOscillator(), g=ctx.createGain();
    o.type=type; o.frequency.setValueAtTime(f,t); if(to) o.frequency.exponentialRampToValueAtTime(to,t+dur*.8);
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(gain,t+attack); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g); g.connect(sfx); o.start(t); o.stop(t+dur+.05);
  }
  function noise(dur,{f0=800,f1=300,q=1,gain=.1,type='bandpass',wobble=false}={}){
    const t=ctx.currentTime, src=ctx.createBufferSource(); src.buffer=noiseBuf;
    const f=ctx.createBiquadFilter(); f.type=type; f.Q.value=q; f.frequency.setValueAtTime(f0,t); f.frequency.exponentialRampToValueAtTime(f1,t+dur);
    if(wobble){ const l=ctx.createOscillator(), lg=ctx.createGain(); l.frequency.value=11; lg.gain.value=f0*.35; l.connect(lg); lg.connect(f.frequency); l.start(t); l.stop(t+dur+.05); }
    const g=ctx.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(gain,t+.02); g.gain.exponentialRampToValueAtTime(.001,t+dur);
    src.connect(f); f.connect(g); g.connect(sfx); src.start(t); src.stop(t+dur+.05);
  }
  function unlock(){ if(!init()) return; if(ctx.state!=='running') ctx.resume().then(()=>{ if(want&&!pad) zone(want,true); }).catch(()=>{}); }
  ['pointerdown','touchend','keydown'].forEach(ev=>document.addEventListener(ev,unlock,{capture:true,passive:true}));
  document.addEventListener('visibilitychange',()=>{ if(!ctx) return; document.hidden?ctx.suspend():ctx.resume(); });
  // ambient pads: a few soft detuned tones through a slowly breathing filter, different notes per zone
  const PADS={jars:[233.08,293.66,349.23,466.16],payday:[261.63,329.63,392,523.25,659.25],home:[220,277.18,329.63],work:[246.94,311.13,369.99],month:[261.63,329.63,392,523.25],days:[196,246.94,293.66],cpf:[174.61,220,261.63,349.23],year:[146.83,220,293.66],stats:[233.08,293.66,349.23],settings:[207.65,261.63,311.13]};
  function makePad(notes){
    const g=ctx.createGain(); g.gain.value=0;
    const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=700; f.Q.value=.7;
    const lfo=ctx.createOscillator(), lg=ctx.createGain(); lfo.frequency.value=.07; lg.gain.value=320; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    const oscs=[]; notes.forEach((n,i)=>[ -4,4 ].forEach(dt=>{ const o=ctx.createOscillator(); o.type=i===0?'triangle':'sine'; o.frequency.value=n/2*(i===0?1:2)/ (i===0?1:2); o.detune.value=dt; const og=ctx.createGain(); og.gain.value=.018/(i+1); o.connect(og); og.connect(f); o.start(); oscs.push(o); }));
    f.connect(g); g.connect(amb);
    return {g,stop(at){ oscs.forEach(o=>o.stop(at)); lfo.stop(at); }};
  }
  function zone(z,force){
    want=z; if(!ctx||ctx.state!=='running') return;
    if(!set().amb){ if(pad){ const t=ctx.currentTime; pad.g.gain.setTargetAtTime(0,t,.5); pad.stop(t+3); pad=null; } return; }
    if(pad&&pad.z===z&&!force) return;
    const t=ctx.currentTime;
    if(pad){ pad.g.gain.cancelScheduledValues(t); pad.g.gain.setTargetAtTime(0,t,.45); pad.stop(t+3); }
    const p=makePad(PADS[z]||PADS.home); p.z=z; p.g.gain.setTargetAtTime(1,t+.2,.7); pad=p;
    clearInterval(twinkle);
    if(z==='month'||z==='cpf'||z==='year'||z==='payday') twinkle=setInterval(()=>{ if(ctx.state==='running'&&set().amb&&!document.hidden){ const n=(PADS[z])[Math.floor(Math.random()*PADS[z].length)]*4;
      const o=ctx.createOscillator(), g=ctx.createGain(), tt=ctx.currentTime; o.frequency.value=n; g.gain.setValueAtTime(0,tt); g.gain.linearRampToValueAtTime(.012,tt+.02); g.gain.exponentialRampToValueAtTime(.0001,tt+1.6); o.connect(g); g.connect(amb); o.start(tt); o.stop(tt+1.7); } },2600);
  }
  return {
    raw(){ if(!init()) return null; return {ctx,out:sfx,noise:noiseBuf,on:()=>ctx.state==='running'&&!!set().sfx}; },
    duck(on){ if(!ctx) return; amb.gain.setTargetAtTime(on?0:(set().amb?1:0),ctx.currentTime,.3); },
    apply(){ init(); apply(); },
    zone,
    // a single water droplet: a quick upward pitch flick with a fast fade
    tap(){ if(ok()) tone(700+Math.random()*250,.09,{to:1600+Math.random()*400,gain:.09,attack:.002}); },
    pop(){ if(ok()){ tone(380+Math.random()*80,.11,{to:1100,gain:.18,attack:.002}); } },
    // one bubble: pitch rises as it collapses, like a real air bubble in water
    bubble(f){ if(!ok()) return; f=f||(500+Math.random()*700); tone(f,.07+Math.random()*.05,{to:f*(2+Math.random()*.6),gain:.06+Math.random()*.05,attack:.002}); },
    // clock in: a rising stream of bubbles, then a round "bloop"
    chime(){ if(!ok()) return;
      for(let i=0;i<14;i++){ const f=300+i*55+Math.random()*120; setTimeout(()=>this.bubble(f),i*38+Math.random()*25); }
      setTimeout(()=>{ if(!ok()) return; tone(170,.26,{to:520,gain:.26,attack:.004}); tone(340,.18,{to:900,gain:.08,when:.03}); noise(.12,{f0:900,f1:300,q:1.2,gain:.08}); },560); },
    // clock out: a gooey "blorp" that wobbles down, a slimy squelch, then a few pops settling
    down(){ if(!ok()) return;
      const t=ctx.currentTime, o=ctx.createOscillator(), g=ctx.createGain(), lp=ctx.createBiquadFilter(), lfo=ctx.createOscillator(), lg=ctx.createGain();
      o.type='sine'; o.frequency.setValueAtTime(330,t); o.frequency.exponentialRampToValueAtTime(85,t+.45);
      lfo.frequency.value=16; lg.gain.value=24; lfo.connect(lg); lg.connect(o.frequency);
      lp.type='lowpass'; lp.frequency.value=900; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.3,t+.02); g.gain.exponentialRampToValueAtTime(.001,t+.55);
      o.connect(lp); lp.connect(g); g.connect(sfx); o.start(t); lfo.start(t); o.stop(t+.6); lfo.stop(t+.6);
      noise(.35,{f0:1200,f1:350,q:4,gain:.09,wobble:true});
      [0,1,2,3].forEach(i=>setTimeout(()=>this.bubble(420-i*60+Math.random()*80),420+i*90+Math.random()*40)); },
    coin(){ if(ok()){ tone(1976,.18,{gain:.05,type:'square'}); tone(2637,.3,{gain:.05,when:.06,type:'square'}); } },
    // payday: a gloopy crash when blobs collide (k shifts the pitch)
    splat(k=0){ if(!ok()) return; const t=ctx.currentTime, o=ctx.createOscillator(), g=ctx.createGain(), lp=ctx.createBiquadFilter();
      o.type='sine'; const f0=(200+k*18)*(0.9+Math.random()*.2); o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f0*.4,t+.22);
      lp.type='lowpass'; lp.frequency.value=900; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.2,t+.01); g.gain.exponentialRampToValueAtTime(.001,t+.3);
      o.connect(lp); lp.connect(g); g.connect(sfx); o.start(t); o.stop(t+.32);
      noise(.18,{f0:1400,f1:400,q:3,gain:.07,wobble:true}); },
    // payday: the mass growing, a rising bubbly swell for each wave
    stack(level=0){ if(!ok()) return; const base=160+level*55;
      tone(base,.5,{type:'triangle',to:base*1.6,gain:.1,attack:.03}); for(let i=0;i<5;i++) setTimeout(()=>this.bubble(base*2+i*60+Math.random()*80),i*55); },
    // payday: the explosion, a deep thump with a rushing burst
    boom(){ if(!ok()) return; const t=ctx.currentTime, o=ctx.createOscillator(), g=ctx.createGain();
      o.type='sine'; o.frequency.setValueAtTime(110,t); o.frequency.exponentialRampToValueAtTime(32,t+.7);
      g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.45,t+.015); g.gain.exponentialRampToValueAtTime(.001,t+.9);
      o.connect(g); g.connect(sfx); o.start(t); o.stop(t+.95);
      noise(1.1,{f0:3000,f1:180,q:.6,gain:.2,type:'lowpass'}); noise(.5,{f0:900,f1:2800,q:1.2,gain:.08}); },
    // payday: disc rain, soft metallic tings
    ting(){ if(!ok()) return; const f=2100+Math.random()*1500; tone(f,.9,{gain:.035,attack:.002}); tone(f*1.5,.6,{gain:.015,attack:.002,when:.01}); },
    fanfare(){ if(!ok()) return; [523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,.35,{type:'sawtooth',gain:.06,when:i*.11}));
      [523.25,659.25,783.99,1046.5].forEach(f=>tone(f,1.6,{type:'triangle',gain:.07,when:.5})); tone(1567.98,1.2,{gain:.05,when:.5});
      for(let i=0;i<10;i++) setTimeout(()=>this.bubble(600+Math.random()*900),500+i*70); },
    // a different swoosh each trip: direction sets the sweep and panning, the rest is randomised
    swoosh(dir){ if(!ok()) return; dir=dir||{x:0,y:0};
      const t=ctx.currentTime, d=.9+Math.random()*.5, up=dir.y>.3, downw=dir.y<-.3, side=Math.abs(dir.x)>.3;
      const lo=180+Math.random()*160, hi=1800+Math.random()*1800, end=up?hi*1.3:downw?lo*.8:400+Math.random()*400;
      const src=ctx.createBufferSource(); src.buffer=noiseBuf; src.playbackRate.value=.8+Math.random()*.5;
      const f=ctx.createBiquadFilter(); f.type='bandpass'; f.Q.value=.8+Math.random()*1.6;
      f.frequency.setValueAtTime(up?lo:downw?hi:lo*1.4,t); f.frequency.exponentialRampToValueAtTime(up?hi:downw?lo*1.2:hi,t+d*.5); f.frequency.exponentialRampToValueAtTime(end,t+d);
      const g=ctx.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.12+Math.random()*.06,t+d*.42); g.gain.exponentialRampToValueAtTime(.001,t+d);
      let node=g;
      if(ctx.createStereoPanner){ const p=ctx.createStereoPanner(), sx=side?Math.sign(dir.x):(Math.random()-.5)*.6; p.pan.setValueAtTime(side?-sx*.8:sx,t); p.pan.linearRampToValueAtTime(side?sx*.8:-sx,t+d); g.connect(p); node=p; }
      src.connect(f); f.connect(g); node.connect(sfx); src.start(t); src.stop(t+d+.1);
      const extra=Math.random();
      if(extra<.35) for(let i=0;i<6;i++) tone(1800+Math.random()*1600,.25,{gain:.019,when:d*.45+i*.06});          // sparkle trail
      else if(extra<.65) noise(d*.9,{f0:90,f1:60,q:.7,gain:.09,type:'lowpass'});                                  // low rumble
    }
  };
})();
// a light tap of haptic feedback: vibration where supported, the iOS 18+ switch trick on iPhone
function haptic(){ try{ if(navigator.vibrate&&navigator.vibrate(12)) return; const h=document.getElementById('hapt'); if(h) h.closest('label').click(); }catch(e){} }

/* ================= storage & settings ================= */
function load(){ try{ return JSON.parse(localStorage.getItem(KEY)); }catch(e){ return null; } }
// Every save is stamped. A copy of the app that loaded older data never writes over newer data:
// it picks up the newer data instead. This stops a stale background copy from undoing a clock-out.
let loadedAt=0;
function save(){
  if(window.__reset) return false;
  try{
    const cur=load();
    if(cur&&(cur.savedAt||0)>loadedAt){ adopt(cur); return false; }
    state.savedAt=Date.now(); loadedAt=state.savedAt;
    localStorage.setItem(KEY,JSON.stringify(state)); return true;
  }catch(e){ return false; }
}
function adopt(cur){
  cur.settings=Object.assign({},DEF,cur.settings||{}); if(!Array.isArray(cur.history)) cur.history=[]; if(cur.active===undefined) cur.active=null; if(cur.active&&cur.active.in%60000) cur.active.in=Math.floor(cur.active.in/60000)*60000; if(!cur.payslips) cur.payslips={}; if(!cur.paid) cur.paid={}; if(!cur.celebrated) cur.celebrated={}; if(!cur.templates) cur.templates={}; if(!cur.classes) cur.classes=null;
  state=cur; loadedAt=cur.savedAt||0;
  try{ refreshAll(); }catch(e){}
}
function syncFromStorage(){ const cur=load(); if(cur&&(cur.savedAt||0)>loadedAt) adopt(cur); }
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) syncFromStorage(); });
addEventListener('pageshow',syncFromStorage); addEventListener('focus',syncFromStorage);
addEventListener('storage',e=>{ if(e.key===KEY) syncFromStorage(); });
const DEF={bank:true,start:'08:00',end:'17:35',flex:true,from:'07:00',to:'09:00',pay:'none',amt:'',brk:60,days:5,cpf:false,cpfRate:20,ot:false,otMult:1.5,otMin:100,otBlock:60,payDay:1,startDate:'',late:false,lateBlock:1,lateAfter:'09:00',payday:28,payFor:'this',payEarly:false,shg:'',al:14,mc:14,leaveAfter:3,eaMc:false,age:0,sfx:true,amb:true,vol:60};
let state=load()||{}; loadedAt=state.savedAt||0;
if(!Array.isArray(state.history)) state.history=[];
if(state.active===undefined) state.active=null;
// the punch machine only records the minute: 7:42:37 counts as 7:42
const flMin=ts=>Math.floor(ts/60000)*60000;
if(state.active&&state.active.in%60000) state.active.in=flMin(state.active.in);
const firstRun=!state.settings;
// first-time setup walks through the sections one at a time; it survives a reload until it's finished
if(firstRun) state.setup={step:0};
const inSetup=()=>!!state.setup;
let lastInput=Date.now(); // last time you touched the app
state.settings=Object.assign({},DEF,state.settings||{});
const S=()=>state.settings;
const toMin=v=>{ const [h,m]=v.split(':').map(Number); return h*60+m; };
function shiftMin(s=S()){ let d=toMin(s.end)-toMin(s.start); if(d<=0) d+=1440; return d; }
const SHIFT=()=>shiftMin()*60000;
const sameDay=(a,b)=>new Date(a).toDateString()===new Date(b).toDateString();
function rollOver(){
  if(state.active && !sameDay(state.active.in,Date.now())){
    state.history.unshift({in:state.active.in,out:null,shift:SHIFT()});
    state.active=null; save(); return true;
  }
  return false;
}
rollOver();

/* ================= formatting ================= */
const pad=n=>String(n).padStart(2,'0');
function fmt(ts){ const d=new Date(ts),h=d.getHours(); return `${h%12||12}:${pad(d.getMinutes())} ${h<12?'am':'pm'}`; }
function fmtHM(v){ const [h,m]=v.split(':').map(Number); return `${h%12||12}:${pad(m)} ${h<12?'am':'pm'}`; }
function dur(ms,secs){
  const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),ss=s%60;
  if(secs) return h?`${h}h ${pad(m)}m ${pad(ss)}s`:`${m}m ${pad(ss)}s`;
  return h?`${h}h ${pad(m)}m`:`${m}m`;
}
const money=n=>'$'+n.toLocaleString('en-SG',{minimumFractionDigits:2,maximumFractionDigits:2});
const dayName=ts=>new Date(ts).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'});

/* ================= pay maths ================= */
function rates(s=S()){
  const amt=parseFloat(s.amt);
  if(s.pay==='none'||!(amt>0)) return null;
  const sm=shiftMin(s), paidMin=Math.max(1,sm-(+s.brk||0));
  const hourly=s.pay==='hourly'?amt:amt*12/(52*(paidMin/60)*Math.min(7,Math.max(1,+s.days||5)));
  const daily=hourly*paidMin/60;
  const keep=s.cpf?Math.max(0,1-(+s.cpfRate||0)/100):1;
  return {pay:s.pay,amt,hourly,daily,keep,days:Math.min(7,Math.max(1,+s.days||5)),late:!!s.late,lateBlock:+s.lateBlock||1,lateAfter:s.lateAfter||s.to||'09:00',cpf:!!s.cpf,shift:sm*60000,ot:s.ot?Math.max(1,+s.otMult||1.5):0,otMin:Math.max(0,+s.otMin||0)*60000,otBlock:(+s.otBlock||1)*60000};
}
// Returns normal pay, overtime pay and the OT time that actually counts.
// OT only counts once you've stayed at least the minimum past your leave time,
// then it's counted from your leave time in whole blocks (rounded down).
// working days between two times, e.g. Mon–Fri for a 5-day week
function workingDays(from,to,perWeek=5){
  let n=0; const d=new Date(from); d.setHours(12,0,0,0);
  while(d.getTime()<to){ const wd=(d.getDay()+6)%7; if(wd<perWeek) n++; d.setDate(d.getDate()+1); }
  return n;
}
// one day's salary: for monthly pay, salary ÷ working days in that pay period (the usual Singapore formula)
function dailyBase(r,ts){
  if(r.pay==='monthly'){ const p=periodOf(ts); return r.amt/Math.max(1,workingDays(p.start,p.end,r.days||5)); }
  return r.daily;
}
function lateFor(r,inTs){
  if(!r||!r.late) return {ms:0,cost:0};
  const d=new Date(inTs); let mins=d.getHours()*60+d.getMinutes()-toMin(r.lateAfter||'09:00');
  if(mins<=0) return {ms:0,cost:0};
  const b=+r.lateBlock||1; if(b>1) mins=Math.ceil(mins/b)*b;
  return {ms:mins*60000,cost:r.hourly*mins/60};
}
function payFor(elapsed,r=rates(),inTs=Date.now()-elapsed){
  if(!r||elapsed<=0) return null;
  const full=dailyBase(r,inTs)*r.keep;
  const base=full*Math.min(elapsed,r.shift)/r.shift;
  const extra=Math.max(0,elapsed-r.shift);
  let otMs=0, pending=false;
  if(r.ot && extra>0){
    if(extra>=r.otMin) otMs=r.otBlock>60000?Math.floor(extra/r.otBlock)*r.otBlock:extra;
    else pending=true;
  }
  const ot=r.hourly*r.ot*otMs/3.6e6*r.keep;
  const lt=lateFor(r,inTs), late=lt.cost*r.keep;
  return {base,full,ot,late,lateMs:lt.ms,total:base+ot-late,otMs,pending,otStartsAt:r.otMin};
}
const earned=(el,r)=>{ const p=payFor(el,r); return p?p.total:null; };

/* ================= 3D helpers ================= */
function lights(scene){
  scene.add(new T.HemisphereLight(0xffffff,0x3a1f6e,.85));
  const key=new T.DirectionalLight(0xffffff,1.15); key.position.set(-3,6,7); scene.add(key);
  const a=new T.PointLight(0xff4d6d,1.5,40); a.position.set(-6,-4,5); scene.add(a);
  const b=new T.PointLight(0x3fb8ff,1.2,40); b.position.set(6,5,4); scene.add(b);
}
const gloss=(c,extra)=>new T.MeshPhysicalMaterial(Object.assign({color:c,roughness:.18,metalness:.12,clearcoat:1,clearcoatRoughness:.07},extra||{}));
function glRenderer(canvas){
  try{ const r=new T.WebGLRenderer({canvas,alpha:true,antialias:true}); r.setPixelRatio(Math.min(devicePixelRatio||1,2)); return r; }catch(e){ return null; }
}
// Sphere with the wrap-around seam welded shut, so lighting is continuous everywhere
function seamlessSphere(w,h){
  const g=new T.SphereGeometry(1,w,h), p=g.attributes.position.array, idx=g.index.array;
  const map=new Map(), verts=[], remap=new Array(p.length/3);
  for(let i=0;i<p.length/3;i++){
    const k=`${Math.round(p[i*3]*1e4)},${Math.round(p[i*3+1]*1e4)},${Math.round(p[i*3+2]*1e4)}`;
    if(!map.has(k)){ map.set(k,verts.length/3); verts.push(p[i*3],p[i*3+1],p[i*3+2]); }
    remap[i]=map.get(k);
  }
  const ni=[];
  for(let i=0;i<idx.length;i+=3){ const a=remap[idx[i]],b=remap[idx[i+1]],c=remap[idx[i+2]]; if(a!==b&&b!==c&&a!==c) ni.push(a,b,c); }
  const out=new T.BufferGeometry();
  out.setAttribute('position',new T.Float32BufferAttribute(verts,3)); out.setIndex(ni); out.computeVertexNormals();
  g.dispose(); return out;
}

/* ================= background world: four zones you fly between ================= */
const world=(function(){
  if(!T) return null;
  const renderer=glRenderer($('bg3d')); if(!renderer) return null;
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(40,1,.1,160);
  scene.add(cam);
  // lights ride along with the camera so every zone is lit the same way
  scene.add(new T.HemisphereLight(0xffffff,0x3a1f6e,.85));
  const key=new T.DirectionalLight(0xffffff,1.15); key.position.set(-3,6,-7); cam.add(key);
  const keyT=new T.Object3D(); keyT.position.set(0,0,-14); cam.add(keyT); key.target=keyT;
  const la=new T.PointLight(0xff4d6d,1.5,40); la.position.set(-6,-4,-9); cam.add(la);
  const lb=new T.PointLight(0x3fb8ff,1.2,40); lb.position.set(6,5,-10); cam.add(lb);
  // soft distance fade: far shapes melt into the page colour instead of popping
  scene.fog=new T.Fog(0xEEE9FF,19,40);
  function fogColour(){ const v=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); try{ scene.fog.color.set(v||'#EEE9FF'); }catch(e){} }
  fogColour(); const mq=matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener&&mq.addEventListener('change',fogColour);

  const ZONES={home:[0,0,0],work:[0,0,-40],month:[0,44,-6],days:[48,-4,-6],settings:[-48,-6,-6],payday:[0,-100,-6],cpf:[0,-46,-6],year:[-44,44,-6],stats:[44,44,-6],jars:[-46,-46,-6]};
  const groups={};
  Object.keys(ZONES).forEach(k=>{ const g=new T.Group(); g.position.set(...ZONES[k]); scene.add(g); groups[k]=g; });
  const camPos=k=>new T.Vector3(ZONES[k][0],ZONES[k][1],ZONES[k][2]+14);

  const sphere=new T.SphereGeometry(1,64,48), torus=new T.TorusGeometry(1,.36,40,120), knot=new T.TorusKnotGeometry(.75,.26,180,24,2,3);
  // one continuous surface each (spun from a single outline), so there are no joins or gaps
  const capsuleGeo=(()=>{ const pts=[]; const r=.5,h=.7,n=24;
    for(let i=0;i<=n;i++){ const a=-Math.PI/2+Math.PI/2*i/n; pts.push(new T.Vector2(Math.max(1e-4,Math.cos(a)*r),-h+Math.sin(a)*r)); }
    for(let i=1;i<=n;i++){ const a=Math.PI/2*i/n; pts.push(new T.Vector2(Math.max(1e-4,Math.cos(a)*r),h+Math.sin(a)*r)); }
    return new T.LatheGeometry(pts,56); })();
  const pillG=m=>new T.Mesh(capsuleGeo,m);
  const dropGeo=(()=>{ const pts=[], n=64; for(let i=0;i<=n;i++){ const t=Math.PI*i/n; pts.push(new T.Vector2(Math.max(1e-4,.78*Math.sin(t)*Math.pow(Math.sin(t/2),1.35)),Math.cos(t)*1.05)); } return new T.LatheGeometry(pts.reverse(),64); })();
  const oct=new T.OctahedronGeometry(1,0), ico=new T.IcosahedronGeometry(1,0), cone=new T.ConeGeometry(.8,1.6,48);
  const coin=new T.CylinderGeometry(1,1,.2,64), slab=new T.CylinderGeometry(1,1,.22,6), disc=new T.CylinderGeometry(1,1,.34,64);
  const shapes=[];
  function add(zone,obj,x,y,z,s,warm,cool){
    obj.position.z=z; obj.scale.setScalar(s); obj.rotation.set(R()*6,R()*6,R()*6);
    const mats=[]; obj.traverse(n=>{ if(n.material&&!mats.includes(n.material)) mats.push(n.material); });
    obj.userData={dx:x,dy:y,s,ph:R()*6,sp:.35+R()*.4,rs:(R()-.5)*.8,warm:new T.Color(warm),cool:new T.Color(cool??warm),mats,jump:0,zone};
    groups[zone].add(obj); shapes.push(obj);
  }
  // home: soft, round, warm
  add('home',new T.Mesh(sphere,gloss(0xFFB020)),-3.3,5.0,-2,1.25,0xFFB020);
  add('home',new T.Mesh(torus,gloss(0xFF4D6D)),3.4,3.4,-3,1.15,0xFF4D6D);
  add('home',pillG(gloss(0xFF7A45)),-3.5,-3.2,-1,1.2,0xFF7A45);
  add('home',new T.Mesh(knot,gloss(0x7B5CFF)),3.3,-4.8,-2,1.0,0x7B5CFF);
  add('home',new T.Mesh(sphere,gloss(0xFF4D6D)),2.2,6.6,-4,.5,0xFF4D6D);
  add('home',pillG(gloss(0xFFB020)),-1.8,-7.0,-3,.7,0xFFB020);
  add('home',new T.Mesh(torus,gloss(0x19D9A0)),-4.2,.8,-5,.6,0x19D9A0);
  // work: crisp, faceted, cool, shifting to mint as the day fills
  const flat=c=>gloss(c,{flatShading:true,roughness:.12});
  add('work',new T.Mesh(ico,flat(0x3FB8FF)),-3.4,4.8,-2,1.3,0x7B5CFF,0x19D9A0);
  add('work',new T.Mesh(oct,flat(0x7B5CFF)),3.3,3.6,-3,1.15,0x3FB8FF,0x19D9A0);
  add('work',new T.Mesh(cone,gloss(0x5C7CFF)),-3.4,-3.6,-1,1.2,0x5C7CFF,0x19D9A0);
  add('work',new T.Mesh(torus,gloss(0x3FB8FF)),3.4,-4.6,-2,1.0,0x3FB8FF,0xFFB020);
  add('work',new T.Mesh(ico,flat(0x19D9A0)),2.4,6.6,-4,.55,0x19D9A0,0x7B5CFF);
  add('work',new T.Mesh(oct,flat(0xFF4D6D)),-1.6,-7.0,-3,.7,0x7B5CFF,0x19D9A0);
  add('work',new T.Mesh(sphere,gloss(0x7B5CFF)),-4.3,.6,-5,.6,0x7B5CFF,0x3FB8FF);
  // month: the gold vault — coins, gold rings, amber drops, a hint of mint
  const gold=c=>gloss(c,{metalness:.18,roughness:.14,clearcoatRoughness:.04});
  add('month',new T.Mesh(coin,gold(0xFFC53D)),-3.3,5.0,-2,1.3,0xFFC53D);
  add('month',new T.Mesh(torus,gold(0xFFB020)),3.4,3.6,-3,1.1,0xFFB020);
  add('month',new T.Mesh(sphere,gloss(0xFF9F1C)),-3.5,-3.4,-1,1.05,0xFF9F1C);
  add('month',new T.Mesh(coin,gold(0xFFD166)),3.3,-4.6,-2,1.1,0xFFD166);
  add('month',new T.Mesh(coin,gold(0xFFB020)),2.2,6.6,-4,.6,0xFFB020);
  add('month',pillG(gloss(0x19D9A0)),-1.8,-7.0,-3,.7,0x19D9A0);
  add('month',new T.Mesh(sphere,gold(0xFFE08A)),-4.3,.8,-5,.55,0xFFE08A);
  // days: the calm archive — soft lilac and slate slabs stacked like cards
  const soft=c=>gloss(c,{roughness:.28,clearcoatRoughness:.2});
  add('days',new T.Mesh(slab,soft(0xB8A9FF)),-3.3,5.0,-2,1.3,0xB8A9FF);
  add('days',new T.Mesh(disc,soft(0x8C9BD8)),3.4,3.5,-3,1.1,0x8C9BD8);
  add('days',new T.Mesh(slab,soft(0xD9CCFF)),-3.5,-3.3,-1,1.15,0xD9CCFF);
  add('days',new T.Mesh(torus,soft(0x9E8CF0)),3.3,-4.7,-2,.95,0x9E8CF0);
  add('days',new T.Mesh(sphere,soft(0xC6BDF5)),2.2,6.6,-4,.55,0xC6BDF5);
  add('days',new T.Mesh(disc,soft(0x7A86C2)),-1.8,-7.0,-3,.7,0x7A86C2);
  add('days',new T.Mesh(slab,soft(0xE8E0FF)),-4.3,.7,-5,.6,0xE8E0FF);
  // cpf: the growth garden — glossy leaves, seeds and water drops
  const leaf=new T.SphereGeometry(1,48,32); leaf.scale(1,.28,.62);
  const drop=new T.Mesh(dropGeo,gloss(0x7CE8FF,{roughness:.05}));
  add('cpf',new T.Mesh(leaf,gloss(0x19D9A0)),-3.3,5.0,-2,1.5,0x19D9A0);
  add('cpf',new T.Mesh(leaf,gloss(0x7EDB5A)),3.4,3.5,-3,1.3,0x7EDB5A);
  add('cpf',drop,-3.5,-3.3,-1,1.2,0x7CE8FF);
  add('cpf',pillG(gloss(0xC9E86A)),3.3,-4.7,-2,.9,0xC9E86A);
  add('cpf',new T.Mesh(sphere,gloss(0x0FA37A)),2.2,6.6,-4,.55,0x0FA37A);
  add('cpf',new T.Mesh(leaf,gloss(0x3FB8FF)),-1.8,-7.0,-3,.9,0x3FB8FF);
  add('cpf',new T.Mesh(torus,gloss(0x7CF0C2)),-4.3,.7,-5,.6,0x7CF0C2);
  // year: the time-lapse — deep blue and silver rings with little moons
  const silver=c=>gloss(c,{metalness:.25,roughness:.1});
  const orbit=()=>{ const g=new T.Group(); const ring=new T.Mesh(new T.TorusGeometry(1,.06,16,120),silver(0xDCE3F5)); ring.rotation.x=1.2; const moon=new T.Mesh(new T.SphereGeometry(.28,32,24),gloss(0x6C8BFF)); moon.position.set(1,0,0); g.add(ring,moon); return g; };
  add('year',new T.Mesh(sphere,gloss(0x3345C9)),-3.3,5.0,-2,1.2,0x3345C9);
  add('year',orbit(),3.4,3.5,-3,1.5,0xDCE3F5);
  add('year',new T.Mesh(torus,silver(0xB8C4E8)),-3.5,-3.3,-1,1.0,0xB8C4E8);
  add('year',orbit(),3.3,-4.7,-2,1.2,0xDCE3F5);
  add('year',new T.Mesh(sphere,silver(0xE8EDFA)),2.2,6.6,-4,.5,0xE8EDFA);
  add('year',new T.Mesh(sphere,gloss(0x1C2470)),-1.8,-7.0,-3,.7,0x1C2470);
  add('year',new T.Mesh(torus,gloss(0x6C8BFF)),-4.3,.7,-5,.6,0x6C8BFF);
  // stats: the trophy room — coral and magenta podiums, spheres and a crown
  const podium=new T.CylinderGeometry(1,1,1,6);
  add('stats',new T.Mesh(knot,gloss(0xFFC53D,{metalness:.2})),-3.3,5.0,-2,1.1,0xFFC53D);
  add('stats',new T.Mesh(podium,gloss(0xFF4D6D)),3.4,3.5,-3,1.0,0xFF4D6D);
  add('stats',new T.Mesh(sphere,gloss(0xFF6FB1)),-3.5,-3.3,-1,1.05,0xFF6FB1);
  add('stats',new T.Mesh(podium,gloss(0xB8327A)),3.3,-4.7,-2,.9,0xB8327A);
  add('stats',new T.Mesh(sphere,gloss(0xFFC53D)),2.2,6.6,-4,.5,0xFFC53D);
  add('stats',pillG(gloss(0xFF4D6D)),-1.8,-7.0,-3,.7,0xFF4D6D);
  add('stats',new T.Mesh(torus,gloss(0xFF6FB1)),-4.3,.7,-5,.6,0xFF6FB1);
  // jars: the savings shelf — glassy capsules in the jar colours, a few coins
  add('jars',pillG(gloss(0x3FB8FF,{roughness:.06})),-3.3,5.0,-2,1.4,0x3FB8FF);
  add('jars',new T.Mesh(coin,gold(0xFFC53D)),3.4,3.5,-3,1.1,0xFFC53D);
  add('jars',pillG(gloss(0x7B5CFF,{roughness:.06})),-3.5,-3.3,-1,1.2,0x7B5CFF);
  add('jars',pillG(gloss(0x19D9A0,{roughness:.06})),3.3,-4.7,-2,1.1,0x19D9A0);
  add('jars',new T.Mesh(coin,gold(0xFFD166)),2.2,6.6,-4,.6,0xFFD166);
  add('jars',new T.Mesh(sphere,gloss(0x9BE3FF)),-1.8,-7.0,-3,.6,0x9BE3FF);
  add('jars',new T.Mesh(torus,gloss(0xFF7A45)),-4.3,.7,-5,.6,0xFF7A45);
  // payday: the gold zone — plain glossy gold discs with soft rounded edges, raining slowly
  // chunky discs: flat faces with a fully rounded edge, spun from one outline so there are no seams
  const wDisc=(()=>{ const pts=[], th=.2; pts.push(new T.Vector2(1e-4,th)); pts.push(new T.Vector2(1-th,th));
    for(let i=1;i<=16;i++){ const a=Math.PI/2-Math.PI*i/16; pts.push(new T.Vector2(1-th+Math.cos(a)*th,Math.sin(a)*th)); }
    pts.push(new T.Vector2(1e-4,-th)); return new T.LatheGeometry(pts,80); })();
  const goldM=c=>gloss(c,{metalness:.35,roughness:.12,clearcoatRoughness:.04});
  const DG=[0xFFD34D,0xFFC53D,0xFFE08A,0xF7C548,0xFFD166,0xFFB82E];
  const pd=(x,y,z,sc,c,fall)=>{ const o=new T.Mesh(wDisc,goldM(c)); add('payday',o,x,y,z,sc,c); const u=o.userData;
    u.kind='coin'; u.z=z; u.rs*=.6; u.drift=fall; o.rotation.set(.5+R()*1.4,R()*6,R()*1.2-.6); return o; };
  [[-3.1,4.6,-2,1.9],[3.3,3.1,-3,1.6],[-3.3,-3.8,-1,1.7],[3.2,-5.0,-2,1.5],[2.3,6.6,-4,.9],[-1.2,-7.2,-3,1.0],[-4.4,.6,-5,.8],[4.4,.2,-4,.85],[.9,-1.5,-6,.7]]
    .forEach(([x,y,z,sc],i)=>pd(x,y,z,sc,DG[i%DG.length],.004+R()*.004));
  for(let i=0;i<8;i++) pd((R()-.5)*9,(R()-.5)*16,-8-R()*7,.35+R()*.3,DG[i%DG.length],.012+R()*.012);
  // settings: the workshop — teal and graphite, a little mechanical
  const gear=new T.CylinderGeometry(1,1,.34,12), hexNut=new T.TorusGeometry(1,.3,12,6);
  add('settings',new T.Mesh(hexNut,flat(0x14B8A6)),-3.3,5.0,-2,1.2,0x14B8A6);
  add('settings',new T.Mesh(gear,gloss(0x334155)),3.4,3.5,-3,1.15,0x334155);
  add('settings',pillG(gloss(0x2DD4BF)),-3.5,-3.3,-1,1.15,0x2DD4BF);
  add('settings',new T.Mesh(oct,flat(0x64748B)),3.3,-4.7,-2,1.0,0x64748B);
  add('settings',new T.Mesh(sphere,gloss(0x99F6E4)),2.2,6.6,-4,.55,0x99F6E4);
  add('settings',new T.Mesh(gear,gloss(0x14B8A6)),-1.8,-7.0,-3,.7,0x14B8A6);
  add('settings',new T.Mesh(torus,gloss(0x475569)),-4.3,.7,-5,.6,0x475569);

  // speed streaks, laid out fresh along each trip
  const N=260, sp=new Float32Array(N*6);
  const sg=new T.BufferGeometry(); sg.setAttribute('position',new T.BufferAttribute(sp,3));
  const smat=new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0});
  const streaks=new T.LineSegments(sg,smat); streaks.frustumCulled=false; scene.add(streaks);
  function layStreaks(a,b){
    const dir=b.clone().sub(a), len=dir.length(); dir.normalize();
    const up=Math.abs(dir.y)>.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0);
    const s1=new T.Vector3().crossVectors(dir,up).normalize(), s2=new T.Vector3().crossVectors(dir,s1).normalize();
    for(let i=0;i<N;i++){
      const t=-.15+R()*1.3, ang=R()*Math.PI*2, rr=2+R()*7;
      const p=a.clone().addScaledVector(dir,len*t-6).addScaledVector(s1,Math.cos(ang)*rr).addScaledVector(s2,Math.sin(ang)*rr*1.4);
      const q=p.clone().addScaledVector(dir,-(1.5+R()*3));
      sp.set([p.x,p.y,p.z,q.x,q.y,q.z],i*6);
    }
    sg.attributes.position.needsUpdate=true;
  }

  let cur=state.active?'work':'home';
  cam.position.copy(camPos(cur));
  function only(z){ Object.keys(groups).forEach(k=>groups[k].visible=k===z); }
  const zoneMats=z=>{ const out=[]; shapes.forEach(o=>{ if(o.userData.zone===z) o.userData.mats.forEach(m=>{ if(!out.includes(m)) out.push(m); }); }); return out; };
  function solid(z){ zoneMats(z).forEach(m=>{ G&&G.killTweensOf(m); m.opacity=1; if(m.transparent){ m.transparent=false; m.needsUpdate=true; } }); }
  function fadeOut(z,duration,delay){ zoneMats(z).forEach(m=>{ G.killTweensOf(m); if(!m.transparent){ m.transparent=true; m.needsUpdate=true; } G.to(m,{opacity:0,duration,delay,ease:'power2.in'}); }); }
  only(cur);
  let kx=1,tx=0,ty=0,px=0,py=0,running=true, awayJob=null;
  const t0=performance.now();
  function resize(){
    const w=innerWidth,h=innerHeight; renderer.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix();
    kx=Math.min(1.4,Math.tan(20*Math.PI/180)*14*cam.aspect/3.6); if(RM) frame(0);
  }
  function frame(t){
    px+=(tx-px)*.05; py+=(ty-py)*.05;
    Object.values(groups).forEach(g=>{ g.rotation.y=px*.25; g.rotation.x=py*.18; });
    for(const o of shapes){ const u=o.userData; if(!groups[u.zone].visible) continue;
      if(u.drift){ u.dy-=u.drift; if(u.dy<-9) u.dy=9; }
      o.position.x=u.dx*kx+Math.cos(t*u.sp+u.ph)*.25;
      o.position.y=u.dy+Math.sin(t*u.sp+u.ph)*.4+u.jump;
      if(u.fly!==undefined&&u.fly<1){ const f=u.fly; o.position.x=u.ex+(o.position.x-u.ex)*f; o.position.y=u.ey+(o.position.y-u.ey)*f; o.rotation.x+=(1-f)*.18; o.rotation.z+=(1-f)*.1; o.scale.setScalar(u.s*(1+(u.jig||0))); }
      else if(u.fly!==undefined) o.scale.setScalar(u.s*(1+(u.jig||0)));
      else if(u.jig) o.scale.setScalar(u.s*(1+u.jig));
      if(u.suck){ const k=u.suck; o.position.x+=(u.sx-o.position.x)*k; o.position.y+=(u.sy-o.position.y)*k; o.scale.multiplyScalar(Math.max(.001,1-k)); o.rotation.y+=k*.35; o.rotation.x+=k*.12; }
      if(u.away){ const w=u.away, tt=(performance.now()-w.t0)/1000, dist=tt*2.2+tt*tt*9; /* real time, so a slow phone doesn't slow the discs down */ w.x=w.dx*dist; w.y=w.dy*dist; o.position.x+=w.x; o.position.y+=w.y; o.rotation.x+=.05; o.rotation.z+=.03; }
      if(u.spin){ o.rotation.y+=u.spin; o.rotation.x+=u.spin*.3; u.spin*=.97; if(Math.abs(u.spin)<.001) u.spin=0; }
      if(!RM){ o.rotation.x+=u.kind==='coin'?.001:.0025+u.rs*.002; o.rotation.y+=u.rs*.01; }
    }
    renderer.render(scene,cam);
    // done once nothing from the leaving zone is on screen (or after a safety limit)
    if(awayJob){ const v=new T.Vector3(), e=new T.Vector3(); let any=false; const g=groups[awayJob.zone];
      for(const o of awayJob.list){ v.copy(o.position); g.localToWorld(v); e.copy(o.position); e.x+=o.userData.s*1.2; e.y+=o.userData.s*1.2; g.localToWorld(e);
        v.project(cam); e.project(cam); const r=Math.max(Math.abs(e.x-v.x),Math.abs(e.y-v.y)); if(Math.abs(v.x)-r<1&&Math.abs(v.y)-r<1&&v.z<1){ any=true; break; } }
      if(!any||performance.now()-awayJob.t0>2200){ const j=awayJob; awayJob=null; j.list.forEach(o=>{ delete o.userData.away; o.userData.fly=0; }); j.cb&&j.cb(); } }
  }
  function loop(){ if(!running) return; frame((performance.now()-t0)/1000); requestAnimationFrame(loop); }
  addEventListener('resize',resize); resize();
  addEventListener('pointermove',e=>{ tx=(e.clientX/innerWidth-.5)*2; ty=(e.clientY/innerHeight-.5)*2; },{passive:true});
  addEventListener('deviceorientation',e=>{ if(e.gamma==null) return; tx=Math.max(-1,Math.min(1,e.gamma/30)); ty=Math.max(-1,Math.min(1,(e.beta-45)/30)); },{passive:true});
  document.addEventListener('visibilitychange',()=>{ if(RM) return; running=!document.hidden; if(running) loop(); });
  if(RM) frame(0); else loop();
  return {
    go(to){
      if(to===cur) return;
      const from=cur; cur=to;
      const target=camPos(to);
      if(!ANIM){ cam.position.copy(target); only(to); solid(to); if(RM) frame(0); return; }
      G.killTweensOf(cam.position); G.killTweensOf(smat);
      layStreaks(cam.position.clone(),target);
      groups[from].visible=true; groups[to].visible=true; solid(to);
      fadeOut(from,.7,.15); // the zone you leave melts away during the flight
      G.to(cam.position,{x:target.x,y:target.y,z:target.z,duration:1.2,ease:'power3.inOut',onComplete:()=>{ if(cur===to){ only(to); solid(from); } }});
      G.timeline().to(cam,{fov:78,duration:.5,ease:'power2.in',onUpdate:()=>cam.updateProjectionMatrix()})
        .to(cam,{fov:40,duration:.65,ease:'power3.out',onUpdate:()=>cam.updateProjectionMatrix()});
      G.timeline().to(smat,{opacity:.85,duration:.35}).to(smat,{opacity:0,duration:.6},.55);
    },
    travel(toWork){ this.go(toWork?'work':'home'); },
    swoopIn(delay){ if(!ANIM) return; const p=camPos(cur); cam.position.set(p.x,p.y,p.z+30); cam.fov=72; cam.updateProjectionMatrix();
      G.to(cam.position,{z:p.z,duration:1.3,delay,ease:'power3.out'}); G.to(cam,{fov:40,duration:1.3,delay,ease:'power3.out',onUpdate:()=>cam.updateProjectionMatrix()}); },
    // the orb's burst creates the gold zone: shapes fly out from the centre into place
    // discs fly in from beyond the screen edges and settle into place; far ones arrive last
    // shapes fly in from beyond the screen edges and settle into place; far ones arrive last
    // a point just beyond the screen edge for this shape, allowing for its depth (the view is wider further back) and size
    edgeOf(o,a){ const u=o.userData, dist=14-(o.position.z||0), halfH=Math.tan(20*Math.PI/180)*dist, halfW=halfH*cam.aspect, m=u.s*1.4+1.5;
      const c=Math.cos(a), s2=Math.sin(a), k=Math.min((halfW+m)/Math.max(Math.abs(c),1e-3),(halfH+m)/Math.max(Math.abs(s2),1e-3));
      u.ex=c*k; u.ey=s2*k; },
    flyIn(zone,delay=.1){ const list=shapes.filter(o=>o.userData.zone===zone).sort((a,b)=>(b.position.z)-(a.position.z));
      list.forEach(o=>{ const u=o.userData; this.edgeOf(o,Math.atan2(u.dy||.01,u.dx||.01)+(R()-.5)*.8); G&&G.killTweensOf(u,'fly'); u.fly=ANIM?0:1; });
      if(ANIM) list.forEach((o,i)=>G.to(o.userData,{fly:1,duration:1.3,delay:delay+i*.06,ease:'power3.out'})); },
    // shapes whoosh out past the edges, speeding up as they go; onDone fires when the last one has left
    // shapes keep flying outward, speeding up, until every one has fully left the screen
    flyAway(zone,onGone){ const list=shapes.filter(o=>o.userData.zone===zone);
      list.forEach(o=>{ const u=o.userData, a=Math.atan2(o.position.y||.01,o.position.x||.01); u.away={dx:Math.cos(a),dy:Math.sin(a)*1.1,t0:performance.now(),x:0,y:0}; });
      awayJob={zone,list,cb:onGone,t0:performance.now()}; },
    flyOut(zone,dur=.6,onDone){ const list=shapes.filter(o=>o.userData.zone===zone); let left=list.length;
      const one=()=>{ if(--left<=0&&onDone) onDone(); };
      if(!list.length){ onDone&&onDone(); return; }
      list.forEach((o,i)=>{ const u=o.userData; this.edgeOf(o,Math.atan2(o.position.y||.01,o.position.x||.01)); if(u.fly===undefined) u.fly=1;
        G&&G.killTweensOf(u,'fly');
        if(ANIM&&dur>0) G.to(u,{fly:0,duration:dur,delay:i*.02,ease:'power3.in',onComplete:one}); else { u.fly=0; one(); } }); },
    // switch zones instantly (used while the screen is covered), no flight and no streaks
    jump(zone){ G&&G.killTweensOf(cam.position); G&&G.killTweensOf(smat); smat.opacity=0; cam.fov=40; cam.updateProjectionMatrix();
      cam.position.copy(camPos(zone)); cur=zone; only(zone); solid(zone); },
    payday(){ shapes.forEach(o=>{ if(o.userData.zone==='payday') delete o.userData.suck; }); this.jump('payday'); this.flyIn('payday'); },
    // every disc spins inward to a point on the screen and shrinks away
    suckTo(sx,sy,dur,cb){ const list=shapes.filter(o=>o.userData.zone==='payday'), g=groups.payday, ray=new T.Raycaster();
      ray.setFromCamera(new T.Vector2(sx/innerWidth*2-1,-(sy/innerHeight)*2+1),cam); scene.updateMatrixWorld(true);
      if(!list.length){ cb&&cb(); return; }
      list.forEach((o,i)=>{ const u=o.userData, wp=new T.Vector3(); o.getWorldPosition(wp);
        const k=(wp.z-ray.ray.origin.z)/ray.ray.direction.z, hit=ray.ray.origin.clone().addScaledVector(ray.ray.direction,k); g.worldToLocal(hit);
        u.sx=hit.x; u.sy=hit.y; u.suck=0; G&&G.killTweensOf(u);
        if(ANIM) G.to(u,{suck:1,duration:dur,delay:i*.012,ease:'power2.in',onComplete:i===list.length-1?cb:null}); else { u.suck=1; if(i===list.length-1) cb&&cb(); } }); },
    fog(c){ try{ scene.fog.color.set(c); }catch(e){} },
    fogReset(){ fogColour(); },
    pick(x,y){ const r=new T.Raycaster(), v=new T.Vector2(x/innerWidth*2-1,-(y/innerHeight)*2+1); r.setFromCamera(v,cam);
      const hit=r.intersectObjects(groups.payday.children,true)[0]; if(!hit) return null; let o=hit.object; while(o&&!shapes.includes(o)) o=o.parent; return o; },
    poke(o){ const u=o.userData; if(!ANIM) return;
      if(u.kind==='coin'){ u.spin=(Math.random()<.5?-1:1)*(.35+Math.random()*.2); Sound.ting(); }
      else { G.killTweensOf(u,'jig'); G.fromTo(u,{jig:.35},{jig:0,duration:1,ease:'elastic.out(1.4,.3)'}); Sound.bubble(); } haptic(); },
    dir(a,b){ const A=ZONES[a],B=ZONES[b]; if(!A||!B) return {x:0,y:0}; const dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2], L=Math.hypot(dx,dy,dz)||1; return {x:dx/L,y:dy/L}; },
    get zone(){ return cur; },
    setProgress(p){ p=Math.min(1,Math.max(0,p)); shapes.forEach(o=>{ if(o.userData.zone!=='work') return; const c=o.userData.warm.clone().lerp(o.userData.cool,p); o.userData.mats.forEach(m=>m.color.copy(c)); }); if(RM) frame(0); },
    party(){ if(!ANIM) return; shapes.forEach((o,i)=>{ if(o.userData.zone!=='work') return;
      G.to(o.rotation,{x:'+='+Math.PI*2,y:'+='+Math.PI*2,duration:1.1,delay:i*.04,ease:'power3.inOut'});
      G.fromTo(o.userData,{jump:0},{jump:1.4,duration:.28,yoyo:true,repeat:3,delay:i*.04,ease:'sine.inOut'}); }); }
  };
})();

/* ================= glossy orb buttons ================= */
function makeOrb(btn,cols){
  const none={squish(){},setExcited(){},resize(){},gold(){},span(){},size(){},amp(){},settle(){},clock:()=>0,canvas:null,ampNow:0};
  if(!T){ btn.classList.add('noGL'); return none; }
  const cv=document.createElement('canvas'); btn.prepend(cv);
  const renderer=glRenderer(cv); if(!renderer){ cv.remove(); btn.classList.add('noGL'); return none; }
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(30,1,.1,50); cam.position.z=4.85; lights(scene);
  const geo=seamlessSphere(56,42), pos=geo.attributes.position, orig=pos.array.slice();
  const colors=new Float32Array(pos.count*3), top=new T.Color(cols[0]), mid=new T.Color(cols[1]), bot=new T.Color(cols[2]), c=new T.Color();
  for(let i=0;i<pos.count;i++){
    const y=Math.min(1,Math.max(0,(orig[i*3+1]-orig[i*3]*.35+1)/2));
    if(y>.5) c.copy(mid).lerp(top,(y-.5)*2); else c.copy(bot).lerp(mid,y*2);
    colors.set([c.r,c.g,c.b],i*3);
  }
  geo.setAttribute('color',new T.BufferAttribute(colors,3));
  const base=colors.slice(), goldC=new Float32Array(colors.length), g1=new T.Color(1,.86,.45), g2=new T.Color(.95,.63,.12), g3=new T.Color(.78,.44,.04);
  for(let i=0;i<pos.count;i++){ const y=Math.min(1,Math.max(0,(orig[i*3+1]-orig[i*3]*.35+1)/2)); if(y>.5) c.copy(g2).lerp(g1,(y-.5)*2); else c.copy(g3).lerp(g2,y*2); goldC.set([c.r,c.g,c.b],i*3); }
  let goldK=0;
  const mesh=new T.Mesh(geo,gloss(0xffffff,{vertexColors:true}));
  scene.add(mesh);
  const st={amp:.022,base:.022,hold:false}; const t0=performance.now();
  let spanF=1.3;
  // span: how much bigger than the button the canvas is (1.3 normally). The camera moves back to match,
  // so a sphere of radius 1 stays exactly the button's size and bigger spheres fit for the landing
  function applySpan(){ const p=-(spanF-1)/2*100; cv.style.left=cv.style.top=p+'%'; cv.style.width=cv.style.height=(spanF*100)+'%'; cam.position.z=4.85*spanF/1.3; cam.updateProjectionMatrix(); }
  function resize(){ const w=Math.round((btn.clientWidth||200)*spanF); renderer.setSize(w,w,false); if(RM) frame(0); }
  resize(); addEventListener('resize',resize);
  function frame(t){
    const a=st.amp;
    for(let i=0;i<pos.count;i++){
      const x=orig[i*3],y=orig[i*3+1],z=orig[i*3+2];
      const k=1+a*(Math.sin(x*3.1+t*2.1)*Math.sin(y*2.7+t*1.6)+Math.sin(z*3.3+t*1.3)*.6);
      pos.array[i*3]=x*k; pos.array[i*3+1]=y*k; pos.array[i*3+2]=z*k;
    }
    pos.needsUpdate=true; geo.computeVertexNormals();
    mesh.rotation.y=t*.25; mesh.rotation.z=Math.sin(t*.5)*.1;
    renderer.render(scene,cam);
  }
  const clock=()=>(performance.now()-t0)/1000;
  (function loop(){ if(!RM){ if(btn.offsetParent!==null&&!document.hidden) frame((performance.now()-t0)/1000); requestAnimationFrame(loop); } })();
  if(RM) frame(0);
  if(ANIM){
    btn.addEventListener('pointerdown',()=>{ G.to(mesh.scale,{x:1.12,y:.86,z:1.12,duration:.12,ease:'power2.out'}); G.to(st,{amp:.07,duration:.12}); });
    ['pointerup','pointercancel','pointerleave'].forEach(ev=>btn.addEventListener(ev,()=>{ G.to(mesh.scale,{x:1,y:1,z:1,duration:.7,ease:'elastic.out(1.2,.35)'}); G.to(st,{amp:st.base,duration:.6}); }));
  }
  return {
    squish(){ if(!ANIM) return;
      G.timeline().to(mesh.scale,{x:1.3,y:.7,z:1.3,duration:.09,ease:'power2.out'}).to(mesh.scale,{x:.85,y:1.2,z:.85,duration:.09}).to(mesh.scale,{x:1,y:1,z:1,duration:.5,ease:'elastic.out(1.2,.3)'});
      G.fromTo(st,{amp:.12},{amp:st.base,duration:.8}); },
    span(f){ spanF=f; applySpan(); resize(); },
    size(v){ mesh.scale.setScalar(v); },
    amp(a){ st.amp=a; },
    settle(){ G&&G.to(st,{amp:st.base,duration:.6}); },
    clock, canvas:cv, get ampNow(){ return st.amp; },
    // blend the orb's colours towards gold (1 = fully gold)
    gold(k){ k=Math.max(0,Math.min(1,k)); if(k===goldK) return; goldK=k; const a=geo.attributes.color.array; for(let i=0;i<a.length;i++) a[i]=base[i]+(goldC[i]-base[i])*k; geo.attributes.color.needsUpdate=true; if(RM) frame(0); },
    setExcited(on){ st.base=on?.05:.022; if(ANIM) G.to(st,{amp:st.base,duration:.5}); else st.amp=st.base; if(RM) frame(0); },
    resize
  };
}

/* ================= liquid progress ring (lava-lamp metaballs, drawn by the GPU) ================= */
const ring=(function(){
  const stage=$('ringStage'), cv=$('ringCv');
  function fallback(){ cv.remove(); const d=document.createElement('div'); d.className='ringFallback'; stage.prepend(d);
    return {set(p){ d.style.setProperty('--p',Math.min(1,Math.max(0,p))); },setDone(){},resize(){},intro(p){ this.set(p); },animating:false}; }
  if(!T) return fallback();
  const renderer=glRenderer(cv); if(!renderer) return fallback();
  const MAX=12, RR=.78;
  const scene=new T.Scene(), cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const balls=[...Array(MAX)].map(()=>new T.Vector3());
  const P=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  const mat=new T.ShaderMaterial({
    transparent:true, premultipliedAlpha:true, depthTest:false,
    uniforms:{uB:{value:balls},uN:{value:0},uR:{value:RR},uPx:{value:2/300},uArc:{value:0},uT:{value:0},uP:{value:P},uTube:{value:.0021}},
    vertexShader:'varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader:`
      precision highp float;
      #define MAX ${MAX}
      #define TAU 6.2831853
      uniform vec3 uB[MAX]; uniform int uN; uniform float uR, uPx, uArc, uT, uTube; uniform vec3 uP[3];
      varying vec2 vP;
      vec3 pal(float f){ f=fract(f); f=f<.5?f*2.:2.-f*2.; return f<.5?mix(uP[0],uP[1],f*2.):mix(uP[1],uP[2],f*2.-1.); }
      float ang(vec2 p){ float a=atan(p.x,p.y); return a<0.?a+TAU:a; }
      // wobble is zero at the start, grows along the trail, and calms again where a full ring closes
      float ramp(float a){ return smoothstep(0.,.8,a)*mix(1.,smoothstep(0.,.8,TAU-a),smoothstep(TAU-1.2,TAU,uArc)); }
      float rip(float a){ return uR+ramp(a)*(.007*sin(a*7.-uT*2.2)+.004*sin(a*13.+uT*1.3)); }
      void main(){
        vec2 p=vP; float f=0.; vec2 g=vec2(0.);
        float pa=ang(p);
        float ca=0.; // position along the liquid used for colour, so caps match the trail
        // continuous liquid tube along the filled arc, with slow ripples
        if(uArc>0.){
          vec2 q;
          if(pa<=uArc){ ca=pa; q=normalize(p+1e-6)*rip(pa); }
          else { vec2 s0=vec2(0.,rip(0.)), s1=vec2(sin(uArc),cos(uArc))*rip(uArc); bool st=dot(p-s0,p-s0)<dot(p-s1,p-s1); q=st?s0:s1; ca=st?0.:uArc; }
          // thickness is measured along the liquid, not by screen angle, so the start cap matches its trail
          vec2 d=p-q; float r2=dot(d,d)+1e-5; float thick=uTube*(1.+.25*ramp(ca)*sin(ca*3.+uT*1.7));
          f+=thick/r2; g+=-2.*thick*d/(r2*r2);
        }
        // lava blobs
        for(int i=0;i<MAX;i++){ if(i>=uN) break;
          vec2 d=p-uB[i].xy; float r2=dot(d,d)+1e-5;
          f+=uB[i].z/r2; g+=-2.*uB[i].z*d/(r2*r2); }
        // faint glass track
        float tr=abs(length(p)-uR);
        float trA=(1.-smoothstep(.026,.026+uPx*1.5,tr))*.2;
        float trHi=pow(max(0.,dot(normalize(p+1e-5),normalize(vec2(-.6,.8)))),6.)*.25*(1.-smoothstep(0.,.028,tr));
        vec4 track=vec4(vec3(trA+trHi),trA+trHi);
        float edge=max(length(g)*uPx,1e-4);
        float a=smoothstep(1.-edge,1.+edge,f);
        if(a<=0.){ gl_FragColor=track; return; }
        vec3 base=pal(ca/TAU-uT*.035); // exactly one colour cycle per lap, so start and end meet seamlessly
        float h=sqrt(clamp(1.-1./f,0.,1.));
        vec2 dh=(1./(f*f))*g/(2.*max(h,.05));
        vec3 n=normalize(vec3(-dh*.04,1.));
        vec3 L=normalize(vec3(-.45,.6,.75)), V=vec3(0.,0.,1.);
        float dif=.5+.5*max(dot(n,L),0.);
        float spec=pow(max(dot(reflect(-L,n),V),0.),60.)*1.05;
        float spec2=pow(max(dot(reflect(-normalize(vec3(.6,-.5,.6)),n),V),0.),20.)*.22;
        float rim=pow(1.-n.z,2.);
        vec3 col=base*dif+vec3(1.)*spec+vec3(.75,.85,1.)*spec2;
        col=mix(col,col*.7,rim*.55);
        gl_FragColor=vec4(col*a,a)+track*(1.-a);
      }`
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
  const workP=['#FFB020','#FF4D6D','#7B5CFF'].map(c=>new T.Color(c)), doneP=['#8FFFE0','#19D9A0','#3FB8FF'].map(c=>new T.Color(c));
  const roam=[...Array(6)].map(()=>({ph:R()*6,sp:.2+R()*.25,sz:.8+R()*.5,off:R()}));
  let isDone=false, prog=0;
  function palette(){ (isDone?doneP:workP).forEach((c,i)=>P[i].set(c.r,c.g,c.b)); }
  palette();
  const TAU=Math.PI*2, sstep=(e0,e1,x)=>{ const u=Math.min(1,Math.max(0,(x-e0)/(e1-e0))); return u*u*(3-2*u); };
  function rip(a,arc,t){ const rp=sstep(0,.8,a)*(1+(sstep(0,.8,TAU-a)-1)*sstep(TAU-1.2,TAU,arc)); return rp*(.007*Math.sin(a*7-t*2.2)+.004*Math.sin(a*13+t*1.3)); }
  function pour(t){
    const p=Math.min(1,Math.max(0,prog)), arc=p*Math.PI*2;
    let k=0;
    const put=(a,str,rOff=0)=>{ if(k>=MAX) return; const r=RR+rip(a,arc,t)+rOff; balls[k].set(Math.sin(a)*r,Math.cos(a)*r,str); k++; };
    mat.uniforms.uT.value=t;
    if(p<.006){ mat.uniforms.uArc.value=0; put(0,.0022+.0005*Math.sin(t*2)); }
    else{
      mat.uniforms.uArc.value=arc;
      const used=Math.min(roam.length,Math.max(1,Math.round(p*6)));
      for(let j=0;j<used;j++){ const b=roam[j];        // lava blobs drifting along the filled part
        const u=(((b.off+t*b.sp*.06)%1)+1)%1;
        const a=arc*u, calm=sstep(0,.8,a); put(a,(.0016+.0011*Math.sin(t*b.sp*2+b.ph))*b.sz*(.35+.65*calm)); }
      put(arc,.0034+.0007*Math.sin(t*1.6));              // heavy drop at the front
      put(Math.max(0,arc-.07-.03*Math.sin(t*1.3)),.0009); // neck stretching behind it
    }
    mat.uniforms.uN.value=k;
  }
  function draw(t){ pour(t); renderer.render(scene,cam); }
  const t0=performance.now(), tNow=()=>(performance.now()-t0)/1000;
  function resize(){ const w=Math.round(stage.clientWidth||300); renderer.setSize(w,w,false); mat.uniforms.uPx.value=2/(w*Math.min(devicePixelRatio||1,2)); draw(tNow()); }
  addEventListener('resize',resize);
  (function loop(){ if(!RM){ if(stage.offsetParent!==null&&!document.hidden) draw(tNow()); requestAnimationFrame(loop); } })();
  const proxy={p:0};
  return {
    set(p){ prog=p; if(RM) draw(0); },
    setDone(on){ if(on===isDone) return; isDone=on; palette(); if(RM) draw(0); },
    resize,
    intro(p){ resize(); p=Math.min(1,Math.max(0,p));
      if(!ANIM){ prog=p; draw(0); return; }
      G.killTweensOf(proxy); proxy.p=0; prog=0;
      G.to(proxy,{p,duration:1.2,delay:.15,ease:'expo.out',onUpdate:()=>{ prog=proxy.p; }});
    },
    get animating(){ return G?G.isTweening(proxy):false; }
  };
})();

const orbIn=makeOrb($('clockIn'),['#FFD36E','#FF4D6D','#7B5CFF']);
const orbOut=makeOrb($('outBtn'),['#8FFFE0','#19D9A0','#3FB8FF']);

/* ================= confetti & fireworks ================= */
const fx=$('fx'), cx=fx.getContext('2d'); let parts=[],running=false,W=0,H=0;
function fxSize(){ const d=Math.min(devicePixelRatio||1,2); W=innerWidth; H=innerHeight; fx.width=W*d; fx.height=H*d; cx.setTransform(d,0,0,d,0,0); }
fxSize(); addEventListener('resize',fxSize);
function add(p){ parts.push(p); if(!running){ running=true; requestAnimationFrame(tickFx); } }
function burst(x,y,n,kind){ if(RM) return;
  for(let i=0;i<n;i++){ const a=R()*Math.PI*2, fw=kind==='fw', s=fw?2+R()*5:4+R()*11;
    add({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-(fw?0:5),g:fw?.05:.26,drag:fw?.965:.98,life:0,max:fw?55+R()*35:90+R()*60,size:fw?2+R()*2.5:6+R()*7,rot:R()*6,vr:(R()-.5)*.5,col:COLS[i%COLS.length],shape:fw?'c':(R()<.6?'r':'c')}); } }
function rain(n){ if(RM) return; for(let i=0;i<n;i++) add({x:R()*W,y:-20-R()*H*.5,vx:(R()-.5)*2,vy:3+R()*4,g:.06,drag:.995,life:0,max:240,size:6+R()*7,rot:R()*6,vr:(R()-.5)*.3,col:COLS[i%COLS.length],shape:R()<.7?'r':'c'}); }
function fireworks(){ for(let i=0;i<8;i++) setTimeout(()=>burst(W*(.15+R()*.7),H*(.15+R()*.35),80,'fw'),i*260); setTimeout(()=>rain(140),500); }
function tickFx(){
  cx.clearRect(0,0,W,H); parts=parts.filter(p=>p.life<p.max&&p.y<H+60);
  for(const p of parts){ p.vx*=p.drag; p.vy=p.vy*p.drag+p.g; p.x+=p.vx; p.y+=p.vy; p.rot+=p.vr; p.life++;
    cx.globalAlpha=Math.max(0,1-Math.max(0,(p.life-p.max*.7)/(p.max*.3))); cx.fillStyle=p.col;
    if(p.shape==='c'){ cx.beginPath(); cx.arc(p.x,p.y,p.size/2,0,Math.PI*2); cx.fill(); }
    else { cx.save(); cx.translate(p.x,p.y); cx.rotate(p.rot); cx.scale(Math.cos(p.life*.18),1); cx.fillRect(-p.size/2,-p.size/4,p.size,p.size/2); cx.restore(); } }
  cx.globalAlpha=1;
  if(parts.length) requestAnimationFrame(tickFx); else { running=false; cx.clearRect(0,0,W,H); }
}
const centerOf=el=>{ const r=el.getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]; };

/* ================= text roll ================= */
function roll(el,text,delay=0){
  el.setAttribute('aria-label',text);
  el.innerHTML=[...text].map(c=>`<span class="ch" aria-hidden="true">${c===' '?'&nbsp;':c}</span>`).join('');
  if(ANIM) G.from(el.querySelectorAll('.ch'),{yPercent:130,rotation:()=>G.utils.random(-40,40),scale:.4,opacity:0,duration:.55,stagger:.035,ease:'back.out(2.4)',delay});
}

/* ================= views ================= */
// when you use banked time the leave time moves earlier (or later, to pay back time you owe)
const leaveTs=()=>state.active.in+SHIFT()-(state.active.bank||0)*60000;
const progress=()=>state.active?(Date.now()-state.active.in)/Math.max(60000,leaveTs()-state.active.in):0;
function flexWarning(ts){
  const s=S(); if(!s.flex) return '';
  const d=new Date(ts), m=d.getHours()*60+d.getMinutes();
  if(m<toMin(s.from)) return `That's before your ${fmtHM(s.from)} flexi start. Check whether an early punch counts from ${fmtHM(s.from)}.`;
  if(m>toMin(s.to)) return `That's after your ${fmtHM(s.to)} latest clock-in, so it may be flagged as late.`;
  return '';
}
let excited=null, pulseTw=null;
function setExcited(on){
  if(on===excited) return; excited=on;
  $('ringStage').classList.toggle('excited',on);
  orbOut.setExcited(on);
  if(pulseTw){ pulseTw.kill(); pulseTw=null; if(G) G.set('#outWrap',{scale:1}); }
  if(on&&ANIM) pulseTw=G.to('#outWrap',{scale:1.07,duration:.45,repeat:-1,yoyo:true,ease:'sine.inOut'});
}
function updateLive(){
  if(!state.active) return;
  const left=leaveTs()-Date.now(), done=left<=0;
  $('countdown').textContent=done?`Free for ${dur(-left)}`:`${dur(left,true)} to go`;
  $('outSub').textContent=done?'Time to go!':`${dur(left)} early`;
  $('leaveLbl').textContent=done?'You could leave at':'Leave at';
  $('active').classList.toggle('done',done);
  ring.setDone(done); setExcited(done);
  const pay=payFor(Date.now()-state.active.in,rates(),state.active.in);
  $('latePill').hidden=!pay||!pay.lateMs;
  if(pay&&pay.lateMs) $('latePill').textContent=`Late ${dur(pay.lateMs)}, −${money(pay.late)}`;
  $('earnPill').hidden=!pay;
  $('otPill').hidden=!pay||!(pay.pending||pay.otMs>0);
  if(pay){
    $('earnPill').textContent=`${money(pay.total)} ${S().cpf?'take-home':'earned'}`;
    if(pay.pending) $('otPill').textContent=`OT counts from ${fmt(state.active.in+SHIFT()+pay.otStartsAt)}`;
    else if(pay.otMs>0) $('otPill').textContent=`Incl. ${money(pay.ot)} OT for ${dur(pay.otMs)}`;
  }
}
function fillActive(){
  const a=state.active;
  $('inTxt').textContent=fmt(a.in); $('lenTxt').textContent=dur(SHIFT());
  const w=flexWarning(a.in); $('warn').hidden=!w; $('warn').textContent=w;
  excited=null; updateLive(); renderBankRow();
}
function showActive(animate){
  $('idle').hidden=true; $('active').hidden=false;
  if(G) G.set(['#leaveHead','#ringStage','#outBtn','#pills','#bankRow','#facts','#warn','#editBtn','#leaveLbl'],{clearProps:'all'});
  fillActive(); orbOut.resize();
  const txt=fmt(leaveTs()), p=progress();
  world&&world.setProgress(p);
  ring.intro(p);
  if(!animate||!ANIM){ $('leaveTime').textContent=txt; $('leaveTime').setAttribute('aria-label',txt); return; }
  $('leaveTime').textContent=''; roll($('leaveTime'),txt,.1);
  G.timeline()
    .from('#leaveLbl',{y:16,opacity:0,duration:.3})
    .from('#ringStage',{scale:.6,opacity:0,duration:.6,ease:'back.out(1.6)'},0)
    .fromTo('#outBtn',{scale:.2},{scale:1,duration:.8,ease:'elastic.out(1,.45)'},.05)
    .from('#pills',{scale:.6,opacity:0,duration:.45,ease:'back.out(2)'},.35)
    .from(['#bankRow','#facts','#warn','#editBtn'],{y:26,opacity:0,stagger:.05,duration:.4,ease:'power4.out'},.4);
}
let bankOpen=false, bankSaveT=null;
function bankNow(){ return bankOn()?bankOf(periodOf(state.active?state.active.in:Date.now())).bal:0; }
function renderBankRow(){
  const row=$('bankRow'); if(!state.active||!bankOn()){ row.hidden=true; return; }
  const bal=Math.round(bankNow()/60000), normal=state.active.in+SHIFT();
  const maxUse=Math.max(0,Math.min(bal,Math.floor(SHIFT()/60000)-60)), minUse=Math.min(0,bal);
  let use=Math.max(minUse,Math.min(maxUse,state.active.bank||0)); if(use!==(state.active.bank||0)){ state.active.bank=use; save(); }
  row.hidden=false; row.classList.toggle('bkNeg',bal<0); row.classList.toggle('open',bankOpen&&maxUse!==minUse);
  const rg=$('bankRange'); rg.min=minUse; rg.max=maxUse; rg.value=use;
  rg.style.setProperty('--f',maxUse===minUse?'0%':((use-minUse)/(maxUse-minUse)*100)+'%');
  $('bankTxt').innerHTML=bal>0?`Time bank <b>+${dur(bal*60000)}</b><small>Leave early</small>`:bal<0?`You owe <b>${dur(-bal*60000)}</b><small>Stay till ${fmt(normal-bal*60000)} to clear it</small>`:`Time bank <b>0m</b><small>Stay later to build it up</small>`;
  $('bkMin').textContent=bal<0?`Clear ${dur(-bal*60000)}`:'Normal'; $('bkMax').textContent=bal<0?'Normal':`Use all ${dur(maxUse*60000)}`;
  const lt=leaveTs(), after=bal-use;
  $('bankOut').innerHTML=use===0?`Leave at <b>${fmt(normal)}</b> · bank stays ${bankFmt(bal*60000)}`
    :use>0?`Leave at <b>${fmt(lt)}</b> · ${dur(after*60000)} left in bank<small>Normal leave time ${fmt(normal)}</small>`
    :`Stay till <b>${fmt(lt)}</b> · bank back to ${bankFmt(after*60000)}<small>Normal leave time ${fmt(normal)}</small>`;
  $('bankSl').hidden=!(bankOpen&&maxUse!==minUse); $('bankHead').setAttribute('aria-expanded',String(!$('bankSl').hidden));
}
$('bankHead').onclick=()=>{ bankOpen=!bankOpen; renderBankRow(); if(!$('bankSl').hidden&&ANIM) G.from('#bankSl',{height:0,opacity:0,duration:.35,ease:'power3.out',clearProps:'height,opacity'}); Sound.pop&&Sound.pop(); haptic(); };
$('bankRange').addEventListener('input',()=>{
  if(!state.active) return; state.active.bank=+$('bankRange').value;
  if(Date.now()<leaveTs()) state.active.celebrated=false;
  const t=fmt(leaveTs()); $('leaveTime').textContent=t; $('leaveTime').setAttribute('aria-label',t);
  renderBankRow(); updateLive(); const p=progress(); if(!ring.animating) ring.set(p); world&&world.setProgress(p);
  clearTimeout(bankSaveT); bankSaveT=setTimeout(save,400);
});
$('bankRange').addEventListener('change',()=>{ save(); Sound.pop&&Sound.pop(); haptic(); });
function todayRec(){ const r=state.history.find(r=>typeOf(r)==='work'&&r.out&&sameDay(r.in,Date.now())); return state.active?null:r||null; }
function showIdle(animate){
  $('active').hidden=true; $('idle').hidden=false;
  $('resumeLink').hidden=!todayRec(); renderMissing();
  if(G) G.set(['#idleHead','#inStage','#clockIn','#manualBtn','#resumeLink'],{clearProps:'all'});
  orbIn.resize();
  if(animate&&ANIM){
    G.timeline()
      .from('#idleHead',{y:26,opacity:0,duration:.4,ease:'power4.out'})
      .fromTo('#clockIn',{scale:0},{scale:1,duration:.8,ease:'elastic.out(1,.5)'},.05)
      .from('#manualBtn',{opacity:0,duration:.3},.2);
  }
}

/* ================= actions ================= */
let busy=false;
function startDay(ts,fromEl){
  if(busy) return;
  ts=flMin(ts); state.active={in:ts,celebrated:Date.now()>=ts+SHIFT()}; save();
  world&&world.travel(true);
  if(!ANIM){ showActive(false); return; }
  busy=true;
  const [x,y]=centerOf(fromEl);
  orbIn.squish(); haptic(); Sound.chime(); Sound.zone('work');
  setTimeout(()=>burst(x,y,140,'c'),120);
  G.timeline({onComplete:()=>{ busy=false; showActive(true); }})
    .to('#clockIn',{scale:1.12,duration:.18,ease:'power2.out'})
    .to('#clockIn',{scale:0,duration:.3,ease:'back.in(1.7)'})
    .to(['#idleHead','#manualBtn','#resumeLink'],{opacity:0,y:-24,stagger:.03,duration:.22},.05)
    .to({},{duration:.2});
}
function celebrate(){
  state.active.celebrated=true; save(); updateLive();
  haptic(); Sound.fanfare();
  if(!ANIM) return;
  fireworks(); world&&world.party();
  G.to('#leaveTime .ch',{y:-16,duration:.25,stagger:.05,yoyo:true,repeat:5,ease:'sine.inOut'});
}
let undoData=null,toastTimer=null;
let toastFn=null;
function toast(msg,undo,act){ $('toastTxt').textContent=msg; $('undoBtn').hidden=!undo; $('toastAct').hidden=!act; toastFn=act?act.fn:null; if(act) $('toastAct').textContent=act.label; clearTimeout(toastTimer); $('toast').classList.add('show'); toastTimer=setTimeout(hideToast,6000); }
function hideToast(){ $('toast').classList.remove('show'); undoData=null; toastFn=null; }
$('toastAct').onclick=()=>{ const f=toastFn; clearTimeout(toastTimer); hideToast(); f&&f(); };
function clockOut(){
  if(busy||!state.active) return;
  const out=flMin(Date.now());
  const rec=priceRec({in:state.active.in,out,shift:SHIFT(),rate:rates()}); let e=rec.earn??null;
  undoData={active:state.active};
  state.history.unshift(rec); sortHist(); rebank(); e=rec.earn??null;
  const bk=bankOn()?` · bank ${bankFmt(bankOf(periodOf(rec.in)).bal)}`:'';
  state.active=null; save(); renderDays();
  const [x,y]=centerOf($('outBtn'));
  setExcited(false); orbOut.squish(); haptic(); Sound.down(); Sound.zone('home');
  world&&world.travel(false);
  setTimeout(()=>{ burst(x,y,130,'c'); rain(90); },120);
  toast((e!=null?`Saved: ${fmt(rec.in)} – ${fmt(out)}, ${money(e)}`:`Saved: ${fmt(rec.in)} – ${fmt(out)}`)+bk,true);
  if(!ANIM){ showIdle(false); return; }
  busy=true;
  G.timeline({onComplete:()=>{ busy=false; showIdle(true); }})
    .to('#outBtn',{scale:1.12,duration:.18,ease:'power2.out'})
    .to('#outBtn',{scale:0,duration:.28,ease:'back.in(1.7)'})
    .to('#ringStage',{scale:.4,opacity:0,rotation:120,duration:.35,ease:'back.in(1.4)'},.15)
    .to(['#leaveHead','#pills','#bankRow','#facts','#warn','#editBtn'],{y:24,opacity:0,stagger:.03,duration:.2},.1)
    .to({},{duration:.25});
}
$('undoBtn').onclick=()=>{
  if(!undoData) return;
  const a=undoData.active; state.history=state.history.filter(r=>r.in!==a.in); state.active=a; save(); renderDays();
  clearTimeout(toastTimer); hideToast();
  world&&world.travel(true); showActive(true);
};

/* ================= sheets ================= */
let openId=null,locked=false;
let lockY=0;
function lockScroll(on){
  if(on){ lockY=scrollY; document.body.style.top=`-${lockY}px`; document.body.classList.add('locked'); }
  else { document.body.classList.remove('locked'); document.body.style.top=''; scrollTo(0,lockY); }
}
function openSheet(id){
  if(!openId) lockScroll(true);
  openId=id; $('backdrop').style.display='block'; $(id).style.display='block'; $(id).scrollTop=0;
  if(ANIM){ G.fromTo('#'+id,{yPercent:110},{yPercent:0,duration:.45,ease:'expo.out'}); G.fromTo('#backdrop',{opacity:0},{opacity:1,duration:.2}); }
}
function closeSheet(){
  lastInput=Date.now();
  if(!openId) return; const id=openId; openId=null;
  const done=()=>{ $('backdrop').style.display='none'; $(id).style.display='none'; if(!openId) lockScroll(false); };
  if(ANIM){ G.to('#'+id,{yPercent:110,duration:.28,ease:'power3.in',onComplete:done}); G.to('#backdrop',{opacity:0,duration:.2}); } else done();
}
$('backdrop').onclick=()=>{ if(!locked) closeSheet(); };
addEventListener('keydown',e=>{ if(e.key==='Escape'&&openId&&!locked) closeSheet(); });

function openTime(){
  const b=state.active?new Date(state.active.in):new Date();
  $('timeIn').value=`${pad(b.getHours())}:${pad(b.getMinutes())}`;
  $('timeHint').textContent='Enter the time you actually punched in today.'; $('timeHint').style.color='';
  openSheet('timeSheet');
}
$('saveTime').onclick=()=>{
  const v=$('timeIn').value; if(!v) return;
  const [h,m]=v.split(':').map(Number), d=new Date(); d.setHours(h,m,0,0);
  if(d.getTime()>Date.now()+60000){
    $('timeHint').textContent=`${fmt(d)} hasn't happened yet today. Enter a time that's already passed.`; $('timeHint').style.color='var(--coral)';
    if(ANIM) G.fromTo('#timeIn',{x:-10},{x:0,duration:.5,ease:'elastic.out(1,.3)'});
    return;
  }
  closeSheet();
  if(state.active){ state.active.in=d.getTime(); state.active.celebrated=false; save(); showActive(true); }
  else startDay(d.getTime(),$('clockIn'));
};
$('cancelTime').onclick=closeSheet;

// settings
let payType='none', otBlock=60, lateBlock=1;
function setLateBlock(v){ lateBlock=+v; document.querySelectorAll('#lateSeg button').forEach(b=>b.setAttribute('aria-checked',String(+b.dataset.v===lateBlock))); updatePreview(); }
document.querySelectorAll('#lateSeg button').forEach(b=>b.onclick=()=>setLateBlock(b.dataset.v));
function setOtBlock(v){ otBlock=+v; document.querySelectorAll('#otSeg button').forEach(b=>b.setAttribute('aria-checked',String(+b.dataset.v===otBlock))); updatePreview(); }
document.querySelectorAll('#otSeg button').forEach(b=>b.onclick=()=>setOtBlock(b.dataset.v));
function setPayType(v){ payType=v; document.querySelectorAll('#paySeg button').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.v===v))); updatePreview(); }
document.querySelectorAll('#paySeg button').forEach(b=>b.onclick=()=>setPayType(b.dataset.v));
function readSet(){ return {start:$('sStart').value,end:$('sEnd').value,flex:$('sFlex').checked,bank:$('sBank').checked,from:$('sFrom').value,to:$('sTo').value,
  pay:payType,amt:$('sAmt').value,brk:+$('sBrk').value||0,days:+$('sDays').value||5,cpf:$('sCpf').checked,cpfRate:+$('sCpfRate').value||0,ot:$('sOt').checked,otMult:+$('sOtMult').value||1.5,otMin:Math.max(0,+$('sOtMin').value||0),otBlock,payDay:Math.min(28,Math.max(1,Math.round(+$('sPayDay').value||1))),startDate:$('sStartDate').value,late:$('sLate').checked,lateBlock,lateAfter:$('sLateAfter').value||'09:00',payday:Math.min(31,Math.max(1,Math.round(+$('sPayday').value||28))),payEarly:$('sPayEarly').checked,payFor:$('sPayFor').value||'this',shg:$('sShg').value,al:Math.max(0,+$('sAL').value||0),mc:Math.max(0,+$('sMC').value||0),leaveAfter:Math.max(0,+$('sLeaveAfter').value||0),eaMc:$('sEaMc').checked,age:+$('sAge').value||0,sfx:$('sSfx').checked,amb:$('sAmb').checked,vol:+$('sVol').value}; }
function updatePreview(){
  const s=readSet(), ok=s.start&&s.end&&s.start!==s.end;
  { const w=$('payDayWarn'); const same=+s.payDay>1&&+s.payDay===+s.payday; w.hidden=!same;
    if(same) w.textContent=`Your pay period starts on the same day as payday (the ${s.payday}th). Most payslips cover the 1st to the end of the month, so this is usually 1. Check the dates on your payslip.`; }
  $('sLen').textContent=ok?`Your day: ${dur(shiftMin(s)*60000)}`:'Start and end need to be different times.';
  $('sLen').classList.toggle('bad',!ok);
  $('flexFields').hidden=!s.flex;
  $('payFields').hidden=s.pay==='none';
  document.querySelectorAll('.needPay').forEach(e=>e.hidden=s.pay==='none'); document.querySelectorAll('.needPayOff').forEach(e=>e.hidden=s.pay!=='none');
  $('amtLbl').textContent=s.pay==='hourly'?'Hourly pay (S$)':'Monthly salary (S$)';
  $('daysWrap').hidden=s.pay!=='monthly';
  $('cpfWrap').hidden=!s.cpf; $('ageWrap').hidden=!s.cpf; $('otWrap').hidden=!s.ot; $('lateWrap').hidden=!s.late;
  if(ok&&s.ot){
    const endM=toMin(s.start)+shiftMin(s), fromM=endM+s.otMin, hm=m=>{ m=((m%1440)+1440)%1440; return fmtHM(`${pad(Math.floor(m/60))}:${pad(m%60)}`); };
    $('otPreview').textContent=`If you start at ${fmtHM(s.start)}, OT counts if you stay until ${hm(fromM)}, paid from ${hm(endM)}${s.otBlock>1?` in ${s.otBlock===60?'full hours':'half hours'}`:''}.`;
  }
  const r=ok?rates(s):null;
  $('payPreview').hidden=!r;
  if(r) $('payPreview').textContent=`About ${money(r.hourly)} an hour, ${money(r.daily*r.keep)} a full day${s.cpf?' after CPF':''}`;
}
function fillSettings(){
  const s=S();
  $('sStart').value=s.start; $('sEnd').value=s.end; $('sFlex').checked=s.flex; $('sBank').checked=s.bank!==false; $('sFrom').value=s.from; $('sTo').value=s.to;
  $('sAmt').value=s.amt; $('sBrk').value=s.brk; $('sDays').value=s.days; $('sCpf').checked=s.cpf; $('sCpfRate').value=s.cpfRate; $('sOt').checked=s.ot; $('sOtMult').value=s.otMult; $('sOtMin').value=s.otMin; $('sPayDay').value=s.payDay; $('sStartDate').value=s.startDate||''; $('sLate').checked=!!s.late; $('sLateAfter').value=s.lateAfter||s.to||'09:00';
  $('sPayday').value=s.payday; $('sPayEarly').checked=!!s.payEarly; $('sPayFor').value=s.payFor||'this'; $('sShg').value=s.shg||''; $('sAL').value=s.al; $('sMC').value=s.mc; $('sLeaveAfter').value=s.leaveAfter; $('sEaMc').checked=!!s.eaMc; $('sAge').value=s.age; $('sSfx').checked=s.sfx; $('sAmb').checked=s.amb; $('sVol').value=s.vol;
  lateBlock=+s.lateBlock||1; otBlock=+s.otBlock||60; payType=s.pay;
  document.querySelectorAll('#lateSeg button').forEach(b=>b.setAttribute('aria-checked',String(+b.dataset.v===lateBlock)));
  document.querySelectorAll('#otSeg button').forEach(b=>b.setAttribute('aria-checked',String(+b.dataset.v===otBlock)));
  document.querySelectorAll('#paySeg button').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.v===payType)));
  filling=true; updatePreview(); filling=false; setSummaries();
}
// every valid change saves straight away
let filling=false, savedTimer=null;
function commitSettings(){
  if(filling) return;
  const s=readSet(); if(!s.start||!s.end||s.start===s.end){ $('savedTag').textContent='Not saved: start and end need to be different times.'; return; }
  if(s.flex&&(!s.from||!s.to)) s.flex=false;
  state.settings=Object.assign({},DEF,s);
  if(state.active) state.active.celebrated=Date.now()>=leaveTs();
  save(); updateIdleSub(); try{ renderBankRow(); }catch(e){} Sound.apply(); updatePayPills();
  $('savedTag').textContent='Saved ✓';
  if(ANIM) G.fromTo('#savedTag',{scale:.8,opacity:.3},{scale:1,opacity:1,duration:.5,ease:'back.out(3)'});
  clearTimeout(savedTimer); savedTimer=setTimeout(()=>$('savedTag').textContent='',1800);
}
const _up=updatePreview;
updatePreview=function(){ _up(); commitSettings(); setSummaries(); if(inSetup()&&setCat) setupDecorate(setCat); };
['sStart','sEnd','sFlex','sBank','sFrom','sTo','sAmt','sBrk','sDays','sCpf','sCpfRate','sOt','sOtMult','sOtMin','sPayDay','sStartDate','sLate','sLateAfter','sPayday','sPayFor','sPayEarly','sShg','sAL','sMC','sLeaveAfter','sEaMc','sAge','sSfx','sAmb','sVol'].forEach(id=>{ $(id).addEventListener('input',()=>updatePreview()); $(id).addEventListener('change',()=>updatePreview()); });
$('sAge').addEventListener('change',()=>{ $('sCpfRate').value=CPF_RATES[+$('sAge').value][0]; updatePreview(); });
/* guided setup */
const setupSteps=()=>['hours','pay'].concat(S().pay!=='none'?['ot','cpf']:[],['leave']);
const STEP_NAME={hours:'Work hours',pay:'Pay',ot:'Overtime',cpf:'CPF & funds',leave:'Leave'};
function setupDecorate(cat){
  const st=setupSteps(), i=st.indexOf(cat), el=cat&&document.querySelector(`.setCat[data-cat="${cat}"]`);
  const top=$('stepTop'), nav=$('setupNav');
  document.querySelectorAll('.catBack').forEach(b=>{ b.hidden=false; b.lastChild.textContent='Settings'; });
  if(!inSetup()||i<0||!el){ top.hidden=true; nav.hidden=true; return; }
  state.setup.step=i;
  el.querySelector('.catHead').insertBefore(top,el.querySelector('.catHead h2')); top.hidden=false;
  $('stepDots').innerHTML=st.map((_,k)=>`<i class="${k<i?'done':k===i?'on':''}"></i>`).join('');
  $('stepLbl').textContent=`Setup · step ${i+1} of ${st.length}`;
  const back=el.querySelector('.catBack'); back.hidden=i===0; back.lastChild.textContent='Back';
  el.appendChild(nav); nav.hidden=false;
  const last=i===st.length-1;
  $('setupNext').textContent=last?'Done, let’s go':`Next: ${STEP_NAME[st[i+1]]} →`;
  $('setupNote').hidden=!last;
}
function setupGo(d){ commitSettings(); const st=setupSteps(), i=Math.max(0,st.indexOf(setCat));
  if(d>0&&i>=st.length-1){ finishSetup(); return; }
  const n=st[Math.max(0,Math.min(st.length-1,i+d))]; state.setup.step=st.indexOf(n); save(); showCat(n); }
function finishSetup(){ try{ SetupMusic.stop(); }catch(e){} commitSettings(); delete state.setup; state.setupDone=true; save();
  $('stepTop').hidden=true; $('setupNav').hidden=true; setSummaries(); goPage('today');
  setTimeout(()=>toast('You’re all set. Change anything later with the ⚙️ button.',false),900); }
$('setupNext').onclick=()=>setupGo(1);
$('setupSkip').onclick=finishSetup;
$('gearBtn').onclick=()=>goPage(page==='settings'?(lastPage||'today'):'settings');

/* ================= Singapore public holidays (MOM) ================= */
// Weekday and Saturday dates as observed. Sunday holidays are listed as the Monday after.
const PH={
 '2026-01-01':"New Year's Day",'2026-02-17':'Chinese New Year','2026-02-18':'Chinese New Year','2026-03-20':'Hari Raya Puasa','2026-04-03':'Good Friday',
 '2026-05-01':'Labour Day','2026-05-27':'Hari Raya Haji','2026-06-01':'Vesak Day (in lieu)','2026-08-10':'National Day (in lieu)','2026-11-09':'Deepavali (in lieu)','2026-12-25':'Christmas Day',
 '2027-01-01':"New Year's Day",'2027-02-06':'Chinese New Year','2027-02-08':'Chinese New Year (in lieu)','2027-03-10':'Hari Raya Puasa','2027-03-26':'Good Friday',
 '2027-05-01':'Labour Day','2027-05-17':'Hari Raya Haji','2027-05-20':'Vesak Day','2027-08-09':'National Day','2027-10-28':'Deepavali','2027-12-25':'Christmas Day'
};
/* ================= CPF (2026 rates) ================= */
const CPF_RATES=[[20,17],[20,17],[20,17],[20,17],[18,16],[12.5,12.5],[7.5,9],[5,7.5]]; // [employee, employer] %
const CPF_ALLOC=[[.6217,.1621,.2162],[.5677,.1891,.2432],[.5136,.2162,.2702],[.4055,.3108,.2837],[.353,.3382,.3088],[.14,.44,.42],[.0607,.303,.6363],[.08,.08,.84]]; // OA, SA/RA, MA
const CPF_CEIL=8000;
/* ================= self-help group funds (monthly, by total wages; rates as of 2026) ================= */
const SHG={
  CDAC:[[2000,.5],[3500,1],[5000,1.5],[7500,2],[Infinity,3]],
  ECF:[[1000,2],[1500,4],[2500,6],[4000,9],[7000,12],[10000,16],[Infinity,20]],
  MBMF:[[1000,3],[2000,4.5],[3000,6.5],[4000,15],[6000,19.5],[8000,22],[10000,24],[Infinity,26]],
  SINDA:[[1000,1],[1500,3],[2500,5],[4500,7],[7500,9],[10000,12],[15000,18],[Infinity,30]]
};
function shgFor(fund,wage){ const t=SHG[fund]; if(!t||!(wage>0)) return 0; for(const [cap,amt] of t) if(wage<=cap) return amt; return 0; }

/* ================= records ================= */
function sortHist(){ state.history.sort((a,b)=>b.in-a.in); state.history=state.history.slice(0,800); }
// attaches pay to a saved day using the rate that day was saved with
const TYPES={work:'Worked',al:'Annual leave',ph:'Public holiday',mc:'MC',unpaid:'Unpaid leave'};
const TYPE_COL={al:'#3FB8FF',ph:'#FFC53D',mc:'#7B5CFF',unpaid:'#8A93A6'};
const typeOf=r=>r.type||'work';
const isPaidOff=r=>{ const t=typeOf(r); return t==='al'||t==='ph'||(t==='mc'&&r.paid); };
const isUnpaid=r=>{ const t=typeOf(r); return t==='unpaid'||(t==='mc'&&!r.paid); };
const typeLabel=r=>typeOf(r)==='mc'?`MC (${r.paid?'paid':'unpaid'})`:TYPES[typeOf(r)];
function priceRec(r){
  ['earn','ot','otMs','keep','base','late','lateMs','deduct'].forEach(k=>delete r[k]);
  if(!r.rate) r.rate=rates();
  if(!r.rate) return r;
  r.shift=r.rate.shift; r.keep=r.rate.cpf;
  const t=typeOf(r);
  if(t==='work'){
    if(r.out){ const p=payFor(r.out-r.in,r.rate,r.in);
      if(p){ const base=p.base; // your share of a full day, up to 100%
        r.base=base; r.earn=base+p.ot-p.late;
        if(p.otMs>0){ r.ot=p.ot; r.otMs=p.otMs; }
        if(p.lateMs>0){ r.late=p.late; r.lateMs=p.lateMs; } } }
  } else {
    const day=dailyBase(r.rate,r.in)*r.rate.keep;
    if(isPaidOff(r)){ r.base=day; r.earn=day; }
    else if(r.rate.pay==='monthly'){ r.deduct=day; r.earn=-day; }
    else r.earn=0;
  }
  return r;
}
// older saved days get today's rate once, so they keep their value from now on
state.history.forEach(r=>{ if(!r.rate&&rates()) r.rate=rates(); priceRec(r); });
sortHist(); save();

/* ================= time bank ================= */
// Your own tally, per pay period, of time past a normal day (adds) and time short of it (takes away).
// Paid OT is left out so it isn't counted twice; leave, MC and holidays don't count either way.
// It's unofficial: it follows the "they look at your overall hours" practice, not a payroll rule.
const bankOn=()=>S().bank!==false;
// a paid-OT day: you stayed long enough for OT to count. Checked against the day's saved pay settings and your current
// OT settings, so a day saved before OT was switched on still counts.
function otDay(r,extra){
  if(r.otMs>0) return true;
  const s=S(), cur=s.ot?Math.max(0,+s.otMin||0)*60000:null, saved=r.rate&&r.rate.ot?r.rate.otMin:null;
  return (saved!=null&&extra>=saved)||(cur!=null&&extra>=cur);
}
// extra time on a paid-OT day is all left out (the leftover minutes too): the bank is only for extra time you aren't paid for
function bankRows(p){
  return state.history.filter(r=>typeOf(r)==='work'&&r.out&&r.in>=p.start&&r.in<p.end).sort((a,b)=>a.in-b.in)
    .map(r=>{ const sh=r.shift||SHIFT(); let d=(r.out-r.in)-sh, ot=false; if(d>0&&otDay(r,d)){ d=0; ot=true; } return {r,d:Math.round(d/60000)*60000,ot}; });
}
function bankOf(p){ const rows=bankRows(p); return {rows,bal:rows.reduce((a,x)=>a+x.d,0)}; }
// a short day is paid in full when the extra time you put in that period covers it
function rebank(){
  const seen={};
  state.history.forEach(h=>{ if(typeOf(h)!=='work'||!h.out) return; const p=periodOf(h.in); if(seen[p.start]) return; seen[p.start]=1;
    const inP=state.history.filter(r=>typeOf(r)==='work'&&r.out&&r.in>=p.start&&r.in<p.end);
    inP.forEach(r=>{ delete r.banked; priceRec(r); });
    if(!bankOn()) return;
    const rows=bankRows(p); let pool=rows.reduce((a,x)=>a+Math.max(0,x.d),0);
    rows.forEach(({r,d})=>{ if(d>=0||!r.rate||r.base==null) return; const c=Math.min(-d,pool); if(c<=0) return; pool-=c;
      const add=dailyBase(r.rate,r.in)*r.rate.keep*c/(r.shift||r.rate.shift); r.base+=add; r.earn+=add; r.banked=c; });
  });
}
const bankFmt=ms=>ms>0?'+'+dur(ms):ms<0?'−'+dur(-ms):'0m';
rebank();

/* ================= pay periods ================= */
function periodOf(ts,off=0){
  const d=new Date(ts), pd=Math.min(28,Math.max(1,+S().payDay||1));
  let y=d.getFullYear(), m=d.getMonth(); if(d.getDate()<pd) m--;
  m+=off;
  const start=new Date(y,m,pd,0,0,0,0), end=new Date(y,m+1,pd,0,0,0,0);
  return {start:start.getTime(),end:end.getTime()};
}
const shortDate=ts=>new Date(ts).toLocaleDateString(undefined,{day:'numeric',month:'short'});
const rangeTxt=p=>`${shortDate(p.start)} – ${shortDate(p.end-86400000)}`;

/* ================= days page ================= */
function renderDays(){
  try{ rebank(); }catch(e){}
  const h=state.history, box=$('dayGroups');
  renderLeave(); try{ renderDSum(); }catch(e){}
  $('dEmpty').hidden=!!h.length; $('clearBtn').hidden=!h.length; disarmClear();
  // saved days plus public holidays, from when you started up to the end of this pay period
  const first=Math.min(startTs()||Infinity,...h.map(r=>r.in));
  const vh=isFinite(first)?virtualPH(first,periodOf(Date.now()).end):[];
  const list=[...h.map((r,i)=>({r,i})),...vh.map(r=>({r,i:-1}))].sort((a,b)=>b.r.in-a.r.in);
  const groups=[]; let key=null;
  list.forEach(e=>{ const p=periodOf(e.r.in); if(p.start!==key){ key=p.start; groups.push({p,items:[]}); } groups[groups.length-1].items.push(e); });
  box.innerHTML=groups.map(g=>`<div class="dgroup"><p class="dgh">${rangeTxt(g.p)}</p><ul class="dlist">${g.items.map(({r,i})=>{
    const t=typeOf(r);
    if(r.virtual){
      const rate=rates(), v=rate?dailyBase(rate,r.in)*rate.keep:null, future=r.in>Date.now();
      return `<li><button class="dayItem" type="button" data-v="1"><span class="d">${dayName(r.in)}</span><span class="tot">${future?'Upcoming':'Paid'}</span><span class="t"><span class="chip" style="background:${TYPE_COL.ph}">${r.name}</span></span>${v!=null?`<span class="pay">${money(v)}</span>`:'<span></span>'}</button></li>`;
    }
    if(t!=='work'){
      const chip=`<span class="chip" style="background:${TYPE_COL[t]}${isUnpaid(r)||t==='mc'?';color:#fff':''}">${typeLabel(r)}</span>`;
      const pay=r.earn!=null&&r.earn!==0?`<span class="pay${r.earn<0?' neg':''}">${r.earn<0?'−'+money(-r.earn):money(r.earn)}</span>`:'<span></span>';
      return `<li><button class="dayItem" type="button" data-i="${i}"><span class="d">${dayName(r.in)}</span><span class="tot">${isPaidOff(r)?'Paid':'Unpaid'}</span><span class="t">${chip}</span>${pay}</button></li>`;
    }
    const right=r.out?`<span class="tot">${dur(r.out-r.in)}</span>`:`<span class="tot">—</span>`;
    const pay=r.earn!=null?`<span class="pay">${money(r.earn)}${r.otMs?` incl. OT`:''}</span>`:'<span></span>';
    const times=(r.out?`${fmt(r.in)} – ${fmt(r.out)}`:`In ${fmt(r.in)}, <span class="miss">no clock-out</span>`)+(r.lateMs?` <span class="miss">late ${dur(r.lateMs)}</span>`:'');
    return `<li><button class="dayItem" type="button" data-i="${i}"><span class="d">${dayName(r.in)}</span>${right}<span class="t">${times}</span>${pay}</button></li>`;
  }).join('')}</ul></div>`).join('');
  box.querySelectorAll('.dayItem').forEach(b=>b.onclick=()=>b.dataset.v?toast('Public holidays are added for you. If you worked that day, add it as a worked day.',false):openDay(+b.dataset.i));
}
let editIdx=null;
const isoDate=ts=>{ const d=new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
const isWorkday=(ts,per=+S().days||5)=>((new Date(ts).getDay()+6)%7)<per;
const startTs=()=>S().startDate?new Date(S().startDate+'T00:00:00').getTime():null;
// public holidays that land on your working days, which you didn't record anything for
function virtualPH(from,to){
  const out=[], sd=startTs();
  Object.keys(PH).forEach(k=>{ const [y,m,d]=k.split('-').map(Number), ts=new Date(y,m-1,d,12).getTime();
    if(ts<from||ts>=to||!isWorkday(ts)||(sd&&ts<sd)) return;
    if(state.history.some(r=>sameDay(r.in,ts))||(state.active&&sameDay(state.active.in,ts))) return;
    out.push({in:ts,type:'ph',virtual:true,name:PH[k]}); });
  return out;
}
// workdays this pay period with nothing logged (not before your first entry or start date, never today,
// not public holidays, not days you said you were off). The start screen asks about them so gaps get filled.
function missingDays(){
  if(!state.history.length) return [];
  const p=periodOf(Date.now()), first=Math.min(...state.history.map(r=>r.in)), skip=state.skipDays||[], out=[];
  const d=new Date(Math.max(p.start,startTs()||0,first)); d.setHours(12,0,0,0);
  const today=new Date(); today.setHours(0,0,0,0);
  for(;d<today;d.setDate(d.getDate()+1)){ const ts=d.getTime(), iso=isoDate(ts);
    if(!isWorkday(ts)||PH[iso]||skip.includes(iso)) continue;
    if(state.history.some(r=>sameDay(r.in,ts))||(state.active&&sameDay(state.active.in,ts))) continue;
    out.push(ts); }
  return out;
}
function renderMissing(){
  const box=$('missCard'); if(!box) return; const m=state.active?[]:missingDays();
  if(!m.length){ box.hidden=true; return; }
  const ts=m[m.length-1], more=m.length-1; box.hidden=false; // the most recent one first
  box.innerHTML=`<p class="missT">Nothing logged on <b>${dayName(ts)}</b>${more?`<small>and ${more} more workday${more>1?'s':''} this pay period</small>`:''}</p>
    <div class="missB"><button type="button" data-miss="work">Add hours</button><button type="button" data-miss="al">Leave</button><button type="button" data-miss="mc">MC</button><button type="button" data-miss="off">Day off</button></div>`;
  box.querySelectorAll('[data-miss]').forEach(b=>b.onclick=()=>{ const k=b.dataset.miss, iso=isoDate(ts);
    if(k==='off'){ state.skipDays=[...(state.skipDays||[]),iso].slice(-200); save(); renderMissing();
      toast(`${dayName(ts)} counted as a day off. Nothing changes in your pay or time bank.`,false,{label:'Undo',fn:()=>{ state.skipDays=(state.skipDays||[]).filter(x=>x!==iso); save(); renderMissing(); }}); return; }
    openDay(null); $('dDate').value=iso; setType(k); setDayHint(`Filling in ${dayName(ts)}.`); dayPreview(); });
}
const hhmm=ts=>{ const d=new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
let dType='work';
function autoMcPaid(){ if(dType!=='mc'||editIdx!=null) return; const v=$('dDate').value; if(!v) return; const [y,m,d]=v.split('-').map(Number), ts=new Date(y,m-1,d,12).getTime(); $('dMcPaid').checked=mcEntitled(ts)>mcUsedPaid(y); }
$('dDate').addEventListener('change',()=>{ autoMcPaid(); dayPreview(); });
function setType(v){ dType=v; document.querySelectorAll('#typeSeg button').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.v===v)));
  $('dTimes').hidden=v!=='work'; $('mcPaidRow').hidden=v!=='mc';
  $('dDate').max=v==='work'?isoDate(Date.now()):''; autoMcPaid(); dayPreview(); }
document.querySelectorAll('#typeSeg button').forEach(b=>b.onclick=()=>setType(b.dataset.v));
$('dMcPaid').addEventListener('change',()=>dayPreview());
function openDay(i){
  editIdx=i; const r=i==null?null:state.history[i];
  $('dayTitle').textContent=r?'Edit day':'Add a day';
  setDayHint(r?'Change the details, then save.':'Pick what kind of day it was.');
  $('dDate').value=isoDate(r?r.in:Date.now());
  $('dIn').value=r&&typeOf(r)==='work'?hhmm(r.in):S().start; $('dOut').value=r&&r.out?hhmm(r.out):(r?'':S().end);
  $('dMcPaid').checked=r?!!r.paid:false;
  setType(r?typeOf(r):'work');
  $('dDelete').hidden=!r; disarmDel();
  $('dResume').hidden=!(r&&typeOf(r)==='work'&&r.out&&sameDay(r.in,Date.now())&&!state.active);
  dayPreview(); openSheet('daySheet');
}
function setDayHint(t,bad){ $('dayHint').textContent=t; $('dayHint').style.color=bad?'var(--coral)':''; }
function readDay(){
  const dv=$('dDate').value, iv=$('dIn').value, ov=$('dOut').value; if(!dv) return null;
  const [y,m,d]=dv.split('-').map(Number);
  if(dType!=='work') return {inT:new Date(y,m-1,d,12,0).getTime(),outT:null,type:dType,paid:dType==='mc'?$('dMcPaid').checked:undefined};
  if(!iv) return null;
  const [ih,im]=iv.split(':').map(Number);
  const inT=new Date(y,m-1,d,ih,im).getTime(); let outT=null;
  if(ov){ const [oh,om]=ov.split(':').map(Number); outT=new Date(y,m-1,d,oh,om).getTime(); if(outT<=inT) outT+=86400000; } // past midnight counts as next day
  return {inT,outT,type:'work'};
}
function dayPreview(){
  const v=readDay(); if(!v){ $('dPreview').textContent='Pick a date and clock-in time.'; return; }
  const r=editIdx!=null?state.history[editIdx]:null, rate=(r&&r.rate)||rates();
  if(v.type!=='work'){
    const tmp=priceRec({in:v.inT,type:v.type,paid:v.paid,rate});
    $('dPreview').textContent=tmp.earn==null?(isPaidOff(tmp)?'Paid day off':'Unpaid day off'):tmp.earn<0?`Unpaid, −${money(-tmp.earn)} from your pay`:tmp.earn>0?`Paid day off, ${money(tmp.earn)}`:'Unpaid, no pay for this day';
    return;
  }
  if(!v.outT){ $('dPreview').textContent='No clock-out yet'; return; }
  const tmp=priceRec({in:v.inT,out:v.outT,rate});
  $('dPreview').textContent=`${dur(v.outT-v.inT)} at work${tmp.earn!=null?`, ${money(tmp.earn)}${tmp.otMs?` incl. ${money(tmp.ot)} OT`:''}${tmp.lateMs?`, late ${dur(tmp.lateMs)}`:''}`:''}`;
}
['dDate','dIn','dOut'].forEach(id=>$(id).addEventListener('input',dayPreview));
function shake(sel){ if(ANIM) G.fromTo(sel,{x:-10},{x:0,duration:.5,ease:'elastic.out(1,.3)'}); }
$('dSave').onclick=()=>{
  const v=readDay(); if(!v){ setDayHint('Pick a date and clock-in time.',true); shake('#dIn'); return; }
  const now=Date.now();
  if(v.type==='work'&&v.inT>now+60000){ setDayHint("That clock-in time hasn't happened yet.",true); shake('#dIn'); return; }
  if(v.outT&&v.outT>now+60000){ setDayHint("That clock-out time hasn't happened yet.",true); shake('#dOut'); return; }
  if(v.outT&&v.outT-v.inT>20*3600000){ setDayHint('That day is over 20 hours long. Check the times.',true); shake('#dOut'); return; }
  const clash=state.history.some((r,i)=>i!==editIdx&&sameDay(r.in,v.inT));
  if(clash){ setDayHint('You already have an entry for that day. Edit that one instead.',true); shake('#dDate'); return; }
  if(state.active&&sameDay(state.active.in,v.inT)){ setDayHint("You're clocked in today. Clock out first, then edit.",true); shake('#dDate'); return; }
  const old=editIdx!=null?state.history[editIdx]:null;
  const rec=priceRec({in:v.inT,out:v.outT,type:v.type==='work'?undefined:v.type,paid:v.paid,rate:old?old.rate:rates(),shift:SHIFT()});
  if(old) state.history.splice(editIdx,1);
  state.history.push(rec); sortHist(); save();
  closeSheet(); renderDays(); animateDays(); refreshToday(); toast(old?'Day updated':'Day added',false);
};
$('dCancel').onclick=closeSheet;
let delArmed=false, delTimer=null;
function disarmDel(){ delArmed=false; clearTimeout(delTimer); $('dDelete').classList.remove('armed'); $('dDelete').textContent='Delete this day'; }
$('dDelete').onclick=()=>{
  if(!delArmed){ delArmed=true; $('dDelete').classList.add('armed'); $('dDelete').textContent='Tap again to delete'; if(ANIM) G.fromTo('#dDelete',{scale:.92},{scale:1,duration:.5,ease:'elastic.out(1,.4)'}); delTimer=setTimeout(disarmDel,5000); return; }
  state.history.splice(editIdx,1); save(); closeSheet(); renderDays(); animateDays(); refreshToday(); toast('Day deleted',false);
};
function resumeDay(r){
  if(!r||state.active) return;
  state.history=state.history.filter(x=>x!==r);
  state.active={in:r.in,celebrated:Date.now()>=r.in+SHIFT()}; save(); renderDays();
  if(openId) closeSheet();
  if(page!=='today') goPage('today'); else { world&&world.go('work'); showActive(true); }
  toast('Back on the clock',false);
}
$('dResume').onclick=()=>resumeDay(state.history[editIdx]);
$('resumeLink').onclick=()=>resumeDay(todayRec());
$('addDay').onclick=()=>openDay(null);
let armed=false, armTimer=null;
function disarmClear(){ armed=false; clearTimeout(armTimer); $('clearBtn').classList.remove('armed'); $('clearBtn').textContent='Clear all days'; }
$('clearBtn').addEventListener('click',e=>{
  e.preventDefault();
  if(!armed){ armed=true; $('clearBtn').classList.add('armed'); $('clearBtn').textContent='Tap again to clear';
    if(ANIM) G.fromTo('#clearBtn',{scale:.92},{scale:1,duration:.5,ease:'elastic.out(1,.4)'}); armTimer=setTimeout(disarmClear,5000); return; }
  state.history=[]; save(); renderDays(); refreshToday(); toast('All days cleared',false);
});
function monthsServed(){ const sd=startTs(); if(!sd) return null; const a=new Date(sd), b=new Date(); let m=(b.getFullYear()-a.getFullYear())*12+b.getMonth()-a.getMonth(); if(b.getDate()<a.getDate()) m--; return Math.max(0,m); }
// when leave kicks in, and how many paid MC days you get at a given date
function leaveStart(){ const sd=startTs(); if(!sd) return null; const d=new Date(sd); d.setMonth(d.getMonth()+(+S().leaveAfter||0)); return d.getTime(); }
function mcEntitled(at=Date.now()){
  const sd=startTs(); if(!sd) return +S().mc||0;
  const a=new Date(sd), b=new Date(at); let m=(b.getFullYear()-a.getFullYear())*12+b.getMonth()-a.getMonth(); if(b.getDate()<a.getDate()) m--;
  if(S().eaMc) return m<3?0:m===3?5:m===4?8:m===5?11:14;
  return at>=leaveStart()?(+S().mc||0):0;
}
function mcUsedPaid(year,exceptIn){ return state.history.filter(r=>typeOf(r)==='mc'&&r.paid&&new Date(r.in).getFullYear()===year&&r.in!==exceptIn).length; }
const leaveLv={al:{v:0,target:0},mc:{v:0,target:0}}; let leaveRAF=null;
function startLeave(){ if(leaveRAF||!Liquid) return; const step=()=>{ if(page!=='days'||document.hidden){ leaveRAF=null; return; } const t=performance.now()/1000;
  document.querySelectorAll('#leaveCard .lvCv').forEach(cv=>{ const k=cv.dataset.k, W=cv.clientWidth, H=cv.clientHeight; Liquid.draw(cv,{mode:'h',items:[{level:leaveLv[k].v,pal:Liquid.ID[k],amp:.8}],slot:W,T:5,pad:3,t}); });
  leaveRAF=requestAnimationFrame(step); }; leaveRAF=requestAnimationFrame(step); }
function renderLeave(){
  const y=new Date().getFullYear(), inYear=r=>new Date(r.in).getFullYear()===y, ls=leaveStart(), started=!ls||Date.now()>=ls;
  const al=state.history.filter(r=>typeOf(r)==='al'&&inYear(r)).length, ent=started?(+S().al||0):0, left=Math.max(0,ent-al);
  const mc=state.history.filter(r=>typeOf(r)==='mc'&&inYear(r)).length, mcP=mcUsedPaid(y), mcEnt=mcEntitled();
  const when=ls?new Date(ls).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'';
  let note='';
  if(!startTs()) note='Set your start date in Settings to see when your leave starts.';
  else if(!started) note=`Your ${S().al} days of leave and ${S().eaMc?'paid MC':S().mc+' paid MC days'} start on ${when}. MC before then is unpaid.`;
  else if(S().eaMc&&mcEnt<14) note='Your paid MC days go up each month until 14 at 6 months of service.';
  const bar=(frac,grad,key)=>{ leaveLv[key].target=frac; return `<canvas class="lvCv" data-k="${key}"></canvas>`; };
  $('leaveCard').innerHTML=`
    <div class="lvRow"><div class="lvTop"><span>Annual leave</span><span>${started?`${left} of ${ent} days left`:`starts ${when}`}</span></div>${bar(ent?left/ent:0,'','al')}</div>
    <div class="lvRow"><div class="lvTop"><span>Paid MC</span><span>${mcEnt?`${Math.max(0,mcEnt-mcP)} of ${mcEnt} days left`:(startTs()?`starts ${when}`:`${mc} used`)}</span></div>${bar(mcEnt?Math.max(0,mcEnt-mcP)/mcEnt:0,'','mc')}</div>
    ${note?`<p class="lvNote">${note}</p>`:''}`;
  ['al','mc'].forEach((k,i)=>{ const L=leaveLv[k]; G&&G.killTweensOf(L); if(ANIM&&page==='days') G.fromTo(L,{v:.02},{v:L.target,duration:1.4,delay:.2+i*.12,ease:'elastic.out(1,.7)'}); else L.v=L.target; });
  startLeave();
}
let dTab='days';
function setDTab(v,animate=true){ if(v===dTab&&animate) return; dTab=v;
  document.querySelectorAll('#dTabs button').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.v===v)));
  $('dPaneDays').hidden=v!=='days'; $('dPaneLeave').hidden=v!=='leave';
  if(v==='leave'){ renderLeave(); if(typeof renderLong==='function') renderLong(); }
  if(animate&&ANIM){ const el=v==='days'?$('dPaneDays'):$('dPaneLeave'); G.fromTo(el.children,{x:v==='days'?-30:30,opacity:0},{x:0,opacity:1,stagger:.05,duration:.4,ease:'power4.out',clearProps:'all'}); Sound.swoosh({x:v==='days'?-1:1,y:0}); } }
document.querySelectorAll('#dTabs button').forEach(b=>b.onclick=()=>setDTab(b.dataset.v));
$('dSum').onclick=()=>setDTab('leave');
function renderDSum(){ const y=new Date().getFullYear(), ls=leaveStart(), started=!ls||Date.now()>=ls;
  const al=state.history.filter(r=>typeOf(r)==='al'&&new Date(r.in).getFullYear()===y).length, left=Math.max(0,(+S().al||0)-al);
  const mcEnt=mcEntitled(), mcLeft=Math.max(0,mcEnt-mcUsedPaid(y));
  let lw=null; try{ lw=longWeekends().find(o=>o.need>0); }catch(e){}
  $('dSum').innerHTML=(started?`<span>Leave <b>${left}</b> left</span><span>MC <b>${mcLeft}</b> left</span>`:`<span>Leave starts <b>${new Date(ls).toLocaleDateString(undefined,{day:'numeric',month:'short'})}</b></span>`)+(lw?`<span><i>Next long weekend: ${lw.len} days →</i></span>`:''); }
function animateDays(){ if(ANIM&&page==='days') G.from('#dayGroups .dayItem',{y:24,opacity:0,scale:.96,stagger:.035,duration:.45,ease:'back.out(1.6)',clearProps:'all'}); }
function refreshToday(){ if(!state.active&&!$('idle').hidden) $('resumeLink').hidden=!todayRec(); renderMissing(); }

/* ================= shared liquid engine =================
   One hidden graphics context draws every liquid widget (chart tubes, jars, progress bars)
   in the same glossy style as the clock-in ring: flat frosted glass, round-looking liquid with
   gradient colour, a moving surface and bubbles that merge into it. Each widget copies the
   result into its own canvas, so the phone only ever runs one extra graphics context. */
const Liquid=(function(){
  const cv=document.createElement('canvas'); cv.width=4; cv.height=4;
  let gl=null; try{ gl=cv.getContext('webgl',{premultipliedAlpha:true,alpha:true,antialias:false}); }catch(e){}
  if(!gl) return null;
  const MAXI=32;
  const vs='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  // Same technique as the clock-in ring: the liquid is a field around a line, so it forms a round
  // glossy tube with a heavier drop at the front, a slow ripple, and a faint track behind it.
  const fs=`precision highp float;
  #define MAXI ${MAXI}
  uniform vec2 uRes; uniform float uT, uDpr; uniform int uMode, uN;
  uniform vec4 uA[MAXI]; uniform vec4 uB[MAXI]; uniform vec3 uPal[24];
  uniform vec4 uGeo; // slot width, tube radius, track length, (unused)
  uniform float uPad;
  float hash(float n){ return fract(sin(n)*43758.5453); }
  void ball(vec2 p, vec2 c, float r, inout float f, inout vec2 g){ vec2 d=p-c; float r2=dot(d,d)+.4; float s=r*r; f+=s/r2; g+=-2.*s*d/(r2*r2); }
  vec3 palAt(int pi,float u){ vec3 a=uPal[0],b=uPal[1],c=uPal[2];
    for(int k=0;k<8;k++){ if(k==pi){ a=uPal[k*3]; b=uPal[k*3+1]; c=uPal[k*3+2]; } }
    return u<.5?mix(a,b,u*2.):mix(b,c,u*2.-1.); }
  void main(){
    vec2 px=gl_FragCoord.xy/uDpr, res=uRes/uDpr;
    float sw=uGeo.x, T=uGeo.y, len=uGeo.z;
    if(uMode==2){
      // one glossy tube that grows round the ring from the top. It is drawn as a single shape with
      // rounded ends (no separate end balls), so it keeps the same thickness everywhere, and the two
      // ends melt into each other as it closes, so the full ring is exactly the last frame of the sweep.
      vec2 c=res*.5; float Rr=min(res.x,res.y)*.5-T*2.2; vec2 q=px-c; float rad=max(length(q),.001), dr=rad-Rr; vec2 nq=q/rad;
      float u=fract(atan(q.x,q.y)/6.2831853+1.), aa=1./uDpr;
      vec4 track=vec4(vec3(1.),1.)*(1.-smoothstep(T*.55-aa,T*.55+aa,abs(dr)))*.2;
      float tot=0., amp=0.; vec3 c0=vec3(0.), clast=vec3(0.); float w=.035;
      for(int k=0;k<MAXI;k++){ if(k>=uN) break; vec4 Ak=uA[k]; vec3 ck=palAt(int(uB[k].x+.5),.55);
        if(k==0) c0=ck; if(Ak.y>.001){ clast=ck; tot=max(tot,Ak.x+Ak.y); } amp=max(amp,Ak.w); }
      if(tot<=.002){ gl_FragColor=track; return; }
      bool full=tot>.9995;
      vec2 v=dr*nq; float uh=u; bool gap=!full&&u>tot; vec3 capC=c0;
      if(gap){
        vec2 p0=c+Rr*vec2(0.,1.), p1=c+Rr*vec2(sin(tot*6.2831853),cos(tot*6.2831853)), v0=px-p0, v1=px-p1;
        float d0=length(v0), d1=length(v1), k=T*.9*(1.-smoothstep(.985,.9995,tot));
        v=d0<d1?v0:v1;
        if(k>.01){ float h=clamp(.5+.5*(d1-d0)/k,0.,1.); float dd=mix(d1,d0,h)-k*h*(1.-h);
          // the bridge between the two ends can fill the notch but never be fatter than the tube itself
          if(dd<length(v)) v=max(dd,abs(dr))*normalize(mix(v1/max(d1,.001),v0/max(d0,.001),h)+1e-5); }
        uh=d1<d0?tot:0.; capC=mix(clast,c0,smoothstep(tot,1.,u)); }
      // colour along the tube, blending smoothly where one account meets the next
      vec3 cl=c0;
      for(int k=1;k<MAXI;k++){ if(k>=uN) break; vec4 Ak=uA[k]; cl=mix(cl,palAt(int(uB[k].x+.5),.55),smoothstep(Ak.x-w,Ak.x+w,u)); }
      float sb=smoothstep(.95,.9995,tot);
      if(u<.5) cl=mix(cl,mix(clast,cl,smoothstep(-w,w,u)),sb); else cl=mix(cl,mix(cl,c0,smoothstep(-w,w,u-1.)),sb);
      if(gap) cl=mix(capC,cl,sb);
      // a gentle wobble that repeats a whole number of times round the ring (no seam), and a swell at the leading edge
      float tt=T*(1.+amp*.07*sin(u*6.2831853*7.+uT*2.3));
      if(!full){ float head=.13*smoothstep(.02,.2,tot)*(1.-smoothstep(.9,.99,tot)); tt*=1.+head*smoothstep(.14,0.,tot-uh)*step(uh,tot+.001)*(gap&&uh<.5?0.:1.); }
      float s2=tt*tt, r2=dot(v,v)+.4, f=s2/r2; vec2 g=-2.*s2*v/(r2*r2);
      float edge=max(length(g)/uDpr,1e-4), al=smoothstep(1.-edge,1.+edge,f);
      if(al<=0.){ gl_FragColor=track; return; }
      vec3 col=cl;
      float hh=sqrt(clamp(1.-1./f,0.,1.)); vec2 dh=(1./(f*f))*g/(2.*max(hh,.05)); vec3 n=normalize(vec3(-dh*T*1.05,1.));
      vec3 Lg=normalize(vec3(-.45,.6,.75)); float dif=.5+.5*max(dot(n,Lg),0.);
      float spec=pow(max(dot(reflect(-Lg,n),vec3(0.,0.,1.)),0.),60.)*1.05, spec2=pow(max(dot(reflect(-normalize(vec3(.6,-.5,.6)),n),vec3(0.,0.,1.)),0.),20.)*.22;
      vec3 cc=col*dif+vec3(1.)*spec+vec3(.75,.85,1.)*spec2; cc=mix(cc,cc*.7,pow(1.-n.z,2.)*.55);
      gl_FragColor=vec4(cc*al,al)+track*(1.-al); return; }
    int i=uMode==1?0:int(floor(px.x/sw));
    if(i>=uN){ gl_FragColor=vec4(0.); return; }
    vec4 A=vec4(0.),B=vec4(0.);
    for(int k=0;k<MAXI;k++){ if(k==i){ A=uA[k]; B=uB[k]; } }
    float fi=float(i), amp=A.w;
    // path of this tube: start, full-length end, and where the liquid has reached
    vec2 a,e,dir;
    // leave room for the drop and wobble so nothing is ever clipped
    if(uMode==1){ a=vec2(uPad+T*1.7,res.y*.5); e=vec2(res.x-uPad-T*2.,res.y*.5); }
    else { a=vec2((fi+.5)*sw,uPad+T*1.7); e=vec2((fi+.5)*sw,uPad+len-T*2.); }
    dir=normalize(e-a); vec2 nrm=vec2(-dir.y,dir.x);
    float full=length(e-a), L=clamp(A.x,0.,1.)*full;
    vec2 b=a+dir*L;
    // faint track, like the ring's
    vec2 ae=e-a; float th=clamp(dot(px-a,ae)/dot(ae,ae),0.,1.); float dt=length(px-(a+ae*th));
    float aa=1./uDpr;
    float trA=(1.-smoothstep(T*.55-aa,T*.55+aa,dt))*.2;
    float trHi=(1.-smoothstep(0.,T*.5,abs(dot(px-(a+ae*th),nrm)+T*.22)))*.12*(1.-smoothstep(T*.5,T*.6,dt));
    vec4 track=vec4(vec3(1.),1.)*(trA+trHi);
    // liquid field
    float f=0.; vec2 g=vec2(0.); float u=0.;
    if(L>T*1.2){
      float h=clamp(dot(px-a,dir)/L,0.,1.); u=h;
      vec2 q=a+dir*(h*L); vec2 d=px-q; float r2=dot(d,d)+.4;
      float along=h*L, calm=smoothstep(0.,T*3.,along), grow=smoothstep(T*2.,T*10.,L);
      float tt=T*(1.+amp*calm*grow*(.1*sin(along*.11-uT*2.3+fi)+.05*sin(along*.27+uT*1.6)));
      float s2=tt*tt; f+=s2/r2; g+=-2.*s2*d/(r2*r2);
      // the drop and neck only swell once the liquid has some length
      ball(px,b,T*mix(.9,1.16+.05*sin(uT*1.7+fi),grow),f,g);
      if(grow>.05) ball(px,b-dir*(T*1.9+T*.35*sin(uT*1.3+fi)),T*.62*grow,f,g);
      if(B.y>.5&&grow>.5) for(int k=0;k<2;k++){ float fk=float(k)+fi*2.3;
        float uu=fract(hash(fk)+uT*(.03+.03*hash(fk+5.))); ball(px,a+dir*(L*uu),T*(.8+.15*sin(uT*1.9+fk*3.)),f,g); }
    } else { ball(px,a,T*(.82+.05*sin(uT*2.+fi)),f,g); u=0.; }        // at zero: one small resting droplet
    float edge=max(length(g)/uDpr,1e-4);
    float al=smoothstep(1.-edge,1.+edge,f);
    if(al<=0.){ gl_FragColor=track; return; }
    // colour along the tube, measured along its length so the caps match the liquid beside them
    vec3 col; int pi=int(B.x+.5);
    if(pi==0){ float nh=A.y, po=A.z;
      vec3 c1=mix(uPal[0],uPal[1],clamp(u/max(nh,.01),0.,1.));
      vec3 c2=mix(uPal[3],uPal[4],clamp((u-nh)/max(po-nh,.01),0.,1.));
      col=mix(c1,c2,smoothstep(nh-.04,nh+.04,u)*step(nh,.999));
      col=mix(col,uPal[5],smoothstep(po-.04,po+.04,u)*step(po,.999));
    } else col=palAt(pi,u);
    if(B.w>.5){ float st=step(.5,fract((px.x+px.y)*.09)); col=mix(col,col*1.2+.1,st*.35); }
    // round, glossy shading (same maths as the ring)
    float hh=sqrt(clamp(1.-1./f,0.,1.));
    vec2 dh=(1./(f*f))*g/(2.*max(hh,.05));
    vec3 n=normalize(vec3(-dh*T*1.05,1.));
    vec3 Lg=normalize(vec3(-.45,.6,.75));
    float dif=.5+.5*max(dot(n,Lg),0.);
    float spec=pow(max(dot(reflect(-Lg,n),vec3(0.,0.,1.)),0.),60.)*1.05;
    float spec2=pow(max(dot(reflect(-normalize(vec3(.6,-.5,.6)),n),vec3(0.,0.,1.)),0.),20.)*.22;
    float rim=pow(1.-n.z,2.);
    vec3 c=col*dif+vec3(1.)*spec+vec3(.75,.85,1.)*spec2; c=mix(c,c*.7,rim*.55);
    if(B.z>.5) c+=vec3(.07)*(.5+.5*sin(uT*3.));
    gl_FragColor=vec4(c*al,al)+track*(1.-al);
  }`;
  function sh(type,src){ const s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){ console.error(gl.getShaderInfoLog(s)); return null; } return s; }
  const prog=gl.createProgram(); const v=sh(gl.VERTEX_SHADER,vs), f=sh(gl.FRAGMENT_SHADER,fs); if(!v||!f) return null;
  gl.attachShader(prog,v); gl.attachShader(prog,f); gl.linkProgram(prog); if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const al=gl.getAttribLocation(prog,'a'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al,2,gl.FLOAT,false,0,0);
  const U={}; ['uRes','uT','uDpr','uMode','uN','uA','uB','uPal','uGeo','uPad'].forEach(k=>U[k]=gl.getUniformLocation(prog,k));
  const hex=h=>{ const n=parseInt(h.slice(1),16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; };
  // palettes: 0 workday (orange, pink, -, mint, teal, lilac), then 1..7 single gradients
  // palette slots: 0 is the workday set (six colours in slots 0-5); others use three slots at k*3
  const PALS={2:['#FFE08A','#FFC53D','#E0A100'],3:['#C9B8FF','#7B5CFF','#4B2FC9'],4:['#C3C9D6','#8A93A6','#5E6678'],
    5:['#FFB020','#FF7A45','#19D9A0'],6:['#A8FFE0','#19D9A0','#0B8F69'],7:['#9BE3FF','#3FB8FF','#1D6FE0']};
  const palArr=new Float32Array(72);
  ['#FFB020','#FF4D6D','#FF4D6D','#19D9A0','#0FA37A','#D9CCFF'].forEach((h,i)=>palArr.set(hex(h),i*3));
  Object.keys(PALS).forEach(k=>PALS[k].forEach((h,i)=>palArr.set(hex(h),(k*3+i)*3)));
  const ID={work:0,ph:2,mc:3,SA:3,unpaid:4,sofar:5,MA:6,OA:7,al:7};
  gl.uniform3fv(U.uPal,palArr);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const A=new Float32Array(MAXI*4), B=new Float32Array(MAXI*4);
  return {
    ID,
    // draw into a widget's 2D canvas. items: [{level,nh,paidTo,amp,pal,bubbles,live,stripes}]
    draw(target,{mode='v',items,slot,T:tube=8,len=0,pad=4,t=performance.now()/1000}){
      const dpr=Math.min(devicePixelRatio||1,2), W=target.clientWidth, H=target.clientHeight; if(!W||!H) return null;
      const pw=Math.round(W*dpr), ph=Math.round(H*dpr);
      if(cv.width<pw||cv.height<ph){ cv.width=Math.max(cv.width,pw); cv.height=Math.max(cv.height,ph); }
      if(target.width!==pw||target.height!==ph){ target.width=pw; target.height=ph; }
      gl.viewport(0,0,pw,ph); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
      A.fill(0); B.fill(0);
      items.slice(0,MAXI).forEach((it,i)=>{ A.set([it.level||0,it.nh??1,it.paidTo??1,it.amp??1],i*4); B.set([it.pal||0,it.bubbles?1:0,it.live?1:0,it.stripes?1:0],i*4); });
      gl.uniform2f(U.uRes,pw,ph); gl.uniform1f(U.uT,RM?0:t); gl.uniform1f(U.uDpr,dpr); gl.uniform1i(U.uMode,mode==='h'?1:mode==='ring'?2:0); gl.uniform1i(U.uN,items.length);
      gl.uniform4fv(U.uA,A); gl.uniform4fv(U.uB,B); gl.uniform4f(U.uGeo,slot||W,tube,len||H-pad*2,0); gl.uniform1f(U.uPad,pad);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      const c=target.getContext('2d'); c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,pw,ph);
      c.drawImage(cv,0,cv.height-ph,pw,ph,0,0,pw,ph);
      c.setTransform(dpr,0,0,dpr,0,0);
      return c;
    }
  };
})();

/* ================= month page ================= */
let pOff=0, chartAnim={k:[]}, chartRAF=null, chartData=null;
function monthData(off){
  const p=periodOf(Date.now(),off), now=Date.now(), st=S();
  const inP=r=>r.in>=p.start&&r.in<p.end;
  const items=state.history.filter(r=>inP(r)&&(typeOf(r)!=='work'||r.out)).sort((a,b)=>a.in-b.in);
  const act=state.active&&inP(state.active)?state.active:null;
  const rows=items.map(r=>({in:r.in,type:typeOf(r),rec:r,ms:typeOf(r)==='work'?r.out-r.in:0,shift:r.shift||SHIFT(),otMs:r.otMs||0,ot:r.ot||0,late:r.late||0,base:r.base||0,rate:r.rate}));
  if(act){ const ms=now-act.in, pay=payFor(ms,rates(),act.in); rows.push({in:act.in,type:'work',ms,shift:SHIFT(),otMs:pay?pay.otMs:0,ot:pay?pay.ot:0,late:pay?pay.late:0,base:pay?pay.base:0,rate:rates(),live:true}); }
  const rate=[...rows].reverse().find(r=>r.rate)?.rate || rates();
  virtualPH(p.start,p.end).forEach(v=>rows.push({in:v.in,type:'ph',rec:v,ms:0,shift:SHIFT(),otMs:0,ot:0,late:0,base:rate?dailyBase(rate,v.in)*rate.keep:0}));
  rows.sort((a,b)=>a.in-b.in);
  const work=rows.filter(r=>r.type==='work');
  const ot=rows.reduce((a,r)=>a+r.ot,0), otMs=rows.reduce((a,r)=>a+r.otMs,0), late=rows.reduce((a,r)=>a+r.late,0);
  const totalMs=work.reduce((a,r)=>a+r.ms,0);
  const paidOff=rows.filter(r=>r.rec&&isPaidOff(r.rec)).length, unpaid=rows.filter(r=>r.rec&&isUnpaid(r.rec)).length;
  const out={p,rows,rate,ot,otMs,late,paidOff,unpaid,days:work.length,avg:work.length?totalMs/work.length:0,totalMs,cpf:rate?rate.cpf:st.cpf};
  if(!rate) return out;
  // earned so far: each paid day (worked or paid leave) that has already happened, plus OT, minus lateness
  out.earned=rows.filter(r=>r.in<=now&&(r.type==='work'||(r.rec&&isPaidOff(r.rec)))).reduce((a,r)=>a+r.base,0)+ot-late;
  if(rate.pay==='monthly'){
    // expected payslip: salary pro-rated by working days employed, minus unpaid days and lateness, plus OT
    const wd=Math.max(1,workingDays(p.start,p.end,rate.days||5));
    const sd=st.startDate?new Date(st.startDate+'T00:00:00').getTime():null;
    const emp=sd&&sd>p.start?(sd>=p.end?0:workingDays(sd,p.end,rate.days||5)):wd;
    const daily=rate.amt/wd*rate.keep;
    out.kind='monthly'; out.wd=wd; out.emp=emp; out.salary=daily*emp; out.unpaidAmt=daily*unpaid;
    const net0=Math.max(0,out.salary-out.unpaidAmt-late+ot);
    out.shg=shgFor(st.shg,net0/(rate.keep||1)); out.expected=Math.max(0,net0-out.shg);
  } else out.kind='hourly';
  return out;
}
function stat(label,val,wide,sub){ return `<div class="card stat${wide?' wide':''}"><span>${label}</span><b>${val}</b>${sub?`<small>${sub}</small>`:''}</div>`; }
const bkLv={v:.12};
function renderBankCard(animate){
  const card=$('bankCard'); if(!bankOn()){ card.hidden=true; return; }
  const p=periodOf(Date.now(),pOff), b=bankOf(p), bal=b.bal;
  card.hidden=false; card.classList.toggle('bkNeg',bal<0);
  const mon=new Date(p.start+15*DAY).toLocaleDateString(undefined,{month:'short'}), endD=new Date(p.end-DAY);
  $('bkLbl').textContent=bal<0?'You owe':'Time bank';
  $('bkSub').textContent=pOff===0?`${mon} · resets ${new Date(p.end).toLocaleDateString(undefined,{day:'numeric',month:'short'})}`:`${mon} · ${p.end<=Date.now()?'ended':'so far'}`;
  let warn='';
  if(pOff===0){ const daysLeft=Math.ceil((p.end-Date.now())/DAY);
    if(bal>0&&daysLeft<=5) warn=`${bankFmt(bal)} left. Use it by ${endD.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})}, it resets after that.`;
    else if(bal<0) warn=`You're ${dur(-bal)} short this period. Stay a little later on your next days to clear it.`; }
  $('bkWarn').hidden=!warn; $('bkWarn').textContent=warn;
  const amt=v=>bankFmt(Math.round(v/60000)*60000);
  const lv=bal>=0?.12+Math.min(1,bal/7.2e6)*.66:.12+Math.min(1,-bal/3.6e6)*.5;
  const paint=()=>card.style.setProperty('--lv',(bkLv.v*100).toFixed(1)+'%');
  G&&G.killTweensOf(bkLv);
  if(animate&&ANIM){ const o={v:0}; G.to(o,{v:bal,duration:1.2,delay:.2,ease:'power3.out',onUpdate:()=>$('bkAmt').textContent=amt(o.v)}); G.fromTo(bkLv,{v:.04},{v:lv,duration:1.6,delay:.2,ease:'elastic.out(1,.6)',onUpdate:paint}); }
  else { $('bkAmt').textContent=amt(bal); bkLv.v=lv; paint(); }
}
$('bkCap').onclick=()=>{
  const p=periodOf(Date.now(),pOff), b=bankOf(p);
  $('bankTitle').textContent=`Time bank · ${rangeTxt(p)}`;
  $('bankIntro').textContent=`Each day against your normal ${dur(SHIFT())}. Unpaid extra time adds, short days take away. Days with paid overtime add nothing, and leave, MC and holidays don't count. Balance: ${bankFmt(b.bal)}.`;
  $('bkList').innerHTML=b.rows.length?b.rows.slice().reverse().map(({r,d,ot})=>`<div class="bkR"><span><b>${dayName(r.in)}</b><small>${fmt(r.in)} – ${fmt(r.out)}${r.banked?' · covered, not docked':''}${ot?' · paid OT day, not banked':''}</small></span><em class="${d>0?'p':d<0?'n':''}">${bankFmt(d)}</em></div>`).join(''):'<p class="note" style="text-align:center;margin:8px 0">No finished workdays in this period yet.</p>';
  const hist=[]; for(let k=1;k<=12;k++){ const q=periodOf(p.start,-k), qb=bankOf(q); if(!qb.rows.length) continue; hist.push(`<div class="bkR"><span><b>${new Date(q.start+15*DAY).toLocaleDateString(undefined,{month:'long',year:'numeric'})}</b><small>${qb.rows.length} workday${qb.rows.length>1?'s':''}</small></span><em class="${qb.bal>0?'p':qb.bal<0?'n':''}">ended ${bankFmt(qb.bal)}</em></div>`); if(hist.length>=6) break; }
  $('bkHist').innerHTML=hist.join(''); $('bkHist').hidden=$('bkHistT').hidden=!hist.length;
  Sound.pop&&Sound.pop(); haptic(); openSheet('bankSheet');
};
$('bankDone').onclick=()=>closeSheet();
function renderMonth(animate){
  try{ renderBankCard(animate); }catch(e){}
  const m=monthData(pOff); chartData=m;
  $('pRange').textContent=rangeTxt(m.p)+(pOff===0?' (now)':'');
  $('nextP').disabled=pOff>=0;
  const hasPay=!!m.rate, monthly=m.kind==='monthly';
  const tail=m.cpf?' after CPF':'';
  $('heroLbl').textContent=hasPay?(monthly?`Expected payslip${tail}`:`Earned so far${tail}`):'Time at work';
  const slip=hasPay?slipOf(m.p):null;
  if(slip) $('heroLbl').textContent=slip.net!=null?'Paid into your bank':`Your payslip${m.cpf?' after CPF':''}`;
  const target=hasPay?(slip?takeHome(m):(monthly?m.expected:m.earned)):m.totalMs;
  $('slipBtn').hidden=!hasPay; $('slipBtn').textContent=slip?'🧾 Payslip entered · Edit':'🧾 Enter payslip';
  const show=v=>hasPay?money(v):dur(v);
  if(animate&&ANIM){ const o={v:0}; G.to(o,{v:target,duration:1.4,ease:'power3.out',onUpdate:()=>$('heroAmt').textContent=show(o.v)}); }
  else $('heroAmt').textContent=show(target);
  // earned-so-far progress bar under the payslip figure
  $('soFar').hidden=!(hasPay&&monthly);
  if(hasPay&&monthly){
    const f=m.expected>0?Math.min(1,Math.max(0,m.earned/m.expected)):0;
    $('soFarTxt').textContent=`Earned so far ${money(Math.max(0,m.earned))}`;
    G&&G.killTweensOf(soLevel);
    if(animate&&ANIM) G.fromTo(soLevel,{v:0},{v:f,duration:1.4,delay:.3,ease:'elastic.out(1,.7)'}); else soLevel.v=f;
  }
  let note='';
  if(!hasPay) note='Turn on Pay in settings to see estimated pay.';
  else if(monthly){
    const bits=[];
    if(m.emp<m.wd) bits.push(m.emp===0?"You hadn't started yet in this period.":`Pro-rated: ${m.emp} of ${m.wd} working days since you started.`);
    if(m.unpaid) bits.push(`${m.unpaid} unpaid day${m.unpaid>1?'s':''} taken off.`);
    if(m.shg) bits.push(`${S().shg} ${money(m.shg)} taken off.`);
    note=bits.join(' ')||`Full salary${tail} plus overtime${pOff===0?' so far':''}.`;
  } else note=`Your paid days plus overtime${pOff===0?' so far':''}.`;
  if(slip){ const est=monthly?m.expected:m.earned, diff=takeHome(m)-est; note=`Estimate was ${money(est)} (${diff>=0?'+':'−'}${money(Math.abs(diff))}).`; }
  $('heroNote').textContent=note;
  let st='';
  const sl=hasPay?slipOf(m.p):null;
  if(sl){ // payslip entered: show its figures, with the estimate alongside
    const ee=cpfForM(m,sl), est=estGross(m)||0, keep=m.rate.keep||1;
    st+=stat('Gross pay · payslip',money(sl.gross),false,`estimate ${money(est)}`)+stat('Your CPF · payslip',money(ee),false,`estimate ${money(est*(1-keep))}`)
      +((sl.shg||sl.other)?stat('Other deductions · payslip',money((sl.shg||0)+(sl.other||0)),true,[sl.shg?`${sl.fund||'fund'} ${money(sl.shg)}`:'',sl.other?`other ${money(sl.other)}`:''].filter(Boolean).join(', ')):'')
      +stat(sl.net!=null?'In your bank':'Take-home · payslip',money(takeHome(m)),true,`estimate ${money(takeHomeEst(m)||0)}`); }
  else if(hasPay&&monthly) st+=stat(m.emp<m.wd?'Salary (pro-rated)':'Salary',money(m.salary))+stat('Overtime pay',money(m.ot))
    +stat('Deductions',(m.unpaidAmt+m.late)>0?'−'+money(m.unpaidAmt+m.late):'$0.00');
  else if(hasPay) st+=stat('Overtime pay',money(m.ot))+stat('Lateness',m.late>0?'−'+money(m.late):'$0.00');
  st+=stat('Overtime hours',m.otMs?dur(m.otMs):'0h')+stat('Days worked',String(m.days))+stat('Paid days off',String(m.paidOff));
  if(m.unpaid) st+=stat('Unpaid days',String(m.unpaid));
  st+=stat('Average day',m.days?dur(m.avg):'—',true);
  $('mStats').innerHTML=st; renderSlips();
  const types=new Set(m.rows.map(r=>r.rec?typeOf(r.rec)+(typeOf(r.rec)==='mc'?(r.rec.paid?'p':'u'):''):'work'));
  let lg=`<span><i style="background:linear-gradient(135deg,#FFB020,#FF4D6D)"></i>Normal hours</span><span><i style="background:linear-gradient(135deg,#19D9A0,#0FA37A)"></i>Paid overtime</span><span><i style="background:#D9CCFF"></i>Extra, not paid</span>`;
  if(types.has('al')) lg+=`<span><i style="background:${TYPE_COL.al};border-radius:3px"></i>Annual leave</span>`;
  if(types.has('ph')) lg+=`<span><i style="background:${TYPE_COL.ph};border-radius:3px"></i>Holiday</span>`;
  if(types.has('mcp')||types.has('mcu')) lg+=`<span><i style="background:${TYPE_COL.mc};border-radius:3px"></i>MC</span>`;
  if(types.has('unpaid')||types.has('mcu')) lg+=`<span><i style="background:${TYPE_COL.unpaid};border-radius:3px"></i>Unpaid</span>`;
  $('legend').innerHTML=lg;
  // bars rise one after another with a jelly bounce
  chartAnim={k:m.rows.map(()=>animate&&ANIM?0:1)};
  if(animate&&ANIM) chartAnim.k.forEach((_,i)=>G.to(chartAnim.k,{[i]:1,duration:.9,delay:.25+i*.04,ease:'elastic.out(1,.5)'}));
  if(animate&&ANIM) G.from(['#goRow','#mHero','#mChart','#mStats .stat','#slipList'],{y:26,opacity:0,stagger:.05,duration:.5,ease:'power4.out',clearProps:'transform,opacity'});
  startChart();
}
$('prevP').onclick=()=>{ pOff--; renderMonth(true); };
$('nextP').onclick=()=>{ if(pOff<0){ pOff++; renderMonth(true); } };

const chartCv=$('chart'), cctx=chartCv.getContext('2d');
function drawChartLiquid(t){
  const m=chartData; if(!m) return;
  const W=chartCv.clientWidth, H=chartCv.clientHeight, n=m.rows.length;
  const muted=getComputedStyle(document.documentElement).getPropertyValue('--muted').trim()||'#5E5585';
  const labelH=22, ch=H-labelH-6;
  if(!n){ const c=chartCv.getContext('2d'), d=Math.min(devicePixelRatio||1,2); chartCv.width=W*d; chartCv.height=H*d; c.setTransform(d,0,0,d,0,0); c.fillStyle=muted; c.font='600 15px "Bricolage Grotesque",system-ui,sans-serif'; c.textAlign='center'; c.fillText('No days in this pay period yet',W/2,H/2); return; }
  const maxMs=Math.max(...m.rows.map(r=>r.ms),...m.rows.map(r=>r.shift))*1.08;
  const sw=W/n, TB=Math.max(3,Math.min(5.5,sw*.13)), len=ch;
  const items=m.rows.map((r,i)=>{ const k=chartAnim.k[i]??1;
    if(r.type!=='work'){ const unp=r.rec&&isUnpaid(r.rec); return {level:Math.max(.06,r.shift*.32/maxMs*k),pal:Liquid.ID[unp?'unpaid':r.type]??4,amp:.5,stripes:unp}; }
    const tiny=r.ms-r.shift<5*60000&&!r.otMs; // a few minutes over isn't worth a colour change
    return {level:Math.max(.02,r.ms/maxMs*k),nh:tiny?1:Math.min(1,Math.min(r.ms,r.shift)/Math.max(r.ms,1)),paidTo:(tiny||r.ms-(Math.min(r.ms,r.shift)+r.otMs)<5*60000)?1:Math.min(1,(Math.min(r.ms,r.shift)+r.otMs)/Math.max(r.ms,1)),amp:.55,pal:0,bubbles:TB>=7,live:r.live}; });
  const c=Liquid.draw(chartCv,{mode:'v',items,slot:sw,T:TB,len,pad:labelH,t}); if(!c) return;
  // day-length guide and dates (same path maths as the shader)
  const sh=(m.rows.find(r=>r.type==='work')||m.rows[0]).shift, y0=labelH+TB*1.7, y1=labelH+len-TB*2, gy=H-(y0+sh/maxMs*(y1-y0));
  c.save(); c.setLineDash([4,5]); c.strokeStyle=muted; c.globalAlpha=.5; c.lineWidth=1.5; c.beginPath(); c.moveTo(4,gy); c.lineTo(W-4,gy); c.stroke(); c.restore();
  c.fillStyle=muted; c.font='600 11px "Bricolage Grotesque",system-ui,sans-serif'; c.textAlign='center';
  m.rows.forEach((r,i)=>{ if(n<=16||i%Math.ceil(n/12)===0||i===n-1) c.fillText(String(new Date(r.in).getDate()),sw*(i+.5),H-6); });
}
// earned-so-far bar: a horizontal glass tube of liquid
let soLevel={v:0};
function drawSoFar(t){ const cv=$('soCv'); if(!cv||$('soFar').hidden) return;
  if(Liquid){ const W=cv.clientWidth, H=cv.clientHeight; Liquid.draw(cv,{mode:'h',items:[{level:soLevel.v,pal:Liquid.ID.sofar,amp:1}],slot:W,T:5.5,pad:3,t}); } }
function startChart(){ if(chartRAF) return; const step=()=>{ if(page!=='month'||document.hidden){ chartRAF=null; return; } const t=performance.now()/1000; drawChart(t); drawSoFar(t); chartRAF=requestAnimationFrame(step); }; chartRAF=requestAnimationFrame(step); }
function capsule(c,x,y,w,h){ const r=Math.min(w/2,h/2); c.beginPath(); c.moveTo(x,y+h-r); c.lineTo(x,y+r); c.arc(x+r,y+r,r,Math.PI,0); c.lineTo(x+w,y+h-r); c.arc(x+r,y+h-r,r,0,Math.PI); c.closePath(); }
function drawChart(t){
  if(Liquid) return drawChartLiquid(t);
  const m=chartData; if(!m) return;
  const dpr=Math.min(devicePixelRatio||1,2), W=chartCv.clientWidth, H=chartCv.clientHeight;
  if(chartCv.width!==Math.round(W*dpr)||chartCv.height!==Math.round(H*dpr)){ chartCv.width=Math.round(W*dpr); chartCv.height=Math.round(H*dpr); }
  cctx.setTransform(dpr,0,0,dpr,0,0); cctx.clearRect(0,0,W,H);
  const muted=getComputedStyle(document.documentElement).getPropertyValue('--muted').trim()||'#5E5585';
  const labelH=22, top=26, base=H-labelH, n=m.rows.length;
  if(!n){ cctx.fillStyle=muted; cctx.font='600 15px "Bricolage Grotesque",system-ui,sans-serif'; cctx.textAlign='center'; cctx.fillText('No days in this pay period yet',W/2,H/2); return; }
  const maxMs=Math.max(...m.rows.map(r=>r.ms),...m.rows.map(r=>r.shift))*1.05;
  const offH=r=>r.shift*.32;
  const scale=(base-top)/maxMs; // headroom above keeps overshoot and wobble inside the card
  const gap=Math.max(3,Math.min(10,W/n*.28)), bw=Math.min(26,(W-gap*(n+1))/n), total=n*bw+(n-1)*gap, x0=(W-total)/2;
  // day-length guide
  const gy=base-(m.rows.find(r=>r.type==='work')||m.rows[0]).shift*scale;
  cctx.save(); cctx.setLineDash([4,5]); cctx.strokeStyle=muted; cctx.globalAlpha=.45; cctx.lineWidth=1.5; cctx.beginPath(); cctx.moveTo(8,gy); cctx.lineTo(W-8,gy); cctx.stroke(); cctx.restore();
  m.rows.forEach((r,i)=>{
    const k=chartAnim.k[i]??1, wob=(RM?0:Math.sin(t*2.2+i*.8)*1.6)*Math.min(1,k);
    const x=x0+i*(bw+gap);
    if(r.type!=='work'){
      // days off: a short glossy capsule in that day type's colour
      const h=Math.max(bw,offH(r)*scale*k+wob*.6), y=base-h, col=TYPE_COL[r.type]||'#B8A9FF', unp=r.rec&&isUnpaid(r.rec);
      const gr=cctx.createLinearGradient(0,base,0,y); gr.addColorStop(0,col); gr.addColorStop(1,'#FFFFFF');
      cctx.save(); capsule(cctx,x,y,bw,h); cctx.globalAlpha=unp?.55:1; cctx.fillStyle=gr; cctx.shadowColor='rgba(60,20,120,.15)'; cctx.shadowBlur=6; cctx.shadowOffsetY=2; cctx.fill(); cctx.restore();
      cctx.save(); capsule(cctx,x,y,bw,h); cctx.clip();
      const sh=cctx.createLinearGradient(x,0,x+bw,0); sh.addColorStop(0,'rgba(40,10,80,.22)'); sh.addColorStop(.3,'rgba(255,255,255,.3)'); sh.addColorStop(1,'rgba(40,10,80,.25)');
      cctx.fillStyle=sh; cctx.fillRect(x,y,bw,h);
      if(unp){ cctx.strokeStyle='rgba(255,255,255,.7)'; cctx.lineWidth=1.5; for(let yy=y-bw;yy<base+bw;yy+=6){ cctx.beginPath(); cctx.moveTo(x,yy+bw); cctx.lineTo(x+bw,yy); cctx.stroke(); } }
      cctx.restore();
      if(n<=16||i%Math.ceil(n/12)===0||i===n-1){ cctx.fillStyle=muted; cctx.font='600 11px "Bricolage Grotesque",system-ui,sans-serif'; cctx.textAlign='center'; cctx.fillText(String(new Date(r.in).getDate()),x+bw/2,H-6); }
      return;
    }
    const h=Math.max(bw,r.ms*scale*k+wob), y=base-h;
    // one continuous vertical gradient per bar, so colours blend instead of meeting at a seam
    const nh=Math.min(r.ms,r.shift)/r.ms, paidTo=Math.min(1,(r.shift+r.otMs)/r.ms);
    const gr=cctx.createLinearGradient(0,base,0,y);
    gr.addColorStop(0,'#FFB020'); gr.addColorStop(Math.max(0,nh-.06),'#FF4D6D');
    if(r.ms>r.shift){
      if(r.otMs>0){ gr.addColorStop(Math.min(1,nh+.04),'#19D9A0'); gr.addColorStop(Math.max(nh+.05,Math.min(1,paidTo-.03)),'#3FB8FF'); }
      if(paidTo<1){ gr.addColorStop(Math.min(.999,paidTo+.03),'#B8A9FF'); gr.addColorStop(1,'#D9CCFF'); }
      else gr.addColorStop(1,'#3FB8FF');
    } else gr.addColorStop(1,'#FF4D6D');
    cctx.save(); capsule(cctx,x,y,bw,h); cctx.fillStyle=gr; cctx.shadowColor='rgba(60,20,120,.18)'; cctx.shadowBlur=8; cctx.shadowOffsetY=3; cctx.fill(); cctx.restore();
    // glossy shading kept inside the same shape
    cctx.save(); capsule(cctx,x,y,bw,h); cctx.clip();
    const sh=cctx.createLinearGradient(x,0,x+bw,0);
    sh.addColorStop(0,'rgba(40,10,80,.28)'); sh.addColorStop(.28,'rgba(255,255,255,.28)'); sh.addColorStop(.42,'rgba(255,255,255,.05)'); sh.addColorStop(.8,'rgba(40,10,80,.08)'); sh.addColorStop(1,'rgba(40,10,80,.32)');
    cctx.fillStyle=sh; cctx.fillRect(x,y,bw,h);
    cctx.fillStyle='rgba(255,255,255,.65)'; cctx.beginPath(); cctx.ellipse(x+bw*.36,y+bw*.42,bw*.13,Math.min(bw*.28,h*.2),0,0,Math.PI*2); cctx.fill();
    if(r.live){ cctx.fillStyle=`rgba(255,255,255,${.18+.12*Math.sin(t*3)})`; cctx.fillRect(x,y,bw,h); }
    cctx.restore();
    if(n<=16||i%Math.ceil(n/12)===0||i===n-1){ cctx.fillStyle=muted; cctx.font='600 11px "Bricolage Grotesque",system-ui,sans-serif'; cctx.textAlign='center'; cctx.fillText(String(new Date(r.in).getDate()),x+bw/2,H-6); }
  });
}
addEventListener('resize',()=>{ if(page==='month') drawChart(performance.now()/1000); });

/* ================= CPF page ================= */
let cOff=0, jarLv={OA:0,SA:0,MA:0}, jarRAF=null;
if(!state.payslips) state.payslips={};
const slipOf=p=>state.payslips[p.start]||null;
// estimated gross pay (before CPF) for a period
function estGross(m){ if(!m.rate) return null; const keep=m.rate.keep||1; return Math.max(0,(m.kind==='monthly'?m.expected+(m.shg||0):m.earned)/keep); }
function cpfFor(off){
  const m=monthData(off); if(!m.rate) return null;
  const slip=slipOf(m.p), est=estGross(m);
  const gross=slip?slip.gross:est, wage=Math.min(CPF_CEIL,gross), age=+S().age||0, [ee,er]=CPF_RATES[age], al=CPF_ALLOC[age];
  let mine=wage*ee/100, boss=wage*er/100;
  if(slip&&slip.ee!=null) mine=slip.ee; if(slip&&slip.er!=null) boss=slip.er;
  const total=mine+boss;
  const MA=total*al[2], SA=total*al[1], OA=total-MA-SA;
  return {m,gross,wage,ee,er,total,mine,boss,OA,SA,MA,capped:gross>CPF_CEIL,age,slip,est};
}
function renderCpf(animate){
  const c=cpfFor(cOff), p=periodOf(Date.now(),cOff);
  $('cLbl').textContent='Pay period'; $('cRange').textContent=rangeTxt(p)+(cOff===0?' (now)':''); $('cNext').disabled=cOff>=0;
  if(!c){ $('cAll').hidden=true; $('cAmt').textContent='$0.00'; $('cNote').textContent=S().pay==='none'?'Turn on Pay in Settings to see your CPF.':'Enter your salary in Settings to see your CPF.'; $('cSplit').innerHTML=''; cpfRing&&cpfRing.set({OA:0,SA:0,MA:0},false); $('rTot').textContent='$0'; ['OA','SA','MA'].forEach(k=>$('v'+k).textContent='$0'); startJars(); return; }
  $('cAll').hidden=false;
  const show=v=>$('cAmt').textContent=money(v);
  if(animate&&ANIM){ const o={v:0}; G.to(o,{v:c.total,duration:1.4,ease:'power3.out',onUpdate:()=>show(o.v)}); } else show(c.total);
  $('cNote').textContent=c.m.kind==='monthly'&&c.m.emp===0&&!c.slip?"You hadn't started yet in this pay period."
    :c.gross<=0?'No pay recorded for this pay period.'
    :c.slip?`From your payslip: ${money(c.wage)} in wages${c.capped?' (capped at $8,000)':''}.`
    :`${c.ee+c.er}% of about ${money(c.wage)} in wages${c.capped?' (capped at the $8,000 ceiling)':''}${c.m.kind==='monthly'&&c.m.emp<c.m.wd?', pro-rated':''}.`;
  $('cSplit').innerHTML=stat(`You (${c.ee}%)`,money(c.mine))+stat(`Employer (${c.er}%)`,money(c.boss));
  $('nSA').textContent=c.age>=4?'Retirement':'Special';
  ['OA','SA','MA'].forEach(k=>{ $('v'+k).textContent=money(c[k]); $('p'+k).textContent=c.total>0?Math.round(c[k]/c.total*100)+'%':'0%'; });
  $('rTot').textContent=money(c.total);
  cpfRing&&cpfRing.set(c,animate);
  renderCpfAll(animate);
  if(animate&&ANIM) G.from(['#cHero','#cSplit .stat','#cJars','#cAll','#cFoot'],{y:24,opacity:0,stagger:.06,duration:.5,ease:'power4.out',clearProps:'transform,opacity'});
  startJars();
}
// everything that has gone into your CPF from your first pay period up to this one
function cpfAll(){
  const t={total:0,mine:0,boss:0,OA:0,SA:0,MA:0,n:0,yr:0,est:false}, yr=new Date().getFullYear(), sd=startTs();
  for(let off=0;off>-240;off--){ const pp=periodOf(Date.now(),off);
    if(sd&&pp.end<=sd) break; if(!sd&&off<0&&!state.history.some(r=>r.in>=pp.start&&r.in<pp.end)&&!slipOf(pp)) break;
    const x=cpfFor(off); if(!x||!(x.total>0)) continue;
    if(pp.end>Date.now()){ t.coming=(t.coming||0)+x.total; continue; }   // this pay period isn't in yet
    ['total','mine','boss','OA','SA','MA'].forEach(k=>t[k]+=x[k]); t.n++;
    if(new Date(pp.start).getFullYear()===yr) t.yr+=x.total;
    if(!x.slip) t.est=true; }
  return t;
}
const allLv={OA:0,SA:0,MA:0}; let allRAF=null;
function allLoop(){ if(page!=='cpf'||document.hidden||!Liquid){ allRAF=null; return; } const t=performance.now()/1000;
  ['OA','SA','MA'].forEach(k=>{ const cv=$('allCv'+k); Liquid.draw(cv,{mode:'h',items:[{level:allLv[k],pal:Liquid.ID[k],bubbles:true}],T:7,pad:3,t}); });
  allRAF=RM?null:requestAnimationFrame(allLoop); }
function renderCpfAll(animate){
  const t=cpfAll(), yr=new Date().getFullYear();
  const show=v=>$('allAmt').textContent=money(v);
  if(animate&&ANIM){ const o={v:0}; G.to(o,{v:t.total,duration:1.6,delay:.2,ease:'power3.out',onUpdate:()=>show(o.v)}); } else show(t.total);
  $('allSub').textContent=(t.n?`${t.n} finished pay period${t.n===1?'':'s'}${t.est?', estimated where there’s no payslip':', from your payslips'}`:'Nothing in yet: your first pay period is still going')+(t.coming?`. Plus about ${money(t.coming)} coming for this pay period.`:'.');
  $('allMine').textContent=money(t.mine); $('allBoss').textContent=money(t.boss);
  ['OA','SA','MA'].forEach(k=>$('all'+k).textContent=money(t[k]));
  $('allNSA').textContent=(+S().age||0)>=4?'Retirement':'Special';
  $('allYrLbl').textContent=`In ${yr} so far`; $('allYr').textContent=money(t.yr);
  allRing&&allRing.set(t,animate); startJars();
}
$('cPrev').onclick=()=>{ cOff--; renderCpf(true); }; $('cNext').onclick=()=>{ if(cOff<0){ cOff++; renderCpf(true); } };
// three flat glass jars filled with the same glossy liquid as the ring
// the CPF rings: one segment per account, sized by its real share of the total
function makeRing(cv,T){
  if(!Liquid) return null;
  const keys=['OA','SA','MA'], seg={}, prog={p:0}; keys.forEach(k=>seg[k]={s:0,l:0,amp:1}); let raf=null;
  const frame=t=>Liquid.draw(cv,{mode:'ring',items:keys.map(k=>({level:seg[k].s,nh:seg[k].l,amp:seg[k].amp,pal:Liquid.ID[k]})),T:T||Math.max(6,cv.clientWidth*.045),t});
  function loop(){ if(page!=='cpf'||document.hidden){ raf=null; return; } frame(performance.now()/1000); raf=requestAnimationFrame(loop); }
  cv.addEventListener('pointerdown',()=>{ keys.forEach((k,i)=>{ G&&G.killTweensOf(seg[k],'amp'); if(ANIM) G.fromTo(seg[k],{amp:3.2},{amp:1,duration:1.8,delay:i*.08,ease:'power2.out'}); }); Sound.bubble(); haptic(); });
  return {
    set(v,animate){ const tot=keys.reduce((a,k)=>a+(v[k]||0),0); let at=0; const sh={};
      keys.forEach(k=>{ sh[k]=tot>0?(v[k]||0)/tot:0; seg[k].s=at; at+=sh[k]; });
      const sweep=p=>keys.forEach(k=>{ seg[k].l=Math.max(0,Math.min(sh[k],p-seg[k].s)); });
      G&&G.killTweensOf(prog); keys.forEach(k=>G&&G.killTweensOf(seg[k]));
      if(animate&&ANIM&&tot>0){ prog.p=0; G.to(prog,{p:1,duration:1.8,delay:.25,ease:'power2.inOut',onUpdate:()=>sweep(prog.p)}); keys.forEach(k=>G.fromTo(seg[k],{amp:2.2},{amp:1,duration:2.4,delay:.25})); }
      else sweep(tot>0?1:0); },
    start(){ if(!raf) raf=requestAnimationFrame(loop); if(RM) frame(0); }
  };
}
const cpfRing=makeRing($('jarCv')), allRing=makeRing($('allCv'),6);
const jars3d=null;
function startJars(){ cpfRing&&cpfRing.start(); allRing&&allRing.start(); }

/* ================= Year page ================= */
let yOff=0, yearAnimStart=0, yearRAF=null, yMap={}, yYear=0, tipTimer=null, yHi=null, yCls=new Set();
function kickYear(){ cancelAnimationFrame(yearRAF); const step=()=>{ const done=drawYear(yYear,yMap); if((!done||yHi)&&page==='year') yearRAF=requestAnimationFrame(step); }; step(); }
$('yearCv').addEventListener('pointerdown',e=>{
  const cv=$('yearCv'), r=cv.getBoundingClientRect(), x=e.clientX-r.left, yy=e.clientY-r.top, W=r.width, H=r.height, lw=30, colW=(W-lw-4)/31, rowH=(H-6)/12;
  const m=Math.floor((yy-3)/rowH), d=Math.floor((x-lw)/colW)+1; if(m<0||m>11||d<1||d>new Date(yYear,m+1,0).getDate()) return;
  const ts=new Date(yYear,m,d,12).getTime(), rec=yMap[isoDate(ts)], name=PH[isoDate(ts)];
  let what;
  if(rec){ const t=typeOf(rec);
    if(t==='work') what=rec.out?`worked ${dur(rec.out-rec.in)}${rec.otMs?` · ${dur(rec.otMs)} OT`:''}`:'clocked in, no clock-out';
    else if(t==='ph') what=rec.name||name||'Public holiday';
    else what=typeLabel(rec); }
  else what=name?`${name} (weekend)`:ts>Date.now()?'Upcoming':isWorkday(ts)?'Nothing recorded':'Weekend';
  what=what.charAt(0).toUpperCase()+what.slice(1);
  // classes that night, one line per module with its times grouped: "Class TEE3506 · 6:00 pm, 8:30 pm"
  let cls=[]; { const cl=typeof clsOn==='function'?clsOn(ts):[], g={}; cl.forEach(c=>{ const n=c.name.split(' ')[0]; (g[n]=g[n]||[]).push(fmtHM(c.start)); }); cls=Object.keys(g).map(n=>`Class ${n} · ${g[n].join(', ')}`); }
  const tip=$('yTip'), cr=$('yCard').getBoundingClientRect();
  tip.innerHTML=`<b>${new Date(ts).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})}</b>${[what].concat(cls).map(l=>`<span>${esc(l)}</span>`).join('')}`;
  tip.hidden=false; if(G) G.set(tip,{clearProps:'transform'});
  // placed in plain pixels and kept 12px inside the screen; the pointer stays on the tapped dot
  const dotX=r.left-cr.left+lw+colW*(d-.5), below=m<2, tw=tip.offsetWidth, th=tip.offsetHeight;
  const minL=12-cr.left, maxL=innerWidth-12-cr.left-tw, L=Math.max(minL,Math.min(dotX-tw/2,maxL));
  tip.classList.toggle('below',below);
  tip.style.left=L+'px'; tip.style.top=(below?r.top-cr.top+3+rowH*(m+1)+6:r.top-cr.top+3+rowH*m-4-th)+'px';
  tip.style.setProperty('--ax',(Math.min(Math.max(dotX-L,12),tw-12))+'px');
  if(G){ if(ANIM) G.fromTo(tip,{opacity:0,y:below?-6:6},{opacity:1,y:0,duration:.3,ease:'back.out(2.5)'}); else G.set(tip,{opacity:1,y:0}); }
  yHi={m,d,t0:performance.now()}; kickYear();
  clearTimeout(tipTimer); tipTimer=setTimeout(()=>{ tip.hidden=true; yHi=null; },2600);
});
const Y_COL={work:['#FFB020','#FF5E5E'],ot:['#19D9A0','#0FA37A'],al:['#3FB8FF','#1D8FE8'],ph:['#FFC53D','#E0A100'],mc:['#7B5CFF','#4B2FC9'],unpaid:['#8A93A6','#5E6678']};
const glossDot=c=>`radial-gradient(circle at 35% 30%,#fff 0,${c[0]} 42%,${c[1]} 100%)`;
function yearData(y){
  const map={}, from=new Date(y,0,1).getTime(), to=new Date(y+1,0,1).getTime();
  state.history.forEach(r=>{ if(r.in<from||r.in>=to) return; map[isoDate(r.in)]=r; });
  if(state.active&&state.active.in>=from&&state.active.in<to) map[isoDate(state.active.in)]={in:state.active.in,out:Date.now(),live:true};
  virtualPH(from,to).forEach(v=>{ if(!map[isoDate(v.in)]) map[isoDate(v.in)]=v; });
  return map;
}
function renderYear(animate){
  const y=new Date().getFullYear()+yOff, map=yearData(y);
  $('yLbl').textContent='Year'; $('yRange').textContent=String(y); $('yNext').disabled=yOff>=0;
  const vals=Object.values(map), work=vals.filter(r=>typeOf(r)==='work'&&r.out);
  const hrs=work.reduce((a,r)=>a+(r.out-r.in),0), ot=work.reduce((a,r)=>a+(r.otMs||0),0);
  $('yStats').innerHTML=stat('Days worked',String(work.length))+stat('Hours at work',dur(hrs))+stat('Overtime',ot?dur(ot):'0h')
    +stat('Leave and holidays',String(vals.filter(r=>isPaidOff(r)&&r.in<=Date.now()).length));
  $('yLegend').innerHTML=[['Worked',Y_COL.work],['Overtime',Y_COL.ot],['Annual leave',Y_COL.al],['Holiday',Y_COL.ph],['MC',Y_COL.mc],['Unpaid',Y_COL.unpaid]].map(([n,c])=>`<span><i style="background:${glossDot(c)}"></i>${n}</span>`).join('')
    +`<span><i style="background:var(--muted);opacity:.35"></i>Nothing recorded</span><span><i style="background:var(--muted);opacity:.2;transform:scale(.6)"></i>Weekend</span><span><i style="border:1.5px solid var(--muted);opacity:.5;box-sizing:border-box"></i>Upcoming</span>`;
  // holidays this year, by name
  const hol=Object.keys(PH).filter(k=>k.startsWith(y+'-')).sort();
  $('yHols').innerHTML=hol.length?`<p class="sec">Holidays in ${y}</p><div class="card holList">${hol.map(k=>{ const [yy,mm,dd]=k.split('-').map(Number), ts=new Date(yy,mm-1,dd,12).getTime(), past=ts<Date.now();
      return `<div class="hol${past?' past':''}"><i style="background:${glossDot(Y_COL.ph)}"></i><span>${PH[k]}</span><b>${new Date(ts).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})}</b></div>`; }).join('')}</div>`
    :`<p class="note">Holiday dates for ${y} haven't been announced yet.</p>`;
  yMap=map; yYear=y;
  yearAnimStart=animate&&ANIM?performance.now():-1e9;
  if(animate&&ANIM) G.from(['#yCard','#yStats .stat'],{y:24,opacity:0,stagger:.05,duration:.5,ease:'power4.out',clearProps:'transform,opacity'});
  yCls=new Set(); if(typeof clsOn==='function'){ for(let t=new Date(y,0,1,12).getTime();t<new Date(y+1,0,1).getTime();t+=86400000) if(clsOn(t).length) yCls.add(isoDate(t)); }
  if(yCls.size) $('yLegend').innerHTML+='<span><i style="border:1.5px solid #3FB8FF;box-sizing:border-box;background:radial-gradient(circle,#FFB020 0 32%,transparent 36%)"></i>Class night</span>';
  yMap=map; yYear=y; yHi=null; $('yTip').hidden=true; kickYear();
}
$('yPrev').onclick=()=>{ if(yMode==='month'){ calOff--; renderCal(true); return; } yOff--; renderYear(true); }; $('yNext').onclick=()=>{ if(yMode==='month'){ if(calOff<12){ calOff++; renderCal(true); } return; } if(yOff<0){ yOff++; renderYear(true); } };
function drawYear(y,map){
  const cv=$('yearCv'), c=cv.getContext('2d'), d=Math.min(devicePixelRatio||1,2), W=cv.clientWidth, H=cv.clientHeight;
  if(cv.width!==Math.round(W*d)){ cv.width=Math.round(W*d); cv.height=Math.round(H*d); }
  c.setTransform(d,0,0,d,0,0); c.clearRect(0,0,W,H);
  const muted=getComputedStyle(document.documentElement).getPropertyValue('--muted').trim()||'#5E5585';
  const lw=30, colW=(W-lw-4)/31, rowH=(H-6)/12, rad=Math.max(2.5,Math.min(colW,rowH)*.42), now=Date.now(), el=performance.now()-yearAnimStart;
  let allDone=true;
  for(let m=0;m<12;m++){
    const cy=3+rowH*m+rowH/2;
    c.fillStyle=muted; c.font='700 11px "Bricolage Grotesque",system-ui,sans-serif'; c.textAlign='left'; c.textBaseline='middle';
    c.fillText(new Date(y,m,1).toLocaleDateString(undefined,{month:'short'}),0,cy);
    const days=new Date(y,m+1,0).getDate();
    for(let dd=1;dd<=days;dd++){
      const ts=new Date(y,m,dd,12).getTime(), cx=lw+colW*(dd-.5), r=map[isoDate(ts)];
      // each dot pops in with a small bounce, rippling across the year
      const k=Math.max(0,Math.min(1,(el-(m*31+dd)*5)/420)); if(k<1) allDone=false;
      const pop=k<=0?0:1+2.70158*Math.pow(k-1,3)+1.70158*Math.pow(k-1,2);
      let rr=rad*Math.max(0,pop); if(rr<=.3) continue;
      const cls=yCls.has(isoDate(ts)), rr0=rr; if(cls) rr=rr*.55;
      let col=null, faint=false;
      if(r){ const t=typeOf(r);
        if(t==='work'){ if(r.otMs) col=Y_COL.ot; else { const f=r.out?Math.min(1,(r.out-r.in)/SHIFT()):.5; col=f<.9?['#FFD27A','#FF8A6B']:Y_COL.work; } }
        else if(t==='mc') col=r.paid?Y_COL.mc:Y_COL.unpaid; else col=Y_COL[t]; }
      else if(ts>now) faint='future'; else faint=isWorkday(ts)?'empty':'weekend';
      c.save(); c.translate(cx,cy);
      if(col){
        const g=c.createRadialGradient(-rr*.3,-rr*.35,0,0,0,rr); g.addColorStop(0,'#FFFFFF'); g.addColorStop(.42,col[0]); g.addColorStop(1,col[1]);
        c.fillStyle=g; c.shadowColor='rgba(40,20,90,.25)'; c.shadowBlur=3; c.shadowOffsetY=1; c.beginPath(); c.arc(0,0,rr,0,Math.PI*2); c.fill();
        if(r&&typeOf(r)!=='work'&&isUnpaid(r)){ c.shadowColor='transparent'; c.globalAlpha=.6; c.strokeStyle='#fff'; c.lineWidth=1; c.beginPath(); c.moveTo(-rr*.6,rr*.6); c.lineTo(rr*.6,-rr*.6); c.stroke(); }
      } else { c.globalAlpha=faint==='weekend'?.18:faint==='future'?.35:.28; c.strokeStyle=muted; c.lineWidth=1; c.beginPath(); c.arc(0,0,rr*(faint==='weekend'?.55:.8),0,Math.PI*2); faint==='future'?c.stroke():(c.fillStyle=muted,c.fill()); }
      c.restore();
      if(cls){ c.save(); c.strokeStyle='#3FB8FF'; c.lineWidth=1.4; c.globalAlpha=.95; c.beginPath(); c.arc(cx,cy,rr0*.95,0,Math.PI*2); c.stroke(); c.restore(); }
      if(yHi&&yHi.m===m&&yHi.d===dd){ const ph=((performance.now()-yHi.t0)/700)%1; c.save(); c.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()||'#1B1240';
        c.lineWidth=2; c.globalAlpha=.9; c.beginPath(); c.arc(cx,cy,rad+2.5,0,Math.PI*2); c.stroke(); c.globalAlpha=.5*(1-ph); c.beginPath(); c.arc(cx,cy,rad+2.5+ph*7,0,Math.PI*2); c.stroke(); c.restore(); }
    }
  }
  return allDone;
}

/* ================= Stats page ================= */
let sOff=0;
const tod=ts=>{ const d=new Date(ts); return d.getHours()*60+d.getMinutes(); };
const hm=m=>{ m=Math.round(((m%1440)+1440)%1440); return fmtHM(`${pad(Math.floor(m/60))}:${pad(m%60)}`); };
function statsOf(list){
  const w=list.filter(r=>typeOf(r)==='work'&&r.out);
  if(!w.length) return null;
  const by=(f,cmp)=>w.reduce((a,r)=>cmp(f(r),f(a))?r:a,w[0]);
  const lateAfter=toMin(S().lateAfter||S().to||'09:00');
  const early=by(r=>tod(r.in),(a,b)=>a<b), lateOut=by(r=>tod(r.out)+(new Date(r.out).getDate()!==new Date(r.in).getDate()?1440:0),(a,b)=>a>b);
  const longest=by(r=>r.out-r.in,(a,b)=>a>b), shortest=by(r=>r.out-r.in,(a,b)=>a<b);
  return {w,early,lateOut,longest,shortest,avgIn:w.reduce((a,r)=>a+tod(r.in),0)/w.length,avgOut:w.reduce((a,r)=>a+tod(r.out)+(new Date(r.out).getDate()!==new Date(r.in).getDate()?1440:0),0)/w.length,
    hours:w.reduce((a,r)=>a+r.out-r.in,0),otMs:w.reduce((a,r)=>a+(r.otMs||0),0),ot:w.reduce((a,r)=>a+(r.ot||0),0),onTime:w.filter(r=>tod(r.in)<=lateAfter).length,
    al:list.filter(r=>typeOf(r)==='al').length,mc:list.filter(r=>typeOf(r)==='mc').length};
}
const st2=(l,v,sub)=>`<div class="card stat"><span>${l}</span><b>${v}</b>${sub?`<small>${sub}</small>`:''}</div>`;
function renderStats(animate){
  const p=periodOf(Date.now(),sOff);
  $('sLbl').textContent='Pay period'; $('sRange').textContent=rangeTxt(p)+(sOff===0?' (now)':''); $('sNext').disabled=sOff>=0;
  const x=statsOf(state.history.filter(r=>r.in>=p.start&&r.in<p.end));
  $('sGrid').innerHTML=!x?'<p class="empty" style="grid-column:1/-1;text-align:center">No finished workdays in this pay period yet.</p>':
    st2('Earliest clock-in',fmt(x.early.in),dayName(x.early.in))+st2('Latest clock-out',fmt(x.lateOut.out),dayName(x.lateOut.in))
   +st2('Longest day',dur(x.longest.out-x.longest.in),dayName(x.longest.in))+st2('Shortest day',dur(x.shortest.out-x.shortest.in),dayName(x.shortest.in))
   +st2('Average arrival',hm(x.avgIn))+st2('Average leaving',hm(x.avgOut))
   +st2('Hours at work',dur(x.hours),`${x.w.length} day${x.w.length===1?'':'s'}`)+st2('Overtime',x.otMs?dur(x.otMs):'0h',x.ot?money(x.ot):'')
   +st2('On time',`${x.onTime} of ${x.w.length}`,`clock-in by ${fmtHM(S().lateAfter||S().to||'09:00')}`)+st2('Leave and MC',`${x.al+x.mc}`,`${x.al} leave, ${x.mc} MC`);
  const a=statsOf(state.history);
  let most=null; if(a){ const byP={}; a.w.forEach(r=>{ const k=periodOf(r.in).start; byP[k]=(byP[k]||0)+(r.otMs||0); }); const k=Object.keys(byP).sort((p,q)=>byP[q]-byP[p])[0]; most={k:+k,v:byP[k]}; }
  $('sAll').innerHTML=!a?'<p class="empty" style="grid-column:1/-1;text-align:center">Your records will show up here.</p>':
    st2('Earliest ever',fmt(a.early.in),dayName(a.early.in))+st2('Latest ever',fmt(a.lateOut.out),dayName(a.lateOut.in))
   +st2('Longest ever',dur(a.longest.out-a.longest.in),dayName(a.longest.in))+st2('Most OT in a period',most&&most.v?dur(most.v):'0h',most&&most.v?rangeTxt(periodOf(most.k)):'')
   +st2('Days tracked',String(a.w.length))+st2('Total hours',dur(a.hours));
  if(animate&&ANIM) G.from('#sGrid .stat, #sAll .stat',{y:26,opacity:0,scale:.92,stagger:.035,duration:.5,ease:'back.out(1.7)',clearProps:'all'});
}
$('sPrev').onclick=()=>{ sOff--; renderStats(true); }; $('sNext').onclick=()=>{ if(sOff<0){ sOff++; renderStats(true); } };

/* ================= payslip entry ================= */
let slipP=null;
let slMode='net';
function setSlMode(v){ slMode=v; document.querySelectorAll('#slSeg button').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.v===v)));
  $('slNetWrap').hidden=v!=='net'; $('slGrossWrap').hidden=v!=='gross'; $('slCpfPair').hidden=v!=='gross'; $('slNet2Wrap').hidden=v!=='gross'; slipPreview(); }
document.querySelectorAll('#slSeg button').forEach(b=>b.onclick=()=>setSlMode(b.dataset.v));
// from the amount that arrived in the bank, work back to gross pay using your CPF rate, the wage ceiling,
// the self-help fund (which depends on the gross, so a few passes) and any other deductions
function grossFromNet(net,fund,other=0){ const r=rates(); const ee=(r&&r.cpf)?CPF_RATES[+S().age||0][0]/100:0;
  const back=x=>{ const g=x/(1-ee); return g<=CPF_CEIL?g:x+CPF_CEIL*ee; };
  let g=back(net+other); for(let i=0;i<4;i++) g=back(net+other+shgFor(fund,g)); return g; }
const slNum=id=>{ const v=parseFloat($(id).value); return v>=0?v:null; };
let slShgTouched=false;
// the fund amount follows the gross pay's wage band until you type your own
function slAutoShg(){ if(slShgTouched) return; const f=$('slFund').value; if(!f){ $('slShg').value=''; return; }
  const g=slMode==='gross'?parseFloat($('slGross').value):grossFromNet(parseFloat($('slNet').value)||0,f,slNum('slOther')||0);
  $('slShg').value=g>0?shgFor(f,g).toFixed(2):''; }
function slCalc(){ // gross, CPF, fund, other and take-home from what's typed
  const fund=$('slFund').value, other=slNum('slOther')||0, cpfOn=!!(rates()&&rates().cpf);
  if(slMode==='net'){ const n=parseFloat($('slNet').value); if(!(n>0)) return null;
    const shg=slShgTouched?(slNum('slShg')||0):null, g=shg!=null?grossFromNet(n+shg,'',other):grossFromNet(n,fund,other), sh=shg!=null?shg:shgFor(fund,g);
    return {gross:g,net:n,ee:cpfOn?g-n-sh-other:0,er:null,shg:sh,fund,other}; }
  const g=parseFloat($('slGross').value); if(!(g>0)) return null;
  const ee=slNum('slEe')!=null?slNum('slEe'):(cpfOn?Math.min(CPF_CEIL,g)*CPF_RATES[+S().age||0][0]/100:0);
  const sh=slNum('slShg')!=null?slNum('slShg'):shgFor(fund,g);
  return {gross:g,ee:slNum('slEe'),er:slNum('slEr'),shg:sh,fund,other,_ee:ee,_net:g-ee-sh-other,netSlip:slNum('slNet2')}; }
// what the app expects this payslip to say
function slipExpect(m){ const g=estGross(m); if(!(g>0)) return null; const r=rates(), cpfOn=!!(r&&r.cpf), fund=S().shg||'';
  const ee=cpfOn?cpfEe(g):0, sh=shgFor(fund,g); return {gross:g,ee,shg:sh,fund,net:g-ee-sh}; }
// CPF rounding: the total is rounded to the nearest dollar and your share is rounded down to the dollar
function cpfEe(g){ const w=Math.min(CPF_CEIL,g), [e]=CPF_RATES[+S().age||0]; return Math.floor(w*e/100); }
// the paydays a payslip could belong to, around its pay period
function paydayChoices(start){ const out=[]; paydaysAround(start,1,3).forEach(pd=>{ if(!out.some(x=>sameDay(x,pd))) out.push(pd); }); return out.sort((a,b)=>a-b); }
let slipM=null;
function openSlip(start,pdKey){
  if(start==null){ const m0=monthData(pOff); start=m0.p.start; }
  const m=monthForStart(start)||monthData(pOff); slipM=m; slipP=m.p; const s=slipOf(m.p);
  $('slipTitle').textContent=`Payslip for ${rangeTxt(m.p)}`;
  $('slNet').value=s&&s.net!=null?s.net:''; $('slGross').value=s&&s.net==null?s.gross:''; $('slNet2').value=s&&s.netSlip!=null?s.netSlip:''; $('slEe').value=s&&s.net==null&&s.ee!=null?s.ee:''; $('slEr').value=s&&s.er!=null?s.er:'';
  $('slFund').value=s?(s.fund||''):(S().shg||''); $('slOther').value=s&&s.other?s.other:'';
  slShgTouched=!!(s&&s.shg!=null&&s.fund!==undefined); $('slShg').value=s&&s.shg?(+s.shg).toFixed(2):'';
  // which payday it's for: saved choice, else the best guess
  const cur=pdKey||(s?slipPayday(m.p.start,s):slipPayday(m.p.start,{savedAt:Date.now()}));
  const choices=paydayChoices(m.p.start); if(cur&&!choices.some(pd=>isoDate(pd)===cur)) choices.push(new Date(cur+'T12:00:00').getTime());
  $('slPayday').innerHTML=choices.sort((a,b)=>a-b).map(pd=>`<option value="${isoDate(pd)}">${new Date(pd).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</option>`).join('');
  if(cur) $('slPayday').value=cur;
  setSlMode(s&&s.net==null?'gross':'net'); slAutoShg();
  $('slipHint').textContent='Enter the amounts from your payslip for this pay period. The app will use them instead of its estimate.'; $('slipHint').style.color='';
  $('slClear').hidden=!s; slipPreview();
  const ex=!s&&slipExpect(m); $('slQuick').hidden=!ex;
  if(ex){ const row=(a,b,t)=>`<div class="qRow${t?' tot':''}"><span>${a}</span><b>${b}</b></div>`;
    $('qRows').innerHTML=row('Gross pay',money(ex.gross))+(ex.ee?row('Your CPF','− '+money(ex.ee)):'')+(ex.shg?row(ex.fund,'− '+money(ex.shg)):'')+row('In your bank',money(ex.net),1); }
  openSheet('slipSheet');
}
$('slMatch').onclick=()=>{ const ex=slipExpect(slipM); if(!ex) return;
  setSlMode('gross'); $('slGross').value=ex.gross.toFixed(2); $('slEe').value=ex.ee?ex.ee.toFixed(2):''; $('slEr').value=''; $('slNet2').value='';
  $('slFund').value=ex.fund; slShgTouched=false; slAutoShg(); $('slOther').value=''; $('slSave').onclick(); };
function slipPreview(){
  const m=slipM||monthData(pOff), est=estGross(m), c=slCalc(), box=$('slPreview');
  ['slGross','slEe','slShg','slNet2','slNet'].forEach(id=>$(id).classList.remove('flag'));
  if(!c){ box.innerHTML=est!=null?`<span class="sum">${slMode==='net'?`The estimate is ${money(takeHomeEst(m))} in your bank.`:`The estimate before CPF is ${money(est)}.`}</span>`:''; box.hidden=est==null; return; }
  box.hidden=false;
  const ee=c.net!=null?c.ee:c._ee, net=c.net!=null?c.net:c._net, d=c.gross-(est||0);
  const parts=[`${money(c.gross)}`]; if(ee) parts.push(`− ${money(ee)} CPF`); if(c.shg) parts.push(`− ${money(c.shg)} ${c.fund||'fund'}`); if(c.other) parts.push(`− ${money(c.other)} other`);
  const L=[`<span class="sum">${parts.join(' ')} = ${money(net)}</span>`], ok=t=>L.push(`<span class="ok">✓ ${t}</span>`), bad=(t,id)=>{ L.push(`<span class="bad">⚠ ${t}</span>`); id&&$(id).classList.add('flag'); };
  const cpfOn=!!(rates()&&rates().cpf);
  if(slMode==='gross'){
    if(c.netSlip!=null){ const diff=c._net-c.netSlip; Math.abs(diff)<.015?ok(`Adds up to the net pay on your payslip`):bad(`Doesn't add up: that comes to ${money(c._net)}, but you typed ${money(c.netSlip)} as net pay, a difference of ${money(Math.abs(diff))}. One of the numbers may be mistyped.`,'slNet2'); }
    if(cpfOn&&c.ee!=null){ const x=cpfEe(c.gross); Math.abs(c.ee-x)<=1?ok(`CPF matches ${CPF_RATES[+S().age||0][0]}% of ${money(Math.min(CPF_CEIL,c.gross))}`):bad(`CPF looks off: ${CPF_RATES[+S().age||0][0]}% of ${money(Math.min(CPF_CEIL,c.gross))} is about ${money(x)}`,'slEe'); }
    if(c.fund&&slShgTouched&&slNum('slShg')!=null){ const x=shgFor(c.fund,c.gross); Math.abs(slNum('slShg')-x)<.01?ok(`${c.fund} matches your wage band`):bad(`${c.fund} for this wage band is usually ${money(x)}`,'slShg'); }
  }
  if(est>0){ const pct=Math.abs(d)/est; pct<=.15?ok(`${d>=0?'+':'−'}${money(Math.abs(d))} vs the estimate before CPF`):bad(`That's ${money(Math.abs(d))} ${d>0?'more':'less'} than expected before CPF. Worth a second look${slMode==='gross'?' at the gross pay':''}.`,slMode==='gross'?'slGross':'slNet'); }
  box.innerHTML=L.join('');
}
['slNet','slGross','slEe','slEr','slOther'].forEach(id=>$(id).addEventListener('input',()=>{ slAutoShg(); slipPreview(); }));
$('slFund').addEventListener('change',()=>{ slShgTouched=false; slAutoShg(); slipPreview(); });
$('slShg').addEventListener('input',()=>{ slShgTouched=true; slipPreview(); });
$('slipBtn').onclick=()=>openSlip(); $('slCancel').onclick=closeSheet; $('slNet2').addEventListener('input',slipPreview);
$('slSave').onclick=()=>{
  const c=slCalc();
  if(!c){ const net=slMode==='net'; $('slipHint').textContent=net?'Enter the amount that arrived in your bank.':'Enter the gross pay from your payslip.'; $('slipHint').style.color='var(--coral)'; shake(net?'#slNet':'#slGross'); return; }
  const slip={gross:c.gross,ee:c.ee,er:c.er,shg:c.shg||0,fund:c.fund||'',other:c.other||0}; if(c.net!=null) slip.net=c.net; if(c.netSlip!=null) slip.netSlip=c.netSlip;
  // one payslip per payday
  const pdKey=$('slPayday').value, clash=Object.keys(state.payslips).find(k=>+k!==slipP.start&&state.payslips[k]&&slipPayday(+k,state.payslips[k])===pdKey);
  if(clash){ $('slipHint').textContent=`Another payslip (${rangeTxt(periodOf(+clash))}) is already attached to that payday. Edit that one, or pick a different payday.`; $('slipHint').style.color='var(--coral)'; shake('#slPayday'); return; }
  const old=state.payslips[slipP.start];
  slip.savedAt=old&&old.savedAt||Date.now(); slip.payday=pdKey||slipPayday(slipP.start,{savedAt:slip.savedAt});
  state.payslips[slipP.start]=slip;
  save(); closeSheet(); renderMonth(true); updatePayPills(); renderSlips(); toast('Payslip saved',false);
  // it's the payday that's due (or one that just happened): you've been paid, so celebrate once
  const pdTs=slip.payday?new Date(slip.payday+'T12:00:00').getTime():null;
  if(pdTs&&Math.abs(dayStart(pdTs)-dayStart(Date.now()))<=10*DAY&&!state.celebrated[slip.payday]&&!payRun) setTimeout(()=>playPayday(pdTs),600);
};
$('slClear').onclick=()=>{ delete state.payslips[slipP.start]; if(state.paid) delete state.paid[slipP.start]; save(); closeSheet(); renderMonth(true); updatePayPills(); renderSlips(); toast('Payslip removed',false); };

/* ================= payday ================= */
if(!state.paid) state.paid={}; if(!state.celebrated) state.celebrated={};
// payday for a month; optionally moved to the working day before if it lands on a weekend or public holiday
function paydayOf(y,m){ const last=new Date(y,m+1,0).getDate(); const d=new Date(y,m,Math.min(+S().payday||28,last),12);
  if(S().payEarly){ for(let i=0;i<7&&(d.getDay()===0||d.getDay()===6||PH[isoDate(d.getTime())]);i++) d.setDate(d.getDate()-1); }
  return d.getTime(); }
const DAY=86400000, dayStart=ts=>{ const d=new Date(ts); d.setHours(0,0,0,0); return d.getTime(); };
// which pay period a payday pays for (set in Settings)
function forPeriod(pd){ return S().payFor==='prev'?periodOf(pd,-1):periodOf(pd); }
// paydays for the months around a date
function paydaysAround(ts,before=2,after=2){ const d=new Date(ts), out=[]; for(let k=-before;k<=after;k++) out.push(paydayOf(d.getFullYear(),d.getMonth()+k)); return out; }
// Which payday a saved payslip belongs to. A payslip saved in the run-up to a payday (10 days before
// until 2 days after) belongs to that payday, even if it was filed under a neighbouring pay period.
// Otherwise it belongs to the payday that pays for its pay period.
function slipPayday(start,slip){
  if(slip.payday) return slip.payday;
  const ts=slip.savedAt||(state.paid&&state.paid[start])||null;
  if(ts){ let best=null; paydaysAround(ts,1,1).forEach(pd=>{ if(ts>=dayStart(pd)-10*DAY&&ts<dayStart(pd)+3*DAY&&Math.abs(forPeriod(pd).start-start)<45*DAY){ if(!best||Math.abs(pd-ts)<Math.abs(best-ts)) best=pd; } }); if(best) return isoDate(best); }
  const hit=paydaysAround(start,1,3).find(pd=>forPeriod(pd).start===start);
  return hit?isoDate(hit):null;
}
function slipForPayday(pd){ const k=isoDate(pd); for(const start in state.payslips){ const sl=state.payslips[start]; if(sl&&slipPayday(+start,sl)===k) return {start:+start,slip:sl}; } return null; }
function paidAtFor(pd){ const x=slipForPayday(pd); if(x) return x.slip.savedAt||(state.paid&&state.paid[x.start])||pd; return null; }
// the payday to count down to: the first one from today onwards that hasn't been paid yet
function nextPayday(){ const today=dayStart(Date.now()); return paydaysAround(Date.now(),1,3).filter(pd=>dayStart(pd)>=today&&!slipForPayday(pd)).sort((a,b)=>a-b)[0]; }
const isPayday=()=>sameDay(nextPayday(),Date.now());
// a payday that's been paid in the last week (early by payslip, or its date has passed)
function recentPayday(){ const now=Date.now(); let best=null, bestAt=0;
  paydaysAround(now,1,1).forEach(pd=>{ const at=paidAtFor(pd)||(dayStart(pd)<=dayStart(now)?pd:null); if(at&&now-at<7*DAY&&now-at>=-DAY&&at>bestAt&&!sameDay(pd,nextPayday())){ best=pd; bestAt=at; } });
  return best; }
// every payday since you started (up to the next one), with its payslip if you've entered one
function renderSlips(){ const box=$('slipList'); if(!box) return;
  if(!rates()){ box.innerHTML='<p class="empty" style="text-align:center;padding:12px 0">Turn on Pay in Settings to track payslips.</p>'; return; }
  const sd=startTs()||Math.min(Date.now(),...state.history.map(r=>r.in)), nx=nextPayday(), list=[];
  for(let k=0;k<24;k++){ const n=new Date(nx); const pd=paydayOf(n.getFullYear(),n.getMonth()-k); if(forPeriod(pd).end<=sd) break; list.push(pd); }
  Object.keys(state.payslips).forEach(k=>{ const key=slipPayday(+k,state.payslips[k]); if(key){ const ts=new Date(key+'T12:00:00').getTime(); if(!list.some(pd=>sameDay(pd,ts))) list.push(ts); } });
  list.sort((a,b)=>b-a);
  box.innerHTML=list.map(pd=>{ const x=slipForPayday(pd), fut=dayStart(pd)>dayStart(Date.now()), per=x?periodOf(x.start):forPeriod(pd);
    const amt=x?money(paydayAmount(pd)):(fut?'Upcoming':'Not entered');
    return `<button class="slipRow" type="button" data-pd="${isoDate(pd)}" data-start="${per.start}"><b>${new Date(pd).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})}</b><span class="amt${x?'':' miss'}">${amt}</span><small>For ${rangeTxt(per)}</small><small>${x?(x.slip.net!=null?'in your bank':'from payslip'):'tap to enter'}</small></button>`; }).join('')||'<p class="empty" style="text-align:center;padding:12px 0">No paydays yet.</p>';
  box.querySelectorAll('.slipRow').forEach(b=>b.onclick=()=>openSlip(+b.dataset.start,b.dataset.pd));
}
function monthForStart(start){ for(let off=-12;off<=3;off++){ const m=monthData(off); if(m.p.start===start) return m; } return null; }
function takeHomeEst(m){ return m.rate?(m.kind==='monthly'?m.expected:m.earned):null; }
function takeHome(m){ const slip=slipOf(m.p); if(slip){ if(slip.net!=null) return slip.net; const c=cpfForM(m,slip); return slip.gross-c-(slip.shg||0)-(slip.other||0); } return m.rate?(m.kind==='monthly'?m.expected:m.earned):null; }
function cpfForM(m,slip){ if(slip.ee!=null) return slip.ee; if(!(m.rate&&m.rate.cpf)) return 0; const [ee]=CPF_RATES[+S().age||0]; return Math.min(CPF_CEIL,slip.gross)*ee/100; }
// what a payday paid: the payslip you entered for it, otherwise the estimate for the period it pays for
function paydayAmount(pd){
  const x=slipForPayday(pd);
  if(x){ const m=monthForStart(x.start); if(x.slip.net!=null) return x.slip.net; return m?takeHome(m):x.slip.gross-(x.slip.ee||0)-(x.slip.shg||0)-(x.slip.other||0); }
  const m=monthForStart(forPeriod(pd).start); return m?takeHomeEst(m):null;
}
function updatePayPills(){
  const has=!!rates(), pd=nextPayday(), today=isPayday(), days=Math.round((dayStart(pd)-dayStart(Date.now()))/DAY), rp=recentPayday();
  let txt=today?(state.celebrated[isoDate(pd)]?'🎉 It\'s payday! Replay':'🎉 It\'s payday!'):`💰 ${days} day${days===1?'':'s'} to payday (${shortDate(pd)})`;
  if(!today&&rp) txt=`🎉 Paid! Replay · ${days}d to next payday`;
  ['payPillIdle','payPillAct','payPillMonth'].forEach(id=>{ const b=$(id); b.hidden=!has; b.textContent=txt; b.classList.toggle('today',today); });
}
['payPillIdle','payPillAct','payPillMonth'].forEach(id=>$(id).onclick=()=>{ const rp=recentPayday(); if(isPayday()){ if(!payRun) playPayday(nextPayday()); } else if(rp){ if(!payRun) playPayday(rp); } else if(page!=='month') goPage('month'); });
let payAuto=null, introDone=false;
// on the payday itself, celebrate once (with your payslip amount if you've entered one)
// The payday celebration never interrupts you: it waits until you're on Today, nothing is open,
// setup is finished and you haven't touched the screen for a few seconds.
['pointerdown','keydown','input','touchstart','wheel'].forEach(ev=>addEventListener(ev,()=>{ lastInput=Date.now(); },{passive:true,capture:true}));
function payFree(idle){ return page==='today'&&!openId&&$('scan').hidden&&$('pick').hidden&&!inSetup()&&!busy&&!document.hidden&&Date.now()-lastInput>idle&&getComputedStyle($('payday')).display==='none'; }
function maybePayday(){ const now=new Date(), pd=paydayOf(now.getFullYear(),now.getMonth());
  if(!(introDone&&rates()&&sameDay(pd,now)&&!state.celebrated[isoDate(pd)]&&!payAuto&&!payRun)) return;
  if(!state.history.length&&!Object.keys(state.payslips||{}).length) return; // nothing recorded yet: nothing to celebrate
  if(!payFree(4000)) return;
  payAuto=setTimeout(()=>{ payAuto=null; if(!payRun&&payFree(1000)) playPayday(pd); },1200); }
/* ================= payday =================
   The screen clears, gold blobs keep streaming in and crashing into a growing mass, it explodes
   towards you, and you're left in a zone of floating gold discs. */
let payRun=null, lastPdShown=null;
function playPayday(pd){
  if(payRun) return;                     // only one celebration at a time
  if(pd==null) pd=recentPayday()||nextPayday();
  lastPdShown=pd; try{ PayMusic.start(); }catch(e){}
  try{ const rp=forPeriod(pd), ok=!!wrapData(rp), ready=rp.end<=Date.now(); $('pdReview').hidden=!ok; $('pdReview').disabled=!ready;
    $('pdReview').lastChild.textContent=ready?'Month in review':`Recap ready ${new Date(rp.end).toLocaleDateString(undefined,{day:'numeric',month:'short'})}`; }catch(e){ $('pdReview').hidden=true; }
  const ov=$('payday'), amt=paydayAmount(pd), x=slipForPayday(pd), W=innerWidth, H=innerHeight, d=Math.min(devicePixelRatio||1,2);
  clearTimeout(payAuto); payAuto=null;
  state.celebrated[isoDate(pd)]=true; save(); updatePayPills();
  if(openId) closeSheet();
  const paidAt=x&&(x.slip.savedAt||(state.paid&&state.paid[x.start]));
  const fmtD=ts=>new Date(ts).toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'});
  $('pdDate').textContent=paidAt&&dayStart(paidAt)<dayStart(pd)?`Paid early · ${fmtD(paidAt)}`:fmtD(pd);
  const per=x?periodOf(x.start):forPeriod(pd);
  $('pdNote').textContent=amt==null?'Set up Pay in Settings to see your amount':`${x?(x.slip.net!=null?'Paid into your bank':'Take-home from your payslip'):`Estimated ${S().cpf?'take-home':'pay'}`} · for ${rangeTxt(per)}`;
  $('pdAmt').textContent=amt!=null?money(0):'';
  ov.style.display='flex'; ov.style.opacity=1; ov.classList.remove('gold'); document.body.classList.add('paying');
  if(G){ G.set(['#pdText','#pdBottom'],{opacity:0}); G.set('#goldBg',{opacity:0}); G.ticker.lagSmoothing(0); } // play on schedule even if the phone stutters
  { const o=$('pdFill'), n=document.createElement('canvas'); n.id='pdFill'; o.replaceWith(n); }
  const cv=$('pdFill'); cv.width=W*d; cv.height=H*d;
  let gl=null; if(ANIM){ try{ gl=cv.getContext('webgl',{premultipliedAlpha:true,alpha:true}); }catch(e){} }
  const NB=26, cx=W/2, cy=H*.45;
  let prog=null, U={};
  if(gl){
    const fsrc=`precision highp float; uniform vec3 uB[${NB}]; uniform vec3 uC[${NB}]; uniform float uD,uT,uRip,uFade;
      void main(){ vec2 p=gl_FragCoord.xy/uD;
        p+=uRip*vec2(sin(p.y*.045+uT*5.1)+.5*sin(p.y*.11-uT*3.7),cos(p.x*.05+uT*4.3)+.5*cos(p.x*.12+uT*3.1));
        float f=0.; vec2 g=vec2(0.); vec3 cs=vec3(0.); float ws=0.; float R=20.;
        for(int i=0;i<${NB};i++){ if(uB[i].z<=0.) continue; vec2 q=p-uB[i].xy; float r2=dot(q,q)+1.; float s=uB[i].z*uB[i].z; float w=s/r2;
          f+=w; g+=-2.*s*q/(r2*r2); cs+=uC[i]*w*w; ws+=w*w; R=max(R,min(uB[i].z,60.)); }
        float edge=max(length(g)/uD,1e-4), a=smoothstep(1.-edge,1.+edge,f); if(a<=0.){ gl_FragColor=vec4(0.); return; }
        vec3 base=cs/max(ws,1e-5);
        float h=sqrt(clamp(1.-1./f,0.,1.)); vec2 dh=(1./(f*f))*g/(2.*max(h,.05)); vec3 n=normalize(vec3(-dh*R,1.));
        vec3 L=normalize(vec3(-.45,.6,.75)); float dif=.55+.45*max(dot(n,L),0.), sp=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),52.);
        float sp2=pow(max(dot(reflect(-normalize(vec3(.6,-.5,.6)),n),vec3(0.,0.,1.)),0.),18.)*.25;
        vec3 col=base*dif+vec3(1.,.97,.88)*sp+vec3(1.,.85,.6)*sp2; col=mix(col,col*.7,pow(1.-n.z,2.)*.5); gl_FragColor=vec4(col*a,a)*uFade; }`;
    const mk=(t,src)=>{ const x=gl.createShader(t); gl.shaderSource(x,src); gl.compileShader(x); return x; };
    prog=gl.createProgram(); gl.attachShader(prog,mk(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(prog,mk(gl.FRAGMENT_SHADER,fsrc)); gl.linkProgram(prog);
    if(gl.getProgramParameter(prog,gl.LINK_STATUS)){
      gl.useProgram(prog); const bf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,bf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const la=gl.getAttribLocation(prog,'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la,2,gl.FLOAT,false,0,0);
      ['uB','uC','uD','uT','uRip','uFade'].forEach(k=>U[k]=gl.getUniformLocation(prog,k)); gl.uniform1f(U.uD,d); gl.viewport(0,0,W*d,H*d);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    } else prog=null;
  }
  const GOLDS=[[1,.77,.24],[.94,.63,.12],[.85,.5,.02],[1,.86,.42],[.97,.7,.2],[.8,.45,.05]];
  const t0=performance.now();
  const mass={r:0,target:0,vr:0,wob:0}, blobs=[], shards=[], st={rip:3,fade:1};
  const clock=()=>(performance.now()-t0)/1000;
  let live=true, raf=null, last=t0, wave=0, exploded=false;
  // blobs fly in from the edges on curved paths and crash into the mass
  function spawnWave(n){ for(let i=0;i<n;i++){ const side=Math.random()*Math.PI*2, R0=Math.max(W,H)*.65;
    blobs.push({x0:cx+Math.cos(side)*R0,y0:cy+Math.sin(side)*R0,curve:(Math.random()-.5)*1.4,p:0,dur:.55+Math.random()*.35,start:clock()+i*.07+Math.random()*.06,r:14+Math.random()*16,c:GOLDS[(Math.random()*GOLDS.length)|0]}); } }
  const arr=new Float32Array(NB*3), carr=new Float32Array(NB*3);
  function frame(now){
    if(!live) return; const t=(now-t0)/1000, dt=Math.min(.05,(now-last)/1000); last=now;
    // the mass springs towards its size and wobbles after every hit
    mass.vr+=(mass.target-mass.r)*.18; mass.vr*=.78; mass.r+=mass.vr; mass.wob*=.95;
    // progress is based on real time, so blobs arrive on schedule even if the phone drops frames
    for(let i=blobs.length-1;i>=0;i--){ const b=blobs[i]; if(t<b.start) continue; b.p=Math.min(1,(t-b.start)/b.dur);
      if(b.p>=1){ blobs.splice(i,1); mass.target+=4.2; mass.vr+=3.5; mass.wob=1; Sound.splat(wave); if(Math.random()<.35) haptic(); } }
    shards.forEach(s=>{ s.p=Math.min(1,(t-s.start)/s.dur); });
    if(prog){ arr.fill(0); carr.fill(0); let k=0;
      if(!exploded&&mass.r>1){ arr.set([cx,H-cy,mass.r*(1+.06*Math.sin(t*9)*mass.wob)],0); carr.set([1,.8,.3],0); k=1;
        // two satellites orbiting inside the mass make it lumpy, like it's still churning
        for(let j=0;j<2;j++){ const a=t*(2.2+j)+j*3; arr.set([cx+Math.cos(a)*mass.r*.45,H-(cy+Math.sin(a)*mass.r*.4),mass.r*.55],k*3); carr.set(GOLDS[j+2],k*3); k++; } }
      blobs.forEach(b=>{ if(k>=NB||t<b.start) return; const e=b.p*b.p*(3-2*b.p), ang=b.curve*(1-e)*Math.sin(e*Math.PI);
        const dx=b.x0-cx, dy=b.y0-cy, x=cx+(dx*Math.cos(ang)-dy*Math.sin(ang))*(1-e), y=cy+(dx*Math.sin(ang)+dy*Math.cos(ang))*(1-e);
        arr.set([x,H-y,b.r*(1+.15*Math.sin(t*8+b.x0))],k*3); carr.set(b.c,k*3); k++; });
      shards.forEach(s=>{ if(k>=NB) return; const e=1-Math.pow(1-s.p,2.2), grow=1+Math.pow(s.p,1.6)*14;
        arr.set([cx+s.dx*e*W*.7,H-(cy+s.dy*e*H*.6),s.r*grow],k*3); carr.set(s.c,k*3); k++; });
      gl.uniform3fv(U.uB,arr); gl.uniform3fv(U.uC,carr); gl.uniform1f(U.uT,t); gl.uniform1f(U.uRip,st.rip); gl.uniform1f(U.uFade,st.fade);
      gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); }
    raf=requestAnimationFrame(frame);
  }
  const release=()=>{ live=false; cancelAnimationFrame(raf); if(gl){ const x=gl.getExtension('WEBGL_lose_context'); x&&x.loseContext(); gl=null; } };
  const reveal=()=>{
    setTimeout(()=>{ if(payRun) payRun.exit=prepareExit(); },900);   // ready the exit now, so nothing has to be set up when you tap close
    ov.classList.add('gold'); world&&world.fog('#C57A18'); if(G) G.set('#goldBg',{opacity:1});
    world&&world.payday(); Sound.zone('payday');
    for(let i=0;i<14;i++) setTimeout(()=>Sound.ting(),300+i*170+Math.random()*120);   // disc rain
    const o={v:0};
    if(ANIM){ G.to(['#pdText','#pdBottom'],{opacity:1,duration:.5,delay:.4}); G.from('#payday .pdT',{scale:.3,rotation:-8,duration:1,delay:.35,ease:'elastic.out(1,.45)'});
      if(amt!=null) G.to(o,{v:amt,duration:2,delay:.55,ease:'power3.out',onUpdate:()=>$('pdAmt').textContent=money(o.v)}); }
    else { G&&G.set(['#pdText','#pdBottom'],{opacity:1}); if(amt!=null) $('pdAmt').textContent=money(amt); }
  };
  const timers=[];
  if(prog&&ANIM){
    raf=requestAnimationFrame(frame);
    haptic();
    // five waves, each one bigger, each ending in a rising "stacking" swell
    [0,.42,.84,1.24,1.62].forEach((at,i)=>timers.push(setTimeout(()=>{ wave=i; spawnWave(4+i); setTimeout(()=>Sound.stack(i),520); },at*1000)));
    timers.push(setTimeout(()=>{ // explode towards the viewer
      exploded=true; blobs.length=0; Sound.boom(); Sound.fanfare(); haptic(); try{ PayMusic.drop(); }catch(e){}
      for(let i=0;i<22;i++){ const a=Math.random()*Math.PI*2, m=.3+Math.random()*.9; shards.push({dx:Math.cos(a)*m,dy:Math.sin(a)*m,r:10+Math.random()*mass.r*.35,c:GOLDS[i%GOLDS.length],p:0,dur:.55+Math.random()*.35,start:clock()}); }
      G.to(st,{rip:10,duration:.5}); G.to(st,{fade:0,duration:.35,delay:.45,onComplete:release});
      // a solid gold cover, identical to the gold background; the zone switches underneath it
      const fl=document.createElement('div'); fl.className='goldCover'; document.body.appendChild(fl);
      G.timeline({onComplete:()=>fl.remove()}).to(fl,{opacity:1,duration:.14})
        .add(()=>{ G.set('#goldBg',{opacity:1}); reveal(); })
        .to(fl,{opacity:0,duration:.6,ease:'power2.inOut'},'+=.12');
    },2450));
  } else { release(); Sound.fanfare(); try{ PayMusic.drop(); }catch(e){} reveal(); }
  const tap=e=>{ if(e.target.closest('.pdX')||!world) return; const o=world.pick(e.clientX,e.clientY); if(o) world.poke(o); };
  ov.addEventListener('pointerdown',tap);
  payRun={closing:false,stop(){ timers.forEach(clearTimeout); release(); ov.removeEventListener('pointerdown',tap); }};
}
/* ================= payday exit: the implosion =================
   The discs spin into the orb's spot on Today, the gold sheet collapses after them with a rippling
   edge, it lands as the orb in the orb's own colours, hands over to the real button, and the page
   condenses into place around it. */
// lighting that reproduces the real orb's material and lights (checked against it frame for frame)
const ORB_GLSL=`// Lighting that mirrors the real orb (MeshPhysicalMaterial, roughness .18, metalness .12, clearcoat 1 / .07)
// under the app's lights: hemisphere (white / #3a1f6e, .85), key (-3,6,7) white 1.15,
// pink point (-6,-4,5) 1.5, blue point (6,5,4) 1.2 (distance 40). Camera at (0,0,4.85).
const float PI=3.14159265;
float D_GGX(float a,float nh){ float a2=a*a; float d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
float V_Smith(float a,float nl,float nv){ float a2=a*a; float gv=nl*sqrt(a2+(1.-a2)*nv*nv); float gl=nv*sqrt(a2+(1.-a2)*nl*nl); return .5/max(gv+gl,1e-5); }
vec3 F_Schlick(vec3 f0,float vh){ float f=pow(1.-vh,5.); return f0+(1.-f0)*f; }
void addLight(vec3 L,vec3 Lc,vec3 n,vec3 V,vec3 dif,float a,float ac,inout vec3 d,inout vec3 s,inout vec3 c){
  float nl=max(dot(n,L),0.); if(nl<=0.) return; vec3 H=normalize(L+V); float nh=max(dot(n,H),0.), nv=max(dot(n,V),1e-3), vh=max(dot(V,H),0.);
  vec3 irr=nl*Lc*PI;
  d+=irr*dif/PI;
  s+=irr*F_Schlick(vec3(.04),vh)*V_Smith(a,nl,nv)*D_GGX(a,nh);
  c+=irr*F_Schlick(vec3(.04),vh).x*V_Smith(ac,nl,nv)*D_GGX(ac,nh);
}
vec3 orbShade(vec3 n,vec3 P,vec3 base){
  vec3 V=normalize(vec3(0.,0.,4.85)-P);
  vec3 dif=base*(1.-.12);
  float r=.18+.045, rc=max(.07,.0525)+.045; float a=r*r, ac=rc*rc;
  vec3 d=vec3(0.), s=vec3(0.), c=vec3(0.);
  addLight(normalize(vec3(-3.,6.,7.)),vec3(1.15),n,V,dif,a,ac,d,s,c);
  vec3 lp=vec3(-6.,-4.,5.)-P; addLight(normalize(lp),vec3(1.,.302,.427)*1.5*clamp(1.-length(lp)/40.,0.,1.),n,V,dif,a,ac,d,s,c);
  vec3 lb=vec3(6.,5.,4.)-P; addLight(normalize(lb),vec3(.247,.722,1.)*1.2*clamp(1.-length(lb)/40.,0.,1.),n,V,dif,a,ac,d,s,c);
  vec3 hemi=mix(vec3(.227,.122,.431),vec3(1.),.5*n.y+.5)*.85;
  d+=hemi*dif;
  float fc=(.04+.96*pow(1.-max(dot(n,V),0.),5.))*.45; // clearcoat energy loss, as the real material averages it
  return (d+s)*(1.-fc)+c;
}
// the orb's gold, laid out exactly like its vertex colours (object space, so it turns with the orb)
vec3 orbGold(vec3 n,float ry,float rz){
  float cy=cos(-ry), sy=sin(-ry); vec3 p=vec3(cy*n.x+sy*n.z,n.y,-sy*n.x+cy*n.z);
  float c=cos(-rz), s=sin(-rz); p=vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);
  float y=clamp((p.y-p.x*.35+1.)/2.,0.,1.);
  vec3 g1=vec3(1.,.86,.45), g2=vec3(.95,.63,.12), g3=vec3(.78,.44,.04);
  return y>.5?mix(g2,g1,(y-.5)*2.):mix(g3,g2,y*2.);
}
`;
function prepareExit(){
  const old=$('pdExit'), cv=document.createElement('canvas'); cv.id='pdExit'; old.replaceWith(cv);
  const W=innerWidth, H=innerHeight, d=Math.min(devicePixelRatio||1,2); cv.width=W*d; cv.height=H*d;
  let gl=null; try{ gl=cv.getContext('webgl',{premultipliedAlpha:true,alpha:true}); }catch(e){}
  if(!gl) return null;
  gl.getExtension('OES_standard_derivatives');
  const fsrc=`#extension GL_OES_standard_derivatives : enable
    precision highp float; uniform vec2 uC; uniform float uR,uD,uT,uE,uBig,uFade,uH; uniform vec3 uS[6]; uniform vec3 uP0,uP1,uP2;
    uniform float uOrb,uTR,uCamZ,uSz,uAmp,uOT;
    `+ORB_GLSL+`
    vec3 sheet(float y){ float f=1.-clamp(y/uH,0.,1.); vec3 c=f<.4?mix(vec3(.949,.663,.231),vec3(.851,.525,.102),f/.4):mix(vec3(.851,.525,.102),vec3(.612,.353,.071),(f-.4)/.6);
      vec2 p=gl_FragCoord.xy/uD; float light=.5+.5*sin(p.x*.012+uT*.55)*sin(p.y*.009-uT*.45); return c+vec3(1.,.9,.6)*.12*light; } // soft moving light, like the gold background
    // the real orb, surface for surface: same wobble, same turn, same size, seen from the same camera
    vec3 toObj(vec3 p,float ry,float rz){ float cy=cos(-ry), sy=sin(-ry); p=vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z); float c=cos(-rz), s=sin(-rz); return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z); }
    float orbSdf(vec3 p){ float ry=uOT*.25, rz=sin(uOT*.5)*.1; vec3 o=toObj(p,ry,rz); vec3 d=normalize(o+1e-6);
      float k=1.+uAmp*(sin(d.x*3.1+uOT*2.1)*sin(d.y*2.7+uOT*1.6)+sin(d.z*3.3+uOT*1.3)*.6); return (length(o)-uSz*k)*.8; }
    vec4 orbCopy(vec2 q){ vec3 ro=vec3(0.,0.,uCamZ), rd=normalize(vec3(q/uTR,-uCamZ)); float t=uCamZ-uSz*1.5, dm=1e9;
      for(int i=0;i<40;i++){ float d=orbSdf(ro+rd*t); dm=min(dm,d); if(d<.0008) break; t+=d; if(t>uCamZ+uSz*2.) break; }
      vec3 P=ro+rd*t; float d=orbSdf(P); float px=1./uTR; float al=clamp(.5-d/(px*1.2),0.,1.); if(al<=0.) return vec4(0.);
      vec2 e=vec2(.002,0.); vec3 n=normalize(vec3(orbSdf(P+e.xyy)-orbSdf(P-e.xyy),orbSdf(P+e.yxy)-orbSdf(P-e.yxy),orbSdf(P+e.yyx)-orbSdf(P-e.yyx)));
      float ry=uOT*.25, rz=sin(uOT*.5)*.1; vec3 o=normalize(toObj(P,ry,rz));
      float y=clamp((o.y-o.x*.35+1.)/2.,0.,1.); vec3 g1=vec3(1.,.86,.45), g2=vec3(.95,.63,.12), g3=vec3(.78,.44,.04);
      vec3 base=y>.5?mix(g2,g1,(y-.5)*2.):mix(g3,g2,y*2.);
      return vec4(orbShade(n,P,base)*al,al); }
    void main(){ vec2 p0=gl_FragCoord.xy/uD; vec2 p=p0;
      vec4 orbC=vec4(0.); if(uOrb>0.) orbC=orbCopy(p0-uC);
      vec4 liq=vec4(0.);
      if(uOrb<1.){
      p+=(1.-uE*.85)*3.5*vec2(sin(p.y*.04+uT*4.6),cos(p.x*.045+uT*4.1));
      vec2 q=p-uC; float r2=dot(q,q)+1.; float f=uR*uR/r2; vec2 g=-2.*uR*uR*q/(r2*r2);
      for(int i=0;i<6;i++){ if(uS[i].z<=0.) continue; vec2 w=p-uS[i].xy; float s2=dot(w,w)+1.; float k=uS[i].z*uS[i].z; f+=k/s2; g+=-2.*k*w/(s2*s2); }
      float edge=max(length(g)/uD,1e-4), a=smoothstep(1.-edge,1.+edge,f);
      if(a>0.){
      float fr=clamp(.5+(q.x-q.y)/(3.2*max(uR,20.)),0.,1.);
      vec3 orb=fr<.5?mix(uP0,uP1,fr*2.):mix(uP1,uP2,fr*2.-1.);
      vec3 gold=mix(vec3(1.,.8,.3),vec3(.85,.5,.05),fr);
      vec3 base=mix(mix(sheet(gl_FragCoord.y/uD),gold,1.-uBig),orb,uE);
      float h=sqrt(clamp(1.-1./f,0.,1.)); vec2 dh=(1./(f*f))*g/(2.*max(h,.05)); vec3 n=normalize(vec3(-dh*min(uR,60.),1.));
      vec3 L=normalize(vec3(-.45,.6,.75)); float dif=.55+.45*max(dot(n,L),0.), sp=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),50.);
      vec3 lit=base*dif+vec3(1.,.97,.9)*sp; lit=mix(lit,lit*.7,pow(1.-n.z,2.)*.5);
      vec3 col=mix(lit,base,uBig*.85);
      liq=vec4(col*a,a); } }
      gl_FragColor=mix(liq,orbC,uOrb)*uFade; }`;
  const mk=(t,src)=>{ const x=gl.createShader(t); gl.shaderSource(x,src); gl.compileShader(x); return x; };
  const prog=gl.createProgram(); gl.attachShader(prog,mk(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(prog,mk(gl.FRAGMENT_SHADER,fsrc)); gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) return null;
  gl.useProgram(prog); const bf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,bf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const la=gl.getAttribLocation(prog,'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la,2,gl.FLOAT,false,0,0);
  const U={}; ['uC','uR','uD','uT','uE','uBig','uFade','uH','uS','uP0','uP1','uP2','uOrb','uTR','uCamZ','uSz','uAmp','uOT'].forEach(k=>U[k]=gl.getUniformLocation(prog,k));
  gl.uniform1f(U.uD,d); gl.uniform1f(U.uH,H); gl.viewport(0,0,W*d,H*d); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); // draw once so it's compiled and ready
  return {gl,U,W,H,release(){ const x=gl.getExtension('WEBGL_lose_context'); x&&x.loseContext(); }};
}
// the words form out of soft blurry blobs that pull together into crisp letters
function condense(els,delay=0){ if(!ANIM||!G) return; G.fromTo(els,{opacity:0,filter:'blur(12px) contrast(1.8)',scale:1.08},{opacity:1,filter:'blur(0px) contrast(1)',scale:1,duration:.9,stagger:.18,delay,ease:'power2.out',clearProps:'filter,transform,opacity'}); }
$('pdClose').onclick=()=>{
  if(!payRun||payRun.closing) return; payRun.closing=true; try{ PayMusic.out(); }catch(e){}
  const ex=payRun.exit||prepareExit(); payRun.stop();
  const ov=$('payday'), W=innerWidth, H=innerHeight, zone=state.active?'work':'home', idle=!state.active;
  if(G) G.ticker.lagSmoothing(0);   // the whole exit runs on the real clock
  // put Today in place (still hidden) so we know exactly where the orb lives
  showPageDirect('today'); if(idle) showIdle(false); else showActive(false); scrollTo(0,0);
  const words=idle?['#hello','#idleSub']:['#leaveLbl','#leaveTime'];
  const rest=idle?['#payPillIdle','#manualBtn','#resumeLink']:['#pills','#facts','#warn','#editBtn'];
  if(G) G.set([...words,...rest,...(idle?[]:['#ringStage canvas'])],{opacity:0});
  const btn=idle?$('clockIn'):$('outBtn'), br=btn.getBoundingClientRect(), tx=br.left+br.width/2, ty=br.top+br.height/2, tr=br.width/2;
  const PAL=idle?[[1,.83,.43],[1,.3,.43],[.48,.36,1]]:[[.56,1,.88],[.1,.85,.63],[.25,.72,1]];
  const app=document.querySelector('.app'), nav=$('nav'), orb=idle?orbIn:orbOut;
  const stage=idle?$('inStage'):$('ringStage'), labels=btn.querySelectorAll('.t1,.t2'), chrome=['.top',...(idle?[]:['#ringStage .halo'])];
  // 1. show only the orb: the page is visible again but everything except the orb is hidden
  const SPAN=2.6, sz={v:2};
  const showOrbOnly=()=>{
    if(G) G.set([...labels,...chrome],{opacity:0});
    stage.classList.remove('ping'); nav.style.transition='none'; nav.style.opacity=0;
    orb.span(SPAN); orb.size(sz.v); orb.amp(.1); orb.gold(1); if(orb.canvas) orb.canvas.style.opacity=0;
    app.style.transition='none'; document.body.classList.remove('paying'); void app.offsetWidth; app.style.transition='';
  };
  // 2. the page condenses around the orb
  const pageIn=()=>{
    ov.classList.remove('gold');
    G.to(labels,{opacity:1,duration:.5,stagger:.08,ease:'power2.out',clearProps:'opacity'});
    if(idle) setTimeout(()=>stage.classList.add('ping'),400);
    condense(words,.1);
    G.to(chrome,{opacity:1,duration:.5,delay:.2,clearProps:'opacity'});
    if(!idle){ G.to('#ringStage canvas',{opacity:1,duration:.4,delay:.15}); ring.intro(progress()); }
    G.fromTo(rest,{opacity:0,y:14,scale:.88},{opacity:1,y:0,scale:1,duration:.55,stagger:.08,delay:.45,ease:'back.out(2)',clearProps:'transform,opacity'});
    nav.style.transition=''; G.fromTo(nav,{y:120,opacity:0},{y:0,opacity:1,duration:.9,delay:.5,ease:'elastic.out(1,.7)',clearProps:'transform,opacity'});
    world&&world.flyIn(zone,.15); Sound.zone(zone);
    world&&world.fogReset(); payRun=null; updatePayPills(); G.ticker.lagSmoothing(500,33);
    if(typeof afterPayday==='function') afterPayday(lastPdShown);
  };
  if(!ANIM||!G||!ex||payQuiet){ ov.style.display='none'; G&&G.set('#goldBg',{opacity:0}); world&&(world.jump(zone),world.flyIn(zone)); ex&&ex.release();
    showOrbOnly(); orb.span(1.3); orb.size(1); orb.settle(); orb.gold(0); if(orb.canvas) orb.canvas.style.opacity=''; pageIn(); return; }
  const {gl,U}=ex, diag=Math.hypot(W,H);
  const st={R:diag*.75,cx:W/2,cy:H/2,E:0,big:1,fade:1,orb:0}, gk={k:1};
  const sats=[...Array(6)].map((_,i)=>{ const a=i/6*Math.PI*2+.3; return {a,dist:diag*.55,r:0}; });
  let live=true, raf=null; const t0=performance.now(), arr=new Float32Array(18);
  gl.uniform3f(U.uP0,1,.86,.45); gl.uniform3f(U.uP1,.95,.63,.12); gl.uniform3f(U.uP2,.78,.44,.04);   // the liquid keeps the orb's gold
  function frame(now){ if(!live) return; const t=(now-t0)/1000; arr.fill(0);
    sats.forEach((s,i)=>{ const a=s.a+t*1.6; arr.set([st.cx+Math.cos(a)*s.dist,H-(st.cy+Math.sin(a)*s.dist),s.r],i*3); });
    gl.uniform2f(U.uC,st.cx,H-st.cy); gl.uniform1f(U.uR,st.R); gl.uniform1f(U.uT,t); gl.uniform1f(U.uE,st.E); gl.uniform1f(U.uBig,st.big); gl.uniform1f(U.uFade,st.fade); gl.uniform3fv(U.uS,arr);
    // the ray-traced copy follows the real orb exactly: its clock, wobble, size and camera
    gl.uniform1f(U.uOrb,st.orb); gl.uniform1f(U.uTR,tr); gl.uniform1f(U.uCamZ,4.85*SPAN/1.3); gl.uniform1f(U.uSz,sz.v); gl.uniform1f(U.uAmp,orb.ampNow); gl.uniform1f(U.uOT,orb.clock());
    gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); raf=requestAnimationFrame(frame); }
  G.to(['#pdText','#pdBottom'],{opacity:0,duration:.3});
  Sound.swoosh({x:0,y:-1});
  // the discs spin into the orb's spot; the sheet only starts collapsing once the last one is in
  const tl=G.timeline({paused:true});
  if(world) world.suckTo(tx,ty,.8,()=>tl.play(.6)); else tl.play(.6);
  // the gold becomes a sheet (identical to the background) and collapses after them
  tl.add(()=>{ G.set('#goldBg',{opacity:0}); raf=requestAnimationFrame(frame); world&&world.jump(zone); world&&world.flyOut(zone,0);
      for(let i=0;i<12;i++) setTimeout(()=>Sound.bubble(260+i*40),i*75); },.6)
  // the gold sheet collapses into a big blob at the orb's spot
    .to(st,{R:tr*2,cx:tx,cy:ty,duration:.8,ease:'power3.inOut'},.6)
    .to(st,{big:0,duration:.55,ease:'power1.in'},.7)
    .to(sats,{dist:0,r:tr*.7,duration:.6,ease:'power2.inOut',stagger:.03},.65)
    .to(sats,{r:0,duration:.25,ease:'power2.in'},1.2)
    .to(st,{E:1,duration:.3},1.05)
  // the blob becomes an exact copy of the real orb (same shape, wobble, turn and light), then the real orb takes over from it
    .add(showOrbOnly,1.2)
    .to(st,{orb:1,duration:.22,ease:'power1.inOut'},1.22)
    .add(()=>{ if(orb.canvas) orb.canvas.style.opacity=1; },1.5)
    .to(st,{fade:0,duration:.12},1.5)
    .add(()=>{ live=false; cancelAnimationFrame(raf); ov.style.display='none'; ex.release(); },1.65)
  // the real orb shrinks to its size as the wobble settles
    .to(sz,{v:1,duration:.8,ease:'power2.inOut',onUpdate:()=>orb.size(sz.v)},1.4)
    .add(()=>orb.settle(),1.6)
  // it lands with a jelly bounce; during the bounce the canvas goes back to normal; then its gold fades back
    .add(()=>{ Sound.pop(); haptic(); orb.squish(); },2.2)
    .add(()=>orb.span(1.3),2.27)
    .to(gk,{k:0,duration:.8,ease:'power1.inOut',onUpdate:()=>orb.gold(gk.k)},2.3)
    .add(pageIn,2.5);
};

/* ================= leave-time calendar reminder ================= */
function icsTime(ts){ const d=new Date(ts); return `${d.getUTCFullYear()}${pad(d.getUTCMonth()+1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`; }
$('remindBtn').onclick=()=>{
  if(!state.active) return;
  const leave=leaveTs();
  if(leave<=Date.now()){ toast('Your leave time has already passed. Go home! 🏠',false); return; }
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Home Time//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT',
    `UID:home-time-${state.active.in}@hometime`,`DTSTAMP:${icsTime(Date.now())}`,`DTSTART:${icsTime(leave)}`,`DTEND:${icsTime(leave+15*60000)}`,
    'SUMMARY:Time to go home 🏠',`DESCRIPTION:You clocked in at ${fmt(state.active.in)}. Your ${dur(SHIFT())} day is done.`,
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Time to go home','TRIGGER:-PT10M','END:VALARM',
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Time to go home','TRIGGER:PT0M','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'})); a.download=`leave-${isoDate(leave)}.ics`;
  document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500);
  toast(`Reminder for ${fmt(leave)}: open the file to add it to your calendar`,false);
};

/* ================= backup ================= */
function csvCell(v){ v=String(v??''); return /[",\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v; }
$('exportBtn').onclick=()=>{
  const rows=[['date','type','clock_in','clock_out','hours','normal_pay','ot_hours','ot_pay','late_deduction','total_pay','in_iso','out_iso']];
  [...state.history].sort((a,b)=>a.in-b.in).forEach(r=>{ const w=typeOf(r)==='work'; rows.push([isoDate(r.in),typeLabel(r),w?fmt(r.in):'',w&&r.out?fmt(r.out):'',w&&r.out?((r.out-r.in)/3.6e6).toFixed(2):'',r.base!=null?r.base.toFixed(2):'',r.otMs?(r.otMs/3.6e6).toFixed(2):'0',r.ot?r.ot.toFixed(2):'0',r.late?r.late.toFixed(2):'0',r.earn!=null?r.earn.toFixed(2):'',new Date(r.in).toISOString(),r.out?new Date(r.out).toISOString():'']); });
  const blob=new Blob([rows.map(r=>r.map(csvCell).join(',')).join('\n')],{type:'text/csv'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`home-time-backup-${isoDate(Date.now())}.csv`;
  document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500);
  toast(`Exported ${state.history.length} days`,false);
};
$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{
  const f=e.target.files[0]; e.target.value=''; if(!f) return;
  try{
    const lines=(await f.text()).split(/\r?\n/).filter(Boolean);
    const split=l=>{ const out=[]; let cur='',q=false; for(let i=0;i<l.length;i++){ const c=l[i]; if(q){ if(c==='"'&&l[i+1]==='"'){ cur+='"'; i++; } else if(c==='"') q=false; else cur+=c; } else if(c==='"') q=true; else if(c===','){ out.push(cur); cur=''; } else cur+=c; } out.push(cur); return out; };
    const head=split(lines[0]), iIn=head.indexOf('in_iso'), iOut=head.indexOf('out_iso'), iType=head.indexOf('type');
    const fromLabel=l=>{ l=(l||'').toLowerCase(); if(l.startsWith('annual')) return ['al']; if(l.startsWith('public')) return ['ph']; if(l.startsWith('mc')) return ['mc',l.includes('(paid')]; if(l.startsWith('unpaid')) return ['unpaid']; return ['work']; };
    if(iIn<0) throw new Error('not a Home Time backup');
    let added=0;
    lines.slice(1).forEach(l=>{ const c=split(l), inT=Date.parse(c[iIn]); if(!inT) return;
      if(state.history.some(r=>sameDay(r.in,inT))) return;
      const outT=c[iOut]?Date.parse(c[iOut]):null;
      const [ty,pd]=iType>=0?fromLabel(c[iType]):['work'];
      state.history.push(priceRec({in:inT,out:ty==='work'?(outT||null):null,type:ty==='work'?undefined:ty,paid:ty==='mc'?!!pd:undefined,rate:rates(),shift:SHIFT()})); added++; });
    sortHist(); save(); renderDays(); renderMonth(true); toast(added?`Imported ${added} days`:'Nothing new to import',false);
  }catch(err){ toast("That file isn't a Home Time backup",false); }
};


/* ================= settings menu ================= */
let setCat=null;
function showCat(cat,animate=true){
  if(cat===setCat&&cat!==null) return;
  const menu=$('setMenu'), cats=[...document.querySelectorAll('.setCat')];
  const swap=()=>{
    menu.hidden=!!cat; cats.forEach(c=>c.hidden=c.dataset.cat!==cat);
    $('sHead').hidden=!!cat; setCat=cat; scrollTo(0,0);
    if(cat==='data') renderDataCat(); if(cat==='school') renderSchool(); setupDecorate(cat); try{ stopPreview(); }catch(e){}
    if(animate&&ANIM){ const el=cat?document.querySelector(`.setCat[data-cat="${cat}"]`):menu;
      G.fromTo(cat?[el.querySelector('.catHead'),...el.querySelectorAll(':scope > .card, :scope > .note, :scope > .warn, :scope > #schoolBody > *, :scope > .setupNav')]:[$('sHead'),...menu.children],{x:cat?40:-40,opacity:0},{x:0,opacity:1,stagger:.035,duration:.42,ease:'power4.out',clearProps:'all'}); }
  };
  if(!animate||!ANIM){ swap(); return; }
  const out=setCat?document.querySelector(`.setCat[data-cat="${setCat}"]`):menu;
  Sound.swoosh({x:cat?1:-1,y:0});
  G.to(out,{x:cat?-40:40,opacity:0,duration:.18,ease:'power2.in',onComplete:()=>{ G.set(out,{clearProps:'all'}); swap(); }});
}
document.querySelectorAll('.setTile').forEach(t=>{ t.onclick=()=>showCat(t.dataset.cat); t.addEventListener('pointerdown',()=>{ if(ANIM) G.fromTo(t,{scale:.95},{scale:1,duration:.5,ease:'elastic.out(1,.45)',clearProps:'transform'}); }); });
document.querySelectorAll('.catBack').forEach(b=>b.onclick=()=>{ if(inSetup()&&setupSteps().includes(setCat)) setupGo(-1); else showCat(null); });
function ago(ts){ if(!ts) return 'never'; const d=Math.floor((Date.now()-ts)/864e5); return d<=0?'today':d===1?'yesterday':d<30?`${d} days ago`:`${Math.floor(d/30)} month${d<60?'':'s'} ago`; }
function setSummaries(){
  const s=S(), r=rates(s);
  $('sumHours').textContent=`${fmtHM(s.start)} – ${fmtHM(s.end)}${s.flex?` · flexi from ${fmtHM(s.from)}`:''}`;
  $('sumPay').textContent=s.pay==='none'||!r?'Off':`$${r.amt.toLocaleString('en-SG',{maximumFractionDigits:2})}${s.pay==='hourly'?' an hour':' a month'} · payday ${s.payday}${[,'st','nd','rd'][s.payday%10*(~~(s.payday/10)%10!==1)]||'th'}`;
  $('sumOt').textContent=s.pay==='none'?'Needs pay turned on':[s.ot?`OT ${s.otMult}× after ${s.otMin} min`:'No OT',s.late?'late deductions on':''].filter(Boolean).join(' · ');
  $('sumCpf').textContent=s.pay==='none'?'Needs pay turned on':[s.cpf?`CPF ${s.cpfRate}%`:'CPF off',s.shg||''].filter(Boolean).join(' · ');
  $('sumLeave').textContent=`${s.al} AL · ${s.eaMc?'MC by law':s.mc+' MC'} a year`;
  $('sumSchool').textContent=schoolSummary();
  $('sumData').textContent=`Last backup ${ago(state.lastBackup)}`;
  $('sumSound').textContent=s.sfx||s.amb?`On · volume ${s.vol}%`:'Off';

}

/* ================= full backup ================= */
const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
function renderDataCat(){
  $('bkStatus').textContent=state.lastBackup?`Last backup ${ago(state.lastBackup)} (${new Date(state.lastBackup).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})})`:'Not backed up yet';
  $('bkStatus').classList.toggle('bad',!state.lastBackup||Date.now()-state.lastBackup>14*864e5);
  const sw='serviceWorker' in navigator, on=sw&&!!navigator.serviceWorker.controller;
  $('offStatus').textContent=on?'Works offline ✓':location.protocol==='file:'?'Offline mode starts once the app is on your website':sw?'Getting ready. Open the app once more and it will work offline.':'This browser can’t keep an offline copy';
  $('offStatus').classList.toggle('bad',false);
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent);
  $('offTip').textContent=standalone()?'Installed on your Home Screen ✓. Your data is kept safe here.'
    :ios?'In Safari, tap Share → Add to Home Screen. It then opens like an app, and Safari won’t clear your data if you don’t open it for a while.'
    :'Use your browser menu → Install app or Add to Home Screen, so it opens like an app.';
  renderTplList();
}
function renderTplList(){
  const t=state.templates||{}, keys=Object.keys(t), box=$('tplList');
  if(!keys.length){ box.innerHTML='<p class="note" style="margin:0">None yet. When you scan a payslip or timetable and tag it, the layout is saved here so the next one fills in by itself.</p>'; return; }
  box.innerHTML=keys.map(k=>`<div class="tplRow"><b>${esc(t[k].name||'Layout')}</b><small>${t[k].kind==='slip'?'Payslip':'Timetable'} · used ${t[k].uses||0}×</small><button type="button" data-k="${esc(k)}">Delete</button></div>`).join('');
  box.querySelectorAll('button').forEach(b=>b.onclick=()=>{ if(!b.classList.contains('armed')){ b.classList.add('armed'); b.textContent='Sure?'; b.style.background='var(--coral)'; b.style.color='#fff'; setTimeout(()=>{ if(b.isConnected){ b.classList.remove('armed'); b.textContent='Delete'; b.style.background=''; b.style.color=''; } },3000); return; }
    delete state.templates[b.dataset.k]; save(); renderTplList(); });
}
function esc(v){ return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function ask(title,text,yes,danger,no){
  return new Promise(res=>{ $('askTitle').textContent=title; $('askText').textContent=text; $('askYes').textContent=yes||'OK'; $('askNo').textContent=no||'Cancel';
    $('askYes').className='btn '+(danger?'danger armed':'solid');
    const fin=v=>{ $('askYes').onclick=$('askNo').onclick=null; closeSheet(); res(v); };
    $('askYes').onclick=()=>fin(true); $('askNo').onclick=()=>fin(false); openSheet('askSheet'); });
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
$('resetBtn').onclick=async()=>{
  if(!await ask('Start fresh?','This deletes everything in Home Time on this phone and takes you back to setup. It can’t be undone.','Continue',true)) return;
  await wait(380);
  if(await ask('Back up first?',`Save a backup you can restore later?${state.lastBackup?` Your last one was ${ago(state.lastBackup)}.`:' You haven’t made one yet.'}`,'Back up first',false,'Skip')){ doBackup(); await wait(2500); }
  await wait(380);
  if(!await ask('Last check','Delete everything and start again?','Delete everything',true)) return;
  window.__reset=true;
  try{ localStorage.removeItem(KEY); localStorage.removeItem('ht-ocr-ready'); }catch(e){}
  if(ANIM) G.to('.app,.nav',{opacity:0,scale:.96,duration:.5,ease:'power2.in'});
  setTimeout(()=>location.reload(),550);
};
function doBackup(){
  const name=`home-time-backup-${isoDate(Date.now())}.json`;
  const snap=Object.assign({},state,{lastBackup:Date.now()});
  const blob=new Blob([JSON.stringify({app:'home-time',v:1,exportedAt:Date.now(),data:snap})],{type:'application/json'});
  const done=()=>{ state.lastBackup=Date.now(); state.bkCount=(state.bkCount||0)+1; save(); renderDataCat(); setSummaries(); toast('Backup saved ✓',false); };
  let file=null; try{ file=new File([blob],name,{type:'application/json'}); }catch(e){}
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})){
    navigator.share({files:[file],title:'Home Time backup'}).then(done).catch(e=>{ if(e&&e.name!=='AbortError') dl(); });
    return;
  }
  dl();
  function dl(){ const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500); done(); }
}
$('bkSave').onclick=doBackup;
$('bkLoad').onclick=()=>$('bkFile').click();
$('bkFile').onchange=async e=>{
  const f=e.target.files[0]; e.target.value=''; if(!f) return;
  let pack=null; try{ pack=JSON.parse(await f.text()); }catch(err){}
  const d=pack&&pack.app==='home-time'&&pack.data;
  if(!d||!d.settings||!Array.isArray(d.history)){ toast("That file isn't a Home Time backup",false); return; }
  const when=new Date(pack.exportedAt||Date.now()).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
  const n=Object.keys(d.payslips||{}).length;
  const ok=await ask('Restore this backup?',`Backup from ${when}: ${d.history.length} day${d.history.length===1?'':'s'}, ${n} payslip${n===1?'':'s'}. This replaces everything on this phone.`,'Restore',true);
  if(!ok) return;
  d.savedAt=Date.now(); d.lastBackup=d.lastBackup||pack.exportedAt||Date.now();
  try{ localStorage.setItem(KEY,JSON.stringify(d)); }catch(err){ toast('Couldn’t restore: storage is full',false); return; }
  adopt(d); fillSettings(); renderDataCat(); setSummaries(); toast('Backup restored ✓',false);
};
// gentle reminder: once you have a couple of weeks of days and haven't backed up in 14 days, at most every 3 days
function backupNudge(){
  const first=state.history.length?Math.min(...state.history.map(r=>r.in)):Date.now();
  const since=state.lastBackup||first;
  if(state.history.length<5||Date.now()-since<14*864e5||Date.now()-(state.bkNag||0)<3*864e5) return;
  state.bkNag=Date.now(); save();
  toast(state.lastBackup?`Last backup was ${ago(state.lastBackup)}`:'You haven’t backed up your days yet',false,{label:'Back up',fn:doBackup});
}
// offline copy + ask the browser not to clear our data
if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){
  addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
  navigator.serviceWorker.addEventListener&&navigator.serviceWorker.addEventListener('controllerchange',()=>{ if(setCat==='data') renderDataCat(); });
}
try{ navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{}); }catch(e){}


