{
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const load = (k,d) => { try{ const v = JSON.parse(localStorage.getItem('ws.'+k)); return v==null ? d : v; }catch(e){ return d; } };
const save = (k,v) => { try{ localStorage.setItem('ws.'+k, JSON.stringify(v)); return true; }catch(e){ return false; } };

// ---------- songs ----------
let mine = load('songs',{}), prefs = load('prefs',{}), opt = Object.assign({zoom:34,count:true,runs:true,vol:{}}, load('opt',{}));
Object.assign(Band.vol, opt.vol);
const idOf = t => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'song';
let songs = {};
function gather(){ songs = {};
  for(const t of BUILTIN){ const s = parseSong(t); s.built = true; songs[idOf(s.title)] = s; }
  for(const [k,t] of Object.entries(mine)) try{ const b = songs[k]; songs[k] = parseSong(t); songs[k].mine = true; songs[k].built = !!b; }catch(e){}
}
gather();
let id, song, P, B, list, KEY;           // current song, its settings, built bars, playlist
const keyPc = () => (PC[P.shapes]+P.capo)%12;

function open(k){
  stop(); if(!songs[k]) k = Object.keys(songs)[0]; id = k; song = songs[k]; save('last',k);
  P = Object.assign({shapes:song.shapes, capo:song.capo, bpm:Math.round(song.tempo*.65), view:song.hasTab?'melody':'backup'}, prefs[k]);
  if(!song.hasTab) P.view = 'backup';
  P.loop = null; ramp = 0; rebuild(); pos = 0; $('chart').scrollTop = 0; paint();
}
const keep = () => { const {loop,...r} = P; prefs[id] = r; save('prefs',prefs); };
function rebuild(){
  B = buildSong(song,P.shapes); KEY = PC[P.shapes]; list = [];
  if(P.loop) for(let i=P.loop[0];i<=P.loop[1];i++) list.push({b:i, rep:1, of:1});
  else B.secs.forEach(s => { for(let r=1;r<=s.reps;r++) for(let i=0;i<s.len;i++) list.push({b:s.from+i, rep:r, of:s.reps}); });
  list.forEach((x,i) => { const bar = x.bar = B.bars[x.b], nx = B.bars[list[(i+1)%list.length].b];
    x.mel = bar.last && x.rep===x.of && !P.loop ? bar.last : bar.notes;
    x.bak = backup(bar, nx.chords[0].name, song.beats, KEY, opt.runs); });
  drawChart(); header();
}
const at = k => list[((k%list.length)+list.length)%list.length];

// ---------- clock ----------
let playing = false, pos = 0, segs = [], sched = 0, evs = [], ei = 0, barK = 0, timer, ramp = 0, lock, busy = false;
const barLen = () => song.pulse*60/P.bpm;
const last = () => segs[segs.length-1];
const timeAt = p => last().t+(p-last().p)*last().len;
function posNow(){ if(!playing) return pos;
  const c = Band.ctx, t = c.currentTime-(c.outputLatency||c.baseLatency||0); let s = segs[0];
  for(const x of segs) if(x.t<=t) s = x; return s.p+Math.max(0,t-s.t)/s.len; }

function eventsFor(k){
  const out = [], len = barLen(), capo = P.capo, E = (p,f) => out.push({p, f});
  const lead = ns => ns.forEach((n,i) => { const end = ns[i+1] ? ns[i+1].p : 1, d = Math.min((end-n.p)*len+.02, 1.6);
    E(n.p, t => n.at.forEach(a => Band.note('lead','g',OPEN[a.s]+a.f+capo,t,d,n.p===0||n.p===.5?.95:.8,!!a.leg))); });
  if(k<startK){ for(let i=0;i<song.pulse*(song.pulse===2?2:1);i++) E(i/(song.pulse===2?4:3), t => Band.tick(t,i===0,true));
    if(startK===0 && !P.loop && B.pickup && song.hasTab) lead(B.pickup); return out; }
  const x = at(k), bar = x.bar, q = 1/song.beats;
  if(song.hasTab) lead(x.mel);
  x.bak.forEach((n,i) => { const d = Math.min(1.4, ((x.bak[i+1]?x.bak[i+1].p:1)-n.p)*len*(n.boom?1.6:.8));
    if(n.strum) E(n.p, t => n.at.forEach((a,j) => Band.note('guitar','g',OPEN[a.s]+a.f+capo,t+j*.009,d,.34+.05*j)));
    else E(n.p, t => n.at.forEach(a => Band.note('guitar','g',OPEN[a.s]+a.f+capo,t,d,.72))); });
  // bass follows the boom, an octave under the guitar
  x.bak.filter(n => n.boom).forEach(n => { let m = OPEN[n.at[0].s]+n.at[0].f+capo-12; while(m<28) m += 12; while(m>45) m -= 12;
    E(n.p, t => Band.note('bass','b',m,t,Math.min(.9,len*q*(song.beats===3?2.4:1.5)),.95)); });
  // mandolin chop: tight closed chord on the backbeat
  for(const b of song.beats===3?[1,2]:[1,3]){ const c = chordParts(nameAt(bar,b*q)), r = (c.pc+P.capo)%12, min = /^m(?!aj)/.test(c.q);
    const ms = [0,min?3:4,7].flatMap(i => [55,67].map(o => o+((r+i-7)%12+12)%12)).sort((a,b)=>a-b).filter((_,i)=>i!==1).slice(0,4);
    E(b*q, t => ms.forEach((m,j) => Band.note('mando','g',m+(m<62?12:0),t+j*.004,.045,.5))); }
  for(let i=0;i<song.beats;i++) E(i*q, t => Band.tick(t,i===0,false));
  return out;
}
let startK = 0;
function pump(){
  if(!playing) return; const now = Band.ctx.currentTime, ahead = now+(document.hidden?1.6:.16);
  for(;;){
    if(ei>=evs.length){
      const p = barK+1; if(timeAt(p)>ahead) break;
      barK = p; const t = timeAt(p);
      if(ramp && barK>startK && barK%list.length===0 && P.bpm<song.tempo*1.3){ P.bpm = Math.min(160,P.bpm+ramp); speed(); }
      segs.push({p, t, len:barLen()}); if(segs.length>12) segs.shift();
      evs = eventsFor(barK).sort((a,b)=>a.p-b.p); ei = 0; continue;
    }
    const t = timeAt(barK+evs[ei].p); if(t>ahead) break;
    if(t>now-.03) evs[ei].f(Math.max(t,now)); sched = barK+evs[ei].p; ei++;
  }
}
async function play(){
  if(playing){ stop(true); return; } if(busy) return; busy = true; icon();
  try{ await Band.start(); }catch(e){ busy = false; icon(); toast("The sounds didn't load. Check your connection and try again."); return; }
  busy = false; startK = Math.floor(pos+1e-6); if(startK<0) startK = 0; if(startK>=list.length) startK %= list.length;
  barK = opt.count ? startK-1 : startK; playing = true;
  segs = [{p:barK, t:Band.ctx.currentTime+.12, len:barLen()}]; evs = eventsFor(barK).sort((a,b)=>a.p-b.p); ei = 0;
  timer = setInterval(pump,25); pump(); icon(); frame();
  try{ lock = await navigator.wakeLock.request('screen'); if(!playing){ lock.release(); } }catch(e){}
}
function stop(hold){
  if(!playing) return; const p = posNow(); playing = false; clearInterval(timer); Band.stop();
  pos = hold ? Math.max(0,Math.floor(p))%list.length : 0; try{ lock && lock.release(); }catch(e){} lock = null; icon(); paint();
}
document.addEventListener('visibilitychange', async () => { if(document.hidden) pump(); else if(playing) try{ lock = await navigator.wakeLock.request('screen'); }catch(e){} });
function setBpm(v){ v = Math.min(160,Math.max(25,Math.round(v)));
  if(playing){ const p = Math.max(sched, posNow()), t = timeAt(p); P.bpm = v; segs.push({p,t,len:barLen()}); } else P.bpm = v;
  speed(); keep(); }
function restartHere(fn){ const was = playing; if(was) stop(true); fn(); if(was) play(); }

// ---------- drawing ----------
const cv = $('tab'), g = cv.getContext('2d'); let W=0,H=0,col={};
function size(){ const r = cv.getBoundingClientRect(), d = Math.min(3,devicePixelRatio||1); W=r.width; H=r.height; cv.width=W*d; cv.height=H*d; g.setTransform(d,0,0,d,0,0);
  const probe = document.createElement('i'); document.body.append(probe);
  for(const k of ['paper','ink','soft','line','blue','hot']){ probe.style.color=`var(--${k})`; col[k]=getComputedStyle(probe).color; } probe.remove(); if(song) paint(); }
new ResizeObserver(size).observe(cv); new MutationObserver(size).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',size);
document.fonts && document.fonts.ready.then(() => song && paint());

function drawTab(p){
  g.fillStyle=col.paper; g.fillRect(0,0,W,H);
  const slots = song.beats*2, bw = opt.zoom*slots, x0 = Math.min(W*.3,170), top = 34, gap = Math.min(29,(H-top-34)/5), fs = Math.min(19,gap*.78);
  const X = q => x0+(q-p)*bw; g.textAlign='center'; g.textBaseline='middle';
  g.strokeStyle=col.line; g.lineWidth=1.2; for(let i=0;i<6;i++){ g.beginPath(); g.moveTo(0,top+i*gap); g.lineTo(W,top+i*gap); g.stroke(); }
  g.fillStyle='#ffd43b'; g.globalAlpha=.55; g.fillRect(x0-13,top-12,26,gap*5+24); g.globalAlpha=1;
  const from = Math.floor(p-x0/bw)-1, to = Math.ceil(p+(W-x0)/bw);
  for(let k=from;k<=to;k++){
    const pre = k<0 && (!playing || startK===0) || playing && k<startK;
    if(k<0 && !(k===-1 && B.pickup && P.view==='melody' && !P.loop)) continue;
    if(pre && k!==-1) continue;
    const xb = X(k); g.fillStyle=col.ink; const e = pre ? null : at(k);
    const first = !pre && ((k%list.length)===0 || e.bar.i===0);
    g.fillRect(xb-(first?1.5:.6),top,first?3:1.2,gap*5);
    if(e){ g.textAlign='left'; g.font='700 18px Figtree,sans-serif';
      for(const c of e.bar.chords){ g.fillStyle=col.ink; g.fillText(c.name,X(k+c.p)+(c.p?-6:5),14); }
      g.font='500 12px Figtree,sans-serif'; g.fillStyle=col.soft; g.textAlign='right';
      if(first && e.bar.i===0) g.fillText(B.secs[e.bar.sec].name+(e.of>1?` ${e.rep}/${e.of}`:''), X(k+1)-(8), 14); g.textAlign='center'; }
    const ns = pre ? B.pickup : P.view==='melody' ? e.mel : e.bak, off = opt.zoom*.5;
    ns.forEach((n,i) => {
      const x = X(k+n.p)+(0), end = ns[i+1]?ns[i+1].p:1, on = playing && p>=k+n.p && p<k+end, past = p>=k+end;
      if(x<-30||x>W+30) return;
      for(const a of n.at){ const y = top+STR.indexOf(a.s)*gap, w = a.f>9?fs*1.5:fs*1.06;
        g.globalAlpha = past ? .38 : 1; g.fillStyle = on ? col.blue : col.paper; g.beginPath(); g.roundRect ? g.roundRect(x-w/2,y-fs*.62,w,fs*1.24,5) : g.rect(x-w/2,y-fs*.62,w,fs*1.24); g.fill();
        g.fillStyle = on ? '#fff' : col.ink; g.font=`800 ${fs}px Figtree,sans-serif`; g.fillText(a.f,x,y+1);
        if(a.leg){ g.fillStyle=col.hot; g.font='700 13px Figtree,sans-serif'; g.fillText(a.leg==='s'?'sl':a.leg,x-off,y-10); } }
      if(!n.at.every(a=>a.leg)){ const y = top+gap*5+20; g.strokeStyle=g.fillStyle=n.up?col.hot:col.soft; g.lineWidth=2; g.beginPath();
        if(n.up){ g.moveTo(x-4.5,y-6); g.lineTo(x,y+6); g.lineTo(x+4.5,y-6); } else { g.moveTo(x-5,y+6); g.lineTo(x-5,y-5); g.lineTo(x+5,y-5); g.lineTo(x+5,y+6); } g.stroke(); }
      g.globalAlpha=1; });
  }
}
let shown = '', litBar = -1;
function paint(){
  const p = posNow(); if(W) drawTab(p);
  const k = Math.floor(p+1e-6), pre = playing && k<startK, e = at(Math.max(k,0)), f = Math.max(0,p-k), c = pre ? at(startK).bar.chords[0].name : nameAt(e.bar,f);
  let n, inBar = pre ? null : e.bar.chords.find(x => x.p>f+1e-6); n = inBar ? inBar.name : null;
  for(let j=(pre?startK:k)+1, z=0; !n && z<8; j++,z++){ const m = at(j).bar.chords.find(x => x.name!==c); if(at(j).bar.chords[0].name!==c) n = at(j).bar.chords[0].name; else if(m) n = m.name; }
  const beats = song.beats===3?3:4, cnt = pre ? Math.min(beats,Math.floor((p-k)*beats)+1) : '';
  const s = c+'|'+n+'|'+cnt; if(s!==shown){ shown = s; $('cur').textContent = c; $('nxt').innerHTML = n ? `then<b>${esc(n)}</b>` : ''; $('count').textContent = cnt; $('dia').innerHTML = diagram(c); }
  const b = pre ? at(startK).b : e.b;
  if(b!==litBar){ litBar = b; document.querySelectorAll('.bar.on').forEach(x => x.classList.remove('on')); const el = document.querySelector(`.bar[data-b="${b}"]`);
    if(el){ el.classList.add('on'); const ch = $('chart'), r = el.offsetTop-ch.offsetTop; if(r<ch.scrollTop+30 || r+60>ch.scrollTop+ch.clientHeight) ch.scrollTop = r-40; } }
}
function frame(){ if(!playing) return; paint(); requestAnimationFrame(frame); }
function diagram(name){
  const sh = shapeOf(name), fr = sh.filter(x => x>0), lo = Math.max(...fr,0)>4 ? Math.min(...fr) : 1; let o = '';
  for(let i=0;i<6;i++) o += `<path d="M${10+i*9} 14V64"/>`; for(let i=0;i<5;i++) o += `<path d="M10 ${14+i*12.5}H55" ${i===0&&lo===1?'stroke-width="3.5"':''}/>`;
  sh.forEach((f,i) => { const x = 10+i*9; o += f===null ? `<path d="M${x-2.5} 5l5 5m0-5l-5 5"/>` : f===0 ? `<circle cx="${x}" cy="7.5" r="2.5" fill="none"/>` : `<circle cx="${x}" cy="${14+(f-lo+.5)*12.5}" r="4" fill="currentColor" stroke="none"/>`; });
  return `<svg viewBox="0 0 62 68" height="100%" stroke="currentColor" stroke-width="1.3" role="img" aria-label="${esc(name)} chord shape">${o}${lo>1?`<text x="1" y="24" font-size="10" fill="currentColor" stroke="none">${lo}</text>`:''}</svg>`;
}
function drawChart(){
  litBar = -1; const L = P.loop; $('chart').classList.toggle('looped',!!L);
  $('chart').innerHTML = B.secs.map(s => `<h2><span>${esc(s.name)}</span><span>${s.reps>1?`play ${s.reps} times`:''}</span></h2><div class="row">${B.bars.slice(s.from,s.from+s.len).map((b,i) => { const n = s.from+i;
    return `<button class="bar${b.chords.length>1?' two':''}${L&&n>=L[0]&&n<=L[1]?' lp':''}" data-b="${n}" aria-label="Bar ${n+1}, ${esc(b.chords.map(c=>c.name).join(' then '))}">${b.chords.map(c=>`<span>${esc(c.name)}</span>`).join('')}</button>`; }).join('')}</div>`).join('');
}
function header(){
  $('title').textContent = song.title; const nat = PC[P.shapes]+P.capo;
  $('sub').textContent = `${P.shapes} shapes, ${P.capo?'capo '+P.capo:'no capo'}`; $('kv').textContent = KEYS[nat%12];
  document.querySelectorAll('#view button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.v===P.view); if(b.dataset.v==='melody') b.hidden = !song.hasTab; });
  $('ltxt').textContent = song.hasTab ? '' : 'Backup part, no melody tab'; $('bLoop').setAttribute('aria-pressed',!!P.loop || pickLoop!==null);
  $('lv').textContent = pickLoop!==null ? (pickLoop===-1?'First bar?':'Last bar?') : P.loop ? `Bars ${P.loop[0]+1}–${P.loop[1]+1}` : 'Off'; speed();
}
function speed(){ $('tempo').value = P.bpm; $('bpm').innerHTML = `${P.bpm}<small>${Math.round(P.bpm/song.tempo*100)}% speed</small>`; $('bRamp').setAttribute('aria-pressed',!!ramp); $('rv').textContent = ramp ? `+${ramp} a pass` : 'Off'; }
function icon(){ $('play').innerHTML = busy ? '<b style="font-size:13px">Loading</b>' : playing ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4.500v16H6zM13.500 4H18v16h-4.500z"/></svg>' : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 3.500v17l14-8.500z"/></svg>'; $('play').setAttribute('aria-label',playing?'Stop':'Play'); }
let tt; function toast(m){ $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 3200); }

// ---------- controls ----------
let pickLoop = null;
$('play').onclick = play; $('sm').onclick = () => setBpm(P.bpm-2); $('sp').onclick = () => setBpm(P.bpm+2); $('tempo').oninput = e => setBpm(+e.target.value);
$('bStart').onclick = () => { const w = playing; if(w) stop(); pos = 0; paint(); if(w) play(); };
$('bRamp').onclick = () => { ramp = ramp===0?2:ramp===2?5:0; speed(); if(ramp) toast(`Gains ${ramp} BPM each time ${P.loop?'the loop':'the song'} comes around`); };
$('bLoop').onclick = () => { if(P.loop || pickLoop!==null){ pickLoop = null; if(P.loop) restartHere(() => { const b = at(Math.floor(pos)).b; P.loop = null; rebuild(); pos = list.findIndex(x => x.b===b); }); }
  else { pickLoop = -1; toast('Tap the first bar of the loop in the chart, then the last'); } header(); paint(); };
$('chart').onclick = e => { const el = e.target.closest('.bar'); if(!el) return; const b = +el.dataset.b;
  if(pickLoop===-1){ pickLoop = b; header(); el.classList.add('lp'); return; }
  if(pickLoop!==null){ const r = [Math.min(pickLoop,b),Math.max(pickLoop,b)]; pickLoop = null; restartHere(() => { P.loop = r; rebuild(); pos = 0; }); header(); paint(); return; }
  const k = list.findIndex(x => x.b===b); if(k<0) return; restartHere(() => { pos = k; }); paint(); };
$('view').onclick = e => { const v = e.target.dataset.v; if(!v) return; P.view = v; keep(); header(); paint(); };
const zoom = d => { opt.zoom = Math.min(60,Math.max(20,opt.zoom+d)); save('opt',opt); paint(); }; $('zi').onclick = () => zoom(5); $('zo').onclick = () => zoom(-5);
let drag; cv.onpointerdown = e => { if(!playing){ drag = {x:e.clientX,p:pos}; cv.setPointerCapture(e.pointerId); } };
cv.onpointermove = e => { if(drag && !playing){ pos = Math.max(0,Math.min(list.length-.01, drag.p-(e.clientX-drag.x)/(opt.zoom*song.beats*2))); paint(); } }; cv.onpointerup = cv.onpointercancel = () => { drag = null; };
document.addEventListener('keydown', e => { if(e.code==='Space' && !/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName) && !document.querySelector('dialog[open]')){ e.preventDefault(); play(); } });
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if(e.target===d && d.id!=='dAdd' || e.target.closest('[data-x]')) d.close(); }));

