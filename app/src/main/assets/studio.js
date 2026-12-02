"use strict";
const get = id => document.getElementById(id);
const {types,turn,rad,point} = Mechanics;
const canvas = get("canvas"), ctx = canvas.getContext("2d"), hit = get("wheelHit");
const W=840,H=490, mint="#85e1ba", orange="#ffad73", ivory="#c4d4d6";
const format = new Intl.NumberFormat("fa");
const storeKey="mafsal.designs.v1";
let design, selected, serial=1, snapshot, angle=0, trace=[], playing=false, frame=0, lastTime=0, drag=null, center=null, toastTimer;
const chosen=()=>design.parts.find(part=>part.id===selected);

function note(message) {
  const toast=get("toast");
  toast.textContent=message;
  toast.hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.hidden=true,2200);
}
function dialog(title,body) {
  if (get("dialog").open) get("dialog").close();
  get("dialogTitle").textContent=title;
  get("dialogBody").replaceChildren(body);
  get("dialog").showModal();
}
get("close").onclick=()=>get("dialog").close();

function badge(type) {
  const element=document.createElement("span");
  element.className="badge "+type;
  element.textContent=types[type].icon;
  element.setAttribute("aria-hidden","true");
  return element;
}
function item(type,title,action,active=null) {
  const button=document.createElement("button");
  button.className="item";
  const label=document.createElement("strong");
  label.textContent=title;
  button.append(badge(type),label);
  if (active!==null) button.setAttribute("aria-pressed",active);
  button.onclick=action;
  return button;
}
function labelFor(part) {
  const group=design.parts.filter(candidate=>candidate.type===part.type);
  return types[part.type].name+(group.length>1 ? " "+format.format(group.indexOf(part)+1) : "");
}
function namedButton(label,action) {
  const button=document.createElement("button");
  button.textContent=label;
  button.onclick=action;
  return button;
}
function replace(label,action) {
  if (!design || JSON.stringify(design)===snapshot) {
    if (get("dialog").open) get("dialog").close();
    action();
    return;
  }
  const box=document.createElement("div");
  box.className="dialog-options";
  const message=document.createElement("p");
  message.textContent="تغییرات طرح فعلی ذخیره نشده‌اند.";
  box.append(message,namedButton(label,()=>{
    get("dialog").close();
    action();
  }));
  dialog("تعویض طرح",box);
}
function load(value) {
  design=value;
  serial=Math.max(serial,...value.parts.map(part=>Number(part.id)+1));
  selected=value.parts[0].id;
  snapshot=JSON.stringify(value);
  angle=0;
  setPlaying(false);
  refresh();
}
function start(type) {
  const value={name:types[type].name,type,parts:[Mechanics.part(type,String(serial++))]};
  load(value);
}

