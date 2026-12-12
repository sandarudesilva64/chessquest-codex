// Generate short, solver-checked puzzles with a fallback for each objective.
const PIECES={N:"knight",R:"rook",B:"bishop",Q:"queen",K:"king"};
const PUZZLE_MODES={
  capture:{
    title:"Capture the guards",start:"A ring marks a capture.",
    fallback:["p.....",".T..p.","....T.","..T...",".....p","..N..."]
  },
  escape:{
    title:"Reach the flag",goal:"flag",safe:true,
    text:"Guide your king to the flag. Red squares are under attack.",
    start:"The king can only step onto safe squares.",
    fallback:[".....F","r..T..","......","..T...","......","K....b"]
  },
  protect:{
    title:"Protect your team",moving:true,
    text:"Capture the advancing pawns with your rook and knight. Keep both heroes safe and stop any pawn from reaching the bottom.",
    start:"The pawns move after you. Check the red squares before picking a move.",
    fallback:["......",".pppp.","......","......","......",".R..N."]
  }
};

function puzzleLayout(mode,random){
  const grid=Array(36).fill(".");
  function drop(piece,first=0,end=36){
    const open=[];
    for(let i=first;i<end;i++) if(grid[i]===".") open.push(i);
    grid[open[Math.floor(random()*open.length)]]=piece;
  }
  if(mode==="escape"){
    drop("K",30);drop("F",0,6);drop("r",6,30);drop("b",6,36);
    for(let i=0;i<4;i++) drop("T",6,30);
  }else if(mode==="protect"){
    drop("R",30);drop("N",30);drop("p",6,12);drop("p",6,12);drop("p",6,12);
  }else{
    drop("NRBQK"[Math.floor(random()*5)]);
    for(let i=0;i<3;i++) drop("p");
    for(let i=0;i<5;i++) drop("T");
  }
  return Array.from({length:6},(_,row)=>grid.slice(row*6,row*6+6).join(""));
}

function makePuzzle(random=Math.random,mode="capture"){
  if(!Object.hasOwn(PUZZLE_MODES,mode)) mode="capture";
  const {fallback,...options}=PUZZLE_MODES[mode];
  function level(map){
    const piece=PIECES[map.join("").match(/[NRBQK]/)[0]];
    return {id:"puzzle",...options,map,win:"Solved!",
      text:options.text||"Capture all three pawns with your "+piece+"."};
  }
  const attempts=mode==="protect"?8:24;
  for(let i=0;i<attempts;i++){
    const candidate=level(puzzleLayout(mode,random));
    const path=solve(candidate,setup(candidate));
    if(path&&path.length>=3&&path.length<=12) return candidate;
  }
  return level(fallback);
}
// A local calendar date gives everyone the same board for that date.
function dailyDate(date=new Date()){
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}
function dailyPuzzle(day){
  const date=Number(day.replaceAll("-",""));
  let seed=date;
  const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;
  const modes=Object.keys(PUZZLE_MODES);
  const dayNumber=Math.floor(Date.parse(day+"T00:00:00Z")/86400000);
  const level=makePuzzle(random,modes[dayNumber%modes.length]);
  return {...level,title:"Daily challenge · "+level.title};
}
if(typeof module!=="undefined") module.exports={makePuzzle,dailyDate,dailyPuzzle};