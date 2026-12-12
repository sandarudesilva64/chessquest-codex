// Stars per level, saved in this browser
const unlocked=(levels,done,k)=>k===0||levels[k-1].id in done||levels[k].id in done;
const rate=(extra)=>extra<=0?3:extra<=2?2:1;  // extra moves or mistakes
const withStars=(done,id,stars)=>({...done,[id]:Math.max(stars,done[id]||0)});
let done={}, extra={puzzles:0,theme:"forest"};
function loadProgress(levels){
  try{
    done=JSON.parse(localStorage.getItem("stars"))||{};
    extra={...extra,...JSON.parse(localStorage.getItem("extra"))};
    // progress from the earlier version counts as finished
    const old=JSON.parse(localStorage.getItem("progress"))||{};
    for(const l of levels) if(l.id in old&&!(l.id in done)) done[l.id]=2;
  }catch(e){}
}
function store(){try{localStorage.setItem("stars",JSON.stringify(done));localStorage.setItem("extra",JSON.stringify(extra));}catch(e){}}
function saveStars(id,stars){done=withStars(done,id,stars);store();}
function clearProgress(){done={};extra={puzzles:0,theme:"forest"};try{localStorage.removeItem("progress");}catch(e){}store();}
const totalStars=()=>Object.values(done).reduce((a,b)=>a+b,0);
if(typeof module!=="undefined") module.exports={unlocked,rate,withStars};
