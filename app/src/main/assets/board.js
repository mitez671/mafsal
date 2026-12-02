"use strict";

const G = WorkshopGraph;
const $ = id => document.getElementById(id);
const number = new Intl.NumberFormat("fa-IR", {maximumFractionDigits:2});
const master = "mafsal.board.v2";
const symbols = {
  logo:'<path d="m4 17 7-11 8 10-15 1m7-11 1 14"/><circle cx="4" cy="17" r="2"/><circle cx="11" cy="6" r="2"/><circle cx="19" cy="16" r="2"/><circle cx="12" cy="20" r="1.5"/>',
  parts:'<path d="m3 7 9-4 9 4-9 4-9-4zm0 5 9 4 9-4M3 17l9 4 9-4"/>',
  folder:'<path d="M3 6h7l2 3h9v10H3z"/>', save:'<path d="M4 3h13l3 3v15H4zm4 0v6h8V3M8 21v-7h8v7"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.5 2.6c-1.4.8-1.5 1.4-1.5 2.4m0 3h.01"/>',
  play:'<path d="m8 5 11 7-11 7z" fill="currentColor"/>', pause:'<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  fit:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6m-12-6h6v6H9z"/>',
  sliders:'<path d="M5 3v7m0 4v7m7-18v3m0 4v11m7-18v11m0 4v3M2 10h6m1-4h6m1 8h6"/>',
  press:'<path d="M3 18h18v3H3zM7 14h10m-5-8v9M8 9l4-4 4 4"/>', lever:'<path d="M3 19h18M11 19l3-6 3 6M4 14l16-7"/><circle cx="4" cy="14" r="1.5"/>',
  hand:'<circle cx="11" cy="12" r="7"/><path d="M11 12l5-4"/><circle cx="17" cy="7" r="1.5"/>',
  motor:'<path d="M4 7h13v10H4zm13 3h4v4h-4M7 5v14m4-12v10"/>',
  pulse:'<path d="M2 16h4V7h5v9h5V7h5"/>',
  link:'<path d="m4 16 15-7m-9 9 3-5 3 5"/><circle cx="4" cy="16" r="2"/><circle cx="19" cy="9" r="2"/>',
  branch:'<path d="M3 12h7l7-7h4M10 12l7 7h4"/>', merge:'<path d="M21 12h-7L7 5H3m11 7-7 7H3"/>',
  invert:'<path d="M4 5h12l4 4M4 19h12l4-4M7 7l10 10M7 17 17 7"/>',
  gear:'<circle cx="8" cy="10" r="4.5"/><circle cx="17" cy="15" r="3.5"/><path d="M8 3v2m0 10v2m-7-7h2m10 0h2m2 0v2m0 7v2m4-6h2"/>',
  rack:'<circle cx="11" cy="9" r="4"/><path d="M3 16h18v4H3zm2 0v-2m4 2v-2m4 2v-2m4 2v-2"/>',
  crank:'<circle cx="6" cy="8" r="4"/><path d="m7 9 9 6m-3-1h7v4h-7zm-2 6h10"/>',
  wing:'<path d="M4 18c2-8 9-13 17-13-1 7-6 12-15 12m0 2 10-9"/>',
  flag:'<path d="M5 21V4l13 3-4 4 4 4-13-3"/>',
  dial:'<path d="M4 18a8 8 0 1 1 16 0m-8-2 4-5"/>',
  counter:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M7 9v6m5-6v6m5-6v6"/>',
  plot:'<path d="M3 4v16h18M5 12c3-10 8 9 14-1 2-4-3-8-8-3l-6 4z"/>',
  module:'<path d="m3 7 9-4 9 4v10l-9 4-9-4zm0 0 9 4 9-4m-9 4v10"/>',
  download:'<path d="M12 3v12m-4-4 4 4 4-4M5 17v4h14v-4"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 3v7m4-7v7"/>'
};
const icon = name => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+symbols[name]+'</svg>';
document.querySelectorAll("[data-icon]").forEach(tag=>tag.innerHTML=icon(tag.dataset.icon));
const groupNames={input:"ورودی",transform:"واسط",output:"خروجی",module:"سفارشی"};
const vp=$("viewport"), world=$("world"), cards=$("cards"), lines=$("wires");
const W=224, portStart=136, rowHeight=28;
const svg=(name,attrs={})=>{
  const item=document.createElementNS("http://www.w3.org/2000/svg",name);
  for (const [key,value] of Object.entries(attrs)) item.setAttribute(key,value);
  return item;
};
function element(tag,className,copy) {
  const item=document.createElement(tag);
  if (className) item.className=className;
  if (copy!==undefined) item.textContent=copy;
  return item;
}
function button(copy,action,className="quiet") {
  const item=element("button",className,copy);
  item.type="button";
  item.onclick=action;
  return item;
}
function parse(key,fallback) {
  try { return JSON.parse(localStorage.getItem(key))||fallback; }
  catch { return fallback; }
}
const savedState=parse(master,{});
let catalog=savedState.catalog||{}, saved=savedState.saved||[];
let graph=savedState.active||G.fixture("press");
let category="input", selected=null, selectedWire=null, inspectorOpen=false, grouping=false, grouped=new Set();
let sourcePort=null, lastPointer=null, gesture=null, wireGesture=null, suppressClick=false;
let camera={x:0,y:0,z:1}, touched=new Map();
let evaluate, result, time=0, animation=0, stamp=0, playing=false, toastTimer=0;
let cardViews=new Map(), wireViews=new Map();
let sequence=Date.now(), workspaceTimer=0;
const paths=new Map();
const uid=()=> "w"+(++sequence).toString(36);
const def = node => G.definition(catalog,node.type);
const find = id => graph.nodes.find(node=>node.id===id);

