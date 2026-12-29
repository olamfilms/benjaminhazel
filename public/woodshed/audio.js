// Sample playback: guitar g40..g74, bass b28..b52, one file per pitch step
const Band = {
  ctx:null, buf:{g:{},b:{}}, bus:{}, vol:{lead:.9, guitar:.75, mando:.6, bass:.85, click:0},
  files: [], ready:null,
  fetchAll(){ // start downloading before the first tap
    const want = []; for(let m=40;m<=74;m+=2) want.push('g'+m); for(let m=28;m<=52;m+=3) want.push('b'+m);
    this.files = want.map(n => [n, fetch(`samples/${n}.mp3`).then(r => { if(!r.ok) throw Error(n); return r.arrayBuffer(); })]);
    this.files.forEach(f => f[1].catch(()=>{}));
  },
  start(){
    if(!this.ctx){
      try{ if(navigator.audioSession) navigator.audioSession.type='playback'; }catch(e){}
      const c = this.ctx = new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
      const comp = c.createDynamicsCompressor(); comp.threshold.value=-14; comp.ratio.value=3; comp.release.value=.18;
      const out = c.createGain(); out.gain.value=1.05; comp.connect(out); out.connect(c.destination);
      const n = c.sampleRate*.7|0, ir = c.createBuffer(2,n,c.sampleRate);
      for(let ch=0;ch<2;ch++){ const d=ir.getChannelData(ch); for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/n,4)*.35; }
      const rev = c.createConvolver(); rev.buffer=ir; const rg=c.createGain(); rg.gain.value=.22; rev.connect(rg); rg.connect(comp);
      const pans = {lead:.1, guitar:-.25, mando:.35, bass:0, click:0};
      for(const k in pans){
        const g = c.createGain(); g.gain.value=this.vol[k]; let tail=g;
        if(k==='mando'||k==='guitar'){ const f=c.createBiquadFilter(); f.type='highpass'; f.frequency.value= k==='mando'?320:90; g.connect(f); tail=f; }
        if(k==='bass'){ const f=c.createBiquadFilter(); f.type='peaking'; f.frequency.value=220; f.gain.value=4; g.connect(f); tail=f; }
        if(c.createStereoPanner){ const p=c.createStereoPanner(); p.pan.value=pans[k]; tail.connect(p); tail=p; }
        tail.connect(comp); if(k!=='bass'&&k!=='click') tail.connect(rev); this.bus[k]=g;
      }
      this.ready = Promise.all(this.files.map(async ([n,p]) => {
        const b = await new Promise(async (ok,no)=>{ try{ c.decodeAudioData(await p,ok,no); }catch(e){ no(e); } });
        const d = b.getChannelData(0); let pk=0; for(let i=0;i<d.length;i++) pk=Math.max(pk,Math.abs(d[i]));
        let i=0; while(i<d.length && Math.abs(d[i])<pk*.1) i++;
        b.at = Math.max(0,i/b.sampleRate-.003); this.buf[n[0]][+n.slice(1)] = b;
      }));
      this.ready.catch(()=>{ this.ctx=null; this.fetchAll(); });
    }
    if(this.ctx.state!=='running') this.ctx.resume();
    return this.ready;
  },
  setVol(k,v){ this.vol[k]=v; if(this.bus[k]) this.bus[k].gain.setTargetAtTime(v,this.ctx.currentTime,.02); },
  note(bus, inst, midi, t, len, gain, soft){
    const step = inst==='g'?2:3, lo = inst==='g'?40:28, hi = inst==='g'?74:52;
    const k = Math.min(hi, Math.max(lo, lo+Math.round((midi-lo)/step)*step)), b = this.buf[inst][k]; if(!b) return;
    const c=this.ctx, s=c.createBufferSource(), g=c.createGain();
    s.buffer=b; s.playbackRate.value=Math.pow(2,(midi-k)/12);
    if(soft){ g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(gain*.75,t+.012); } else g.gain.setValueAtTime(gain,t);
    g.gain.setTargetAtTime(0, t+len, .035);
    s.connect(g); g.connect(this.bus[bus]); s.start(t, b.at); s.stop(t+len+.3);
    this.live.add(s); s.onended=()=>this.live.delete(s);
  },
  live:new Set(),
  click(t,hi){ const c=this.ctx,o=c.createOscillator(),g=c.createGain(); o.type='triangle'; o.frequency.value=hi?1760:1180;
    g.gain.setValueAtTime(.5,t); g.gain.exponentialRampToValueAtTime(.001,t+.06); o.connect(g); return [o,g,()=>{o.start(t);o.stop(t+.08);this.live.add(o);o.onended=()=>this.live.delete(o);}]; },
  tick(t,hi,always){ const [o,g,go]=this.click(t,hi); g.connect(always?this.bus.count||(this.bus.count=this.mk()):this.bus.click); go(); },
  mk(){ const g=this.ctx.createGain(); g.gain.value=.7; g.connect(this.ctx.destination); return g; },
  stop(){ for(const s of this.live) try{ s.stop(); }catch(e){} this.live.clear(); }
};
Band.fetchAll();
