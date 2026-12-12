// The unfinished full-board match, so leaving or refreshing doesn't lose it
let savedMatch=null;
try{savedMatch=JSON.parse(localStorage.getItem("match"));}catch(e){}
function keepMatch(match){
  savedMatch=match;
  try{match?localStorage.setItem("match",JSON.stringify(match)):localStorage.removeItem("match");}catch(e){}
}