function notify(message) {
  $("toast").textContent=message;
  $("toast").hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$("toast").hidden=true,2400);
}
function persist(report=true) {
  try {
    const active={...graph,nodes:graph.nodes.map(n=>n.type==="press"?{...n,value:0}:n)};
    localStorage.setItem(master,JSON.stringify({catalog,saved,active}));
    return true;
  } catch {
    if (report) notify("ذخیرهٔ محلی روی این دستگاه در دسترس نیست.");
    return false;
  }
}
function schedulePersist() {
  clearTimeout(workspaceTimer);
  workspaceTimer=setTimeout(()=>persist(false),300);
}
function modal(title,content) {
  if ($("dialog").open) $("dialog").close();
  $("dialogTitle").textContent=title;
  $("dialogBody").replaceChildren(content);
  $("dialog").showModal();
}
$("closeDialog").onclick=()=>$("dialog").close();
function nameDialog(title,initial,action) {
  const form=element("form","form"), input=element("input"), submit=element("button","solid","ذخیره");
  input.value=initial;input.required=true;input.maxLength=52;input.setAttribute("aria-label","نام");
  form.append(input,submit);
  form.onsubmit=event=>{
    event.preventDefault();
    const value=input.value.trim();
    if (value && action(value)!==false) $("dialog").close();
  };
  modal(title,form);
  input.select();
}

function loadGraph(next) {
  setPlaying(false);
  graph=JSON.parse(JSON.stringify(next));
  selected=selectedWire=null;inspectorOpen=false;grouping=false;grouped.clear();
  sourcePort=null;time=0;paths.clear();
  rebuild();
  fit();
  persist(false);
}
function rebuild() {
  evaluate=G.compile(graph,catalog);
  $("title").textContent=graph.name;
  renderLibrary();
  renderCards();
  renderWires();
  renderInspector();
  updateSelection();
  updateRun();
}
function changed() {
  paths.clear();
  rebuild();
  schedulePersist();
}
function renderLibrary() {
  $("categories").replaceChildren(...Object.entries(groupNames).map(([key,label])=>{
    const item=button(label,()=>{category=key;renderLibrary();},"");
    item.setAttribute("aria-selected",key===category);
    return item;
  }));
  const rows=Object.entries({...G.types,...catalog}).filter(([,d])=>!d.hidden&&d.family===category).map(([type,d])=>{
    const tile=button("",()=>addPart(type),"catalog-row");
    const mark=element("span","tile-mark "+(d.outputs[0]?.type||""));
    mark.innerHTML=icon(d.mark);
    tile.dataset.add=type;
    tile.append(mark,element("span","",d.name));
    return tile;
  });
  if (!rows.length) rows.push(element("p","catalog-row empty","قطعه‌های ساخته‌شده اینجا می‌آیند."));
  $("catalog").replaceChildren(...rows);
  $("group").setAttribute("aria-pressed",grouping);
  $("group").lastElementChild.textContent=grouping?"ساخت و ذخیرهٔ قطعه":"قطعهٔ سفارشی";
}
function viewRect(){return vp.getBoundingClientRect();}
function worldPoint(x,y) {
  const rect=viewRect();
  return {x:(x-rect.left-camera.x)/camera.z,y:(y-rect.top-camera.y)/camera.z};
}
function applyCamera() {
  world.style.transform="translate("+camera.x+"px,"+camera.y+"px) scale("+camera.z+")";
  const major=100*camera.z,minor=20*camera.z;
  vp.style.backgroundSize=major+"px "+major+"px,"+major+"px "+major+"px,"+minor+"px "+minor+"px,"+minor+"px "+minor+"px";
  vp.style.backgroundPosition=camera.x+"px "+camera.y+"px";
  $("zoomLevel").textContent=Math.round(camera.z*100)+"%";
}
function zoomAt(zoom,x,y) {
  const rect=viewRect(), anchor=worldPoint(x,y);
  camera.z=G.clamp(zoom,.19,2.8);
  camera.x=x-rect.left-anchor.x*camera.z;
  camera.y=y-rect.top-anchor.y*camera.z;
  applyCamera();
}
function centeredZoom(factor) {
  const rect=viewRect();
  zoomAt(camera.z*factor,rect.left+rect.width/2,rect.top+rect.height/2);
}
function heightFor(node) {
  const d=def(node), count=Math.max(1,d.inputs.length,d.outputs.length);
  return Math.max(184,portStart+(driverControl(node)?38:0)+rowHeight*(count-.5)+9);
}
function fit() {
  const rect=viewRect();
  if (!graph.nodes.length) {camera={x:rect.width*.35,y:rect.height*.35,z:.8};applyCamera();return;}
  const left=Math.min(...graph.nodes.map(n=>n.x)),top=Math.min(...graph.nodes.map(n=>n.y));
  const w=Math.max(...graph.nodes.map(n=>n.x+W))-left,h=Math.max(...graph.nodes.map(n=>n.y+heightFor(n)))-top;
  const z=G.clamp(Math.min((rect.width-30)/w,(rect.height-66)/h,1),.19,1);
  camera={z,x:(rect.width-w*z)/2-left*z,y:(rect.height-h*z)/2-top*z};
  applyCamera();
}
$("zoomIn").onclick=()=>centeredZoom(1.25);
$("zoomOut").onclick=()=>centeredZoom(.8);
$("fit").onclick=fit;
vp.addEventListener("wheel",event=>{
  event.preventDefault();
  zoomAt(camera.z*Math.exp(-event.deltaY*.002),event.clientX,event.clientY);
},{passive:false});

