"use strict";
const $=id=>document.getElementById(id),pad=n=>String(n).padStart(2,"0");
const vn=(v,d=1)=>v==null?"—":v.toFixed(d).replace(".",",");
const unit=(v,u,d=1)=>v==null?"—":vn(v,d)+" "+u;
const text=(id,v)=>{const e=typeof id=="string"?$(id):id;if(e.textContent!==v)e.textContent=v};
const el=(tag,cls,t)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(t!=null)e.textContent=t;return e};

/* Icons drawn as in the app, on a 24 x 24 grid. */
const gear=Array.from({length:32},(_,i)=>{const a=i*Math.PI/16,r=[1,2].includes(i%4)?10:8;return (i?"L":"M")+(12+r*Math.cos(a)).toFixed(1)+" "+(12+r*Math.sin(a)).toFixed(1)}).join("")+"z";
const circle=(x,y,r)=>`M${x+r} ${y}a${r} ${r} 0 1 1-${2*r} 0 ${r} ${r} 0 0 1 ${2*r} 0`;
const ICON={Home:"M3 11 12 3l9 8v10H3V11M9 21v-7h6v7",Control:"M3 5h6M13 5h8M10 2v6M3 12h12M19 12h2M17 9v6M3 19h2M9 19h12M7 16v6",Timer:circle(12,12,9.5)+"M12 6v6l4 2.5",clock:circle(12,12,9.5)+"M12 6v6l4 2.5",
History:"M3 20v-5M9 20v-8M15 20v-6M21 20V7M2 11l7-6 6 4 7-7",Device:circle(12,12,3)+gear,stopwatch:circle(12,14,8)+"M10 2h4M12 2v3M18 5l2 2M12 14l3-4",bluetooth:"M12 2l6 5L6 17M6 7l12 10-6 5V2",
"power-i":"M18.25 5.53A9 9 0 1 1 5.75 5.53M12 2v9",sync:"M4.5 9.3A8 8 0 0 1 19 8M19.5 14.7A8 8 0 0 1 5 16M19.4 3.6V8H15M4.6 20.4V16H9",fuel:"M4.5 3h8A1.5 1.5 0 0 1 14 4.5V21H3V4.5A1.5 1.5 0 0 1 4.5 3M5.5 6h6v5h-6zM1 21h15M14 13h3v6h3V8l-3-3",
drop:"M12 2C11 6 4 12 4 15c0 10 16 10 16 0 0-3-6-9-8-13z",wave:"M2 12C5-4 7 28 11 12 15-4 17 28 22 12",zap:"M13 2 3 14h7l-1 8 12-12h-8z",gauge:"M2 14a10 10 0 0 1 20 0M12 14l5-6"+circle(12,14,1),
flame:"M12 2C10 8 3 9 4 15 3 24 21 24 20 13 20 8 15 6 12 2zM11 22C6 16 13 14 13 10c3 5 4 7 1 12",calendar:"M4.5 4h15A1.5 1.5 0 0 1 21 5.500v14A1.5 1.5 0 0 1 19.500 21h-15A1.500 1.500 0 0 1 3 19.500v-14A1.500 1.500 0 0 1 4.500 4M3 9h18M8 2v4M16 2v4M7 13h1M12 13h1M17 13h1M7 17h1M12 17h1M17 17h1",
right:"M9 5l6 7-6 7",heart:"M12 20C-1 11 5 1 12 8c7-7 13 3 0 12z",play:"M8 5l11 7-11 7z",pig:circle(12,13,8.500)+"M4.500 9 3.500 3.500 9 5M19.500 9l1-5.500L15 5M8.500 15a3.500 2.600 0 1 0 7 0 3.500 2.600 0 1 0-7 0M10.900 15v.1M13.100 15v.1M8.700 10.500v.1M15.300 10.500v.1",info:circle(12,12,10)+"M12 11v6M12 7v.1",wifi:"M2 9a15 15 0 0 1 20 0M5.500 12.500a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 19.500v.1",key:circle(7.5,15.5,4.5)+"M11 12l9-9M16 7l3 3M18.500 4.500l2.500 2.500",temperature:"M9 14.500V5a3 3 0 0 1 6 0v9.500a4.500 4.500 0 1 1-6 0M12 8v10"};
const blade='<path d="M10 10C4 5 10 0 14 3c3 2 0 5-1 7"';
$("icons").innerHTML=Object.entries(ICON).map(([k,d])=>`<symbol id="${k}" viewBox="0 0 24 24"><path d="${d}"/></symbol>`).join("")+
  '<symbol id="fan" viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/>'+[0,90,180,270].map(a=>blade+` transform="rotate(${a} 12 12)"/>`).join("")+"</symbol>";
const icon=n=>`<svg class="i" aria-hidden="true"><use href="#${n}"/></svg>`;

