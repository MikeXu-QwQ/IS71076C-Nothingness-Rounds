const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const collapseThreshold = 100;

let globalState = {
  instability: 0,
  words: [],
  collapsed: false
};

const wordSets = [
  {
    positive:["protection","care","safety","help","defense","support"],
    neutral:["joke","nothing","remark","gesture","phrase"],
    negative:["blame","anger","fear","threat","pressure"]
  },
  {
    positive:["authority","security","purity","justice"],
    neutral:["directive","signal","tone","position"],
    negative:["retaliation","force","division","conflict"]
  },
  {
    positive:["absolute order","total safety"],
    neutral:["structure","system"],
    negative:["eradicate","collapse","void"]
  }
];

function getStage(){
  return Math.min(Math.floor(globalState.instability/33),2);
}

function spawnWords(){
  globalState.words=[];
  let set = wordSets[getStage()];
  for(let type in set){
    set[type].forEach(text=>{
      globalState.words.push({
        id:Math.random().toString(36).substr(2,9),
        text,
        type,
        x:Math.random(),
        y:Math.random(),
        vx:(Math.random()-0.5)*0.002,
        vy:(Math.random()-0.5)*0.002
      });
    });
  }
}

spawnWords();

setInterval(()=>{
  if(globalState.collapsed) return;

  globalState.words.forEach(w=>{
    w.x+=w.vx;
    w.y+=w.vy;

    let margin = 0.05;

if(w.x < margin){
  w.x = margin;
  w.vx *= -1;
}
if(w.x > 1-margin){
  w.x = 1-margin;
  w.vx *= -1;
}

if(w.y < margin){
  w.y = margin;
  w.vy *= -1;
}
if(w.y > 1-margin){
  w.y = 1-margin;
  w.vy *= -1;
}
  });

  io.emit("stateUpdate",globalState);
},40);

io.on("connection",(socket)=>{

  socket.emit("stateUpdate",globalState);

  socket.on("hitWord",(id)=>{
    if(globalState.collapsed) return;

    let word=globalState.words.find(w=>w.id===id);
    if(!word) return;

    if(word.type==="negative") globalState.instability-=1;
    if(word.type==="neutral") globalState.instability+=1;
    if(word.type==="positive") globalState.instability+=2;

    if(globalState.instability<0) globalState.instability=0;

    globalState.words=globalState.words.filter(w=>w.id!==id);

    if(globalState.words.length===0) spawnWords();

    if(globalState.instability>=collapseThreshold){
      globalState.collapsed=true;
    }

    io.emit("stateUpdate",globalState);
  });

  socket.on("reset",()=>{
    globalState.instability=0;
    globalState.collapsed=false;
    spawnWords();
    io.emit("stateUpdate",globalState);
  });

});

const PORT = process.env.PORT || 4000;

server.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});