function addPart(type) {
  const rect=viewRect();
  const p=worldPoint(rect.left+rect.width*.5,rect.top+rect.height*.52);
  let x=Math.round((p.x-W/2)/20)*20,y=Math.round((p.y-73)/20)*20;
  for (let i=0;i<graph.nodes.length && graph.nodes.some(n=>Math.abs(n.x-x)<W+12&&Math.abs(n.y-y)<170);i++) {
    const neighbor=graph.nodes.filter(n=>Math.abs(n.x-x)<W+12&&Math.abs(n.y-y)<170);
    x=Math.max(...neighbor.map(n=>n.x))+W+36;
  }
  const n=G.node(catalog,uid(),type,x,y);
  graph.nodes.push(n);
  selected=n.id;selectedWire=null;
  if (grouping) grouped.add(n.id);
  changed();
  const projectedX=x*camera.z+camera.x;
  const projectedY=y*camera.z+camera.y;
  if (projectedX<5 || projectedX+W*camera.z>rect.width-5 || projectedY<32 || projectedY+heightFor(n)*camera.z>rect.height-30) {
    camera.x=rect.width*.5-(x+W*.5)*camera.z;
    camera.y=rect.height*.5-(y+heightFor(n)*.5)*camera.z;
    applyCamera();
  }
}
function driverControl(node) {return ["press","lever","hand"].includes(node.type);}
function portPosition(node,side,id) {
  const ports=side==="in"?def(node).inputs:def(node).outputs;
  const index=ports.findIndex(p=>p.id===id);
  return {x:node.x+(side==="in"?4:W-4),y:node.y+portStart+(driverControl(node)?38:0)+index*rowHeight};
}
function updateCardPosition(node) {
  cardViews.get(node.id).el.style.transform="translate("+node.x+"px,"+node.y+"px)";
}
function makePort(node,p,side,index) {
  const el=button("",()=>portClick(node.id,p.id,side),"port "+side+" "+p.type);
  el.style.top=index*rowHeight+"px";
  el.title=p.label;
  el.setAttribute("aria-label",(side==="out"?"خروجی ":"ورودی ")+p.label+"، "+def(node).name);
  el.dataset.node=node.id;el.dataset.port=p.id;el.dataset.side=side;
  el.append(element("i"),element("span","",p.label));
  if (side==="out") el.addEventListener("pointerdown",event=>{
    if (grouping || event.button!==0 || touched.size>1) return;
    wireGesture={node:node.id,port:p.id,type:p.type,id:event.pointerId,x:event.clientX,y:event.clientY,dragged:false};
    el.setPointerCapture(event.pointerId);
  });
  return el;
}
function makeDrive(node) {
  const row=element("div","driver-control");
  if (node.type==="press") {
    const p=button("نگه‌دار",null,"");
    p.title="تا وقتی نگه داری، نیرو وارد می‌شود";
    const change=value=>{
      node.value=value;
      p.classList.toggle("pressed",!!value);
      if (value) p.textContent="فشرده";
      else p.textContent="نگه‌دار";
      updateRun();
    };
    p.onpointerdown=event=>{
      if (event.button!==0 || touched.size>1) return;
      p.setPointerCapture(event.pointerId);
      change(1);
    };
    p.onpointerup=p.onpointercancel=p.onlostpointercapture=()=>change(0);
    p.onkeydown=event=>{
      if (![" ","Enter"].includes(event.key)) return;
      event.preventDefault();change(1);
    };
    p.onkeyup=event=>{
      if ([" ","Enter"].includes(event.key)) change(0);
    };
    p.onblur=()=>change(0);
    row.append(p);
    return row;
  }
  const input=element("input"), output=element("output");
  input.type="range";input.dir="ltr";input.min=node.type==="hand"?-4:0;
  input.max=node.type==="hand"?4:1;input.step=.01;input.value=node.value;
  input.setAttribute("aria-label",def(node).name);
  const show=()=>output.textContent=node.type==="hand"?number.format(node.value)+" دور":number.format(node.value*100)+"٪";
  input.oninput=()=>{
    node.value=Number(input.value);
    show();updateRun();schedulePersist();
  };
  show();
  row.append(input,output);
  return row;
}
function handleNode(node) {
  if (grouping) {
    if (grouped.has(node.id)) grouped.delete(node.id);
    else grouped.add(node.id);
    updateSelection();return;
  }
  selected=node.id;selectedWire=null;
  if (inspectorOpen) renderInspector();
  updateSelection();
}
function renderCards() {
  cardViews=new Map();
  const content=graph.nodes.map(node=>{
    const d=def(node), el=element("article","card"), header=element("div","card-heading");
    el.dataset.node=node.id;el.style.height=heightFor(node)+"px";el.dir="rtl";
    const title=element("div","part-name"), mark=element("span");
    mark.dataset.icon=d.mark;mark.innerHTML=icon(d.mark);
    title.append(mark,document.createTextNode(d.name));
    const inspect=button("⋯",()=>{
      if (grouping) {handleNode(node);return;}
      selected=node.id;selectedWire=null;inspectorOpen=true;renderInspector();updateSelection();
    },"");
    inspect.title="تنظیمات "+d.name;inspect.setAttribute("aria-label",inspect.title);
    header.append(title,inspect);
    header.onpointerdown=event=>{
      if (event.button!==0 || event.target.closest("button") || touched.size>1) return;
      if (grouping) {handleNode(node);return;}
      handleNode(node);
      const p=worldPoint(event.clientX,event.clientY);
      gesture={kind:"node",id:event.pointerId,node,dx:p.x-node.x,dy:p.y-node.y};
      vp.setPointerCapture(event.pointerId);
    };
    const preview=element("canvas");
    preview.width=388;preview.height=150;preview.setAttribute("aria-hidden","true");
    el.append(header,preview);
    if (driverControl(node)) el.append(makeDrive(node));
    const portArea=element("div","port-area");
    for (const [side,ports] of [["in",d.inputs],["out",d.outputs]]) {
      ports.forEach((p,index)=>portArea.append(makePort(node,p,side,index)));
    }
    if (grouping) el.onclick=event=>{
      if (!event.target.closest(".card-heading,button,input")) handleNode(node);
    };
    el.append(portArea);
    cardViews.set(node.id,{el,preview});
    updateCardPosition(node);
    return el;
  });
  cards.replaceChildren(...content);
}