let s=null,tab="Home",theme="",artKind="";
try {
  const saved=localStorage.getItem("theme");
  if (saved==="pink" || saved==="black") theme=saved;
  artKind=localStorage.getItem("art") || "";
} catch {}
const pigTheme=()=>theme!=="";
const still=matchMedia("(prefers-reduced-motion:reduce)");
const TEAL=[0x75,0xdf,0xcf],ROSE=[0xf3,0x9f,0xad],SILVER=[0xa9,0xad,0xb4],shell=()=>theme=="pink"?ROSE:theme=="black"?SILVER:TEAL;
const mix=(k,to)=>"rgb("+shell().map((v,i)=>Math.round(v+(to[i]-v)*k)).join()+")";
const tint=k=>k<0?mix(-k,[5,20,42]):mix(k,[255,255,255]),STEEL=[[0,-.52],[.14,.54],[.39,0],[.84,-.55],[1,.12]];
function art(cv,kind,d,time){
  const pigs=kind!="heater",ratio=pigs||cv.dataset.preview?1.9:2.29;
  const px=Math.round(cv.clientWidth*Math.min(3,devicePixelRatio||1));if(!px)return;
  const py=Math.round(px/ratio);if(cv.width!=px||cv.height!=py){cv.width=px;cv.height=py}
  const c=cv.getContext("2d"),u=px/360;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,px,py);
  c.setTransform(u,0,0,u,0,pigs?0:(py-140*u)/2+7*u);
  if(pigs)pigScene(c,kind,d,time,theme,cv.mem||(cv.mem={}));else heaterCut(c,d,time);
}
function heaterCut(c,d,time){
  const rpm=d?d.rpm:0,hz=d?d.hz:0,glow=d&&d.glow>0,mode=d?d.mode:-1,burn=hz>0&&[1,2,3,9].includes(mode)&&!d.error,accent=mix(0,[0,0,0]);
  const box=(f,x,y,w,h,r)=>{c.fillStyle=f;c.beginPath();r=Math.min(r,w/2,h/2);c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.fill()};
  const dot=(f,x,y,r)=>{c.fillStyle=f;c.beginPath();c.arc(x,y,Math.max(0,r),0,7);c.fill()};
  const steel=(y,h)=>{const g=c.createLinearGradient(0,y,0,y+h);STEEL.forEach(([p,k])=>g.addColorStop(p,tint(k)));return g};
  const halo=(x,y,r,rgb,a)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(1,`rgba(${rgb},0)`);dot(g,x,y,r)};
  c.fillStyle="#0005";c.beginPath();c.ellipse(178,123,154,12,0,0,7);c.fill();
  box(steel(3,112),23,3,282,112,40);box(steel(30,60),288,30,45,60,12);
  c.fillStyle="#101926";c.beginPath();c.ellipse(327.5,60,12.5,29,0,0,7);c.fill();
  for(let i=0;i<7;i++)box("#526171",320,40+i*6,15,2,1);
  box("#18232e",37,10,245,98,24);
  const rib=steel(0,118);for(let i=0;i<24;i++)box(rib,142+i*6,0,4,118,2);
  box(steel(17,86),106,17,171,86,22);box("#0c1320",116,24,154,71,18);box(steel(38,44),90,42,35,36,6);
  for(let i=0;i<4;i++)box("#263444",99+i*5,43,2,34,1);
  box(accent,158,21,91,2.4,1.2);
  c.strokeStyle=accent;c.lineWidth=2;c.beginPath();c.arc(61,60,37,0,7);c.stroke();
  dot(steel(24,73),61,60,35);dot("#101a27",61,60,31);
  c.save();c.translate(61,60);if(rpm>0)c.rotate((time*(80+rpm*.06))%360*Math.PI/180);c.translate(-61,-60);
  for(let i=0;i<6;i++){
    const g=c.createRadialGradient(56,38,0,56,38,31);[[0,"#ecf4f8"],[.28,"#a6b7c7"],[.68,"#485f74"],[1,"#d2dce1"]].forEach(x=>g.addColorStop(...x));
    c.fillStyle=g;c.beginPath();c.moveTo(56,54);c.bezierCurveTo(45,47,43,36,57,33);c.bezierCurveTo(68,30,81,39,76,47);c.bezierCurveTo(73,52,66,52,64,58);c.fill();
    c.translate(61,60);c.rotate(Math.PI/3);c.translate(-61,-60);
  }
  c.restore();
  dot(steel(50,20),61,60,10);dot("#263746",61,60,5);dot("#95acbd",60,59,2);
  box(steel(13,37),135,13,9,39,3);
  if(glow){halo(140,48,26,"255,100,33",1);box("#ffd27b",137,37,6,17,3);
    if(mode==1)for(let i=0;i<6;i++){const f=(time*3.5+i*.23)%1;c.globalAlpha=(1-f)*.92;dot("#ffe6a5",141+f*(8+i*3),50+f*(i%4*6-3),1.5-f)}c.globalAlpha=1}
  if((mode==4||mode==8)&&rpm>0){
    c.save();c.beginPath();c.rect(124,33,143,53);c.clip();
    const v=Math.min(200,Math.max(48,rpm/24));
    for(let r=0;r<5;r++){const y=40+r*10,x=124+(time*v+r*27)%72;for(let q=-1;q<2;q++)for(let k=0;k<16;k++){const X=x+72*q+k*2.6;c.globalAlpha=(30+14*k)/255;box("#70deff",X,y+2*Math.sin(X*.065-time*4+r),3.3,1.7,.85)}}
    c.restore();c.globalAlpha=1;
  }
  if(burn){
    const len=Math.min(110,mode==1?35:65+hz*8);
    c.save();c.beginPath();c.rect(125,31,144,57);c.clip();halo(175,60,87,"239,74,17",1);
    ["#ff4410ba","#ff761e","#ffc451","#fff3bf"].forEach((f,i)=>{const w=Math.sin(time*12+i*2),h=19-i*4,e=137+len*(1-i*.17)+w*7;c.fillStyle=f;c.beginPath();c.moveTo(129,60);c.bezierCurveTo(146,60-h*2,e-24,58+w*h,e,59+w*5);c.bezierCurveTo(e-23,65-w*h,149,60+h*2,129,60);c.fill()});
    for(let i=0;i<15;i++){const f=(time*1.6+i*.317)%1;c.globalAlpha=(1-f)*.9;dot("#ffd56f",140+f*len,60+(i%7-3)*f*8,1.2)}
    c.restore();c.globalAlpha=1;
  }
  const fc=hz>0?"#ff79bc":"#bf7da6";
  box("#301e31",61,106,69,22,10);box(fc,122,115,20,3,1.5);box(fc,139,83,3,35,1.5);
  if(hz>0)halo(98,117,26+4*Math.sin(time*6.28*hz),"253,62,152",.54);
  box(fc,65,108,60,18,8);box("#60304c",79,108,31,18,3);
  for(let i=0;i<5;i++)box("#ffa5d5",82+i*5.5,110,2,14,1);
  if(hz>0){const p=(time*hz%1)*51;dot("#fff6ea",124+Math.min(16,p),116.5-Math.max(0,p-16),3)}
  if(rpm>0)for(let i=0;i<5;i++){const f=(time*(.7+rpm/4000)+i*.39)%1;c.globalAlpha=(1-f)*.86;box(burn?"#ffae65":"#74dcef",324+26*f,44+i*8,9,2,1)}
  c.globalAlpha=1;
}
/* --- pig pictures: Heo Vợ and Heo Chồng of the family app "Quỹ Heo" ---
   The pig, the fire and the heart on the fuel can tell what the heater does: asleep = waiting, sparks = ignition,
   fire as high as the pump is fast, one heartbeat and one drop for every pump pulse, wind = fan or cooling. */
