// Test panel (tap the title five times), then start the game
function panel(){
  if($("admin").hidden)return;
  const l=LEVELS[level];
  let n=0,st=state;
  while(!st.over){const t=hint(l,st);if(t===null)break;st=play(l,st,t);n++;}
  $("left").textContent=state.over?"Level finished.":st.over==="win"?"Fastest win from here: "+n+(n===1?" move.":" moves."):"No way to win from here.";
  $("step").disabled=$("solve").disabled=!!state.over||st.over!=="win";
  $("stats").innerHTML=stats.map((x,k)=>"<tr><td>"+[k+1,x.moves,x.hints,x.undos,x.restarts,x.losses,x.won?Math.round(x.ms/1000)+"s":"-",x.won?"Yes":"No"].join("</td><td>")+"</td></tr>").join("");
}
function auto(){const t=hint(LEVELS[level],state);if(t===null)return false;helped=true;history.push(state);state=play(LEVELS[level],state,t);
  $("msg").textContent=state.over==="win"?"Won by the test panel.":"Moved by the test panel.";draw(true);return !state.over;}
function show(on){$("admin").hidden=!on;panel();}
[...$("jump").children].forEach((b,k)=>b.onclick=()=>load(k));
$("step").onclick=auto;
$("solve").onclick=()=>{while(auto());};
$("close").onclick=()=>show(false);
$("newtester").onclick=()=>{stats=blank();load(0);};
let taps=0,timer;
$("title").onclick=()=>{clearTimeout(timer);timer=setTimeout(()=>taps=0,1500);if(++taps===5){taps=0;show($("admin").hidden);}};
addEventListener("hashchange",()=>show(location.hash==="#admin"));
$("mute").onclick=()=>{toggleSound();$("mute").textContent="Sound: "+(soundOn?"on":"off");};
$("mute").textContent="Sound: "+(soundOn?"on":"off");
load(0);
show(location.hash==="#admin");