function pathData(a,b) {
  const curl=Math.max(35,Math.min(232,Math.abs(a.x-b.x)*.55));
  return "M"+a.x+" "+a.y+" C"+(a.x+curl)+" "+a.y+" "+(b.x-curl)+" "+b.y+" "+b.x+" "+b.y;
}
function wirePath(edge) {
  return pathData(portPosition(find(edge.from),"out",edge.out),portPosition(find(edge.to),"in",edge.input));
}
function updateWirePositions() {
  for (const edge of graph.wires) {
    const view=wireViews.get(edge.id), path=wirePath(edge);
    view.visible.setAttribute("d",path);
    view.target.setAttribute("d",path);
  }
  updatePending();
}
function updatePending() {
  const preview=lines.querySelector(".pending");
  if (!sourcePort||!lastPointer) {preview.setAttribute("d","");return;}
  const start=portPosition(find(sourcePort.node),"out",sourcePort.port);
  preview.setAttribute("d",pathData(start,lastPointer));
  preview.setAttribute("class","wire pending "+sourcePort.type);
}
function renderWires() {
  wireViews=new Map();
  const paths=graph.wires.map(edge=>{
    const origin=find(edge.from);
    const type=def(origin).outputs.find(p=>p.id===edge.out).type;
    const visible=svg("path",{class:"wire "+type});
    const target=svg("path",{class:"wire-target",tabindex:"0",role:"button","aria-label":"اتصال "+def(origin).name+" به "+def(find(edge.to)).name});
    target.onclick=()=>{
      selected=null;selectedWire=edge.id;inspectorOpen=true;
      renderInspector();updateSelection();
    };
    target.onkeydown=event=>{if (event.key==="Enter"||event.key===" ") {event.preventDefault();target.onclick();}};
    wireViews.set(edge.id,{target,visible});
    return [visible,target];
  }).flat();
  lines.replaceChildren(...paths,svg("path",{class:"wire pending"}));
  updateWirePositions();
}
function updateSelection() {
  for (const [id,view] of cardViews) {
    view.el.classList.toggle("selected",!grouping&&selected===id);
    view.el.classList.toggle("grouped",grouping&&grouped.has(id));
    for (const p of view.el.querySelectorAll(".port")) {
      const {side,node,port}=p.dataset;
      const connected=graph.wires.some(w=>side==="in"?w.to===node&&w.input===port:w.from===node&&w.out===port);
      p.classList.toggle("connected",connected);
      p.classList.toggle("pending",side==="out"&&sourcePort?.node===node&&sourcePort.port===port);
      const candidate=side==="in"&&sourcePort&&candidateWire(node,port);
      p.classList.toggle("available",!!candidate&&!G.validWire(graph,catalog,candidate));
    }
  }
  for (const [id,view] of wireViews) view.visible.classList.toggle("active",id===selectedWire);
  $("stageHint").textContent=grouping ? number.format(grouped.size)+" قطعه انتخاب شده · روی قطعه‌ها بزن" :
    sourcePort ? "ورودی مقصد را انتخاب کن · برای لغو روی پس‌زمینه بزن" :
    "خروجی را به ورودی هم‌رنگ بکش";
  updatePending();
}
function candidateWire(to,input) {
  return {from:sourcePort.node,out:sourcePort.port,to,input};
}
function portClick(node,id,side) {
  if (suppressClick) {suppressClick=false;return;}
  if (grouping) {handleNode(find(node));return;}
  if (side==="out") {
    if (sourcePort?.node===node && sourcePort.port===id) sourcePort=null;
    else {
      sourcePort={node,port:id,type:def(find(node)).outputs.find(p=>p.id===id).type};
      lastPointer=null;
    }
    updateSelection();
    return;
  }
  if (!sourcePort) {
    const wire=graph.wires.find(w=>w.to===node&&w.input===id);
    if (wire) wireViews.get(wire.id).target.onclick();
    else notify("اول خروجی قطعهٔ محرک را انتخاب کن.");
    return;
  }
  connect(node,id);
}
function connect(node,id) {
  const proposed=candidateWire(node,id);
  const error=G.validWire(graph,catalog,proposed);
  if (error) {notify(error);updateSelection();return;}
  graph.wires.push({...proposed,id:uid()});
  sourcePort=null;
  changed();
}
function removeWire(id) {
  graph.wires=graph.wires.filter(e=>e.id!==id);
  if (selectedWire===id) {selectedWire=null;inspectorOpen=false;}
  changed();
}
function removeNode(id) {
  graph.nodes=graph.nodes.filter(n=>n.id!==id);
  graph.wires=graph.wires.filter(e=>e.from!==id&&e.to!==id);
  selected=null;inspectorOpen=false;grouped.delete(id);
  if (sourcePort?.node===id) sourcePort=null;
  changed();
}
function renderInspector() {
  $("inspector").hidden=!inspectorOpen;
  const panel=$("inspectorContent");
  if (!inspectorOpen) {panel.replaceChildren();return;}
  const edge=graph.wires.find(e=>e.id===selectedWire);
  if (edge) {
    panel.replaceChildren(element("h3","","اتصال"),
      element("p","",def(find(edge.from)).name+" ← "+def(find(edge.to)).name),
      button("قطع اتصال",()=>removeWire(edge.id),"quiet danger"));
    return;
  }
  const n=find(selected);
  if (!n) {panel.replaceChildren();return;}
  const d=def(n);
  const fields=d.settings.map(f=>{
    const row=element("div","field"), label=element("label","",f.label), value=element("output");
    const control=element("input");
    control.id="setting-"+f.id;label.htmlFor=control.id;
    control.type="range";control.min=f.min;control.max=f.max;control.step=f.step;
    control.value=n.params[f.id];control.dir="ltr";value.textContent=control.value;
    control.oninput=()=>{
      n.params[f.id]=Number(control.value);value.textContent=control.value;
      updateRun();schedulePersist();
    };
    row.append(label,value,control);
    return row;
  });
  const connections=element("div","connection-list");
  for (const wire of graph.wires.filter(e=>e.from===n.id||e.to===n.id)) {
    const target=find(wire.from===n.id?wire.to:wire.from);
    connections.append(button("قطع اتصال با "+def(target).name,()=>removeWire(wire.id),"quiet danger"));
  }
  const extras=[];
  if (d.family==="module") extras.push(element("p","",number.format(d.graph.nodes.length)+" قطعه در این ماژول"),button("باز کردن بدنهٔ قطعه",()=>{
    loadGraph({name:d.name+" · بدنه",...d.graph});
  }));
  panel.replaceChildren(element("h3","",d.name),...fields,...extras,connections,
    button("حذف قطعه",()=>removeNode(n.id),"quiet danger"));
}
$("closeInspector").onclick=()=>{inspectorOpen=false;renderInspector();};