const ARTS={heater:"Mặt cắt",roast:"Heo quay",dragon:"Heo phun lửa",bath:"Heo tắm nóng"};
const SOW={body:"#fcc5cc",lite:"#ffdde1",line:"#7a3340",snout:"#ee94a2",ear:"#ee94a2",cheek:"#f58c9e",hoof:"#7a3340",nose:"#7a3340",glow:"#ffad84",leaf:"#8fb98a",stem:"#4d7350"};
const BOAR={body:"#4a4e56",lite:"#646973",line:"#f3f3f4",snout:"#c9202f",ear:"#a51a27",cheek:"#ef8a94",hoof:"#a51a27",nose:"#fff",glow:"#8a5a4e",leaf:"#a51a27",stem:"#f3f3f4",brow:true};
const SKY={"":["#1c2350","#584079","#36506b","#294057"],pink:["#cbe6f5","#fff4ec","#d3e8c8","#b9d8ae"],black:["#15171b","#4a2a33","#30343b","#25282e"]};
function pigScene(c,kind,d,time,look,mem){
  const PIG=look=="black"?BOAR:SOW,sky=SKY[look],night=look!="pink";
  const {sin,cos,PI,min,max,abs}=Math,T=2*PI,dt=min(.1,max(0,time-(mem.at||time)));mem.at=time;
  const hz=d?d.hz:0,rpm=d?d.rpm:0,mode=d?d.mode:-1,bad=!!d&&(!!d.error||mode==6);
  const burn=hz>0&&[1,2,3,9].includes(mode)&&!bad,start=!bad&&!burn&&!!d&&(mode==1||d.glow>0),cool=mode==4&&!bad,wind=!bad&&rpm>0&&(cool||mode==8),pump=hz>0&&!bad;
  const awake=burn||start||cool||wind||pump,power=burn?mode==1?.3:min(1,.25+hz/6):0;
  const fill=(f,path,line,w=2.5)=>{c.beginPath();path();c.fillStyle=f;c.fill();if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke()}};
  const pen=(col,w,path)=>{c.beginPath();path();c.strokeStyle=col;c.lineWidth=w;c.stroke()};
  const oval=(f,x,y,rx,ry=rx,line,w,turn=0)=>fill(f,()=>c.ellipse(x,y,max(0,rx),max(0,ry),turn,0,T),line,w);
  const box=(f,x,y,w,h,r,line,lw)=>fill(f,()=>{c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()},line,lw);
  const fade=(x0,y0,x1,y1,...s)=>{const g=c.createLinearGradient(x0,y0,x1,y1);s.forEach((k,i)=>g.addColorStop(i/(s.length-1),k));return g};
  const halo=(x,y,r,rgb,a)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(1,`rgba(${rgb},0)`);oval(g,x,y,r)};
  const heart=(f,x,y,r,sy=1)=>{c.save();c.translate(x,y);c.scale(r/10,r/10*sy);fill(f,()=>{c.moveTo(0,9);c.bezierCurveTo(-16,-2,-8,-13,0,-5);c.bezierCurveTo(8,-13,16,-2,0,9)});c.restore()};
  c.lineCap=c.lineJoin="round";

  /* sky, hills */
  box(fade(0,0,0,160,sky[0],sky[1]),0,0,360,190,20);
  c.save();c.clip();
  if(night){
    [[24,22],[70,42],[112,16],[168,26],[226,14],[262,40],[338,66],[14,74],[300,84]].forEach(([x,y],i)=>{c.globalAlpha=.45+.45*sin(time*1.6+i*2);oval("#fff6d8",x,y,1.5+i%3*.4)});c.globalAlpha=1;
    halo(322,32,34,"255,236,179",.35);c.save();c.translate(306,17);c.scale(1.35,1.35);c.fillStyle="#ffefc0";c.fill(new Path2D("M20.5 14.5A9 9 0 1 1 9.5 3.5a7.2 7.2 0 0 0 11 11z"));c.restore();
  }else{
    halo(322,32,36,"255,221,120",.7);oval("#ffdf7e",322,32,14);
    [[40,30,1],[210,24,.8]].forEach(([x,y,k])=>{x+=6*sin(time*.25+y);[[0,0,13],[14,-5,16],[30,1,12],[14,5,16]].forEach(([a,b,r])=>oval("#ffffffd9",x+a*k,y+b*k,r*k,r*k*.72))});
  }
  fill(sky[2],()=>{c.moveTo(0,190);c.lineTo(0,132);c.bezierCurveTo(90,104,150,146,220,128);c.bezierCurveTo(280,112,330,124,360,136);c.lineTo(360,190)});
  fill(sky[3],()=>{c.moveTo(0,190);c.lineTo(0,154);c.bezierCurveTo(100,144,250,146,360,155);c.lineTo(360,190)});
  if(!night)[[14,174],[92,181],[262,182],[236,170],[348,176]].forEach(([x,y],i)=>{oval(i%2?"#fff":"#f5bcc3",x,y,3.6,2.8);oval("#ffd34f",x,y,1.4)});

  /* parts used by all pigs */
  const tongue=(x,y,w,h,k)=>[["#ff6a3d",1],["#ffa840",.7],["#ffe88a",.4]].forEach(([f,q],i)=>{const W=w*q,H=h*q*(1+.1*sin(time*11+k+i*2)),b=5*sin(time*7+k+i);
    fill(f,()=>{c.moveTo(x-W/2,y);c.bezierCurveTo(x-W*.75,y-H*.45,x-W*.1+b,y-H*.5,x+b,y-H);c.bezierCurveTo(x+W*.15+b,y-H*.5,x+W*.75,y-H*.45,x+W/2,y);c.quadraticCurveTo(x,y+W*.2,x-W/2,y)})});
  const embers=(x,y,w,h,n)=>{for(let i=0;i<n;i++){const f=(time*(.8+i%3*.2)+i*.37)%1;c.globalAlpha=1-f;oval("#ffd56f",x+w*sin(i*2.4)*(.4+f*.6),y-h*f,1.7)}c.globalAlpha=1};
  const smoke=(x,y,n,dx=6)=>{for(let i=0;i<n;i++){const f=(time*.45+i/n)%1;c.globalAlpha=(1-f)*.6;oval(night?"#cfd3ea":"#fff",x+dx*f+4*sin(f*6+i),y-34*f,3+7*f)}c.globalAlpha=1};
  const fire=(x,y,w,h)=>{
    if(burn){halo(x,y-10,w*1.5,"255,140,60",.45);tongue(x-w*.3,y,w*.42,h*.68,1);tongue(x+w*.3,y,w*.42,h*.72,4);tongue(x,y+1,w*.6,h,2);embers(x,y-h*.5,w*.5,h,7)}
    if(start){halo(x,y-4,w*.7,"255,110,50",.25+.15*sin(time*8));embers(x,y,w*.3,26,6);smoke(x,y-6,3)}
    if(cool)smoke(x,y-4,3);
  };
  const logs=(x,y,w)=>{[[-.14],[.14]].forEach(([a])=>{c.save();c.translate(x,y);c.rotate(a);box("#9a6440",-w/2,-5,w,10,5,"#6d4128",2);oval("#d9a878",w/2-4,0,3,4);c.restore()});if(burn||start||cool){c.globalAlpha=.8;oval(burn?"#ffb14a":"#e8623a",x,y-1,w*.28,3.5);c.globalAlpha=1}};
  const eye=(x,y,r,happy,sy=1,lean=1)=>{
    c.save();c.translate(x,y);c.scale(1,sy);
    if(bad)pen(PIG.line,2.6,()=>{c.moveTo(-r,-r);c.lineTo(r,r);c.moveTo(r,-r);c.lineTo(-r,r)});
    else if(!awake||(happy&&!cool)||time%3.6>3.48)pen(PIG.line,2.6,()=>awake&&happy?c.arc(0,r*.6,r*1.25,1.12*PI,1.88*PI):c.arc(0,-r*.5,r*1.25,.12*PI,.88*PI));
    else{oval(PIG.line,0,0,r,r*1.15);if(PIG.brow)pen(PIG.line,2.6,()=>{c.moveTo(-r*1.5*lean,-r*2.4);c.lineTo(r*1.2*lean,-r*1.6)});else oval("#fff",r*.3,-r*.4,r*.38)}
    c.restore();
  };
  const curl=(x,y)=>pen(PIG.brow?PIG.line:PIG.snout,4,()=>{c.moveTo(x,y);c.bezierCurveTo(x-10,y+2,x-15,y-6,x-9,y-10);c.bezierCurveTo(x-3,y-13,x-2,y-3,x-10,y-3);c.bezierCurveTo(x-15,y-3,x-18,y-6,x-20,y-9)});
  const ear=(x,y,side,k=1)=>{c.save();c.translate(x,y);c.scale(side*k,k);const e=wind?.12*sin(time*13):0;c.rotate(e);
    fill(PIG.ear,()=>{c.moveTo(-10,2);c.bezierCurveTo(-4,-14,6,-22,14,-18);c.bezierCurveTo(21,-13,19,0,13,12);c.closePath()},PIG.line);c.restore()};
  const leaf=(x,y,k=1,sy=1)=>{if(PIG.brow)return;c.save();c.translate(x,y);c.scale(k,k*sy);c.rotate(.07*sin(time*2.2)+(wind?.25:0));fill(PIG.leaf,()=>{c.moveTo(0,2);c.quadraticCurveTo(-2,-11,11,-15);c.quadraticCurveTo(13,-1,0,2);c.moveTo(0,2);c.quadraticCurveTo(-2,-8,-13,-10);c.quadraticCurveTo(-11,1,0,2)},PIG.stem,2);c.restore()};
  /* fuel can: the heart beats and a drop leaves with every pump pulse */
  const can=(x,tx,ty)=>{
    const beat=pump&&time?1-time*hz%1:0,y=134;
    box(PIG.line,x+4,y-9,12,10,3);box(PIG.snout,x-15,y-2,30,28,7,PIG.line,2.5);heart(pump?"#fff":"#ffffff80",x,y+12,7+3.5*max(0,beat*2-1));
    if(pump&&tx!=null){const f=time*hz%1,bx=(x+tx)/2,by=min(y,ty)-26,q=1-f;oval("#ffcf4d",q*q*(x+10)+2*q*f*bx+f*f*tx,q*q*(y-10)+2*q*f*by+f*f*ty,3.4,4.2,"#d18a1c",1.2)}
  };
  const blow=()=>{if(!wind)return;for(let r=0;r<6;r++){const f=(time*(.35+rpm/9000)+r*.37)%1,x=-70+470*f,y=30+r*19;c.globalAlpha=.85*sin(f*PI);pen(cool?"#ffffff":"#dff6ff",3,()=>{c.moveTo(x,y);c.bezierCurveTo(x+18,y-8,x+34,y+8,x+54,y)})}c.globalAlpha=1};
  const note=(x,y)=>{
    if(bad){const k=1+.06*sin(time*6);c.save();c.translate(x+14,y-6);c.scale(k,k);oval("#e0383e",0,0,14,14,"#fff",2.5);c.fillStyle="#fff";c.font="800 20px system-ui,sans-serif";c.textAlign="center";c.fillText("!",0,7);c.restore()}
    else if(!awake)for(let i=0;i<3;i++){const f=(time*.28+i/3)%1;c.globalAlpha=time?sin(f*PI):1-i*.25;const g=time?f:i/3;c.fillStyle=night?"#ffe8ea":"#b04a5a";c.font=`800 ${10+g*13}px ui-rounded,system-ui,sans-serif`;c.textAlign="left";c.fillText("z",x+g*24+3*sin(g*7),y-g*26)}
    c.globalAlpha=1;
  };

  if(kind=="roast"){
    const x0=168,y0=74,R=32,hx=x0+68,speed=burn?.7+hz*.35:start||cool||wind?.5:0;
    mem.roll=mem.roll||0;
    if(speed)mem.roll+=dt*speed;else mem.roll+=(Math.round(mem.roll/T)*T-mem.roll)*min(1,dt*3);
    /* A point at angle a around the spit: 0 = towards the viewer, 90 = up. y on the screen, z towards the viewer. */
    const at=a=>{a=a*PI/180+mem.roll;return {y:-sin(a),z:cos(a)}},things=[];
    [40,302].forEach(x=>{pen("#6d4128",11,()=>{c.moveTo(x,160);c.lineTo(x,86);c.lineTo(x-11,64);c.moveTo(x,86);c.lineTo(x+11,64)});pen("#a8714a",6.5,()=>{c.moveTo(x,160);c.lineTo(x,86);c.lineTo(x-11,64);c.moveTo(x,86);c.lineTo(x+11,64)})});
    logs(x0,158,84);fire(x0,156,96,24+34*power);
    pen("#6d4128",8,()=>{c.moveTo(22,y0);c.lineTo(320,y0)});pen("#c79064",4,()=>{c.moveTo(22,y0);c.lineTo(320,y0)});
    const hand=y0+16*sin(mem.roll+PI/2);pen("#6d4128",6,()=>{c.moveTo(22,y0);c.lineTo(22,hand);c.lineTo(11,hand)});
    [[-34,-55],[-34,-125],[26,-55],[26,-125]].forEach(([dx,a])=>{const p=at(a),x=x0+dx;things.push([p.z,()=>{
      const leg=(col,w,a,b)=>pen(col,w,()=>{c.moveTo(x,y0+p.y*a);c.lineTo(x+2,y0+p.y*b)});leg(PIG.line,18,R*.6,R+13);leg(PIG.body,13,R*.6,R+13);leg(PIG.hoof,13,R+11,R+13)}])});
    [52,128].forEach(a=>{const p=at(a);things.push([p.z*.9,()=>{const y=k=>y0+p.y*17+(p.y<0?-1:1)*(k-17)*max(.5,abs(p.y)),w=11-3*abs(p.y);
      fill(PIG.ear,()=>{c.moveTo(hx-14,y(17)-2);c.quadraticCurveTo(hx-15-w,y(36),hx-9,y(45));c.quadraticCurveTo(hx+6,y(38)+p.z*3,hx+7,y(17)+4);c.closePath()},PIG.line)}])});
    {const p=at(90);things.push([p.z*.95,()=>leaf(hx-1,y0+p.y*27,1.05,p.y<0?max(.6,-p.y):-max(.6,p.y))])}
    things.sort((a,b)=>a[0]-b[0]);things.filter(t=>t[0]<0).forEach(t=>t[1]());
    curl(x0-64,y0-4);
    const skin=burn?fade(0,y0-R,0,y0+R,PIG.lite,PIG.body,PIG.glow):fade(0,y0-R,0,y0+R,PIG.lite,PIG.body,PIG.ear);
    oval(skin,x0-4,y0,64,R,PIG.line);
    const spot=at(20);if(spot.z>.05)heart(PIG.cheek,x0-34,y0+spot.y*22,11,spot.z);
    oval(skin,hx,y0,29,28,PIG.line);
    [2,178].forEach(a=>{const p=at(a);if(p.z>.1){c.globalAlpha=.75;oval(PIG.cheek,hx-6,y0+p.y*22,7,5*p.z);c.globalAlpha=1}});
    [-24,204].forEach(a=>{const p=at(a);if(p.z>.15)pen(PIG.line,2.6,()=>c.ellipse(hx+13,y0+p.y*21-2,6,6*p.z,0,.1*PI,.75*PI))});
    [32,148].forEach(a=>{const p=at(a);if(p.z>.08)eye(hx+7,y0+p.y*20,4.3,burn,max(.3,p.z))});
    box(PIG.snout,hx+22,y0-11,16,22,5,PIG.line);oval(PIG.snout,hx+38,y0,5.5,11,PIG.line);
    [60,120].forEach(a=>{const p=at(a);oval(PIG.nose,hx+38.500,y0+p.y*5,1.5,2.3)});
    things.filter(t=>t[0]>=0).forEach(t=>t[1]());
    can(338,burn?x0+20:null,150);blow();note(hx+18,34);
  }

  if(kind=="dragon"){
    const up=awake?burn?1.2*sin(time*16):1.5*sin(time*3):1.5*sin(time*1.6),hy=84+up,mint=PIG.leaf,deep=PIG.stem;
    const len=mode==1?52:70+96*power;
    /* a marshmallow in front of the fire */
    pen("#6d4128",5,()=>{c.moveTo(344,160);c.lineTo(334,112)});
    curl(48,104);
    [62,112].forEach(x=>box(PIG.ear,x,124,15,34,6,PIG.line));
    for(let i=0;i<5;i++){const a=PI*(1.1+i*.13),x=90+45*cos(a),y=112+33*sin(a);c.save();c.translate(x,y);c.rotate(a+PI/2);fill(mint,()=>{c.moveTo(-9,4);c.quadraticCurveTo(-3,-8,0,-15);c.quadraticCurveTo(3,-8,9,4)},deep,2.2);c.restore()}
    oval(fade(0,80,0,146,PIG.lite,PIG.body,PIG.ear),90,112,47,34,PIG.line);
    [74,122].forEach(x=>{box(PIG.body,x,126,16,33,6,PIG.line);box(PIG.hoof,x+1,151,14,8,3)});
    c.save();c.translate(82,104);c.rotate(-.25+(rpm>0&&!bad?.32*sin(time*(4+rpm/500)):.04*sin(time*1.6)));
    fill(mint,()=>{c.moveTo(6,4);c.bezierCurveTo(-6,-18,-22,-34,-44,-36);c.quadraticCurveTo(-36,-26,-38,-17);c.quadraticCurveTo(-28,-18,-26,-7);c.quadraticCurveTo(-16,-10,-12,3);c.quadraticCurveTo(-4,8,6,4)},deep,2.4);c.restore();
    ear(120,64+up,-1);ear(152,62+up,1);
    oval(fade(0,54,0,116,PIG.lite,PIG.body),136,hy,33,31,PIG.line);
    leaf(137,hy-31,1.05);
    c.globalAlpha=.8;oval(PIG.cheek,128,hy+11,start?10:8,start?8:5.5);c.globalAlpha=1;
    eye(144,hy-6,4.8,false);if(burn&&!PIG.brow)pen(PIG.line,2.6,()=>{c.moveTo(137,hy-17);c.lineTo(149,hy-13)});
    if(burn||start||wind){oval("#7b2446",157,hy+20,8,7,PIG.line);oval("#ff7f94",156,hy+23,4.5,3)}else pen(PIG.line,2.6,()=>c.arc(150,hy+14,8,.15*PI,.75*PI));
    oval(PIG.snout,164,hy+3,10,13,PIG.line);[-4,4].forEach(y=>oval(PIG.nose,166,hy+3+y,2,2.8));
    if(burn){
      const x=164,y=hy+20,H=12+17*power;halo(x+len*.6,y,len*.6,"255,130,50",.5);
      [["#ff5a3c",1,1],["#ff973b",.86,.72],["#ffd45e",.67,.47],["#fff6cf",.42,.26]].forEach(([f,q,g],i)=>{const L=len*q*(1+.04*sin(time*13+i*2)),h=H*g,w=k=>3*g*sin(time*17+k+i);
        fill(f,()=>{c.moveTo(x,y-3);c.bezierCurveTo(x+L*.25,y-h*.3,x+L*.45,y-h*1.25+w(0),x+L*.72,y-h+w(1));c.quadraticCurveTo(x+L*.8,y-h*.55,x+L*.95,y-h*.62+w(2));c.quadraticCurveTo(x+L*.88,y-h*.1,x+L*1.06,y+w(3));c.quadraticCurveTo(x+L*.88,y+h*.2,x+L*.93,y+h*.66+w(4));c.quadraticCurveTo(x+L*.8,y+h*.6,x+L*.7,y+h+w(5));c.bezierCurveTo(x+L*.45,y+h*1.2,x+L*.25,y+h*.3,x,y+3)})});
      for(let i=0;i<10;i++){const f=(time*1.5+i*.317)%1;c.globalAlpha=1-f;oval("#ffe08a",x+20+f*len,y+(i%7-3)*f*9-8*f,1.8)}c.globalAlpha=1;
    }
    if(start){smoke(172,hy,3,26);for(let i=0;i<7;i++){const f=(time*2+i*.29)%1;c.globalAlpha=1-f;oval("#ffb14a",166+f*(22+i*4),hy+20+(i%5-2)*f*7,2.2)}c.globalAlpha=1}
    if(cool)smoke(174,hy-2,4,22);
    box(burn&&power>.5?fade(0,92,0,116,"#fff3dc","#f0b469"):"#fffaf2",321,92,25,24,8,"#d9a878",2.2);
    [329,338].forEach(x=>oval(PIG.line,x,102,1.7));pen(PIG.line,1.8,()=>c.arc(333.5,105,3.2,.1*PI,.9*PI));
    can(24,burn||mode==7?62:null,112);blow();note(170,46);
  }

  if(kind=="bath"){
    const bob=(awake?2:1.2)*sin(time*1.7),x=172,hy=62+bob;
    /* tent */
    fill(PIG.snout,()=>{c.moveTo(6,152);c.lineTo(48,92);c.lineTo(92,152);c.closePath()},PIG.line,2);fill(night?"#ffd98a":"#7a3340",()=>{c.moveTo(34,152);c.lineTo(48,110);c.lineTo(62,152);c.closePath()});
    box("#8d8795",x-74,136,24,24,6,"#5f5a69",2.2);box("#8d8795",x+50,136,24,24,6,"#5f5a69",2.2);logs(x,159,70);fire(x,157,72,16+14*power);
    oval("#8a5533",x,92,73,12,"#6d4128",2.5);oval("#8fdcf0",x,93,67,9);
    oval(PIG.body,x,96,46,22,PIG.line);
    ear(x-25,hy-20,-1,1.05);ear(x+25,hy-20,1,1.05);
    oval(fade(0,28,0,96,PIG.lite,PIG.body),x,hy,37,33,PIG.line);
    /* leaf and towel on the head */
    leaf(x,hy-38,1.05);box("#fff",x-19,hy-39,38,12,5,"#cf959c",2);pen(PIG.snout,3,()=>{c.moveTo(x-9,hy-37);c.lineTo(x-9,hy-29);c.moveTo(x+9,hy-37);c.lineTo(x+9,hy-29)});
    c.globalAlpha=.8;[-25,25].forEach(a=>oval(PIG.cheek,x+a,hy+9,7,5));c.globalAlpha=1;
    [-15,15].forEach(a=>eye(x+a,hy-5,4.6,burn,1,-Math.sign(a)));
    oval(PIG.snout,x,hy+8,14,10,PIG.line);[-5,5].forEach(a=>oval(PIG.nose,x+a,hy+8,2.2,3.2));pen(PIG.line,2.6,()=>c.arc(x,hy+17,6,.15*PI,.85*PI));
    /* water, duck, tub */
    fill("#8fdcf0",()=>{c.moveTo(x-67,93);c.quadraticCurveTo(x-34,101+bob,x,99);c.quadraticCurveTo(x+34,97-bob,x+67,93);c.quadraticCurveTo(x+50,108,x,108);c.quadraticCurveTo(x-50,108,x-67,93)});
    [[-52,92,5],[-42,96,4],[36,97,4],[-30,99,3]].forEach(([a,y,r],i)=>oval("#ffffffd9",x+a,y+sin(time*2+i),r));
    const dx=x+54,dy=86+1.6*sin(time*2.3);oval("#ffd84d",dx,dy+3,11,7,"#d99a1f",2);oval("#ffd84d",dx+6,dy-6,6.5,6.5,"#d99a1f",2);oval("#ff8b3d",dx+13,dy-5,3.6,2);oval(PIG.line,dx+8,dy-8,1.3);
    fill(fade(x-74,0,x+74,0,"#c98a55","#e9b57c","#c98a55"),()=>{c.moveTo(x-74,94);c.quadraticCurveTo(x,116,x+74,94);c.lineTo(x+66,134);c.quadraticCurveTo(x,150,x-66,134);c.closePath()},"#6d4128",2.5);
    [-44,-15,15,44].forEach(a=>pen("#a86c3e",1.8,()=>{c.moveTo(x+a,abs(a)>30?103:106);c.lineTo(x+a*.92,abs(a)>30?138:141)}));pen("#8a5533",5,()=>{c.moveTo(x-70,118);c.quadraticCurveTo(x,138,x+70,118)});
    [-32,32].forEach(a=>{box(PIG.body,x+a-9,93,18,19,8,PIG.line);box(PIG.hoof,x+a-7,104,14,7,3)});
    const n=burn?4+Math.round(5*power):cool?3:0;for(let i=0;i<n;i++){const f=(time*.33+i/n)%1;c.globalAlpha=sin(f*PI)*.65;oval("#fff",x-62+(i*47)%128+7*sin(f*5+i),86-62*f,5+8*f)}c.globalAlpha=1;
    can(330,burn?x+30:null,152);blow();note(x+42,42);
  }
  if(!d){c.globalAlpha=.42;c.fillStyle=sky[0];c.fillRect(0,0,360,190);c.globalAlpha=1}
  c.restore();
}
const artNow=()=>ARTS[artKind]?artKind:theme=="pink"?"roast":theme=="black"?"dragon":"heater";
const SAMPLE={mode:3,hz:2.6,rpm:2800,glow:0,error:0};
let drawnAt=0,idle=true;
function frame(now){
  requestAnimationFrame(frame);
  if(document.hidden||now-drawnAt<33)return;
  if(tab=="Device"&&$("dArt").open){drawnAt=now;for(const b of $("arts").children)art(b.firstChild,b.dataset.art,SAMPLE,still.matches?0:now/1000);return}
  if(tab!="Home")return;
  const kind=artNow(),d=fresh()?s.data:null,runs=d&&(d.rpm>0||d.glow>0||d.hz>0),moving=(runs||kind!="heater")&&!still.matches;
  if(!moving&&idle&&now-drawnAt<1000)return;
  if(moving&&!runs&&now-drawnAt<80)return;          /* a sleeping pig needs few frames */
  drawnAt=now;idle=!moving;art($("art"),kind,d,moving?now/1000:0);
}

