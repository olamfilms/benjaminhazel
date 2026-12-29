// Song text -> bars, chord shapes, transposing, and the backup guitar part.
const OPEN = {E:40, A:45, D:50, G:55, B:59, e:64};
const STR = ['e','B','G','D','A','E'];            // top line of the tab first
const PC = {C:0,'C#':1,Db:1,D:2,'D#':3,Eb:3,E:4,F:5,'F#':6,Gb:6,G:7,'G#':8,Ab:8,A:9,'A#':10,Bb:10,B:11};
const NAMES = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const KEYS = ['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const CHORD = /^([A-G][#b]?)(maj7|m7b5|dim7?|sus[24]|add9|m7|m6|m|7|6|9|5)?(?:\/([A-G][#b]?))?$/;
const TOK = /^[hps]?[EADGBe]\d{1,2}(\+[hps]?[EADGBe]\d{1,2})*$/;

// strings low to high, x = not played
const SHAPES = {C:'x32010',C7:'x32310',D:'xx0232',D7:'xx0212',Dm:'xx0231',E:'022100',E7:'020100',Em:'022000',Em7:'020000',
  F:'133211',G:'320003',G7:'320001',A:'x02220',A7:'x02020',Am:'x02210',Am7:'x02010',B7:'x21202',Bm:'x24432',Bb:'x13331',B:'x24442',
  'F#m':'244222','F#':'244322',Cm:'x35543',Gm:'355333',Fm:'133111','C#m':'x46654'};
// alternate bass note for the second boom
const ALT = {G:'D0',G7:'D0',C:'D2',C7:'D2',D:'A0',D7:'A0',Dm:'A0',A:'E0',A7:'E0',Am:'E0',Am7:'E0',E:'A2',E7:'A2',Em:'A2',Em7:'A2',F:'A3',B7:'E2',Bm:'E2',B:'E2',Bb:'D3'};

function chordParts(n){ const m = CHORD.exec(n); return m && {root:m[1], q:m[2]||'', pc:PC[m[1]], bass:m[3]}; }
function shapeOf(name){
  const c = chordParts(name); if(!c) return [null,null,null,null,null,null];
  const k = NAMES[c.pc] + c.q;
  for(const key of [c.root+c.q, k]) if(SHAPES[key]) return [...SHAPES[key]].map(x => x==='x'?null:+x);
  const min = /^m(?!aj)/.test(c.q), sev = /7|9/.test(c.q) && c.q!=='maj7';
  const e = (c.pc-4+12)%12, a = (c.pc-9+12)%12;
  if(e && e<=a || !a) return (min ? (sev?[0,2,0,0,0,0]:[0,2,2,0,0,0]) : (sev?[0,2,0,1,0,0]:[0,2,2,1,0,0])).map(f=>f+e);
  return [null, ...(min ? (sev?[0,2,0,1,0]:[0,2,2,1,0]) : (sev?[0,2,0,2,0]:[0,2,2,2,0])).map(f=>f+a)];
}

function parseSong(text){
  const s = {title:'', shapes:'G', capo:0, time:'4/4', tempo:90, about:'', sections:[], pickup:null, text};
  let sec = null; const err = m => { throw new Error(m); };
  const bars = v => v.replace(/^\||\|$/g,'').split('|').map(b => b.trim().split(/\s+/).filter(Boolean));
  const tabBars = (v, where) => bars(v).map((b,i) => {
    if(!b.length) err(`${where}: tab bar ${i+1} is empty. Use . for silence.`);
    for(const t of b) if(t!=='.' && !TOK.test(t)) err(`${where}: "${t}" isn't a tab note. Use string then fret, like B3 or e0.`);
    return b; });
  text = text.replace(/```\w*/g,'').replace(/\u2019/g,"'").replace(/\r/g,'');
  for(const raw of text.split('\n')){
    const line = raw.trim(); if(!line) continue;
    let m = /^\[(.+?)(?:\s*[x×]\s*(\d+))?\]$/.exec(line);
    if(m){ sec = {name:m[1].trim(), reps:Math.min(8, Math.max(1, +(m[2]||1))), chords:[], tab:[], last:null}; s.sections.push(sec); continue; }
    m = /^(\w+)\s*:\s*(.*)$/.exec(line);
    if(!m){ if(!s.title && !sec) continue; err(`Can't read this line: "${line.slice(0,40)}"`); }
    const k = m[1].toLowerCase(), v = m[2].trim();
    if(sec && k==='chords'){ for(const [i,b] of bars(v).entries()){
        if(!b.length) err(`${sec.name}: chord bar ${i+1} is empty.`);
        for(const c of b) if(c!=='.' && !CHORD.test(c)) err(`${sec.name}: "${c}" isn't a chord I know.`);
        if(b[0]==='.') err(`${sec.name}: a chord bar can't start with a dot.`);
        sec.chords.push(b); } }
    else if(sec && k==='tab') sec.tab.push(...tabBars(v, sec.name));
    else if(sec && k==='last') sec.last = tabBars(v, sec.name)[0];
    else if(k==='pickup') s.pickup = tabBars(v,'Pickup')[0];
    else if(k==='capo') s.capo = Math.min(11, Math.max(0, parseInt(v)||0));
    else if(k==='tempo') s.tempo = Math.min(200, Math.max(30, parseInt(v)||90));
    else if(k==='shapes'){ if(PC[v]===undefined) err(`"${v}" isn't a key. Use G, C or D.`); s.shapes = v; }
    else if(k==='time'){ if(!/^(4\/4|2\/2|2\/4|3\/4)$/.test(v)) err('Time has to be 4/4 or 3/4.'); s.time = v==='3/4' ? v : '4/4'; }
    else if(k==='title'||k==='about') s[k] = v;
    else if(k!=='key') err(`I don't know "${k}:"`);
  }
  if(!s.title) err('The song needs a title: line.');
  if(!s.sections.length) err('The song needs at least one section, like [A part x2].');
  for(const c of s.sections){
    if(!c.chords.length) err(`${c.name} has no chords.`);
    if(c.tab.length && c.tab.length!==c.chords.length) err(`${c.name} has ${c.chords.length} bars of chords but ${c.tab.length} bars of tab.`);
  }
  s.hasTab = s.sections.some(c => c.tab.length);
  s.beats = s.time==='3/4' ? 3 : 4;                 // quarter notes in a bar
  s.pulse = s.time==='3/4' ? 3 : 2;                 // metronome beats in a bar
  return s;
}

const place = b => b.map((t,i) => ({t, p:i/b.length})).filter(x => x.t!=='.');
function notesOf(b){
  if(!b) return [];
  return place(b).map(({t,p}) => ({p, up: Math.round(p*b.length)%2===1 && b.length>=6,
    at: t.split('+').map(x => { const m = /^([hps]?)([EADGBe])(\d+)$/.exec(x); return {s:m[2], f:+m[3], leg:m[1]}; })}));
}
const tr = (name,n) => name.replace(/[A-G][#b]?/g, r => NAMES[(PC[r]+n+120)%12]);

// Refinger one pitch in open position
function finger(m){
  for(const s of STR) if(m>=OPEN[s] && (m-OPEN[s]<=4 || s==='e')) return {s, f:m-OPEN[s]};
  return {s:'E', f:Math.max(0,m-40)};
}

// Bars of the song written for a given chord-shape key
function buildSong(song, shapes){
  const up = (PC[shapes]-PC[song.shapes]+12)%12;
  const raw = song.sections.flatMap(c => [...c.tab, c.last].filter(Boolean)).concat(song.pickup?[song.pickup]:[]);
  const ps = raw.flatMap(b => notesOf(b)).flatMap(n => n.at.map(a => OPEN[a.s]+a.f));
  const shift = up===0 ? 0 : (ps.length && Math.min(...ps)+up-12>=40 ? up-12 : up);
  const mv = b => notesOf(b).map(n => up===0 ? n : {...n, at:n.at.map(a => ({...finger(OPEN[a.s]+a.f+shift), leg:a.leg}))});
  const bars = []; const secs = [];
  song.sections.forEach((c,si) => {
    secs.push({name:c.name, reps:c.reps, from:bars.length, len:c.chords.length});
    c.chords.forEach((b,i) => bars.push({sec:si, i,
      chords: place(b).map(x => ({name:tr(x.t,up), p:x.p})),
      notes: mv(c.tab[i]), last: i===c.chords.length-1 && c.last ? mv(c.last) : null}));
  });
  return {bars, secs, pickup: mv(song.pickup)};
}
const nameAt = (bar,p) => { let n = bar.chords[0].name; for(const c of bar.chords) if(c.p<=p+1e-6) n = c.name; return n; };

function bassNote(name, alt){
  const sh = shapeOf(name), low = ['E','A','D','G','B','e'];
  let i = sh.findIndex(x => x!==null); if(i<0) return {s:'E',f:3};
  if(alt){
    if(ALT[name]) return {s:ALT[name][0], f:+ALT[name].slice(1)};
    return {s:low[i+1], f:sh[i+1]};
  }
  return {s:low[i], f:sh[i]};
}
function strumNotes(name){
  const sh = shapeOf(name), low = ['E','A','D','G','B','e'];
  return [2,3,4,5].filter(i => sh[i]!==null).map(i => ({s:low[i], f:sh[i], leg:''})).slice(-4);
}
// Two scale notes that walk into the next chord's root
function walk(from, to, keyPc){
  const scale = [0,2,4,5,7,9,10,11], a = OPEN[from.s]+from.f, b = OPEN[to.s]+to.f, dir = a<b ? -1 : 1, out = [];
  let m = b;
  while(out.length<2){ m += dir; const d = (m-keyPc+120)%12; if(d===10 || !scale.includes(d)) continue; if(m<40){ return null; } out.unshift(m); }
  return out.map(finger);
}
// Boom-chuck guitar for one bar. next = first chord of the following bar
function backup(bar, next, beats, keyPc, runs){
  const out = [], q = 1/beats, b0 = nameAt(bar,0);
  const boom = (p,n) => out.push({p, up:false, boom:true, at:[{...n, leg:''}]});
  const chuck = (p,c) => out.push({p, up:false, strum:true, at:strumNotes(c)});
  boom(0, bassNote(b0,false));
  if(beats===3){
    const w = runs && next && next!==b0 && bar.chords.length===1 && walk(bassNote(b0), bassNote(next), keyPc);
    if(w && bar.i%4===3){ boom(q,w[0]); boom(2*q,w[1]); } else { chuck(q,nameAt(bar,q)); chuck(2*q,nameAt(bar,2*q)); }
    return out;
  }
  chuck(q, nameAt(bar,q));
  const b2 = nameAt(bar,.5);
  const w = runs && next && next!==b0 && bar.chords.length===1 && bar.i%2===1 && walk(bassNote(b0), bassNote(next), keyPc);
  if(w){ boom(.5,w[0]); boom(.75,w[1]); }
  else { boom(.5, bassNote(b2, b2===b0)); chuck(.75, nameAt(bar,.75)); }
  return out;
}
if(typeof module!=='undefined') module.exports = {parseSong, buildSong, backup, shapeOf, OPEN, PC, nameAt, STR};
