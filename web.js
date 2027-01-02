const base = "https://heaterpro-relay.onrender.com";
const deviceKey = "heater-pro-web.view.2";
let viewer = "";
try { viewer = localStorage.getItem(deviceKey) || ""; } catch {}
let inviteUntil = 0, lastDevices = "";
let control = "";
let expiresAt = 0;
let snapshot = null;
let busy = false;
let generation = 0;
const modes = ["Khởi động", "Đánh lửa", "Sưởi Auto", "Sưởi P", "Đang làm mát", "Đang chờ",
  "Lỗi", "Mồi dầu", "Quạt", "Start-stop", "Cài Start-stop"];
const results = { waiting: "Chờ ESP32 nhận", sent: "Chờ máy xác nhận", confirmed: "Đã xác nhận",
  expired: "Lệnh hết hạn", unknown: "Chưa xác nhận", rejected: "ESP32 từ chối hoặc máy chưa xác nhận" };

async function request(path, body) {
  if (!base.startsWith("https://")) throw new Error("Chưa cấu hình địa chỉ HTTPS của dịch vụ.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const headers = { Authorization: "Bearer " + viewer };
    if (control) headers["X-Control"] = control;
    if (body) headers["Content-Type"] = "application/json";
    const response = await fetch(base + path, { headers, signal: controller.signal, redirect: "error",
      method: body ? "POST" : "GET", body: body && JSON.stringify(body), cache: "no-store" });
    const answer = await response.json();
    if (!response.ok) throw Object.assign(new Error(answer.error || "Dịch vụ không phản hồi"), { status: response.status });
    return answer;
  } finally {
    clearTimeout(timeout);
  }
}

const tabs=[["Home","Trang chủ"],["Control","Điều khiển"],["Timer","Hẹn giờ"],["History","Lịch sử"],["Device","Thiết bị"]];
const slider = $("slide").querySelector("input");
const setting = $("setting");
let action = "level";
let receivedAt = 0;
let networkError = "";
let polling = false;
let timer;