$("group").onclick=()=>{
  if (!grouping) {
    grouping=true;sourcePort=null;grouped.clear();
    if (selected) grouped.add(selected);
    inspectorOpen=false;renderInspector();renderLibrary();renderCards();updateSelection();updateRun();
    return;
  }
  if (!grouped.size) {
    grouping=false;renderLibrary();renderCards();updateSelection();updateRun();
    notify("برای ساخت، قطعه‌ها را روی میز انتخاب کن.");
    return;
  }
  nameDialog("نام قطعهٔ سفارشی","",name=>{
    const id=uid();
    catalog[id]=G.makeModule(graph,catalog,grouped,name);
    if (!persist()) {delete catalog[id];return false;}
    grouping=false;grouped.clear();category="module";
    rebuild();
    notify("قطعه به جعبه‌ابزار سفارشی اضافه شد.");
  });
};
$("save").onclick=()=>nameDialog("ذخیرهٔ طرح",graph.name,name=>{
  const next=JSON.parse(JSON.stringify({...graph,id:graph.id||uid(),name}));
  for (const n of next.nodes) if (n.type==="press") n.value=0;
  const previous=graph, previousSaved=saved;
  saved=[next,...saved.filter(entry=>entry.id!==next.id)];
  graph={...graph,id:next.id,name};
  if (!persist()) {graph=previous;saved=previousSaved;return false;}
  $("title").textContent=name;
  notify("طرح ذخیره شد.");
});
$("projects").onclick=()=>{
  const content=element("div","options");
  content.append(button("＋ طرح خالی",()=>pick(G.fixture("empty")),"solid"));
  for (const [key,label] of [["press","نمونه · اهرم و بال"],["plot","نمونه · میز رسم دو محوره"],["merge","نمونه · دو اهرم و یک عقربه"]]) {
    content.append(button(label,()=>pick(G.fixture(key))));
  }
  const old=parse("mafsal.designs.v1",[]);
  if (saved.length||old.length) content.append(element("h3","","طرح‌های ذخیره‌شده"));
  for (const entry of [...saved,...old.map(value=>G.migrate(value,catalog)).filter(value=>!saved.some(s=>s.id===value.id))]) {
    content.append(button(entry.name,()=>pick(entry)));
  }
  modal("طرح‌ها",content);
};
function pick(project) { $("dialog").close();loadGraph(project); }
$("help").onclick=()=>{
  const content=element("ol");
  for (const item of [
    "قطعه‌ای را از جعبه‌ابزار اضافه کن. برای جابه‌جایی، نوار بالای قطعه را بکش.",
    "روی خروجی بزن و سپس روی ورودی هم‌رنگ بزن. می‌توانی درگاه‌ها را با کشیدن هم وصل کنی. هر خروجی می‌تواند چند ورودی را حرکت بدهد.",
    "دکمه را نگه‌دار، اهرم را بکش یا پخش را برای موتور و ضربان‌ساز بزن. برای قطع سیم، خود سیم یا ورودی وصل‌شده را بزن.",
    "برای ساخت قطعهٔ تازه، «قطعهٔ سفارشی» را بزن، قطعه‌ها را انتخاب کن و دوباره همان دکمه را بزن. گروه با درگاه‌های آزادش در جعبه‌ابزار می‌ماند.",
    "برای زوم دو انگشت را باز و بسته کن. پس‌زمینه را بکش تا نما جابه‌جا شود."
  ]) content.append(element("li","",item));
  modal("راهنمای میز اتصال",content);
};

