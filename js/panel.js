// Test panel (tap the title five times), then start the game
// numbers for the level being played
function solution(){
  if($("game").hidden){$("left").textContent="Pick a level.";return false;}
  const l=LEVELS[level];
  let n=0,st=state;
  while(!st.over){const t=hint(l,st);if(t===null)break;st=play(l,st,t);n++;}
  $("left").textContent=state.over?"Level finished.":st.over==="win"?"Fastest win from here: "+n+(n===1?" move.":" moves."):"No way to win from here.";
  return !state.over&&st.over==="win";
}
function panel(){
  if($("admin").hidden)return;
  $("step").disabled=$("solve").disabled=!solution();
  $("stats").innerHTML=stats.map((x,k)=>"<tr><td>"+[k+1,x.moves,x.hints,x.undos,x.restarts,x.losses,x.won?Math.round(x.ms/1000)+"s":"-",x.won?"Yes":"No"].join("</td><td>")+"</td></tr>").join("");
}
function auto(){const t=hint(LEVELS[level],state);if(t===null)return false;helped=true;history.push(state);state=play(LEVELS[level],state,t);
  $("msg").textContent=state.over==="win"?"Won by the test panel.":"Moved by the test panel.";draw(true);moveSound();return !state.over;}
function show(on){$("admin").hidden=!on;panel();}
[...$("jump").children].forEach((b,k)=>b.onclick=()=>load(k));
$("step").onclick=auto;
$("solve").onclick=()=>{const go=()=>{if(!$("game").hidden&&auto())setTimeout(go,350);};go();}; // one move at a time, so each can be seen and heard
$("close").onclick=()=>show(false);
$("newtester").onclick=()=>{stats=blank();clearProgress();showMap();};
let taps=0,timer;
const secretTap=()=>{clearTimeout(timer);timer=setTimeout(()=>taps=0,1500);if(++taps===5){taps=0;show($("admin").hidden);}};
$("title").onclick=$("maptitle").onclick=secretTap;
addEventListener("hashchange",()=>show(location.hash==="#admin"));
const mutes=[...document.querySelectorAll(".mute")];
const labelMutes=()=>mutes.forEach(b=>b.textContent="Sound: "+(soundOn?"on":"off"));
mutes.forEach(b=>b.onclick=()=>{toggleSound();labelMutes();sound("capture");}); // the beep confirms sound works
labelMutes();
showMap();
show(location.hash==="#admin");