const lib = () => { const q = $('find').value.toLowerCase(); $('list').innerHTML = Object.entries(songs).filter(([,s]) => s.title.toLowerCase().includes(q)).sort((a,b) => a[1].title.localeCompare(b[1].title))
  .map(([k,s]) => `<button class="song${k===id?' sel':''}" data-k="${esc(k)}"><b>${esc(s.title)}</b><span>Key of ${KEYS[(PC[s.shapes]+s.capo)%12]}, ${s.time}, ${s.hasTab?'melody tab':'chords and backup tab'}</span></button>`).join('') || '<p>No songs match.</p>'; };
$('pick').onclick = $('bLib').onclick = () => { $('find').value = ''; lib(); $('dLib').showModal(); }; $('find').oninput = lib;
$('list').onclick = e => { const b = e.target.closest('[data-k]'); if(b){ $('dLib').close(); pickLoop = null; open(b.dataset.k); } };

$('bKey').onclick = () => { drawKeys(); $('dKey').showModal(); };
function drawKeys(){ const k = keyPc();
  $('keyNote').textContent = song.hasTab ? 'Changing the key moves the capo, so the tab stays the same.' : 'Changing the key moves the capo, so your chord shapes stay the same.';
  $('keys').innerHTML = [7,8,9,10,11,0,1,2,3,4,5,6].map(i => `<button data-i="${i}" class="${i===k?'on':''}">${KEYS[i]}</button>`).join('');
  $('shs').innerHTML = [...new Set(['G','C','D',song.shapes])].map(s => { const c = (k-PC[s]+12)%12; return `<button data-s="${s}" class="${s===P.shapes?'on':''}">${s}<small>${c?'capo '+c:'no capo'}</small></button>`; }).join(''); }
