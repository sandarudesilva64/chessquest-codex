const preferences={
  appearance:"system",volume:100,ambience:false,ambienceVolume:30,coordinates:true,legal:true,
  highlights:true,animations:true,drag:true
};
try{
  const saved=JSON.parse(localStorage.getItem("chessquest-settings"));
  for(const key of Object.keys(preferences)){
    if(typeof saved?.[key]===typeof preferences[key]) preferences[key]=saved[key];
  }
}catch{}
function applyPreferences(){
  const root=document.documentElement;
  if(preferences.appearance==="system") delete root.dataset.theme;
  else root.dataset.theme=preferences.appearance;
  for(const key of ["coordinates","legal","highlights","animations"]){
    root.toggleAttribute("data-hide-"+key,!preferences[key]);
  }
  $("ambience-label").textContent=preferences.ambienceVolume+"%";
  $("effect-preview").disabled=!soundOn||!preferences.volume;
  $("scene-preview").disabled=!soundOn||!preferences.ambienceVolume;
  questAudio.sync();
  $("volume-label").textContent=preferences.volume+"%";
}
for(const key of Object.keys(preferences)){
  const input=$(key);
  const field=input.type==="checkbox"?"checked":input.type==="range"?"valueAsNumber":"value";
  input[field]=preferences[key];
  input.oninput=()=>{
    preferences[key]=input[field];
    applyPreferences();
    try{
      localStorage.setItem("chessquest-settings",JSON.stringify(preferences));
      $("settings-status").textContent="";
    }catch{
      $("settings-status").textContent="Settings apply for this visit only. Browser storage is unavailable.";
    }
  };
}
applyPreferences();
$("effect-preview").onclick=()=>sound($("effect-choice").value,0,3);
$("scene-preview").onclick=()=>questAudio.sample($("scene-choice").value);

$("export-progress").onclick=()=>{
  const backup={format:"ChessQuest-1",stars:done,puzzles:extra.puzzles,daily:extra.daily,theme:extra.theme};
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:"application/json"}));
  link.download="ChessQuest-"+dailyDate()+".json";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
function validBackup(data){
  if(data?.format!=="ChessQuest-1"||!data.stars||typeof data.stars!=="object"||Array.isArray(data.stars)) return false;
  const ids=new Set(LEVELS.map(level=>level.id));
  return Object.entries(data.stars).every(([id,value])=>ids.has(id)&&[1,2,3].includes(value))
    &&Number.isSafeInteger(data.puzzles)&&data.puzzles>=0
    &&THEMES.some(theme=>theme.id===data.theme)
    &&Array.isArray(data.daily)&&data.daily.every(day=>typeof day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(day)
      &&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().startsWith(day));
}
$("import-progress").onclick=()=>$("progress-file").click();
$("progress-file").onchange=async event=>{
  const file=event.target.files[0];
  if(!file) return;
  event.target.value="";
  const status=$("transfer-status");
  let data;
  try{
    if(file.size>1000000) throw Error();
    data=JSON.parse(await file.text());
    if(!validBackup(data)) throw Error();
  }catch{
    status.textContent="Choose a valid ChessQuest progress file.";
    return;
  }
  if(!confirm("Merge progress and use the backup’s board theme? Your best scores will be kept.")) return;
  let merged={...done};
  for(const [id,stars] of Object.entries(data.stars)) merged=withStars(merged,id,stars);
  const updated={...extra,puzzles:Math.max(extra.puzzles,data.puzzles),
    daily:[...new Set([...extra.daily,...data.daily])],theme:data.theme};
  try{
    const previous=localStorage.getItem("stars");
    localStorage.setItem("stars",JSON.stringify(merged));
    try{
      localStorage.setItem("extra",JSON.stringify(updated));
    }catch(error){
      if(previous===null) localStorage.removeItem("stars");
      else localStorage.setItem("stars",previous);
      throw error;
    }
  }catch{
    status.textContent="Couldn’t save the import. Check browser storage and try again.";
    return;
  }
  done=merged;
  extra=updated;
  renderKingdom();
  status.textContent="Progress merged. Open Kingdom to see your scores and theme.";
};