/* --- look, kept on this phone --- */
const THEMES=[["","Mặc định"],["pink","Heo hồng"],["black","Heo đen"]];
const save=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(_){}};
$("arts").replaceChildren(...Object.entries(ARTS).map(([k,t])=>{const b=el("button"),c=el("canvas");b.type="button";b.dataset.art=k;c.dataset.preview=1;c.setAttribute("aria-hidden","true");b.append(c,t);b.onclick=()=>{artKind=k;save("art",k);applyLook()};return b}));
$("themes").replaceChildren(...THEMES.map(([k,t])=>{const b=el("button");b.type="button";b.dataset.look=k;b.innerHTML=k?`<svg aria-hidden="true"><use href="#face-${k}"/></svg>`:"<svg class=i viewBox='0 0 24 24' aria-hidden=true><use href=#flame /></svg>";b.append(t);b.onclick=()=>{theme=k;save("theme",k);applyLook()};return b}));
const BARS=[...document.querySelectorAll("meta[name=theme-color]")],barColor=BARS.map(m=>m.content);
function applyLook(){
  const pig=pigTheme(),kind=artNow();const root=document.documentElement;theme?root.dataset.theme=theme:delete root.dataset.theme;
  BARS.forEach((m,i)=>m.content=theme=="pink"?"#f8c6cb":theme?"#121417":barColor[i]);
  $("nav").firstChild.querySelector("use").setAttribute("href",pig?"#pig":"#Home");
  $("art").className=kind=="heater"?"":"pigs";drawnAt=0;
  for(const b of $("themes").children)b.setAttribute("aria-pressed",b.dataset.look==theme);
  for(const b of $("arts").children)b.setAttribute("aria-pressed",b.dataset.art==kind);
  text("themeV",THEMES.find(x=>x[0]==theme)[1]);if(pig)$("face").setAttribute("href","#face-"+theme);text("artV",ARTS[kind]);
  if(s)draw();
}