function show(name) {
  tab = name;
  tabs.forEach(([id], index) => {
    $("t"+id).hidden = name !== id;
    const button = $("nav").children[index];
    if (name === id) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
  scrollTo(0,0);
  draw();
}
for (const [id, label] of tabs) {
  const button = el("button");
  button.innerHTML = "<span>" + icon(id) + "</span>" + label;
  button.onclick = () => show(id);
  $("nav").append(button);
}

const online = () => snapshot?.online && Date.now() - receivedAt < 10000;
const fresh = () => online() && snapshot.sample?.fresh && !networkError;
const pending = () => ["waiting","sent"].includes(snapshot?.command?.status);
const manual = d => d?.mode === 3 || (d?.mode !== 2 && d?.selection === 1);
const adjustable = d => fresh() && !d.error && d.selection < 2 && [2,3,5].includes(d.mode);
const format = (act, value) => act === "level" ? "P"+value : value+" °C";
const clock = unix => unix ? new Date(unix*1000).toLocaleTimeString("vi-VN",{hour12:false}) : "—";
function paintRange(input) {
  input.style.setProperty("--p", 100*(input.value-input.min)/(input.max-input.min)+"%");
}
function configure(input, act) {
  const d = snapshot?.sample;
  input.min = act === "level" ? 1 : 10;
  input.max = act === "level" ? 10 : 40;
  input.value = act === "level" ? d?.gear || 1 : d?.target || 22;
  paintRange(input);
}
function selectMode(act) {
  action = act;
  configure(setting, act);
  $("levelBtn").setAttribute("aria-pressed", act === "level");
  $("tempBtn").setAttribute("aria-pressed", act === "temp");
  setting.oninput();
  draw();
}
const hm=s=>{const m=Math.floor(s/60);return pad(Math.floor(m/60))+":"+pad(m%60)};
const hms=s=>{s=Math.max(0,Math.ceil(s));return pad(Math.floor(s/3600))+":"+pad(Math.floor(s/60)%60)+":"+pad(s%60)};
function span(s){s=Math.round(s);if(s<60)return s+" giây";const m=Math.floor(s/60);if(m<60)return m+" phút";const h=Math.floor(m/60);return h<48?h+" giờ "+pad(m%60):Math.floor(h/24)+" ngày "+h%24+" giờ"}
const when=u=>{const d=new Date(u*1000);return pad(d.getHours())+":"+pad(d.getMinutes())+" "+d.getDate()+"/"+(d.getMonth()+1)};
const MODES=["Khởi tạo","Đánh lửa","Sưởi tự động","Sưởi thủ công","Dừng và đốt phần dầu còn lại","Chờ","Báo lỗi","Mồi dầu","Thông gió","Start-stop","Start-stop chờ"];
const DAYS=["T2","T3","T4","T5","T6","T7","CN"];
const ERR=["Điện áp thấp. Dưới 10 V (hệ 12 V) hoặc 18 V (hệ 24 V). Kiểm tra pin, dây và đầu nối.","Quá áp. Trên 17 V (hệ 12 V) hoặc 32 V (hệ 24 V). Kiểm tra nguồn.","Lỗi bugi sấy. Kiểm tra dây và giắc bugi.","Lỗi bơm dầu. Kiểm tra dây và giắc bơm.","Thân máy quá nóng. Kiểm tra tắc đường gió vào và cửa gió nóng.","Lỗi quạt. Kiểm tra vật cản, dây và cảm biến tốc độ.","Mất liên lạc giữa bảng điều khiển và bo mạch.","Tắt lửa. Kiểm tra hết dầu, khí lọt vào ống hoặc dầu đóng sáp khi lạnh.","Lỗi cảm biến nhiệt thân máy.","Đánh lửa thất bại. Kiểm tra dầu và khí trong ống.","Lỗi cảm biến nhiệt phòng.","Bộ điều khiển quá nóng.","Quá nhiệt cửa gió vào.","Quá nhiệt cửa gió ra.","Lỗi cảm biến cửa gió vào.","Lỗi cảm biến cửa gió ra."];
let boxDone=null;
function ask(title,body,yes,input){
  return new Promise(done=>{
    if(boxDone)boxDone(null);
    text("boxT",title);text("boxP",body||"");$("boxYes").textContent=yes;$("boxNo").hidden=yes=="Đã hiểu";
    $("boxIn").replaceChildren();let f=null;
    if(input){f=input();$("boxIn").append(f)}
    $("shade").hidden=false;(f?f.querySelector("input,select")||f:$("boxYes")).focus();
    boxDone=v=>{boxDone=null;$("shade").hidden=true;done(v?(f?(f.querySelector("input,select")||f).value:true):null)};
  });
}
$("box").onsubmit=e=>{e.preventDefault();if(boxDone)boxDone(true)};
$("boxNo").onclick=()=>boxDone&&boxDone(null);
$("shade").onclick=e=>{if(e.target==$("shade")&&boxDone)boxDone(null)};
addEventListener("keydown",e=>{if(e.key=="Escape"&&boxDone)boxDone(null)});
let toastTimer;
function toast(t){text("toast",t);$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,4500)}

const heating=d=>[1,2,3].includes(d.mode)||(d.mode==9&&d.hz>0);
const cycle=d=>d.selection>=2||d.mode==9||d.mode==10;
const setText=d=>cycle(d)?"Start-stop":d.selection==1?"P"+d.gear:"Auto · "+d.target+(d.fahrenheit?" °F":" °C");
function watts(d){ /* same estimate as the app's default curve 2400 rpm : 10 W */
  if(![1,2,3,4,8,9].includes(d.mode)||d.error)return null;
  if(d.rpm==null)return null;return 4+6*Math.pow(Math.min(2,d.rpm/2400),3)+d.glow;
}
const RAMP=[[0,230,55,73],[.2,255,106,61],[.4,255,165,63],[.55,255,212,86],[.75,155,217,106],[1,32,199,158]];
function ramp(f){f=Math.min(1,Math.max(0,f));const i=Math.max(1,RAMP.findIndex(x=>f<=x[0])),a=RAMP[i-1],b=RAMP[i],k=(f-a[0])/(b[0]-a[0]);return "rgb("+[1,2,3].map(j=>Math.round(a[j]+(b[j]-a[j])*k)).join()+")"}

let setAct=null;
const slideBox=$("slide"),range=slideBox.children[1];
function paint(r){r.style.setProperty("--p",100*(r.value-r.min)/(r.max-r.min)+"%")}
let dragging=false;
function drawHome(){
  const d=s.data,f=s.fuel,live=fresh(),L=live?d:null,o={},wait=waiting();
  text("session",s.sessionSec?hm(s.sessionSec):"00:00");text("since",hm(s.heatSec));
  text("room",L?unit(d.room,"°C"):"—");text("body",L?unit(d.shell,"°C",0):"—");
  const standby=L&&d.mode==5&&!cycle(d);
  text("setName",L&&d.mode==8?"Mức quạt":L&&!cycle(d)&&(d.mode==3||(d.mode!=2&&d.selection==1))?"Công suất":"Nhiệt độ đặt");
  text("set",!L?"—":d.mode==8?String(Math.floor(d.gear/2)):cycle(d)||d.mode==2||(d.mode!=3&&d.selection==0)?d.target+(d.fahrenheit?" °F":" °C"):"P"+d.gear);
  const led=L?[d.glow>0,d.hz>0,[2,3,9].includes(d.mode)&&d.hz>0&&!d.error,d.rpm>0]:[];
  [...$("leds").children].forEach((x,i)=>x.className=led[i]?"on":"");

  /* status tile */
  const cap=f.tank-f.dead,part=f.known?Math.min(1,f.usable/cap):0;
  let t=["Ngoại tuyến",""],col="";
  if(L){
    col=" ok";
    if(d.error||d.mode==6){t=["Lỗi",codes(d).join(" ")];col=" bad"}
    else if(f.known&&f.usable<=0){t=["Ước hết dầu",""];col=" bad"}
    else if(f.known&&part<=.2){t=["Sắp hết dầu","≤ 20%"];col=" low"}
    else t=[["Khởi tạo",""],["Đánh lửa",""],["Sưởi","Tự động"],["Sưởi","Thủ công"],["Làm mát",""],["Chờ",""],["Lỗi",""],["Mồi dầu",""],["Chỉ quạt",""],["Start-stop",""],["Start-stop",""]][d.mode]||["Không rõ",""];
  }
  text("tileA",t[0]);text("tileB",t[1]);$("tile").className="tile"+col;

  /* ON / OFF and mode */
  const p=$("power"),m=$("mode"),last=d&&(heating(d)||[8,9,10].includes(d.mode));
  let name="Bật / Tắt",act=null,cls="",en=false;
  if(L){
    const armed=cycle(d)&&d.armed;
    if(d.mode==7){name="Dừng bơm";act="primestop";cls="off";en=true}
    else if(d.mode==4){name="Làm mát"}
    else if(d.mode==5&&!armed){name="Bật";act="on";cls="on";en=!wait&&!d.error&&!cycle(d);
      if(wait&&["Bật máy"].includes(o.text)){name="Tắt";act="off";cls="off";en=true}}
    else if(d.mode==6||d.mode==0){name="Bật / Tắt"}
    else{name=cycle(d)?"Tắt chu kỳ":"Tắt";act="off";cls="off";en=true}
  }else if(last&&s.link.phase!="yielded"){name="Tắt";act="off";cls="off";en=true}  /* sent as soon as the link is back */
  if(wait&&o.text=="Tắt máy"){name="Đang dừng…";en=false}
  text(p.lastChild,name);p.className=cls;p.disabled=!en;p.dataset.act=act||"";
  const pNow=L&&(d.mode==3||(d.mode!=2&&d.selection==1));
  text(m.firstChild,pNow?"P":"Auto");text(m.lastChild,pNow?"Auto":"P");
  m.disabled=!(L&&!wait&&!d.error&&!cycle(d)&&(standby||d.mode==2||d.mode==3));m.dataset.value=pNow?0:1;

  /* slider */
  setAct=!L||cycle(d)?null:d.mode==8?["fanlevel",1,5,Math.floor(d.gear/2),"Mức "]:d.mode==2||(standby&&d.selection==0)?d.fahrenheit?null:["temp",10,40,d.target,""]:d.mode==3||(standby&&d.selection==1)?["level",1,10,d.gear,"P"]:null;
  const on=!!setAct&&!wait&&!d.error;
  range.disabled=!on;slideBox.firstElementChild.disabled=!on||setAct[3]<=setAct[1];slideBox.lastElementChild.disabled=!on||setAct[3]>=setAct[2];
  if(!dragging){range.min=setAct?setAct[1]:0;range.max=setAct?setAct[2]:10;range.value=setAct?setAct[3]:5;paint(range)}

  /* fuel */
  const c=pigTheme()?"var(--ht)":f.known?ramp(part):"#9aafbf";
  text("fuelLeft",f.known?unit(f.usable,"L",2):"Chưa có mức dầu");text("fuelCap",f.known?"/ "+vn(cap)+" L dùng được":"");text("fuelPart",f.known?"≈ "+Math.round(part*100)+"%":"");
  $("fuelPart").style.color=$("fuelIcon").style.color=c;
  [...$("seg").children].forEach((x,i)=>x.style.background=f.known&&part*36-i>=.5?pigTheme()?part<=.2?"var(--fillow)":"var(--fill)":ramp((i+.5)/36):"");
  text("rate",L?unit(f.perHour,"L/giờ",2):"—");text("hz",L?"Bơm "+unit(d.hz,"Hz"):"—");
  text("hours",f.known&&f.perHour>0?"còn ≈ "+vn(f.usable/f.perHour)+" giờ":"Dầu ước tính");
  $("cool").hidden=!(L&&d.mode==4);

  const w=L?watts(d):null;
  const M=[["Dầu đã dùng","fuel",f.known?unit(f.used,"L",2):"—"],["Quạt","fan",L&&d.rpm!=null?d.rpm+" v/p":"—"],["Điện áp","zap",L?unit(d.volt,"V"):"—"],["Công suất ≈","wave",unit(w,"W")],["Dòng ≈","gauge",w!=null&&d.volt?unit(w/d.volt,"A"):"—"],["Bugi sấy","flame",L?unit(d.glow,"W",0):"—"]];
  if(!$("metrics").children.length)$("metrics").innerHTML=M.map(x=>`<div class="metric"><small>${icon(x[1])}${x[0]}</small><b></b></div>`).join("");
  M.forEach((x,i)=>text($("metrics").children[i].lastChild,x[2]));

  /* messages */
  const C=[];
  if(s.offAt) C.push([0,"Hẹn tắt · "+when(s.offAt),()=>show("Timer")]);
  if(s.countdown.kind)C.push([0,(s.countdown.kind=="on"?"Hẹn bật":"Tự tắt")+" · "+(s.countdown.leftSec?hms(s.countdown.leftSec):"đến giờ, chờ kết nối"),()=>show("Timer")]);
  if(L&&cycle(d))C.push([1,"Máy đang ở chế độ Start-stop. Chỉnh trong ứng dụng hoặc trên máy"]);
  if(L&&d.volt&&d.volt<=11.5)C.push([1,"Điện áp thấp "+unit(d.volt,"V")]);
  const wk=weekHeld();if(wk&&wk.days)C.push([0,"Lịch tuần "+pad(wk.from/60|0)+":"+pad(wk.from%60),()=>show("Timer")]);

  const sig=JSON.stringify(C.map(x=>x.slice(0,2)));
  if($("chips").dataset.sig!=sig){$("chips").dataset.sig=sig;$("chips").hidden=!C.length;$("chips").replaceChildren(...C.map(([l,t,f])=>{const b=el(f?"button":"span","chip l"+l,t);if(f)b.onclick=f;return b}));$("chips").scrollLeft=0}
}
const codes=d=>ERR.map((_,i)=>d.error&(1<<i)?"E-"+pad(i+1):"").filter(Boolean);
$("seg").innerHTML="<i></i>".repeat(36);
$("fuelBtn").onclick=()=>{$("dFuel").open=true;show("Device")};
const pick=(box,names,chosen,act)=>{ /* row of choices, rebuilt only when it changes */
  const sig=names.join()+"|"+chosen;if(box.dataset.sig==sig)return;box.dataset.sig=sig;
  box.replaceChildren(...names.map((n,i)=>{const b=el("button",null,n);b.type="button";b.setAttribute("aria-pressed",Array.isArray(chosen)?chosen.includes(i):i===chosen);b.onclick=()=>act(i);return b}));
};
const kv=(id,list)=>{const b=$(id);if(b.children.length!=list.length)b.replaceChildren(...list.map(()=>{const r=el("div");r.append(el("span"),el("b"));return r}));list.forEach(([k,v],i)=>{text(b.children[i].firstChild,k);text(b.children[i].lastChild,v)})};
let primeS=1;const PRIME=[20,40,60,120];
function drawControl(){
  const d=fresh()?s.data:null,q=d&&d.mode==5&&!d.error&&!cycle(d)&&d.rpm==0&&d.hz==0&&!waiting()&&!s.countdown.kind;
  const fan=d&&d.mode==8,prime=d&&d.mode==7;
  text("fanState",fan?"Đang chạy · "+unit(d.rpm,"v/p",0):"");$("fanLevels").hidden=!fan;

  text("fanBtn",fan?"Dừng quạt":"Bật quạt");$("fanBtn").disabled=!(fan||q);
  text("primeState",prime?"Đang bơm":"");
  pick($("primeSec"),PRIME.map(x=>x+" giây"),primeS,i=>{primeS=i;drawControl()});
  text("primeBtn",prime?"Dừng bơm":"Bắt đầu bơm");$("primeBtn").disabled=!(prime||(q&&d.shell!=null&&d.shell<40));
  kv("params",d?[["Trạng thái máy",MODES[d.mode]||"Không rõ"],["Chế độ",cycle(d)?"Start-stop":d.selection==1?"Thủ công (P)":"Tự động"],["Nhiệt độ đặt",d.target+(d.fahrenheit?" °F":" °C")],["Mức P","P"+d.gear],["Tần số bơm",unit(d.hz,"Hz")],["Tốc độ quạt",d.rpm==null?"—":d.rpm+" v/p"],["Điện áp",unit(d.volt,"V")],["Bugi sấy",unit(d.glow,"W",0)],["Phòng",unit(d.room,"°C")],["Thân máy",unit(d.shell,"°C")],["Gió vào",d.intake==null?"Không hỗ trợ":unit(d.intake,"°C")],["Gió ra",d.outlet==null?"Không hỗ trợ":unit(d.outlet,"°C")],["Độ cao",d.altitude==null?"—":d.altitude+" m"],["Mã lỗi",d.error?codes(d).join(" "):"Không có"]]:[["Trạng thái","Chưa có dữ liệu mới"]]);
}
/* --- Timer --- */
let cdMode=0,cdSet=false;const HOURS=[1,2,4,6,8];
const minutes=()=>{const h=+$("cdH").value,m=+$("cdM").value;return /^\d{1,2}$/.test($("cdH").value||"x")&&/^\d{1,2}$/.test($("cdM").value||"x")&&m<60?h*60+m:-1};
function weekHeld(){
  const b=s.timer.split(" ").map(x=>parseInt(x,16));if(b.length<35)return null;
  let days=0,k=-1;for(let i=0;i<7;i++)if(b[5*i]){days|=1<<i;if(k<0)k=i}
  const at=5*Math.max(0,k);return {days,from:b[at+1]%24*60+b[at+2]%60,to:b[at+3]%24*60+b[at+4]%60};
}
const daysText=m=>m==127?"Hằng ngày":m==31?"T2–T6":m==96?"T7, CN":DAYS.filter((_,i)=>m>>i&1).join(", ");
const clockText=m=>pad(m/60|0)+":"+pad(m%60),toMin=v=>/^\d\d:\d\d/.test(v)?+v.slice(0,2)*60+ +v.slice(3,5):-1;
let wkDays=31,wkLoaded=false;
function drawTimer(){
  if(!s)return;
  const d=fresh()?s.data:null,c=s.countdown,run=d&&(heating(d)||[8,9,10].includes(d.mode)||d.armed),stand=d&&d.mode==5&&!d.armed,n=minutes();
  text("cdTitle",(c.kind?c.kind=="on":stand)?"Đếm ngược bật":"Đếm ngược tắt");
  $("cdForm").hidden=!!c.kind;$("cdOn").hidden=!stand;
  text("cdBig",c.kind?hms(c.leftSec):n>=1&&n<=1440?hms(n*60):"—");
  text("cdState",c.kind?c.kind=="on"?"Sẽ bật "+(c.mode?"P"+c.value:"Auto "+c.value+" °C"):c.leftSec?"Sẽ tắt khi hết giờ":"Đến giờ, chờ nối lại với máy":!d?"Chưa có dữ liệu mới từ máy":stand?"Máy đang chờ · đếm ngược để bật":run?"Máy đang chạy · đếm ngược để tắt":"Máy không sưởi");
  pick($("cdHours"),HOURS.map(h=>h+" giờ"),HOURS.findIndex(h=>h*60==n),i=>{$("cdH").value=HOURS[i];$("cdM").value=0;drawTimer()});
  if(d&&!cdSet){cdSet=true;cdMode=d.selection==1?1:0;ranges(cdMode?d.gear:d.target)}
  [...$("cdMode").children].forEach((b,i)=>b.setAttribute("aria-pressed",i==cdMode));
  text("cdShow",cdMode?"P"+$("cdValue").value:$("cdValue").value+" °C");
  const b=$("cdBtn");text(b,c.kind?"Hủy hẹn giờ":stand?"Đếm ngược để bật":"Đếm ngược để tắt");
  b.className="btn wide"+(c.kind?"":" main");b.disabled=!c.kind&&(!!s.offAt||!(n>=1&&n<=1440&&(stand||run)&&!waiting()));
  $("offClockForm").hidden=!!s.offAt;
  $("offClockClear").hidden=!s.offAt;
  $("offClockSave").disabled=!(run||stand)||!!c.kind||!!(d&&cycle(d))||waiting();
  text("offClockSummary",s.offAt?when(s.offAt):"Chưa đặt");
  text("offClockText",s.offAt?"ESP32 đã lưu · "+when(s.offAt):"Hẹn một lần, lưu trên ESP32.");

  const h=weekHeld(),no=d&&!d.timerOk;
  if(h&&!wkLoaded){wkLoaded=true;if(h.days)wkDays=h.days;$("wkFrom").value=clockText(h.from);$("wkTo").value=clockText(h.to)}
  text("wkState",no?"Máy này báo không có hẹn giờ riêng":!h?"Chưa đọc được từ máy":h.days?"Đang bật · "+daysText(h.days)+" · "+clockText(h.from)+"–"+clockText(h.to):"Đang tắt · lưu ngay trong máy sưởi");
  $("wkBody").hidden=!!no;
  pick($("wkDays"),DAYS,DAYS.map((_,i)=>i).filter(i=>wkDays>>i&1),i=>{wkDays^=1<<i;drawTimer()});
  text("wkNote","Máy tự bật và tắt theo lịch, kể cả khi không có ESP32 hay điện thoại. Máy bật theo chế độ đang cài"+(d?": "+setText(d):"")+".");


  text("wkResult","Chỉnh lịch tuần trực tiếp trên web nội bộ.");
  const ready=fresh() && control && !waiting() && !networkError && snapshot.sample.extra?.fw;
  $("offClockSave").disabled ||= !ready;
  $("offClockClear").disabled = !ready;
  $("wkSave").hidden=$("wkClear").hidden=true;
  for (const input of $("wkBody").querySelectorAll("input,button")) input.disabled=true;
  $("cdBtn").disabled ||= !ready || stand || !!c.kind || cycle(d);
  if (stand || c.kind) text("cdBtn","Chỉnh bộ đếm trên web nội bộ");
  if (s.offAt) text("cdState","Sẽ tắt lúc "+when(s.offAt));
  $("cdOn").hidden=true;

}
$("offClockForm").onsubmit=async e=>{
  e.preventDefault();
  const m=toMin($("offClockTime").value);
  if(m<0)return;
  const at=new Date();at.setHours(Math.floor(m/60),m%60,0,0);
  if(at.getTime()<=Date.now())at.setDate(at.getDate()+1);
  if(await ask("Hẹn tắt lúc "+at.toLocaleString("vi-VN")+"?","ESP32 lưu giờ tắt và gửi lệnh khi tới giờ.","Lưu"))
    writeOffClock(Math.floor(at.getTime()/1000));
};
$("offClockClear").onclick=()=>writeOffClock(0);
function ranges(v){const r=$("cdValue");r.min=cdMode?1:10;r.max=cdMode?10:40;r.value=v;paint(r)}
[...$("cdMode").children].forEach((b,i)=>b.onclick=()=>{if(cdMode==i)return;cdMode=i;const d=s&&s.data;ranges(i?(d?d.gear:3):(d&&d.target>=10&&d.target<=40?d.target:22));drawTimer()});
$("cdValue").oninput=()=>{paint($("cdValue"));drawTimer()};
$("cdH").oninput=$("cdM").oninput=$("wkFrom").oninput=$("wkTo").oninput=()=>s&&drawTimer();
/* --- History --- */
const METRIC=[["Phòng","°C",p=>p[0]==32760?null:p[0]/10,"var(--pri)"],["Thân máy","°C",p=>p[1]==32760?null:p[1]/10,"var(--pri)"],["Điện áp","V",p=>p[2]/10,"var(--pri)"],["Bơm dầu","Hz",p=>p[3]/10,"#ca5ea3"]];
let hist=null,histAt=0,hMetric=0,hRange=0,marker=null;const RANGE=[3,12,24];
function drawHistory(){
  pick($("hRange"),RANGE.map(h=>h+" giờ"),hRange,i=>{hRange=i;marker=null;drawHistory()});
  pick($("hMetric"),METRIC.map(m=>m[0]),hMetric,i=>{hMetric=i;marker=null;drawHistory()});
  if(!hist)return;
  const [name,u,get,color]=METRIC[hMetric],end=Date.now(),start=end-RANGE[hRange]*3600000,W=Math.max(280,$("chart").clientWidth||320),H=190,l=40,r=W-6,top=8,bot=H-22;
  const pts=hist.p.filter(x=>x.t>=start).map(x=>({t:x.t,v:x.p[4]==255?null:get(x.p)})),ok=pts.filter(x=>x.v!=null);
  const svg=$("chart");svg.setAttribute("viewBox",`0 0 ${W} ${H}`);svg.setAttribute("aria-label",name+", "+RANGE[hRange]+" giờ gần nhất");
  if(!ok.length){svg.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle" style="font-size:13px">Chưa có dữ liệu trong khoảng này</text>`;$("hStats").replaceChildren();text("hPick","Đang chờ bản tin đầu tiên");text("hGap","");return}
  let min=Math.min(...ok.map(x=>x.v)),max=Math.max(...ok.map(x=>x.v));const mean=ok.reduce((a,x)=>a+x.v,0)/ok.length,padV=Math.max(.3,(max-min)*.08),lo=min-padV,hi=max+padV;
  const X=t=>l+(r-l)*(t-start)/(end-start),Y=v=>top+(bot-top)*(hi-v)/(hi-lo);
  let g="";for(let i=0;i<4;i++){const y=top+(bot-top)*i/3;g+=`<path d="M${l} ${y}H${r}" stroke="var(--line)"/><text x="${l-6}" y="${y+4}" text-anchor="end">${vn(hi-(hi-lo)*i/3)}</text>`}
  [start,(start+end)/2,end].forEach((t,i)=>{const d=new Date(t);g+=`<text x="${[l,(l+r)/2,r][i]}" y="${H-5}" text-anchor="${["start","middle","end"][i]}">${pad(d.getHours())}:${pad(d.getMinutes())}</text>`});
  const runs=[];let at=start,holes=0;
  const hole=(a,b)=>{if(b-a>hist.step*1.6){holes+=b-a;g+=`<rect x="${X(a)}" y="${top}" width="${Math.max(1,X(b)-X(a))}" height="${bot-top}" fill="var(--dim)" opacity=".16"/>`;return true}return false};
  pts.forEach(p=>{if(p.v==null)return;if(hole(at,p.t)||!runs.length)runs.push([]);runs[runs.length-1].push(p);at=p.t});hole(at,end);
  g+=`<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".4"/><stop offset="1" stop-color="${color}" stop-opacity=".03"/></linearGradient>`;
  runs.forEach(a=>{const q=a.map(p=>X(p.t).toFixed(1)+" "+Y(p.v).toFixed(1));if(a.length>1)g+=`<path d="M${X(a[0].t)} ${bot}L${q.join("L")}L${X(a[a.length-1].t)} ${bot}z" fill="url(#fade)"/><path d="M${q.join("L")}" fill="none" stroke="${color}" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round"/>`;else g+=`<circle cx="${X(a[0].t)}" cy="${Y(a[0].v)}" r="2.500" fill="${color}"/>`});
  let hint="Chạm biểu đồ để xem giờ và giá trị";
  if(marker!=null){const t=start+(end-start)*marker,n=ok.reduce((a,x)=>Math.abs(x.t-t)<Math.abs(a.t-t)?x:a),far=Math.abs(n.t-t)>hist.step*1.6,x=X(far?t:n.t);
    g+=`<path d="M${x} ${top}V${bot}" stroke="var(--ink)"/>`+(far?"":`<circle cx="${x}" cy="${Y(n.v)}" r="4" fill="var(--ink)"/>`);hint=when((far?t:n.t)/1000)+" · "+(far?"không có dữ liệu":unit(n.v,u))}
  svg.innerHTML=g;text("hPick",hint);
  $("hStats").replaceChildren(...[["Thấp nhất",min],["Trung bình",mean],["Cao nhất",max]].map(([k,v])=>{const b=el("div");b.append(el("p","s",k),el("b",null,unit(v,u)));return b}));
  text("hGap",holes?"Vùng xám: không có dữ liệu, "+span(holes/1000)+(hist.p.length<RANGE[hRange]*30?". Lịch sử tính từ lúc relay khởi động.":""):"");
}
const mark=e=>{const b=$("chart").getBoundingClientRect(),k=b.width/Math.max(280,$("chart").clientWidth);marker=Math.min(1,Math.max(0,(e.clientX-b.left-40*k)/(b.width-46*k)));drawHistory()};
$("chart").onpointerdown=mark;$("chart").onpointermove=e=>{if(e.pointerType=="mouse"||e.buttons)mark(e)};
$("copy").onclick=()=>{const a=el("textarea");a.value="Heater Pro ESP32 "+s.fw+"\n"+JSON.stringify(s)+"\n\n"+events.map(e=>stamp(e)+" · "+e.text).join("\n");document.body.append(a);a.select();const ok=document.execCommand("copy");a.remove();toast(ok?"Đã chép":"Không chép được")};
function logout(message="") {
  try { localStorage.removeItem(deviceKey); } catch {}
  inviteUntil = 0;
  generation++;
  viewer = control = networkError = "";
  snapshot = s = null;
  hist = null;
  histAt = 0;
  events = [];
  $("log").replaceChildren();
  $("chart").replaceChildren();
  wkLoaded = cdSet = false;
  $("viewer").value = $("pin").value = "";
  $("log").replaceChildren();
  $("hStats").replaceChildren();
  $("hPick").textContent=$("hGap").textContent="";
  $("wkFrom").value=$("wkTo").value="";
  wkDays=0;
  text("message",message);
  selectMode("level");
  show("Home");
}
async function poll() {
  if (polling) return;
  clearTimeout(timer);
  const stamp = generation;
  polling = true;
  try {
    if (!viewer || busy) return;
    const next = await request("/status");
    if (stamp !== generation) return;
    const first = !snapshot;
    if (next.received !== snapshot?.received) receivedAt = Date.now();
    snapshot = next;
    const d = next.sample;
    s = dashboard(d);
    if (!next.received) receivedAt = 0;
    if (networkError) text("message","");
    networkError = "";
    if (first) selectMode(manual(d) ? "level" : "temp");
  } catch(error) {
    if (stamp !== generation) return;
    if (error.status === 401) return logout(error.message);
    networkError = "Đang thử kết nối lại với dịch vụ…";
    text("message",networkError);
  } finally {
    polling = false;
    draw();
    timer = setTimeout(poll,pending() ? 1000 : 2000);
  }
}
async function command(act,value=0) {
  if (!control || busy || !fresh() || networkError || (pending() && !["off","disable"].includes(act))) return;
  if (act === "on" && !await ask("Bật máy sưởi từ xa?", "Kiểm tra khu vực máy sưởi trước khi bật.", "Bật")) return;
  if (!fresh() || !control || Date.now() >= expiresAt) return;
  const stamp = ++generation;
  busy = true;
  text("message","");
  draw();
  try {
    const result = await request("/command",{action:act,value});
    if (stamp === generation) snapshot.command = result;
  } catch(error) {
    if (stamp !== generation) return;
    if (error.status === 403) control = "";
    text("message",error.status ? error.message : "Chưa rõ máy đã nhận lệnh. Kiểm tra trạng thái trước khi thử lại.");
  } finally {
    busy = false;
    draw();
    poll();
  }
}
$("viewerForm").onsubmit = async event => {
  event.preventDefault();
  const stamp = ++generation;
  const input = $("viewer").value.trim();
  $("viewer").value = "";
  if (!input) return;
  if (/^[0-9]{6}$/.test(input)) {
    text("message","Đang ghép nối…");
    try {
      const result = await request("/pair",{code:input});
      if (stamp !== generation) return;
      viewer = result.token;
      try { localStorage.setItem(deviceKey,viewer); } catch {}
    } catch(e) { text("message",e.message); return; }
  } else viewer = input;
  text("message","");
  poll();
};
$("pinForm").onsubmit = async event => {
  event.preventDefault();
  const stamp = generation;
  const pin = $("pin").value;
  $("pin").value = "";
  try {
    const result = await request("/unlock",{pin});
    if (stamp !== generation) return;
    control = result.control;
    expiresAt = Date.now() + 900000;
    text("message","");
    draw();
  } catch(error) {
    if (stamp === generation) text("message",error.message);
  }
};
$("logout").onclick = () => logout();
$("lock").onclick = () => { control = ""; draw(); };
$("permit").onchange = () => command("disable");
$("power").onclick = () => {
  const act = $("power").dataset.act;
  if (act === "on" || act === "off") command(act);
};
$("mode").onclick = () => {
  selectMode(manual(snapshot.sample) ? "temp" : "level");
  show("Control");
};
$("levelBtn").onclick = () => selectMode("level");
$("tempBtn").onclick = () => selectMode("temp");
setting.oninput = () => {
  paintRange(setting);
  text("controlValue",format(action,setting.value));
  text("apply","Áp dụng "+format(action,setting.value));
};
$("apply").onclick = () => command(action,+setting.value);
slider.oninput = () => {
  dragging = true;
  paintRange(slider);
  text("set",format(slider.min === "1" ? "level" : "temp",slider.value));
};
slider.onchange = () => {
  dragging = false;
  command(slider.min === "1" ? "level" : "temp",+slider.value);
};
slider.onpointercancel = () => { dragging = false; draw(); };
$("slide").firstElementChild.onclick = () => {slider.stepDown();slider.onchange();};
$("slide").lastElementChild.onclick = () => {slider.stepUp();slider.onchange();};
document.addEventListener("visibilitychange",()=>{if (!document.hidden) poll();});
const waiting = () => busy || pending();
let events = [];
const stamp = e => when(e.time);
function dashboard(d) {
  const x = d?.extra || {};
  const temperature = n => n == null || n === 32760 ? null : n / 10;
  const known = d?.oil >= 0 && x.tank > x.dead;
  const timer = x.timer?.match(/../g)?.join(" ") || "";
  return {
    fw:x.fw || "—", heatSec:x.heatSec || 0, sessionSec:x.sessionSec || 0,
    data:d && {...d, hz:d.pump/10, volt:d.volt/10, room:temperature(d.room),
      shell:temperature(x.shell), intake:temperature(x.intake), outlet:temperature(x.outlet),
      altitude:x.altitude < 8000 ? x.altitude : null, glow:temperature(x.glow), rpm:x.rpm,
      fahrenheit:!!(x.flags & 16), armed:!!(x.flags & 128), timerOk:!!timer},
    fuel:{known,tank:x.tank,dead:x.dead,used:x.used,usable:known ? Math.max(0,d.oil-x.dead) : 0,
      perHour:known && d.fresh ? x.ml*d.pump*0.00036 : null},
    timer,offAt:d?.offAt || 0,
    countdown:{kind:["","on","off"][x.timerKind] || "",leftSec:x.timerLeft,mode:x.timerMode,value:x.timerValue},
    link:{}
  };
}
async function loadHistory() {
  histAt = Date.now();
  const account = viewer;
  try {
    const data = await request("/history");
    if (account !== viewer || !snapshot) return;
    hist = {step:120000,p:data.points.map(([ts,...p]) => ({t:ts*1000,p}))};
    events = data.events.map(([time,text])=>({time,text}));
    $("log").replaceChildren(...events.slice().reverse().map(e=>el("p","s",stamp(e)+" · "+e.text)));
    if (tab === "History") drawHistory();
  } catch {
    if (account === viewer) text("hPick","Chưa tải được lịch sử relay.");
  }
}

function drawDevice(d) {
  const x=d?.extra || {};
  text("dFuelV",d?.oil>=0 ? unit(d.oil,"L",2) : "—");
  text("fuelNote",x.tank ? "Bình "+unit(x.tank,"L")+" · Đã dùng "+unit(x.used,"L",2) : "Chưa nhận thông tin bình");
  text("dLinkV",x.rssi ? x.rssi+" dBm" : "—");
  text("linkText",fresh() ? "Đang nhận dữ liệu máy sưởi" : "Chờ dữ liệu mới");
  kv("linkKv",[["Số lần rớt",x.drops ?? "—"],["Khoảng mất dữ liệu",x.gaps ?? "—"]]);
  text("fwV",x.fw || "—");
  text("wifiV",x.wifi ? x.wifi+" dBm" : "—");
  text("codeV",control ? "Đã mở khóa" : "Chỉ xem");
  text("remoteStatus","Cấp quyền bật trên app hoặc web nội bộ. Tại đây bạn có thể thu hồi quyền.");
  kv("espKv",[["Đã chạy",x.up ? span(x.up) : "—"],["Số lần khởi động",x.boots ?? "—"],
    ["App đang nối",x.apps ?? "—"],["RAM trống",x.free ? Math.round(x.free/1024)+" KB" : "—"],
    ["RAM thấp nhất",x.min ? Math.round(x.min/1024)+" KB" : "—"]]);
}

async function manageDevice(id) {
  const stamp=generation;
  if (!control || !snapshot?.owner || Date.now()>=expiresAt) return;
  if (id && !confirm("Thu hồi quyền xem của "+id.slice(0,8)+"?")) return;
  try {
    const answer=await request(id?"/revoke":"/invite",id?{id}:{});
    if(stamp!==generation || !control) return;
    inviteUntil=Date.now()+300000;
    text("pairCode",id?"Đang lưu thay đổi…":answer.code+" · dùng một lần trong 5 phút");
  } catch(e) { inviteUntil=Date.now()+15000; text("pairCode",e.message); }
}
$("invite").onclick=()=>manageDevice("");
function drawPair() {
  const owner=!!snapshot?.owner, enabled=owner && !!control;
  $("pairPanel").hidden=!snapshot;
  $("invite").hidden=!enabled;
  $("invite").disabled=!!snapshot?.syncing;
  text("pairHelp",owner ? (enabled?"Nhập mã trên điện thoại mới. Mỗi mã dành cho một thiết bị.":"Mở khóa bằng PIN để quản lý thiết bị."):"ID của bạn · "+(snapshot?.id||"")+" · Đăng xuất sẽ xóa quyền xem lưu trên trình duyệt này.");
  if (!enabled || Date.now()>=inviteUntil || snapshot?.syncing) text("pairCode","");
  const ids=enabled?snapshot.devices||[]:[];
  const key=JSON.stringify(ids);
  if(lastDevices===key) return;
  lastDevices=key;
  $("paired").replaceChildren(...ids.map(id=>{
    const b=document.createElement("button");
    b.className="btn wide";
    b.textContent="Thu hồi · "+id.slice(0,8);
    b.onclick=()=>manageDevice(id);
    return b;
  }));
}
function draw() {
  if (control && Date.now() >= expiresAt) control = "";
  const d=snapshot?.sample;
  const live=fresh();
  const ready=live && !!control && !busy && !networkError;
  const change=ready && adjustable(d) && !pending();
  const label=!snapshot ? "Từ xa" : networkError ? "Đang nối lại" : !online() ? "ESP32 ngoại tuyến" :
    !live ? "Chờ dữ liệu" : control ? "Điều khiển" : "Chỉ xem";
  text("connText",label);
  text("details",label+(snapshot?.received ? " · Bản tin cuối "+clock(snapshot.received) : ""));
  $("viewerForm").hidden=!!snapshot;
  $("pinForm").hidden=!snapshot || !!control;
  $("lock").hidden=!control;
  $("logout").hidden=!snapshot;
  drawPair();
  $("permit").checked=!!d?.remoteOn;
  $("permit").disabled=!ready || !d?.remoteOn;
  const order=snapshot?.command;
  const labels={on:"Bật",off:"Tắt",disable:"Thu hồi quyền bật",stopAt:order?.value ? "Hẹn tắt "+clock(order.value) : "Hủy hẹn tắt"};
  text("order",order ? (labels[order.action] || format(order.action,order.value))+" · "+results[order.status] : "");
  if (!s) s=dashboard(null);
  if (tab === "Home") {
    drawHome();
    if (!d?.extra) {
      text("session","—");
      text("since","—");
      text("fuelLeft",d?.oil>=0 ? unit(d.oil,"L",2) : "—");
    }
    $("power").disabled ||= !ready || (d?.mode===5 && (!d.remoteOn || pending())) || d?.mode===7;
    $("mode").disabled ||= !change;
    for (const field of $("slide").children) field.disabled ||= !change;
  }
  if (tab === "Control") {
    drawControl();
    $("apply").disabled=!change;
    text("settingHint",!control ? "Nhập PIN để điều khiển." : !adjustable(d) ? "Chờ máy ở chế độ sưởi hoặc chờ." :
      (action==="level") !== manual(d) ? "Máy sẽ đổi chế độ trước khi áp dụng mức đặt." : "");
    $("fanBtn").disabled = !ready || d?.mode!==8;
    text("fanBtn",d?.mode===8 ? "Dừng quạt" : "Bật quạt tại máy");
    $("primeBtn").disabled=true;
    $("fanLevels").hidden=true;
    $("primeSec").hidden=true;
  }
  if (tab === "Device") drawDevice(d);
  if (tab === "History") {
    drawHistory();
    if (snapshot && Date.now()-histAt>30000) loadHistory();
  }
  if (tab === "Timer") drawTimer();
  $("copy").disabled=!snapshot;
}
function writeOffClock(at) { return command("stopAt",at); }
$("fanBtn").onclick=()=>command("off");
$("cdBtn").onclick=()=>{
  const n=minutes();
  if (n>=1 && n<=1440 && fresh() && s.data.mode!==5) writeOffClock(Math.floor(Date.now()/1000)+60*n);
};
const near="Mở web nội bộ khi ở cạnh máy để thay đổi mục này.";
for (const id of ["wifiForm","apForm","clockBtn","codeBtn","reread","resetStats"]) {
  const panel=$(id).closest("details").querySelector(".in");
  if(id==="reread" || id==="resetStats") {
    $(id).hidden=true;
    continue;
  }
  panel.replaceChildren(el("p","s",near));
}
for (const id of ["levelForm","tankForm","full"]) $(id).hidden=true;
$("fuelNote").after(el("p","s",near));
$("primeBtn").after(el("p","s",near));
$("para").previousElementSibling.hidden=true;
$("para").hidden=true;
$("copy").disabled=false;
selectMode("level");
applyLook();
show("Home");
requestAnimationFrame(frame);
poll();