const rekey = fn => { restartHere(() => { fn(); keep(); rebuild(); }); drawKeys(); paint(); };
$('keys').onclick = e => { const i = e.target.dataset.i; if(i!=null) rekey(() => { P.capo = (+i-PC[P.shapes]+12)%12; }); };
$('shs').onclick = e => { const b = e.target.closest('[data-s]'); if(b) rekey(() => { const k = keyPc(); P.shapes = b.dataset.s; P.capo = (k-PC[P.shapes]+12)%12; }); };

$('sls').innerHTML = [['lead','Melody'],['guitar','Rhythm guitar'],['mando','Mandolin chop'],['bass','Bass'],['click','Metronome']].map(([k,n]) => `<label class="sl">${n}<input type="range" id="v-${k}" min="0" max="1.4" step=".05" value="${Band.vol[k]}"></label>`).join('');
$('sls').oninput = e => { const k = e.target.id.slice(2); Band.setVol(k,+e.target.value); opt.vol = {...Band.vol}; save('opt',opt); };
$('oCount').checked = opt.count; $('oRuns').checked = opt.runs; $('oCount').onchange = e => { opt.count = e.target.checked; save('opt',opt); };
$('oRuns').onchange = e => { opt.runs = e.target.checked; save('opt',opt); restartHere(rebuild); paint(); };
$('bMix').onclick = () => { $('about').textContent = song.about || song.title; $('dMix').showModal(); };