function fieldsFor(part) {
  return types[part.type].fields.map(([key,label,min,max,step,,unit])=>{
    const row=document.createElement("div");
    row.className="field";
    const caption=document.createElement("label"), output=document.createElement("output"), input=document.createElement("input");
    caption.textContent=label;
    caption.htmlFor="field-"+key;
    input.type="range";
    input.dir=output.dir="ltr";
    input.id=caption.htmlFor;
    input.min=min;
    input.max=max;
    input.step=step;
    input.value=part.params[key];
    output.textContent=input.value+unit;
    input.oninput=()=>{
      part.params[key]=Number(input.value);
      output.textContent=input.value+unit;
      buildTrace();
      draw();
    };
    row.append(caption,output,input);
    return row;
  });
}
function refresh() {
  const part=chosen(), meta=types[part.type];
  get("title").textContent=design.name;
  get("description").textContent=design.parts.length===1 ? meta.description : format.format(design.parts.length)+" قطعه روی میز";
  get("code").textContent="FIG. "+String(design.parts.indexOf(part)+1).padStart(2,"0")+" / "+meta.code;
  get("count").textContent=format.format(design.parts.length);
  get("presets").replaceChildren(...Object.keys(types).map(type=>item(type,types[type].name,()=>{
    if (design.type!==type || design.parts.length!==1) replace("باز کردن "+types[type].name,()=>start(type));
    else {selected=design.parts[0].id;refresh();}
  },design.type===type)));
  get("parts").replaceChildren(...design.parts.map(entry=>item(entry.type,labelFor(entry),()=>{
    selected=entry.id;
    refresh();
  },entry.id===selected)));
  get("selection").replaceChildren(badge(part.type),document.createTextNode(labelFor(part)));
  get("fields").replaceChildren(...fieldsFor(part));
  const inputs=design.parts.slice(0,design.parts.indexOf(part)).filter(candidate=>types[candidate.type].output);
  get("source").replaceChildren(new Option("دستهٔ اصلی",""),...inputs.map(candidate=>new Option(labelFor(candidate),candidate.id)));
  get("source").value=part.source;
  get("source").disabled=!inputs.length;
  get("remove").disabled=design.parts.length===1;
  buildTrace();
  draw();
}
get("source").onchange=()=>{
  chosen().source=get("source").value;
  buildTrace();
  draw();
};
get("remove").onclick=()=>{
  if (design.parts.length===1) return;
  const old=chosen();
  for (const part of design.parts) if (part.source===old.id) part.source=old.source;
  design.parts=design.parts.filter(part=>part!==old);
  selected=design.parts[0].id;
  refresh();
};

function saved() {
  try {
    const values=JSON.parse(localStorage.getItem(storeKey)||"[]");
    return Array.isArray(values) ? values : [];
  } catch { return []; }
}
function persist(values) {
  try { localStorage.setItem(storeKey,JSON.stringify(values)); return true; }
  catch { note("ذخیره روی این دستگاه در دسترس نیست."); return false; }
}
function addParts(parts) {
  if (design.parts.length+parts.length>32) {note("هر طرح تا ۳۲ قطعه جا دارد.");return;}
  const ids=new Map(parts.map(part=>[part.id,String(serial++)]));
  const source=types[chosen().type].output ? selected : "";
  const copies=parts.map(part=>({...part,id:ids.get(part.id),source:ids.get(part.source)||source,params:{...part.params}}));
  design.parts.push(...copies);
  selected=copies[0].id;
  refresh();
  get("dialog").close();
}
get("add").onclick=()=>{
  const box=document.createElement("div");
  box.className="dialog-options";
  for (const type of Object.keys(types)) box.append(item(type,types[type].name,()=>addParts([Mechanics.part(type,"new")])));
  for (const value of saved()) box.append(item(value.type,"استفادهٔ دوباره از "+value.name,()=>addParts(value.parts)));
  dialog("افزودن به میز",box);
};
get("save").onclick=()=>{
  const form=document.createElement("form");
  form.className="save-form";
  const input=document.createElement("input");
  input.required=true;
  input.maxLength=50;
  input.value=design.name;
  input.setAttribute("aria-label","نام طرح");
  const button=document.createElement("button");
  button.textContent="ذخیره روی دستگاه";
  button.className="primary";
  form.append(input,button);
  form.onsubmit=event=>{
    event.preventDefault();
    const name=input.value.trim();
    if (!name) return;
    const id=design.name===name && design.id ? design.id : Date.now().toString(36);
    const value={...design,name,id};
    if (!persist([value,...saved().filter(entry=>entry.id!==id)])) return;
    design=value;
    snapshot=JSON.stringify(value);
    refresh();
    get("dialog").close();
    note("طرح ذخیره شد.");
  };
  dialog("ذخیرهٔ طرح",form);
  input.select();
};
get("open").onclick=()=>{
  const box=document.createElement("div");
  box.className="dialog-options";
  const values=saved();
  if (!values.length) box.textContent="هنوز طرحی ذخیره نشده است.";
  for (const value of values) box.append(item(value.type,value.name,()=>replace("باز کردن "+value.name,()=>load(value))));
  dialog("طرح‌های ذخیره‌شده",box);
};
get("help").onclick=()=>{
  const copy=document.createElement("p");
  copy.textContent="دستهٔ نارنجی را بچرخان یا پخش را بزن. با لغزنده‌های تنظیم قطعه، اندازه‌ها و نسبت‌ها را عوض کن. برای ترکیب، جعبه‌دنده را باز کن و میز رسم را به آن اضافه کن. طرح ذخیره‌شده را می‌شود دوباره از «افزودن قطعه» وارد کرد.";
  dialog("راهنمای کارگاه",copy);
};

