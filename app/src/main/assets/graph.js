"use strict";

const WorkshopGraph = (() => {
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  const point = (x, y) => ({x, y});
  const port = (id, type, label) => ({id, type, label});
  const linear = (id, label) => port(id, "linear", label);
  const rotary = (id, label) => port(id, "rotary", label);
  const field = (id, label, min, max, step, initial) => ({id, label, min, max, step, initial});
  const driver = (name, mark, type, settings, run) => ({
    name, mark, family:"input", inputs:[], outputs:[port("out",type,"خروجی")], settings, run
  });
  const transform = (name, mark, inputs, outputs, settings, run) => ({
    name, mark, family:"transform", inputs, outputs, settings, run
  });
  const display = (name, mark, inputs, run) => ({
    name, mark, family:"output", inputs, outputs:[], settings:[], run
  });
  const position = linear("in","جابجایی");
  const rotation = rotary("in","چرخش");
  const shift = linear("out","جابجایی");
  const spin = rotary("out","چرخش");
  const rotaryWing = Mechanics.part("wing","wing");
  const rotarySlider = Mechanics.part("slider","slider");
  const angle = turns => turns * Mechanics.turn;
  const types = {
    press:driver("دکمهٔ فشاری","press","linear",[],(_,__,value)=>({out:value})),
    lever:driver("اهرم دستی","lever","linear",[],(_,__,value)=>({out:value})),
    hand:driver("دستهٔ چرخان","hand","rotary",[],(_,__,value)=>({out:value})),
    motor:driver("موتور","motor","rotary",[
      field("speed","دور بر ثانیه",.25,3,.25,1)
    ],(_,p,value,time)=>({out:value+time*p.speed})),
    pulse:driver("ضربان‌ساز","pulse","linear",[
      field("rate","ضربان بر ثانیه",.25,4,.25,1),
      field("width","طول پالس",.05,.95,.05,.35)
    ],(_,p,value,time)=>({out:((time*p.rate+value)%1+1)%1 < p.width ? 1 : 0})),
    link:transform("اهرم انتقال","link",[position],[shift],[
      field("ratio","نسبت جابه‌جایی",.25,3,.25,1)
    ],(v,p)=>({out:clamp(v.in*p.ratio)})),
    branch:transform("انشعاب خطی","branch",[position],[linear("a","شاخهٔ اول"),linear("b","شاخهٔ دوم")],[],
      v=>({a:v.in,b:v.in})),
    merge:transform("اهرم دو ورودی","merge",[linear("a","ورودی اول"),linear("b","ورودی دوم")],[shift],[
      field("balance","سهم ورودی اول",0,1,.05,.5)
    ],(v,p)=>({out:v.a*p.balance+v.b*(1-p.balance)})),
    invert:transform("معکوس‌کننده","invert",[position],[shift],[],v=>({out:1-v.in})),
    gearbox:transform("جعبه‌دنده","gear",[rotation],[spin],[
      field("input","دندانه‌های محرک",12,42,1,32),field("output","دندانه‌های خروجی",12,42,1,20)
    ],(v,p)=>({out:-v.in*p.input/p.output})),
    rack:transform("شانه و چرخ‌دنده","rack",[position],[spin],[
      field("turns","چرخش در انتهای اهرم",.25,3,.25,.5)
    ],(v,p)=>({out:v.in*p.turns})),
    crank:transform("چرخ و لغزنده","crank",[rotation],[shift],[
      field("crank","شعاع دسته",24,116,1,70),field("rod","طول میله",130,340,1,287)
    ],(v,p)=>{
      const g=Mechanics.evaluate([{...rotarySlider,params:{...rotarySlider.params,...p}}],angle(v.in)).get("slider");
      return {out:clamp((g.tip[0]-g.center[0]-p.rod+p.crank)/(2*p.crank))};
    }),
    wing:display("بال مکانیکی","wing",[rotation],v=>{
      const g=Mechanics.evaluate([rotaryWing],angle(v.in)).get("wing");
      return {value:g.blocked?0:g.output/Mechanics.turn,blocked:!!g.blocked};
    }),
    flag:display("پرچم بالا‌رونده","flag",[position],v=>({value:v.in})),
    dial:display("عقربهٔ چرخان","dial",[rotation],v=>({value:v.in})),
    counter:display("شمارندهٔ دور","counter",[rotation],v=>({value:Math.trunc(v.in)})),
    plot:display("قلم دوبعدی","plot",[linear("x","محور افقی"),linear("y","محور عمودی")],v=>({x:v.x,y:v.y})),
    legacyPlot:{
      ...display("ماشینِ رسم قدیمی","plot",[rotation],(v,p)=>{
        const part=Mechanics.part("plot","plot");
        const g=Mechanics.evaluate([{...part,params:{...part.params,...p}}],angle(v.in)).get("plot");
        return {x:clamp((g.tip[0]-255)/400),y:clamp((385-g.tip[1])/298)};
      }), settings:[
        field("x","نسبت محور افقی",1,5,1,1),field("y","نسبت محور عمودی",1,5,1,2),
        field("phase","اختلاف فاز",0,360,5,90),field("stroke","دامنهٔ حرکت",35,100,1,76)
      ],hidden:true
    },
    legacyWing:{
      ...transform("اهرم بال قدیمی","wing",[rotation],[spin],[
        field("crank","شعاع دسته",24,116,1,52),field("rod","طول میله",130,365,1,280),
        field("arm","طول اهرم",78,195,1,151),field("phase","زاویهٔ شروع",0,360,5,25)
      ],(v,p)=>{
        const g=Mechanics.evaluate([{...rotaryWing,params:p}],angle(v.in)).get("wing");
        return {out:g.blocked?0:g.output/Mechanics.turn,blocked:!!g.blocked};
      }),hidden:true
    }
  };

  function definition(catalog,type) { return types[type] || catalog[type]; }
  function defaults(def) { return Object.fromEntries(def.settings.map(p=>[p.id,p.initial])); }
  function node(catalog,id,type,x,y) {
    const def=definition(catalog,type);
    return {id,type,x,y,params:defaults(def),value:type==="lever"?.25:0};
  }
  function validWire(graph,catalog,wire) {
    const from=graph.nodes.find(n=>n.id===wire.from);
    const to=graph.nodes.find(n=>n.id===wire.to);
    if (!from || !to || from===to) return "اتصال باید بین دو قطعه باشد.";
    const output=definition(catalog,from.type)?.outputs.find(p=>p.id===wire.out);
    const input=definition(catalog,to.type)?.inputs.find(p=>p.id===wire.input);
    if (!output || !input || output.type!==input.type) return "درگاه‌های خطی و چرخشی را با مبدل به هم وصل کن.";
    if (graph.wires.some(e=>e.to===to.id && e.input===wire.input)) return "این ورودی قبلاً به یک قطعه وصل شده است.";
    const stack=[to.id], seen=new Set();
    while (stack.length) {
      const id=stack.pop();
      if (id===from.id) return "این اتصال حلقه می‌سازد.";
      if (seen.has(id)) continue;
      seen.add(id);
      for (const edge of graph.wires) if (edge.from===id) stack.push(edge.to);
    }
    return "";
  }

  function compile(graph,catalog) {
    const nodes=new Map(graph.nodes.map(n=>[n.id,n]));
    const incoming=new Map(), ordered=new Set();
    for (const edge of graph.wires) {
      if (!incoming.has(edge.to)) incoming.set(edge.to,[]);
      incoming.get(edge.to).push(edge);
    }
    function visit(id) {
      if (ordered.has(id)) return;
      for (const edge of incoming.get(id)||[]) visit(edge.from);
      ordered.add(id);
    }
    for (const id of nodes.keys()) visit(id);
    const steps=[...ordered].map(id=>{
      const part=nodes.get(id), def=definition(catalog,part.type);
      return {part,def,edges:incoming.get(id)||[],custom:def.graph ? compile(def.graph,catalog):null};
    });
    return (time,overrides={})=>{
      const results=new Map();
      for (const step of steps) {
        const {part,def,edges,custom}=step;
        const inputs=Object.fromEntries(def.inputs.map(p=>[p.id,0]));
        const external=overrides[part.id]||{};
        Object.assign(inputs,external.inputs);
        for (const edge of edges) inputs[edge.input]=results.get(edge.from).signals[edge.out]||0;
        let signals, nested;
        if (custom) {
          const injections={};
          for (const p of def.inputs) {
            const target=injections[p.node]??={inputs:{}};
            if (p.driver) {
              if (edges.some(edge=>edge.input===p.id) || Object.prototype.hasOwnProperty.call(external.inputs||{},p.id)) target.driver=inputs[p.id];
            } else target.inputs[p.port]=inputs[p.id];
          }
          nested=custom(time,injections);
          signals=Object.fromEntries(def.outputs.map(p=>[p.id,nested.get(p.node).signals[p.port]||0]));
        } else {
          signals=def.run(inputs,part.params,part.value,time);
          if (external.driver!==undefined) signals.out=external.driver;
        }
        results.set(part.id,{signals,inputs,nested});
      }
      return results;
    };
  }

  function makeModule(graph,catalog,selection,name) {
    const nodes=graph.nodes.filter(n=>selection.has(n.id)).map(n=>({...n,params:{...n.params}}));
    if (!nodes.length) throw Error("حداقل یک قطعه را انتخاب کن.");
    const wires=graph.wires.filter(e=>selection.has(e.from)&&selection.has(e.to)).map(e=>({...e}));
    const inputs=[],outputs=[];
    const externalPort=(list,p,n,driver=false)=>{
      list.push({...p,id:"p"+list.length,node:n.id,port:p.id,driver,
        label:nodes.length===1 ? p.label : definition(catalog,n.type).name+" · "+p.label});
    };
    for (const n of nodes) {
      const def=definition(catalog,n.type);
      for (const p of def.inputs) if (!wires.some(e=>e.to===n.id&&e.input===p.id)) externalPort(inputs,p,n);
      if (def.family==="input") for (const p of def.outputs) externalPort(inputs,p,n,true);
      for (const p of def.outputs) {
        const connectedInside=wires.some(e=>e.from===n.id&&e.out===p.id);
        const connectedOutside=graph.wires.some(e=>e.from===n.id&&e.out===p.id&&!selection.has(e.to));
        if (!connectedInside||connectedOutside) externalPort(outputs,p,n);
      }
    }
    return {name,mark:"module",family:"module",settings:[],inputs,outputs,graph:{nodes,wires}};
  }

  function fixture(kind,catalog={}) {
    const nodes=[],wires=[];
    const add=(id,type,x,y,value)=>{
      const n=node(catalog,id,type,x,y);
      if (value!==undefined) n.value=value;
      nodes.push(n);
    };
    const connect=(from,to,out="out",input="in")=>wires.push({id:from+"-"+to+"-"+input,from,to,out,input});
    if (kind==="press") {
      add("n1","press",0,130);add("n2","branch",284,130);add("n3","link",568,0);
      add("n4","rack",568,258);add("n5","flag",852,0);add("n6","wing",852,258);
      connect("n1","n2");connect("n2","n3","a");connect("n2","n4","b");connect("n3","n5");connect("n4","n6");
      return {name:"اهرم و بال",nodes,wires};
    }
    if (kind==="plot") {
      add("n1","motor",0,115);add("n2","gearbox",283,230);add("n3","crank",565,0);
      add("n4","crank",565,230);add("n5","plot",850,110);
      connect("n1","n3");connect("n1","n2");connect("n2","n4");connect("n3","n5","out","x");connect("n4","n5","out","y");
      return {name:"میز رسم دو محوره",nodes,wires};
    }
    if (kind==="merge") {
      add("n1","lever",0,0,.3);add("n2","lever",0,235,.6);add("n3","merge",285,115);
      add("n4","rack",571,115);add("n5","dial",855,115);
      connect("n1","n3","out","a");connect("n2","n3","out","b");connect("n3","n4");connect("n4","n5");
      return {name:"دو اهرم و یک عقربه",nodes,wires};
    }
    return {name:"طرح تازه",nodes,wires};
  }

  function migrate(old,catalog={}) {
    const typesMap={plot:"legacyPlot",wing:"legacyWing",slider:"crank",gear:"gearbox"};
    const graph={name:old.name,id:"old-"+old.id,nodes:[node(catalog,"drive","hand",0,0)],wires:[]};
    for (const [index,item] of old.parts.entries()) {
      const n=node(catalog,item.id,typesMap[item.type],285+(index%3)*285,Math.floor(index/3)*240);
      n.params={...n.params,...item.params};
      if (item.type==="gear") {n.params.input=item.params.teethIn??item.params.input;n.params.output=item.params.teethOut??item.params.output;}
      graph.nodes.push(n);
      graph.wires.push({id:"e"+index,from:item.source||"drive",out:"out",to:n.id,input:"in"});
    }
    return graph;
  }

  return {types,definition,node,validWire,compile,makeModule,fixture,migrate,clamp,point};
})();
if (typeof module!=="undefined") module.exports=WorkshopGraph;