// ---------- add and edit ----------
let editing = null;
const REQUEST = name => `I want to add "${name}" to my bluegrass practice app. Look up the chords and, if the tune is traditional or public domain, the melody. Check them against published versions, then reply with one code block in exactly this format and nothing inside it but the song.

title: Red Haired Boy
shapes: G
capo: 2
time: 4/4
tempo: 105
about: One line on where it comes from.
pickup: . . . . . . D3 D2

[A part x2]
chords: G | G C | G | F
chords: G | G C | G D | G
tab: D0 . G0 . G0 G2 B0 B1 | B3 e0 B3 B0 B1 . B0 B1 | B3 B1 B0 G2 G0 G2 B0 G0 | G2 G0 D0 D2 D3 . D3 D2
tab: D0 . G0 D3 G0 G2 B0 B1 | B3 e0 B3 B0 B1 . B0 B1 | B3 . e3 e3 e1 e0 B3 B1 | B0 . G0 . G0 . D3 D2
last: B0 . G0 . G0 . B3 e0

Rules:
- Flatpicking guitar, standard tuning, written in G or C shapes. capo is the fret that puts it in the usual jam key. Chords and tab are written as the shapes I finger, not the sounding pitch.
- time is 4/4 (cut time, 8 eighth notes a bar) or 3/4 (6 a bar). tempo is full jam speed: 2 beats a bar in 4/4, 3 beats a bar in 3/4.
- Bars are split by |. Two chords in a bar share it evenly.
- A tab note is string then fret: E A D G B e, low to high, so B1 is the B string first fret. "." holds the last note. Join notes played together with +. Put h, p or s in front for hammer-on, pull-off or slide, like hD2.
- Each section needs the same number of tab bars as chord bars. "last:" is optional and replaces the final bar on the last repeat, for pickups into the next part. "pickup:" is optional.
- If the melody is under copyright, leave out every tab, last and pickup line and give chords only.
- After the code block, tell me in a sentence or two what you weren't sure of.`;
const check = () => { const m = $('msg'), v = $('src').value.trim(); m.className = ''; $('bSave').disabled = false; if(!v){ m.textContent = ''; return null; }
  try{ const s = parseSong(v); m.textContent = `${s.title}: ${s.sections.length} ${s.sections.length>1?'sections':'section'}, ${s.hasTab?'with melody tab':'chords only'}. Ready to save.`; return s; }catch(e){ m.className = 'err'; m.textContent = e.message; return null; } };
