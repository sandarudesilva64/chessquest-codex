// Which levels are finished, saved in this browser as {levelId: fewest moves}
const unlocked=(levels,done,k)=>k===0||levels[k-1].id in done||levels[k].id in done;
const withWin=(done,id,moves)=>({...done,[id]:Math.min(moves,done[id]??Infinity)});
let done={};
try{done=JSON.parse(localStorage.getItem("progress"))||{};}catch(e){}
function store(){try{localStorage.setItem("progress",JSON.stringify(done));}catch(e){}}
function saveWin(id,moves){done=withWin(done,id,moves);store();}
function clearProgress(){done={};store();}
if(typeof module!=="undefined") module.exports={unlocked,withWin};