function line(points,color,width=1,dash=[]) {
  ctx.save();
  ctx.setLineDash(dash);
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.lineJoin=ctx.lineCap="round";
  ctx.beginPath();
  points.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.stroke();
  ctx.restore();
}
function circle([x,y],r,fill,stroke,width=1) {
  ctx.beginPath();
  ctx.arc(x,y,r,0,turn);
  if (fill) {ctx.fillStyle=fill;ctx.fill();}
  if (stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
function box(x,y,w,h,color,border) {
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
  if (border) {ctx.strokeStyle=border;ctx.lineWidth=1.5;ctx.strokeRect(x,y,w,h);}
}
function text(copy,x,y,color=ivory) {
  ctx.font="12px monospace";
  ctx.fillStyle=color;
  ctx.textAlign="left";
  ctx.direction="ltr";
  ctx.fillText(copy,x,y);
}
function pin(pos,color=ivory) {
  circle(pos,8,"#202e3a",color,2);
  circle(pos,2.5,color);
}
function rail(a,b) {
  line([a,b],"#8196a1",10);
  line([a,b],"#304856",6);
  line([a,b],"#8ba2aa");
}
function rod(a,b,color) {
  line([a,b],"#0f1921",17);
  line([a,b],color,11);
  line([a,b],"#344857",3);
}
function wheel(pos,r,theta,reach=1) {
  const lug=point(pos,r*reach,theta);
  circle(pos,r+9,null,"#8b644f");
  circle(pos,r,"#3d332e",orange,2);
  circle(pos,r-5,null,"#966d52");
  for (let i=0;i<24;i++) line([point(pos,r+3,i*turn/24),point(pos,r+(i%6===0?9:6),i*turn/24)],"#a1765b");
  line([pos,lug],orange,5);
  pin(pos,orange);
  circle(lug,5,orange);
}
function buildTrace() {
  const span=design.parts.slice(0,design.parts.indexOf(chosen())+1).some(part=>part.type==="gear") ? turn*6 : turn;
  trace=Array.from({length:421},(_,i)=>Mechanics.evaluate(design.parts,i/420*span).get(selected).tip||null);
}
function drawTrace() {
  if (!get("trace").checked) return;
  let points=[];
  const stroke=()=>{
    if (points.length>1) {line(points,"#63d8ab33",9);line(points,mint,2.6);}
    points=[];
  };
  for (const sample of trace) if (sample) points.push(sample); else stroke();
  stroke();
}
function grid() {
  box(0,0,W,H,"#15222e");
  for (let x=20;x<W;x+=20) line([[x,0],[x,H]],x%100?"#213441":"#2d4251");
  for (let y=10;y<H;y+=20) line([[0,y],[W,y]],(y-10)%100?"#213441":"#2d4251");
  for (const [x,y,sx,sy] of [[22,22,1,1],[818,22,-1,1],[22,468,1,-1],[818,468,-1,-1]]) {
    line([[x+sx*13,y],[x,y],[x,y+sy*13]],"#677f8e",1.5);
  }
  line([[48,439],[48,404]],"#718b96");
  line([[48,439],[83,439]],"#718b96");
  text("X",88,444);
  text("Y",44,399);
}
function plot(model,p) {
  const [x,y]=model.tip;
  const l=255,r=655,t=87,b=385;
  box(l,t,r-l,b-t,"#1b2e39","#466678");
  for (let i=l+20;i<r;i+=20) line([[i,t],[i,b]],"#2a4553");
  for (let i=t+20;i<b;i+=20) line([[l,i],[r,i]],"#2a4553");
  for (const edge of [l,r]) rail([edge,t],[edge,b]);
  for (const edge of [t,b]) rail([l,edge],[r,edge]);
  rail([x,t],[x,b]);
  rail([l,y],[r,y]);
  for (const edge of [l,r]) {
    box(edge-6,y-10,12,20,"#3b5968","#8eaab5");
    for (const corner of [t,b]) {
      box(edge-9,corner-9,18,18,"#3c5666","#8eaab5");
      circle([edge,corner],2.2,ivory);
    }
  }
  drawTrace();
  box(x-12,y-12,24,24,"#294e50",mint);
  circle([x,y],5,mint);
  const [cx,cy]=model.center;
  line([[cx,cy],[cx,413],[714,413],[714,145]],"#a7775b",1.5,[5,6]);
  line([[cx,cy],[cx,181],[205,181]],"#a7775b",1.5,[5,6]);
  for (const [pos,phase,label] of [[[205,181],model.x,"AXIS X"],[[714,145],model.y,"AXIS Y"]]) {
    circle(pos,22,"#263c49","#7f9ba6");
    line([pos,point(pos,13,phase)],orange,3);
    text(label,pos[0]-22,pos[1]-32);
  }
  wheel(model.center,48,model.input,.76);
  text("INPUT",cx-22,cy+72,orange);
  text(p.x+" : "+p.y,699,440);
}
function wing(model,p) {
  const {center,pivot,a,b,output,tip}=model;
  rail([center[0],center[1]+22],[pivot[0],pivot[1]+22]);
  wheel(center,p.crank,model.input);
  pin(pivot);
  if (model.blocked) {
    line([a,pivot],orange,2,[5,5]);
    drawTrace();
    return;
  }
  const shape=[[0,0],[45,38],[107,50],[190,0],[165,-27],[98,-42],[46,-25],[0,0]];
  const pnt=([x,y])=>[pivot[0]+x*Math.cos(output)-y*Math.sin(output),pivot[1]-x*Math.sin(output)-y*Math.cos(output)];
  const poly=shape.map(pnt);
  ctx.beginPath();
  poly.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.fillStyle="#28505a";
  ctx.fill();
  line(poly,"#88d2c0",2);
  for (const offset of [[45,38],[107,50],[165,-27]]) line([pivot,pnt(offset)],"#508783");
  rod(pivot,b,"#80b7aa");
  rod(a,b,"#d5a881");
  pin(a,orange);
  pin(b);
  pin(pivot);
  drawTrace();
  circle(tip,5,mint);
}
function slider(model,p) {
  const [x,y]=model.tip;
  const min=model.center[0]+p.rod-p.crank-28,max=model.center[0]+p.rod+p.crank+28;
  for (const row of [y-24,y+24]) rail([min,row],[max,row]);
  box(x-18,y-22,36,44,"#3c6572","#a1c9be");
  wheel(model.center,p.crank,model.input);
  drawTrace();
  rod(model.a,model.tip,"#d5a881");
  pin(model.a,orange);
  pin(model.tip,mint);
  text("LINEAR TRAVEL",min,y-55);
}
function gearWheel(c,r,count,phase,tint) {
  const points=[];
  const step=turn/count;
  for (let i=0;i<count;i++) for (const [fraction,delta] of [[-.5,-4],[-.32,-4],[-.21,4],[.21,4],[.32,-4]]) points.push(point(c,r+delta,phase+(i+fraction)*step));
  ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fillStyle="#2d4654";
  ctx.fill();
  ctx.strokeStyle=tint;
  ctx.lineWidth=1.6;
  ctx.stroke();
  circle(c,r*.76,"#243744","#677e89");
  for (let i=0;i<4;i++) line([c,point(c,r*.7,phase+i*turn/4)],"#6c8490",r*.11);
  pin(c,tint);
}
function gear(model,p) {
  const {center,second,r1,r2,input,output,tip}=model;
  line([[160,260],[680,260]],"#748e9d",1,[5,6]);
  gearWheel(center,r1,p.input,input,orange);
  gearWheel(second,r2,p.output,output+Math.PI+Math.PI/p.output,mint);
  drawTrace();
  circle(tip,5,mint);
  text(p.input+" T",center[0]-18,406,orange);
  text(p.output+" T",second[0]-18,406,mint);
}
function draw() {
  const w=Math.round(canvas.clientWidth*Math.min(3,devicePixelRatio));
  if (!w) return false;
  const h=Math.round(w*H/W);
  if (canvas.width!==w || canvas.height!==h) {canvas.width=w;canvas.height=h;}
  ctx.setTransform(w/W,0,0,h/H,0,0);
  grid();
  const part=chosen(), model=Mechanics.evaluate(design.parts,angle).get(selected);
  center=model.center||null;
  hit.hidden=!center;
  if (center) {
    const radius=part.type==="plot"?63:part.type==="gear"?model.r1+14:part.params.crank+17;
    Object.assign(hit.style,{left:(center[0]-radius)/W*100+"%",top:(center[1]-radius)/H*100+"%",width:2*radius/W*100+"%",height:2*radius/H*100+"%"});
    ({plot,wing,slider,gear})[part.type](model,part.params);
  }
  const state=model.blocked ? "حرکت در این زاویه ممکن نیست" : playing ? "شبیه‌سازی در حال اجرا" : "شبیه‌سازی آماده است";
  if (get("state").textContent!==state) get("state").textContent=state;
  get("state").classList.toggle("blocked",!!model.blocked);
  const degrees=Math.round((((angle%turn)+turn)%turn)*180/Math.PI)%360;
  if (document.activeElement!==get("angle") || playing) get("angle").value=degrees;
  get("angleRead").textContent=(document.activeElement===get("angle") && !playing ? get("angle").value : degrees)+"°";
  return !!model.blocked;
}

function tick(time) {
  if (lastTime) angle+=Math.min(.05,(time-lastTime)/1000)*rad(78)*Number(get("speed").value);
  lastTime=time;
  if (draw()) setPlaying(false); else frame=requestAnimationFrame(tick);
}
function setPlaying(value) {
  playing=value;
  lastTime=0;
  cancelAnimationFrame(frame);
  get("play").textContent=playing?"Ⅱ":"▶";
  get("play").setAttribute("aria-label",playing?"مکث":"پخش");
  if (playing) frame=requestAnimationFrame(tick);
  if (design) draw();
}
get("play").onclick=()=>setPlaying(!playing);
get("reset").onclick=()=>{angle=0;get("angle").value=0;setPlaying(false);};
get("angle").oninput=()=>{angle=rad(Number(get("angle").value));setPlaying(false);};
get("trace").onchange=draw;
window.addEventListener("resize",draw);

function pointer(event) {
  const rect=canvas.getBoundingClientRect();
  return Math.atan2(center[1]-(event.clientY-rect.top)*H/rect.height,(event.clientX-rect.left)*W/rect.width-center[0]);
}
hit.onpointerdown=event=>{
  if (!center || drag) return;
  setPlaying(false);
  drag={id:event.pointerId,theta:pointer(event)};
  hit.setPointerCapture(event.pointerId);
  hit.classList.add("dragging");
};
hit.onpointermove=event=>{
  if (drag?.id!==event.pointerId || !center) return;
  const next=pointer(event), difference=next-drag.theta;
  angle+=Math.atan2(Math.sin(difference),Math.cos(difference));
  drag.theta=next;
  draw();
};
hit.onpointerup=hit.onpointercancel=hit.onlostpointercapture=event=>{
  if (drag?.id===event.pointerId) {
    drag=null;
    hit.classList.remove("dragging");
  }
};
get("export").onclick=()=>{
  const data=canvas.toDataURL("image/png");
  if (window.MafsalAndroid) window.MafsalAndroid.savePng(data);
  else {
    const link=document.createElement("a");
    link.href=data;
    link.download="mafsal.png";
    link.click();
    note("تصویر آماده شد.");
  }
};
start("plot");