function editor(k){ editing = k; $('ask').hidden = !!k; $('addT').textContent = k ? 'Edit song' : 'Add a song'; $('src').value = k ? songs[k].text.trim() : load('draft','');
  $('bDel').hidden = !(k && songs[k].mine); $('bDel').textContent = k && songs[k].built ? 'Go back to the original' : 'Delete this song'; $('bDel').dataset.sure = ''; check(); $('dAdd').showModal(); }
$('bAdd').onclick = () => { $('dLib').close(); editor(null); }; $('bEdit').onclick = () => { $('dMix').close(); editor(id); };
$('src').oninput = () => { check(); if(!editing) save('draft',$('src').value); };
async function copy(t,ok){ try{ await navigator.clipboard.writeText(t); toast(ok); }catch(e){ const a = $('src'), was = a.value; a.value = t; a.select(); let y = false; try{ y = document.execCommand('copy'); }catch(_){} a.value = was; toast(y ? ok : "Couldn't copy on this browser"); } }
$('bAsk').onclick = () => { const n = $('want').value.trim(); if(!n){ $('want').focus(); return; } copy(REQUEST(n),'Copied. Paste it into Claude.'); };
$('bBack').onclick = () => { const t = Object.values(mine); if(!t.length) return toast('No added or edited songs yet'); copy(t.join('\n\n=====\n\n'),`Copied ${t.length} ${t.length>1?'songs':'song'}`); };
$('bSave').onclick = () => {
  const parts = $('src').value.split(/^=====$/m).map(x => x.trim()).filter(Boolean); let k;
  try{ if(!parts.length) throw Error('Paste a song first.'); const got = parts.map(t => [idOf(parseSong(t).title),t]);
    if(!editing){ const dup = got.find(([i]) => songs[i]); if(dup && $('bSave').dataset.dup!==dup[0]){ $('bSave').dataset.dup = dup[0]; throw Error('You already have that song. Tap Save again to replace it.'); } }
    if(editing && got[0][0]!==editing){ delete mine[editing]; delete prefs[editing]; }
    for(const [i,t] of got){ mine[i] = t; delete prefs[i]; k = i; } }
  catch(e){ $('msg').className = 'err'; $('msg').textContent = e.message; return; }
  $('bSave').dataset.dup = ''; const ok = save('songs',mine); save('prefs',prefs); if(!editing) save('draft',''); gather(); $('dAdd').close(); open(k);
  toast(ok ? 'Saved on this phone' : "Added for now, but this browser wouldn't save it"); try{ navigator.storage.persist(); }catch(e){} };
$('bDel').onclick = () => { if(!$('bDel').dataset.sure){ $('bDel').dataset.sure = 1; $('bDel').textContent = 'Tap again to confirm'; return; } delete mine[editing]; delete prefs[editing]; save('songs',mine); save('prefs',prefs); gather(); $('dAdd').close(); open(editing); };

icon(); size(); open(load('last','old-joe-clark'));
if('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(()=>{});
}
