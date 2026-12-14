// Chat follows the room, including rematches, independently of chess revisions.
const roomChat=(()=>{
  const mobile=matchMedia("(max-width:739px)");
  const sheet=$("chat-sheet"),dock=$("chat-dock"),panel=$("room-chat");
  const log=$("chat-log"),input=$("chat-input"),feedback=$("chat-status");
  let session=null,open=false,muted=false,unread=0,latest=0;
  function badges(){
    for(const badge of document.querySelectorAll(".chat-badge")){
      badge.textContent=unread>9?"9+":String(unread);
      badge.hidden=!unread;
    }
  }
  function read(){
    unread=0;badges();log.scrollTop=log.scrollHeight;
  }
  function select(chat){
    open=Boolean(session&&chat);
    $("moves-tab").setAttribute("aria-pressed",String(!open));
    $("chat-tab").setAttribute("aria-pressed",String(open));
    dock.hidden=!open||mobile.matches;
    if(session){
      $("move-history").hidden=open&&!mobile.matches;
      $("move-history").open=!open&&!mobile.matches;
    }
    if(open&&mobile.matches){
      $("more").open=false;
      sheet.append(panel);
      if(!sheet.open) sheet.showModal();
      $("chat-close").focus();
    }else{
      if(sheet.open) sheet.close();
      if(panel.parentNode!==dock) dock.append(panel);
    }
    if(open) read();
  }
  sheet.oncancel=event=>{event.preventDefault();select(false);};
  $("chat-close").onclick=$("moves-tab").onclick=()=>select(false);
  $("chat-mobile").onclick=$("chat-tab").onclick=()=>select(true);
  mobile.addEventListener("change",()=>{if(session) select(open);});
  document.addEventListener("visibilitychange",()=>{if(open&&!document.hidden) read();});

  function mute(value){
    muted=value;
    $("chat-mute").textContent=muted?"Unmute opponent":"Mute opponent";
    $("chat-mute").setAttribute("aria-pressed",String(muted));
    panel.classList.toggle("muted",muted);
    $("chat-empty").textContent=muted?"Opponent muted. Their messages and notifications are hidden.":"Only you and your friend can chat here. Messages expire with this room.";
    $("chat-empty").hidden=!muted&&log.childElementCount>0;
    read();
  }
  $("chat-mute").onclick=()=>{
    mute(!muted);
    try{sessionStorage.setItem("cq-muted-"+session.code,String(muted));}catch{}
  };
  function attach(room){
    const code=room?.ready?room.code:null;
    if(code===session?.code||(!session&&!code)) return;
    select(false);
    session=code?{code,busy:false}:null;
    $("chat-mobile").hidden=$("chat-tabs").hidden=!session;
    latest=0;input.value="";log.replaceChildren();feedback.textContent="";
    let saved=false;
    try{saved=code&&sessionStorage.getItem("cq-muted-"+code)==="true";}catch{}
    mute(Boolean(saved));
    setBusy(false);
    if(session){select(false);receive(room);}
  }
  function receive({code,messages}){
    if(!messages||session?.code!==code) return;
    let incoming=0,added=false;
    for(const m of messages){
      if(m.id<=latest) continue;
      latest=m.id;
      if(!m.mine&&muted) continue;
      const li=document.createElement("li"),name=document.createElement("b");
      li.className=m.mine?"mine":"theirs";
      name.textContent=m.mine?"You":"Friend";
      const body=document.createElement("span");
      body.dir="auto";body.textContent=m.body;
      li.append(name,body);log.append(li);added=true;
      if(!m.mine) incoming++;
      while(log.childElementCount>50) log.firstElementChild.remove();
    }
    if(!added) return;
    $("chat-empty").hidden=!muted;
    if(open&&!document.hidden) read();
    else if(incoming){unread+=incoming;badges();sound("chat");}
  }
  function setBusy(value){
    $("chat-send").disabled=value;
    for(const button of $("chat-quick").children) button.disabled=value;
  }
  async function send(body,typed=false){
    const target=session;
    if(!target||target.busy||!body.trim()) return;
    target.busy=true;setBusy(true);feedback.textContent="";
    try{
      const response=await roomRequest("chat",target.code,{message:body.trim()});
      if(session!==target) return;
      if(typed&&input.value===body) input.value="";
      receive(response);
    }catch(error){
      if(session===target) feedback.textContent=error.status?error.message:"Couldn’t confirm delivery. Check chat before retrying.";
    }finally{
      target.busy=false;
      if(session===target) setBusy(false);
    }
  }
  $("chat-form").onsubmit=event=>{event.preventDefault();send(input.value,true);};
  for(const phrase of ["Good luck!","Nice move!","Good game!","Rematch?","👏","😂","🤝","😮"]){
    const button=document.createElement("button");
    button.type="button";button.textContent=phrase;button.onclick=()=>send(phrase);
    $("chat-quick").append(button);
  }
  return {attach,receive,select,get latest(){return latest;},get desktopOpen(){return open&&!mobile.matches;}};
})();
