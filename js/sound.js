// Small generated beeps, so there are no audio files to manage
let soundOn=true, audio;
try{soundOn=localStorage.getItem("sound")!=="off";}catch(e){}
function toggleSound(){soundOn=!soundOn;try{localStorage.setItem("sound",soundOn?"on":"off");}catch(e){}}
function sound(name){
  if(!soundOn||preferences.volume===0) return;
  try{
    audio=audio||new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state!=="running") audio.resume(); // some browsers start audio paused
    const notes={move:[523],check:[784,494],capture:[659,988],win:[523,659,784,1047],lose:[440,330,220],no:[196],hint:[784],back:[392]}[name];
    notes.forEach((f,k)=>{
      const o=audio.createOscillator(), g=audio.createGain(), t=audio.currentTime+k*.13;
      o.type="triangle"; o.frequency.value=f;
      g.gain.setValueAtTime(.5*preferences.volume/100,t); g.gain.exponentialRampToValueAtTime(.001,t+.25);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t+.26);
    });
  }catch(e){}
}
