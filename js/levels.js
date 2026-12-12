// To add a level, copy a block and edit it. The map is 6 rows of 6 squares:
//   N = your knight   p = pawn   T = tree   F = flag (exit)   . = empty
// id is used to save progress, so give each level its own and never change it.
// moving:true means the pawns move and can capture you.
const LEVELS=[
 {id:"escape", title:"Out of the forest",
  goal:"Your knight is lost. Get it to the flag. Trees block a square, but the knight can jump over them.",
  start:"Tap an orange dot to move.",
  win:"You escaped. Did you notice the L shape of each jump?",
  map:[".T...F",
       "T..T..",
       "..T...",
       ".T..T.",
       "...T..",
       "N...T."]},
 {id:"guards", title:"The sleeping guards",
  goal:"Capture all three guards by landing on them. They are asleep, so they will not move.",
  start:"A ring means you can capture.",
  win:"All three captured. A knight captures where it lands.",
  map:["p.....",
       ".T..p.",
       "....T.",
       "..T...",
       ".....p",
       "..N..."]},
 {id:"battle", title:"Your first battle",
  goal:"Capture all three pawns before one reaches the bottom row. They now fight back: red squares are where a pawn can capture you.",
  start:"You move first. Then one pawn moves.",
  win:"You won a real chess battle.",
  moving:true,
  map:["......",
       ".p.pp.",
       "......",
       "......",
       "......",
       "..N..."]}
];
// turn each map into square numbers (0 = top left)
for(const l of LEVELS){
  const squares=l.map.join("").split(""), all=c=>squares.flatMap((x,i)=>x===c?[i]:[]);
  l.knight=all("N")[0]; l.exit=all("F")[0]; l.trees=all("T"); l.foes=all("p");
}
if(typeof module!=="undefined") module.exports=LEVELS;
