const base = "https://heaterpro-relay.onrender.com";
let viewer = "";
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

const tabs = [["Home","Trang chủ"],["Control","Điều khiển"],["Device","Thiết bị"]];
const slider = $("slide").querySelector("input");
const setting = $("setting");
let action = "level";
let dragging = false;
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
const fresh = () => online() && snapshot.sample?.fresh;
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
function draw() {
  if (control && Date.now() >= expiresAt) control = "";
  const d = snapshot?.sample;
  const live = fresh();
  const ready = live && control && !busy && !networkError;
  const change = ready && adjustable(d) && !pending();
  const label = !snapshot ? "Từ xa" : networkError ? "Đang nối lại" : !online() ? "ESP32 ngoại tuyến" :
    !live ? "Chờ Bluetooth" : control ? "Điều khiển" : "Chỉ xem";
  text("connText",label);
  text("details",label + (snapshot?.received ? " · Bản tin cuối " + clock(snapshot.received) : ""));
  $("viewerForm").hidden = !!snapshot;
  $("pinForm").hidden = !snapshot || !!control;
  $("lock").hidden = !control;
  $("logout").hidden = !snapshot;
  $("permit").checked = !!d?.remoteOn;
  $("permit").disabled = !control || !live || busy || !d?.remoteOn || !!networkError;
  const order = snapshot?.command;
  const orderLabel = order && ({on:"Bật",off:"Tắt",disable:"Thu hồi quyền bật"}[order.action] || format(order.action,order.value));
  text("order",order ? orderLabel+" · "+results[order.status] : "");
  text("tileA",live ? modes[d.mode] || "Chưa rõ" : snapshot ? "Mất kết nối" : "Chỉ xem");
  text("tileB",live && d.error ? "Lỗi "+d.error : !live && d ? "Số liệu cũ" : "");
  $("tile").className = "tile"+(live ? d.error ? " bad" : " ok" : "");
  text("session",clock(snapshot?.received));
  text("since",clock(d?.offAt));
  text("room",d && d.room !== 32760 ? unit(d.room/10,"°C") : "—");
  text("body",d?.volt > 0 ? unit(d.volt/10,"V") : "—");
  text("setName",manual(d) ? "Công suất" : "Nhiệt độ đặt");
  const current = manual(d) ? "level" : "temp";
  if (!dragging) {
    text("set",d ? format(current,manual(d) ? d.gear : d.target) : "—");
    configure(slider,current);
  }
  text("fuelLeft",d?.oil >= 0 ? unit(d.oil,"L",2) : "—");
  text("fuelCap","Dầu còn lại");
  text("fuelPart",d ? "Bơm "+unit(d.pump/10,"Hz") : "—");
  text("rate",d && !live ? "Số liệu lần cuối" : "");
  text("hours",live ? (d.remoteOn ? "Cho phép bật từ xa" : "Đã khóa bật từ xa") : "");
  const states = [online(),live,live && d.pump>0,live && [2,3,9].includes(d.mode) && d.pump>0];
  [...$("leds").children].forEach((item,i)=>item.classList.toggle("on",!!states[i]));
  const start = d?.mode === 5;
  const power = $("power");
  power.className = start ? "on" : "off";
  text(power.lastChild,!d ? "Bật / Tắt" : start ? "Bật" : "Tắt");
  power.disabled = !ready || (start ? pending() || d.error || !d.remoteOn : ![1,2,3,8,9,10].includes(d.mode));
  $("mode").disabled = !change;
  text($("mode").firstChild,manual(d) ? "P" : "Auto");
  text($("mode").lastChild,manual(d) ? "Auto" : "P");
  slider.disabled = !change;
  $("slide").firstElementChild.disabled = !change || slider.value === slider.min;
  $("slide").lastElementChild.disabled = !change || slider.value === slider.max;
  $("cool").hidden = !live || d.mode !== 4;
  $("apply").disabled = !change;
  text("settingHint", !control ? "Nhập PIN để điều khiển." : !adjustable(d) ? "Chờ máy ở chế độ sưởi hoặc chờ." :
    action !== current ? "Máy sẽ đổi chế độ trước khi áp dụng mức đặt. Cần ESP32 0.3.6." : "");
}

function logout(message="") {
  generation++;
  viewer = control = networkError = "";
  snapshot = s = null;
  $("viewer").value = $("pin").value = "";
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
    s = {data:d && {...d,hz:d.pump/10,rpm:0,glow:0}};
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
  if (act === "on" && !confirm("Bật máy sưởi từ xa?")) return;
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
$("viewerForm").onsubmit = event => {
  event.preventDefault();
  generation++;
  viewer = $("viewer").value.trim();
  $("viewer").value = "";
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
$("power").onclick = () => command(snapshot.sample.mode === 5 ? "on" : "off");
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
selectMode("level");
applyLook();
show("Home");
requestAnimationFrame(frame);
poll();
