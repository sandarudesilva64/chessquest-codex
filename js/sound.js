// Small generated beeps, so there are no audio files to manage
let soundOn=true, audio;
try{soundOn=localStorage.getItem("sound")!=="off";}catch(e){}
function toggleSound(){soundOn=!soundOn;try{localStorage.setItem("sound",soundOn?"on":"off");}catch(e){}}
function sound(name){
  if(!soundOn) return;
  try{
    audio=audio||new (window.AudioContext||window.webkitAudioContext)();
    const notes={move:[330],capture:[440,660],win:[523,659,784,1047],lose:[330,247,165]}[name];
    notes.forEach((f,k)=>{
      const o=audio.createOscillator(), g=audio.createGain(), t=audio.currentTime+k*.11;
      o.type="triangle"; o.frequency.value=f;
      g.gain.setValueAtTime(.15,t); g.gain.exponentialRampToValueAtTime(.001,t+.14);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t+.15);
    });
  }catch(e){}
}
