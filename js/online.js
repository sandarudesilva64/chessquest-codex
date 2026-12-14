let onlineRoom=null,onlineTimer=null,onlinePending=false,opponentAway=false;
let onlineSession,onlineClockAnchor=null,onlineClockTimer=null;
try{onlineSession=JSON.parse(sessionStorage.getItem("chessquest-online"));}catch{}
// Each room has a separate secret. Only the public code goes into the URL.
const seatKey="chessquest-seats";
function seats(){
  try{return JSON.parse(localStorage.getItem(seatKey))||{};}catch{return {};}
}
// Keep a separate record so simultaneous tabs cannot overwrite each other's seats.
function roomSeat(code){
  try{return JSON.parse(localStorage.getItem(seatKey+":"+code));}catch{return null;}
}
function savedSeat(code){
  return onlineSession?.code===code?onlineSession:roomSeat(code)||seats()[code];
}
function lastSeat(){
  const list=seats();
  if(onlineSession?.code) list[onlineSession.code]??=onlineSession;
  return Object.values(list).filter(s=>s?.code&&!s.finished&&(!s.updated||s.updated>Date.now()-86400000))
    .sort((a,b)=>(b.updated||0)-(a.updated||0))[0];
}
function storeSeat(code,seat){
  const list=seats();
  try{
    if(seat) localStorage.setItem(seatKey+":"+code,JSON.stringify(seat));
    else localStorage.removeItem(seatKey+":"+code);
    for(let i=localStorage.length-1;i>=0;i--){
      const key=localStorage.key(i);
      if(key?.startsWith(seatKey+":")&&roomSeat(key.slice(seatKey.length+1))?.updated<Date.now()-86400000)
        localStorage.removeItem(key);
    }
  }catch{}
  if(seat) list[code]=seat;
  else delete list[code];
  for(const key of Object.keys(list)){
    if(list[key].updated<Date.now()-86400000) delete list[key];
  }
  try{localStorage.setItem(seatKey,JSON.stringify(list));}catch{}
  if(seat||onlineSession?.code===code){
    onlineSession=seat;
    try{
      if(seat) sessionStorage.setItem("chessquest-online",JSON.stringify(seat));
      else sessionStorage.removeItem("chessquest-online");
    }catch{}
  }
}
async function roomRequest(action,code,fields={}){
  if(location.protocol==="file:") throw Error("Open the website to play online.");
  const response=await fetch("/api/rooms",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action,code,token:savedSeat(code)?.token,...fields}),
    signal:AbortSignal.timeout(12000)
  });
  if(!response.headers.get("content-type")?.includes("application/json"))
    throw Error("Online rooms are unavailable on this site.");
  const state=await response.json();
  if(!response.ok) throw Object.assign(Error(state.error),{status:response.status});
  return state;
}
function showRoomStatus(message){$("online-status").textContent=message;}
function setRoomSession(state,token){
  storeSeat(state.code,{code:state.code,token,updated:Date.now(),finished:!!state.ending});
}
function refreshOnlineLobby(){
  const seat=lastSeat();
  $("resume-room").hidden=!seat;
  $("resume-online").hidden=!seat;
}
function reconnectRoute(name){
  const code=onlineSession?.code||lastSeat()?.code;
  if(name!=="online-game"||!code) return false;
  enterRoom("state",code);
  return true;
}
function inviteFromHash(name){
  return /^room-([a-f0-9]{12})$/.exec(name)?.[1];
}
function showInvite(name){
  const code=inviteFromHash(name);
  if(!code) return false;
  showHome("online");
  $("room-code").value=code;
  if(savedSeat(code)) {enterRoom("state",code);return true;}
  showRoomStatus("You’ve been invited. Select Join room to play.");
  return true;
}
function onlineMatchMessage(state){
  const color=side=>side==="w"?"White":"Black";
  if(state.ending?.type==="draw") return state.ending.reason?"Draw by "+state.ending.reason+".":"Draw.";
  if(state.ending) return color(state.ending.winner)+(state.ending.type==="time"?" wins on time.":" wins by "+state.ending.type+".");
  if(!state.ready) return "Waiting for a friend to join.";
  return (state.side===state.turn?"Your turn":"Waiting for your opponent")+
    " · "+color(state.turn)+" to move."+(state.check?" "+color(state.turn)+" is in check.":"");
}
function onlineClockView(){
  if(!onlineClockAnchor) return null;
  const clock={...onlineClockAnchor.clock};
  if(clock.active) clock[clock.active]=Math.max(0,clock[clock.active]-(performance.now()-onlineClockAnchor.received));
  return clock;
}
function updateOnlineClock(clock){
  onlineClockAnchor=clock?{clock,received:performance.now()}:null;
  renderClocks(onlineClockView());
  clearInterval(onlineClockTimer);
  onlineClockTimer=clock?.active?setInterval(()=>renderClocks(onlineClockView()),100):null;
}
let reconnectNotice=false,noticeTimer;
function syncRoom(state){
  if(current?.kind!=="online"||onlineRoom?.code!==state.code||state.revision<onlineRoom.revision) return;
  roomChat.receive(state);
  updateOnlineClock(state.clock);
  const away=state.ready&&!state.ending&&(state.opponentAway??opponentAway);
  const changed=away!==opponentAway;
  opponentAway=away;
  if(changed||state.ending){
    clearTimeout(noticeTimer);
    reconnectNotice=changed&&!away&&!state.ending;
    if(reconnectNotice) noticeTimer=setTimeout(()=>{
      reconnectNotice=false;
      if($("room-connection").textContent==="Opponent reconnected.") $("room-connection").textContent="";
      if(current?.kind==="online") draw();
    },4000);
  }
  $("room-connection").textContent=away?"Opponent disconnected. Waiting for reconnection…":reconnectNotice?"Opponent reconnected.":"";
  if(state.revision===onlineRoom.revision){
    if(changed) draw();
    return;
  }
  if(state.ending&&!onlineRoom.ending){
    sound(!state.ending.winner?"back":state.ending.winner===state.side?"win":"lose",.15);
  }
  const swapped=state.side!==onlineRoom.side;
  setRoomSession(state,onlineSession.token);
  onlineRoom=state;
  if(swapped) $("board").dataset.flipped=String(state.side==="b");
  ctrl.syncOnline(state);
  $("msg").textContent=onlineMatchMessage(state);
  draw();
}
function scheduleRoomPoll(){
  clearTimeout(onlineTimer);
  if(current?.kind!=="online"||!onlineRoom) return;
  const code=onlineRoom.code;
  onlineTimer=setTimeout(async()=>{
    if(current?.kind!=="online"||onlineRoom?.code!==code) return;
    try{
      if(!onlinePending) await pollRoom(code);
    }catch(error){
      if(current?.kind==="online"&&onlineRoom?.code===code){
        if(error.status===404||error.status===403){
          storeSeat(code,null);go("online");showRoomStatus(error.message);
        }else $("room-connection").textContent="Connection interrupted. Reconnecting…";
      }
    }finally{
      if(current?.kind==="online"&&onlineRoom?.code===code) scheduleRoomPoll();
    }
  },onlineRoom.ready&&!onlineRoom.ending?2200:3500);
}
async function pollRoom(code){
  const state=await roomRequest("state",code,{chatAfter:roomChat.latest});
  if(current?.kind!=="online"||onlineRoom?.code!==code) return;
  syncRoom(state);
  return state;
}
function closeOnlineRoom(){
  clearTimeout(noticeTimer);reconnectNotice=false;
  roomChat.attach(null);
  clearTimeout(onlineTimer);onlineTimer=null;onlineRoom=null;opponentAway=false;
  if($("room-resign-dialog").open) $("room-resign-dialog").close("cancel");
  clearInterval(onlineClockTimer);onlineClockTimer=null;onlineClockAnchor=null;
}
async function enterRoom(action,code,privateKey){
  if(onlinePending) return;
  onlinePending=true;
  showRoomStatus(action==="create"?"Creating room…":"Opening room…");
  try{
    const fields=action==="create"?{control:$("online-time-control").value}:{};
    const keys=privateKey?[privateKey]:code?[...new Set([
      savedSeat(code)?.token,roomSeat(code)?.token,seats()[code]?.token
    ].filter(Boolean))]:[];
    let state,token;
    // Verify saved seats before trying to join. A full room must never grant
    // a seat on the strength of its public code.
    for(const key of keys){
      try{
        state=await roomRequest("state",code,{token:key});
        token=key;
        break;
      }catch(error){
        if(error.status!==403) throw error;
      }
    }
    if(!state){
      if(action==="state") throw Error("Seat not recognized. Check your private recovery code.");
      token=crypto.randomUUID().replaceAll("-","");
      state=await roomRequest(action,code,{...fields,token});
    }
    setRoomSession(state,token);
    $("recover-key").value="";
    $("seat-recovery").open=false;
    showRoomStatus("");
    if($("online").hidden) return;
    openGame({kind:"online",room:state});
    onlineRoom=state;
    updateOnlineClock(state.clock);
    scheduleRoomPoll();
  }catch(error){
    if(action==="join"&&error.status===409&&error.message.includes("two players")){
      $("seat-recovery").open=true;
      showRoomStatus("Both seats are taken. Use the original browser or your private recovery code. If neither is available, start a new room.");
      return;
    }
    if(error.status===404&&code){
      storeSeat(code,null);
      refreshOnlineLobby();
    }
    showRoomStatus(error.message);
  }
  finally{onlinePending=false;}
}
async function onlineAction(action,move){
  if(onlinePending||!onlineRoom) return;
  const {code,revision,round}=onlineRoom;
  onlinePending=true;
  try{
    let state;
    try{state=await roomRequest(action,code,{revision,round,move});}
    catch(error){
      if(error.status!==409||!["rematch","offer_draw"].includes(action)) throw error;
      const latest=await pollRoom(code);
      if(!latest) return;
      state=latest;
      if(latest.round===round){
        if(action==="rematch") state=await roomRequest(action,code,{round});
        else if(latest.ready&&!latest.ending&&!latest.drawOffer)
          state=await roomRequest(action,code,{round,revision:latest.revision});
      }
    }
    syncRoom(state);
    if(current?.kind==="online"&&onlineRoom?.code===code) $("room-feedback").textContent="";
  }catch(error){
    if(current?.kind==="online"&&onlineRoom?.code===code){
      $("room-feedback").textContent=error.message;
      $("msg").textContent=onlineMatchMessage(onlineRoom);
    }
  }finally{onlinePending=false;}
}
function setupOnline(){
  if(onlineSession?.token&&!onlineSession.updated) storeSeat(onlineSession.code,{...onlineSession,updated:Date.now()});
  $("room-offer-draw").onclick=()=>onlineAction("offer_draw");
  $("room-accept-draw").onclick=()=>onlineAction("accept_draw");
  $("room-decline-draw").onclick=()=>onlineAction("decline_draw");
  $("room-rematch").onclick=()=>{
    if(current?.kind==="online") onlineAction("rematch");
    else if(current?.kind==="play"&&ctrl.view().over) $("next").click();
  };
  addEventListener("online",()=>{if(onlineRoom){$("room-connection").textContent="Reconnecting…";scheduleRoomPoll();}});
  addEventListener("offline",()=>{if(onlineRoom) $("room-connection").textContent="You’re offline. The room will reconnect when you’re back online.";});
  $("recover-form").onsubmit=event=>{
    event.preventDefault();
    const match=/^([a-f0-9]{12})\.([a-f0-9]{32})$/.exec($("recover-key").value.trim().toLowerCase());
    if(!match) return showRoomStatus("Paste the complete private recovery code, not the room code.");
    enterRoom("state",match[1],match[2]);
  };
  $("copy-seat").onclick=async()=>{
    if(!onlineRoom||!confirm("Keep this private. Anyone with this code can play as you and read room chat. Copy to clipboard?")) return;
    const code=onlineRoom.code;
    const key=code+"."+savedSeat(code).token;
    try{
      await navigator.clipboard.writeText(key);
      if(onlineRoom?.code===code) $("room-feedback").textContent="Private recovery code copied. Keep it safe.";
    }catch{prompt("Save privately. Never share this code.",key);}
  };
  $("create-room").onclick=()=>enterRoom("create");
  $("join-room").onsubmit=event=>{
    event.preventDefault();
    enterRoom("join",$("room-code").value.trim().toLowerCase());
  };
  $("resume-online").onclick=$("resume-room").onclick=()=>{
    const seat=lastSeat();
    go("online");
    if(seat) enterRoom("state",seat.code);
  };
  addEventListener("storage",e=>{if(e.key===seatKey) refreshOnlineLobby();});
  $("room-invite").onclick=async()=>{
    const link=new URL(location.pathname,location.origin);
    const code=onlineRoom.code;
    link.hash="room-"+code;
    try{
      await navigator.clipboard.writeText(link.href);
      $("room-feedback").textContent="Invite link copied.";
    }catch{$("room-feedback").textContent="Share room code "+code+".";}
  };
  $("room-show-result").onclick=()=>showRoomResult(true);
  $("room-dismiss-result").onclick=()=>showRoomResult(false);
  $("room-result-overlay").addEventListener("keydown",event=>{
    if(event.key==="Escape") showRoomResult(false);
  });
  $("room-review").onclick=()=>{
    showRoomResult(false);
    $("review-game").click();
  };
  const resignDialog=$("room-resign-dialog");
  $("room-resign").onclick=()=>{
    resignDialog.returnValue="cancel";
    resignDialog.showModal();
  };
  resignDialog.addEventListener("close",()=>{
    if(resignDialog.returnValue==="resign"&&onlineRoom&&!onlineRoom.ending) onlineAction("resign");
  });
}