vp.addEventListener("pointerdown",event=>{
  if (event.button!==0) return;
  touched.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if (touched.size===2) {
    const [a,b]=touched.values();
    const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
    wireGesture=null;sourcePort=null;
    for (const node of graph.nodes.filter(n=>n.type==="press")) node.value=0;
    for (const item of cards.querySelectorAll(".pressed")) {item.classList.remove("pressed");item.textContent="نگه‌دار";}
    updateRun();updateSelection();
    vp.classList.remove("panning");
    gesture={kind:"pinch",distance:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),scale:camera.z,anchor:worldPoint(x,y)};
    for (const id of touched.keys()) vp.setPointerCapture(id);
    return;
  }
  if (touched.size>1 || event.target.closest(".card,.wire-target")) return;
  gesture={kind:"pan",id:event.pointerId,startX:event.clientX,startY:event.clientY,x:camera.x,y:camera.y,moved:false};
  vp.classList.add("panning");
  vp.setPointerCapture(event.pointerId);
},true);
vp.addEventListener("pointermove",event=>{
  if (touched.has(event.pointerId)) touched.set(event.pointerId,{x:event.clientX,y:event.clientY});
  lastPointer=worldPoint(event.clientX,event.clientY);
  if (wireGesture?.id===event.pointerId && (wireGesture.dragged||Math.hypot(event.clientX-wireGesture.x,event.clientY-wireGesture.y)>7)) {
    if (!wireGesture.dragged) {
      wireGesture.dragged=true;
      sourcePort={node:wireGesture.node,port:wireGesture.port,type:wireGesture.type};
      updateSelection();
    }
    updatePending();return;
  }
  if (gesture?.kind==="pinch"&&touched.size>=2) {
    const [a,b]=touched.values(), rect=viewRect();
    camera.z=G.clamp(gesture.scale*Math.hypot(b.x-a.x,b.y-a.y)/gesture.distance,.19,2.8);
    camera.x=(a.x+b.x)/2-rect.left-gesture.anchor.x*camera.z;
    camera.y=(a.y+b.y)/2-rect.top-gesture.anchor.y*camera.z;
    applyCamera();return;
  }
  if (gesture?.id===event.pointerId) {
    if (gesture.kind==="node") {
      gesture.node.x=lastPointer.x-gesture.dx;gesture.node.y=lastPointer.y-gesture.dy;
      updateCardPosition(gesture.node);updateWirePositions();return;
    }
    const dx=event.clientX-gesture.startX,dy=event.clientY-gesture.startY;
    gesture.moved ||= Math.hypot(dx,dy)>4;
    if (gesture.moved) {
      camera.x=gesture.x+dx;camera.y=gesture.y+dy;applyCamera();
    }
  }
  updatePending();
});
function finish(event) {
  touched.delete(event.pointerId);
  if (wireGesture?.id===event.pointerId) {
    const {dragged}=wireGesture;wireGesture=null;
    if (dragged) {
      suppressClick=true;setTimeout(()=>suppressClick=false,0);
      const target=document.elementFromPoint(event.clientX,event.clientY)?.closest(".port.in");
      if (target&&event.type==="pointerup") connect(target.dataset.node,target.dataset.port);
      else if (event.type!=="pointerup") {sourcePort=null;updateSelection();}
    }
  }
  if (gesture?.kind==="pinch") {
    if (touched.size<2) gesture=null;
    return;
  }
  if (gesture?.id!==event.pointerId) return;
  if (gesture.kind==="node") schedulePersist();
  if (gesture.kind==="pan"&&!gesture.moved&&event.type==="pointerup") {
    sourcePort=null;selected=null;selectedWire=null;inspectorOpen=false;
    renderInspector();updateSelection();
  }
  gesture=null;vp.classList.remove("panning");
}
window.addEventListener("pointerup",finish);
window.addEventListener("pointercancel",finish);
window.addEventListener("pagehide",()=>persist(false));
window.addEventListener("keydown",event=>{
  if (event.key==="Escape"&&!$("dialog").open) {
    sourcePort=null;
    if (grouping) {grouping=false;grouped.clear();renderLibrary();renderCards();updateRun();}
    updateSelection();
  }
});

