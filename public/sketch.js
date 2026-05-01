let socket;
let globalState=null;

let invert=false;
let lastFlashTime=0;

let stageAudios=[];
let shootAudio;
let collapseAudio;

let currentStage=-1;
let audioStarted=false;

function setup(){
  createCanvas(windowWidth,windowHeight);
  textFont("monospace");

  socket=io();
  socket.on("stateUpdate",(state)=>{
    globalState=state;
  });

  initAudio();
}

function initAudio(){

  stageAudios[0]=new Audio("assets/stage1.mp3");
  stageAudios[1]=new Audio("assets/stage2.mp3");
  stageAudios[2]=new Audio("assets/stage3.mp3");

  stageAudios.forEach(a=>{
    a.loop=true;
    a.volume=0;
  });

  collapseAudio=new Audio("assets/collapse.mp3");
  collapseAudio.loop=true;
  collapseAudio.volume=0;

  shootAudio=new Audio("assets/shoot.mp3");
}

function draw(){
  if(!globalState) return;

  let instability=globalState.instability;

  // -------- collapse ----------
  if(globalState.collapsed){
    background(255);

    fill(0);
    textAlign(CENTER,CENTER);
    textSize(50);
    text("collapse",width/2,height/2);

    textSize(16);
    text("click to restart",width/2,height/2+60);

    updateStageAudio(instability);
    return;
  }

  // -------- background ----------
  if(instability===0){
    background(0);
  }else{
    let now=millis();
    let interval=map(instability,1,100,2000,120);
    interval=constrain(interval,120,2000);

    if(now-lastFlashTime>interval){
      invert=!invert;
      lastFlashTime=now;
    }

    background(invert?0:255);
  }

  updateStageAudio(instability);
  displayConnections(instability);
  displayWords();
  displayCrosshair();
}

function updateStageAudio(instability){

  if(!audioStarted) return;

  if(globalState.collapsed){
    fadeToCollapse();
    return;
  }

  if(instability===0){
    fadeToStage(-1);
    return;
  }

  let stage=0;
  if(instability>33) stage=1;
  if(instability>66) stage=2;

  if(stage!==currentStage){
    fadeToStage(stage);
    currentStage=stage;
  }
}

function fadeToStage(stage){

  let fadeSpeed=0.02;

  let interval=setInterval(()=>{

    stageAudios.forEach((a,i)=>{
      if(stage===i){
        a.volume=Math.min(1,a.volume+fadeSpeed);
      }else{
        a.volume=Math.max(0,a.volume-fadeSpeed);
      }
    });

    collapseAudio.volume=Math.max(0,collapseAudio.volume-fadeSpeed);

    if(stageAudios.every((a,i)=>
      (stage===i ? a.volume>=1 : a.volume<=0)
    )){
      clearInterval(interval);
    }

  },30);
}

function fadeToCollapse(){

  let fadeSpeed=0.02;

  let interval=setInterval(()=>{

    stageAudios.forEach(a=>{
      a.volume=Math.max(0,a.volume-fadeSpeed);
    });

    collapseAudio.volume=Math.min(1,collapseAudio.volume+fadeSpeed);

    if(collapseAudio.volume>=1){
      clearInterval(interval);
    }

  },30);
}

function displayWords(){
  textAlign(CENTER,CENTER);
  textSize(18);

  globalState.words.forEach(w=>{
    let x=w.x*width;
    let y=w.y*height;

    stroke(0);
    strokeWeight(4);
    fill(255);
    text(w.text,x,y);
  });
}

function displayConnections(instability){

  let r=map(instability,0,100,120,255);
  let g=map(instability,0,100,120,0);
  let b=map(instability,0,100,120,0);

  stroke(r,g,b);
  strokeWeight(1);

  let jitter=instability*0.2;
  jitter=constrain(jitter,0,6);

  for(let i=0;i<globalState.words.length;i++){
    for(let j=i+1;j<globalState.words.length;j++){
      let w1=globalState.words[i];
      let w2=globalState.words[j];

      line(
        w1.x*width+random(-jitter,jitter),
        w1.y*height+random(-jitter,jitter),
        w2.x*width+random(-jitter,jitter),
        w2.y*height+random(-jitter,jitter)
      );
    }
  }
}

function mousePressed(){

  if(!globalState) return;

  if(!audioStarted){
    stageAudios.forEach(a=>a.play());
    collapseAudio.play();
    audioStarted=true;
  }

  if(globalState.collapsed){
    fadeToStage(-1);
    socket.emit("reset");
    return;
  }

  for(let w of globalState.words){
    let x=w.x*width;
    let y=w.y*height;

    if(dist(mouseX,mouseY,x,y)<40){
      shootAudio.currentTime=0;
      shootAudio.play();
      socket.emit("hitWord",w.id);
      break;
    }
  }
}

function displayCrosshair(){
  stroke(255);
  noFill();
  circle(mouseX,mouseY,30);
}