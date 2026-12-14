// One audio graph, unlocked by a gesture. Effects and chapter ambience have separate buses.
let soundOn=true;
try{soundOn=localStorage.getItem("sound")!=="off";}catch{}
const questAudio=(()=>{
  let ctx,fx,bed,noiseBuffer,world=null,loop,timer,previewTimer,preview=null,active=null;
  const last={w:null,b:null};
  function unlock(){
    if(!soundOn||document.hidden||ctx?.state==="running") return;
    try{
      if(!ctx){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio) return;
        ctx=new Audio();
        fx=ctx.createGain();bed=ctx.createGain();
        fx.connect(ctx.destination);bed.connect(ctx.destination);
        noiseBuffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
        const data=noiseBuffer.getChannelData(0);
        for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
        sync();
      }
      if(ctx.state!=="running") ctx.resume().catch(()=>{});
    }catch{}
  }
  for(const event of ["click","keydown","pointerup"]) document.addEventListener(event,unlock,true);

  // A short envelope prevents clicks, including when multiple notes overlap.
  function voice(node,bus,delay,length,level,attack=.005){
    const t=ctx.currentTime+delay,g=ctx.createGain();
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(level,t+attack);
    g.gain.exponentialRampToValueAtTime(.00001,t+length);
    g.connect(bus);
    node.start(t);node.stop(t+length+.01);
    return g;
  }
  function tone(hz,delay,length,level,end=hz,bus=fx,attack=.005){
    const o=ctx.createOscillator(),t=ctx.currentTime+delay;
    o.frequency.setValueAtTime(hz,t);
    o.frequency.exponentialRampToValueAtTime(end,t+length);
    o.connect(voice(o,bus,delay,length,level,attack));
  }
  function noise(hz,delay,length,level,bus=fx,attack=.003){
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    src.buffer=noiseBuffer;src.loop=true;
    filter.type="bandpass";filter.frequency.value=hz;filter.Q.value=.85;
    src.connect(filter).connect(voice(src,bus,delay,length,level,attack));
  }
  function knock(t,heavy=false,scale=1){
    const base=(heavy?215:345)*(1+Math.random()*.06);
    tone(base,t,.115,.22*scale,base*.7);
    tone(base*2.6,t,.058,.09*scale,base*2);
    noise(heavy?1450:2200,t,.07,.29*scale);
  }
  function bell(f,t,length=.55,level=.105){
    tone(f,t,length,level);
    tone(f*2.01,t,length*.53,level*.26);
  }
  function effect(name,delay=0,stars=0){
    if(!soundOn||!preferences.volume||document.hidden) return;
    unlock();if(!fx) return;
    const run=(notes,step,start=delay)=>notes.forEach((f,i)=>bell(f,start+i*step));
    switch(name){
      case "move":knock(delay);break;
      case "capture":knock(delay,true);knock(delay+.048,false,.6);break;
      case "castle":knock(delay);knock(delay+.135,true);break;
      case "knight":[0,.075,.18].forEach((d,i)=>knock(delay+d,i!==1,.58));break;
      case "promotion":run([523,659,784,1047,1568],.066);break;
      case "chat":bell(740,delay,.18,.045);bell(988,delay+.08,.24,.04);break;
      case "check":run([988,740],.1);break;
      case "low":run([880,880],.19);break;
      case "flag":run([1047,1568,2093],.07);break;
      case "victory":
        run([392,523,659,784,1047],.13);
        bell(523,delay+.52,.8,.07);
        run([1047,1319,1568].slice(0,stars),.18,delay+.95);break;
      case "win":run([523,659,784,1047],.12);break;
      case "lose":run([440,330,220],.14);break;
      case "no":tone(250,delay,.24,.12,155);break;
      case "hoot":
        tone(490,delay,.25,.13,390,fx,.04);
        tone(445,delay+.29,.51,.14,340,fx,.08);break;
      case "hint":bell(784,delay,.16,.055);break;
      case "back":tone(425,delay,.18,.09,340);break;
    }
  }

  function detail(){
    if(active==="forest"){
      tone(1730,0,.21,.09,2840,bed,.04);
      tone(2320,.22,.24,.07,1680,bed,.035);
    }else if(active==="fortress"){
      for(let i=0;i<6;i++) noise(1100+Math.random()*1600,Math.random()*1.8,.08,.15,bed);
    }else{
      noise(85,0,3,.75,bed,.26);
      [0,.46,.92].forEach((d,i)=>tone(147,d,1.9,.09/(i+1),110,bed,.16));
    }
    timer=setTimeout(detail,active==="fortress"?2100:5500+Math.random()*4500);
  }
  function sync(){
    if(!ctx||!fx||!bed) return;
    const enabled=soundOn&&!document.hidden;
    const next=enabled&&preferences.ambienceVolume?(preview||(preferences.ambience&&world)||null):null;
    fx.gain.setTargetAtTime(enabled?preferences.volume/100:0,ctx.currentTime,.012);
    bed.gain.setTargetAtTime(next?preferences.ambienceVolume/100:0,ctx.currentTime,.03);
    if(next===active) return;
    clearTimeout(timer);
    if(loop){loop.stop();loop=null;}
    bed.disconnect();bed=ctx.createGain();bed.connect(ctx.destination);
    active=next;if(!active) return;
    bed.gain.setValueAtTime(0,ctx.currentTime);bed.gain.linearRampToValueAtTime(preferences.ambienceVolume/100,ctx.currentTime+.28);
    loop=ctx.createBufferSource();loop.buffer=noiseBuffer;loop.loop=true;
    const filter=ctx.createBiquadFilter(),level=ctx.createGain();
    filter.type="lowpass";filter.frequency.value={forest:2200,fortress:560,keep:190}[active];
    level.gain.value=active==="forest" ? .12 : .28;
    loop.connect(filter).connect(level).connect(bed);loop.start();detail();
  }
  function setWorld(value){
    preview=null;clearTimeout(previewTimer);world=value;
    last.w=last.b=null;sync();
  }
  function sample(value){
    if(!soundOn) return;
    unlock();preview=value;sync();clearTimeout(previewTimer);
    previewTimer=setTimeout(()=>{preview=null;sync();},4000);
  }
  function clock(value,side){
    if(!value) return;
    for(const color of ["w","b"]){
      if(value.active===color&&(!side||side===color)&&last[color]>10000&&value[color]<=10000&&value[color]>0) effect("low");
      last[color]=value[color];
    }
  }
  document.addEventListener("visibilitychange",sync);
  return {sync,effect,setWorld,sample,clock,unlock};
})();
function toggleSound(){
  soundOn=!soundOn;
  try{localStorage.setItem("sound",soundOn?"on":"off");}catch{}
  if(soundOn) questAudio.unlock();
  questAudio.sync();
}
function sound(...args){questAudio.effect(...args);}
function playChessMove(move,check){
  if(move.promotion) sound("promotion");
  else if(/[kq]/.test(move.flags)) sound("castle");
  else sound(move.captured?"capture":"move");
  if(check) sound("check",move.promotion ? .34 : .1);
}