function rotaryMark(ctx,x,y,r,turns,color="#ffac76") {
  const theta=turns*Math.PI*2;
  ctx.strokeStyle="#6d8796";ctx.lineWidth=1.1;
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
  for (let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    stroke(ctx,[[x+(r-3)*Math.cos(a),y+(r-3)*Math.sin(a)],[x+r*Math.cos(a),y+r*Math.sin(a)]],"#597281");
  }
  stroke(ctx,[[x,y],[x+(r-4)*Math.cos(theta),y-(r-4)*Math.sin(theta)]],color,2.5);
  dot(ctx,x,y,2.6,color);
}
function stroke(ctx,points,color,width=1) {
  ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.lineCap="round";ctx.lineJoin="round";ctx.stroke();
}
function dot(ctx,x,y,r,color) {
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
}
const mint="#88e1bd", orange="#ffac76", dim="#587887";
function label(ctx,copy,x,y,tint="#a5bdca",size=9) {
  ctx.font=size+"px monospace";ctx.fillStyle=tint;ctx.textAlign="left";ctx.fillText(copy,x,y);
}
function base(ctx) {
  ctx.setTransform(2,0,0,2,0,0);
  ctx.clearRect(0,0,194,75);
  ctx.fillStyle="#14232e";ctx.fillRect(0,0,194,75);
  for (let x=7;x<=187;x+=10) for (let y=7;y<=68;y+=10) dot(ctx,x,y,.55,"#395266");
}
function linearScale(ctx,value,y=39) {
  stroke(ctx,[[25,y],[169,y]],dim,4);
  stroke(ctx,[[25,y],[25+144*G.clamp(value),y]],mint,4);
  for (let i=0;i<6;i++) stroke(ctx,[[25+i*28.8,y+7],[25+i*28.8,y+10]],dim);
  dot(ctx,25+144*G.clamp(value),y,5,mint);
}
function findTerminal(signals) {
  for (const result of signals.values()) {
    if (result.nested) {
      const nested=findTerminal(result.nested);
      if (nested) return nested;
    }
    if ("value" in result.signals||"x" in result.signals) return result.signals;
  }
  return null;
}
function drawPanel(node,view,component) {
  const ctx=view.preview.getContext("2d"), {signals,inputs,nested}=component;
  base(ctx);
  const kind=def(node).mark;
  const x=signals.out??signals.value??signals.a??signals.x??0;
  if (kind==="plot") {
    const dots=paths.get(node.id)||[], last=dots[dots.length-1];
    const sample=[26+141*signals.x,63-50*signals.y];
    if (!last||Math.hypot(sample[0]-last[0],sample[1]-last[1])>.45) dots.push(sample);
    if (dots.length>200) dots.shift();
    paths.set(node.id,dots);
    stroke(ctx,[[26,12],[26,63],[169,63]],dim);
    if (dots.length>1) stroke(ctx,dots,mint,1.4);
    dot(ctx,...sample,3.3,mint);
    label(ctx,"X",174,65);label(ctx,"Y",16,15);
  } else if (kind==="wing") {
    const a=x*Math.PI*2;
    const p=[72,42], shape=[[0,0],[17,-14],[48,-16],[74,-2],[53,12],[25,15],[0,0]];
    const points=shape.map(([i,j])=>[p[0]+i*Math.cos(a)+j*Math.sin(a),p[1]-i*Math.sin(a)+j*Math.cos(a)]);
    ctx.beginPath();
    points.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));
    ctx.fillStyle="#254c4f";ctx.fill();
    stroke(ctx,points,mint,1.7);
    stroke(ctx,[[36,52],p,points[3]],"#7ba6a5",1.4);
    dot(ctx,...p,4,orange);
  } else if (kind==="gear"||kind==="rack") {
    rotaryMark(ctx,69,36,kind==="gear"?21:20,inputs.in,orange);
    rotaryMark(ctx,115,36,kind==="gear"?16:20,x,mint);
    if (kind==="rack") linearScale(ctx,inputs.in,64);
  } else if (["motor","hand","dial"].includes(kind)) {
    rotaryMark(ctx,83,37,25,x,orange);
    label(ctx,numberString(x)+" REV",118,41,mint);
  } else if (kind==="counter") {
    label(ctx,String(signals.value).padStart(3,"0"),48,50,mint,32);
  } else if (kind==="flag") {
    const y=53-31*x;
    stroke(ctx,[[75,62],[75,12]],dim,3);
    stroke(ctx,[[75,y],[120,y],[111,y+8],[120,y+16],[75,y+16]],mint,2);
  } else if (kind==="branch"||kind==="merge") {
    const paths=kind==="branch"?[[[26,38],[88,38],[135,18],[166,18]],[[88,38],[135,58],[166,58]]]:
      [[[26,18],[58,18],[105,38],[168,38]],[[26,58],[58,58],[105,38]]];
    for (const path of paths) stroke(ctx,path,x>.01?mint:dim,x>.01?3:1.8);
    dot(ctx,kind==="branch"?88:105,38,4,orange);
  } else if (kind==="crank") {
    rotaryMark(ctx,42,36,18,inputs.in,orange);
    stroke(ctx,[[42+13*Math.cos(inputs.in*Math.PI*2),36-13*Math.sin(inputs.in*Math.PI*2)],[95+x*62,36]],dim,2.5);
    stroke(ctx,[[91,49],[162,49]],dim);
    dot(ctx,95+x*62,36,5,mint);
  } else if (kind==="module") {
    const terminal=findTerminal(nested);
    const terminalValue=terminal?.value??terminal?.x;
    if (terminalValue!==undefined) {linearScale(ctx,terminalValue);label(ctx,"MODULE",72,65);}
    else if (def(node).outputs[0]?.type==="rotary") rotaryMark(ctx,96,38,24,Object.values(signals)[0]||0,mint);
    else if (def(node).outputs.length>0) linearScale(ctx,Object.values(signals)[0]||0);
    else label(ctx,"MODULE",72,43,mint,12);
  } else if (kind==="press") {
    const y=x>.5?37:27;
    stroke(ctx,[[50,55],[144,55]],dim,5);
    stroke(ctx,[[82,y],[112,y]],x>.5?mint:orange,6);
    stroke(ctx,[[97,y+2],[97,54]],dim,3);
  } else if (kind==="lever"||kind==="link") {
    const a=(x-.5)*1.1;
    const middle=[98,40], left=[98-53*Math.cos(a),40-53*Math.sin(a)],right=[98+53*Math.cos(a),40+53*Math.sin(a)];
    stroke(ctx,[left,right],orange,4);dot(ctx,...left,4,mint);dot(ctx,...middle,5,dim);
    stroke(ctx,[[88,63],[98,40],[108,63]],dim,2);
  } else if (kind==="pulse") {
    stroke(ctx,[[22,55],[55,55],[55,23],[89,23],[89,55],[121,55],[121,23],[145,23],[145,55],[172,55]],x?mint:dim,2);
  } else {
    linearScale(ctx,x);
  }
}
function numberString(value){return (Math.round(value*100)/100).toString();}
function updateRun() {
  if (!evaluate) return;
  result=evaluate(time);
  for (const [id,view] of cardViews) {
    const node=find(id);const value=result.get(id);
    drawPanel(node,view,value);
    view.el.classList.toggle("fault",!!value.signals.blocked);
  }
  for (const edge of graph.wires) {
    const strength=Math.abs(result.get(edge.from).signals[edge.out]||0);
    wireViews.get(edge.id).visible.style.opacity=strength>.005?".98":".62";
  }
}
function tick(now) {
  if (!playing) return;
  if (stamp) time+=Math.min(.08,(now-stamp)/1000);
  stamp=now;
  updateRun();
  animation=requestAnimationFrame(tick);
}
function setPlaying(value) {
  playing=value;stamp=0;cancelAnimationFrame(animation);
  $("toggle").firstElementChild.innerHTML=icon(value?"pause":"play");
  $("toggle").lastElementChild.textContent=value?"مکث":"پخش";
  $("toggle").setAttribute("aria-label",value?"مکث":"پخش");
  $("runState").classList.toggle("running",value);
  $("runState").textContent=value?"موتورها روشن‌اند":"کنترل دستی";
  if (value) animation=requestAnimationFrame(tick);
}
$("toggle").onclick=()=>setPlaying(!playing);
window.addEventListener("resize",()=>{
  if (!graph.nodes.length) fit();
  else applyCamera();
});
function exportImage() {
  if (!graph.nodes.length) {notify("اول یک قطعه به میز اضافه کن.");return;}
  const left=Math.min(...graph.nodes.map(n=>n.x))-38;
  const top=Math.min(...graph.nodes.map(n=>n.y))-65;
  const w=Math.max(...graph.nodes.map(n=>n.x+W))-left+38;
  const h=Math.max(...graph.nodes.map(n=>n.y+heightFor(n)))-top+38;
  const z=Math.min(1.5,2400/Math.max(w,h));
  const canvas=element("canvas");
  canvas.width=Math.ceil(w*z);canvas.height=Math.ceil(h*z);
  const ctx=canvas.getContext("2d");
  ctx.setTransform(z,0,0,z,-left*z,-top*z);
  ctx.fillStyle="#121f29";ctx.fillRect(left,top,w,h);
  ctx.direction="rtl";ctx.textAlign="right";
  ctx.font="bold 21px Workshop, sans-serif";ctx.fillStyle="#eaf2ed";
  ctx.fillText(graph.name,left+w-38,top+37);
  for (const edge of graph.wires) {
    const origin=find(edge.from);
    const type=def(origin).outputs.find(p=>p.id===edge.out).type;
    ctx.lineWidth=3.5;ctx.strokeStyle=type==="linear"?mint:orange;
    ctx.stroke(new Path2D(wirePath(edge)));
  }
  for (const node of graph.nodes) {
    const d=def(node), x=node.x,y=node.y,height=heightFor(node);
    ctx.fillStyle="#203441";ctx.fillRect(x,y,W,height);
    ctx.strokeStyle="#557381";ctx.lineWidth=1;ctx.strokeRect(x,y,W,height);
    ctx.textAlign="right";ctx.fillStyle="#edf2f2";ctx.font="bold 14px Workshop, sans-serif";
    ctx.fillText(d.name,x+W-13,y+25,W-25);
    ctx.drawImage(cardViews.get(node.id).preview,x+15,y+42,194,75);
    for (const [side,ports] of [["in",d.inputs],["out",d.outputs]]) {
      for (const p of ports) {
        const at=portPosition(node,side,p.id);
        dot(ctx,at.x,at.y,5.5,p.type==="linear"?mint:orange);
        ctx.fillStyle="#bfd4df";ctx.font="10px Workshop, sans-serif";
        ctx.textAlign=side==="in"?"left":"right";
        ctx.fillText(p.label,at.x+(side==="in"?10:-10),at.y+3,W*.43);
      }
    }
    ctx.textAlign="right";
  }
  const data=canvas.toDataURL("image/png");
  if (window.MafsalAndroid) window.MafsalAndroid.savePng(data);
  else {
    const link=element("a");link.href=data;link.download="mafsal.png";link.click();
    notify("تصویر طرح آماده شد.");
  }
}
$("export").onclick=exportImage;

rebuild();fit();setPlaying(false);
