"use strict";
const Mechanics = (() => {
  const turn = Math.PI * 2;
  const rad = value => value * Math.PI / 180;
  const point = (center, radius, angle) => [center[0] + radius*Math.cos(angle), center[1] - radius*Math.sin(angle)];
  const types = {
    plot: {name:"ماشینِ رسم", code:"XY PLOTTER", icon:"∞", description:"دو حرکت خطی، یک دسته و مسیری که جلوی چشم شکل می‌گیرد.", fields:[
      ["x","نسبت محور افقی",1,5,1,1,"×"],["y","نسبت محور عمودی",1,5,1,2,"×"],["phase","اختلاف فاز",0,360,5,90,"°"],["stroke","دامنهٔ حرکت",35,100,1,76,"%"]]},
    wing: {name:"بالِ مکانیکی", code:"FOUR BAR", icon:"◒", description:"طول میله‌ها را عوض کن و حرکت بال را ببین.", output:true, fields:[
      ["crank","شعاع چرخ",24,116,1,52,""],["rod","طول میلهٔ رابط",130,365,1,280,""],["arm","طول اهرم",78,195,1,151,""],["phase","زاویهٔ شروع",0,360,5,25,"°"]]},
    slider: {name:"چرخ و لغزنده", code:"CRANK SLIDER", icon:"↔", description:"چرخش را به حرکت رفت‌وبرگشتی تبدیل کن.", fields:[
      ["crank","شعاع چرخ",24,116,1,70,""],["rod","طول میلهٔ رابط",130,340,1,287,""],["phase","زاویهٔ شروع",0,360,5,0,"°"]]},
    gear: {name:"جعبه‌دنده",code:"GEAR PAIR",icon:"⚙",description:"تعداد دندانه‌ها جهت و سرعت خروجی را تعیین می‌کند.",output:true,fields:[
      ["input","دندانه‌های محرک",12,42,1,32,""],["output","دندانه‌های خروجی",12,42,1,20,""],["phase","زاویهٔ شروع",0,360,5,0,"°"]]}
  };
  function part(type,id,source="") {
    return {type,id,source,params:Object.fromEntries(types[type].fields.map(([key,,,,,value])=>[key,value]))};
  }
  function linear(angle, radius, rod) {
    return radius*Math.cos(angle) + Math.sqrt(rod**2 - (radius*Math.sin(angle))**2) - rod;
  }
  const models = {
    plot(angle,p) {
      const base=[455,240], center=[147,324], r=p.stroke*1.75;
      const x = angle*p.x, y = angle*p.y+rad(p.phase);
      return {center,x,y,tip:[base[0]+linear(x,r,r*4.5),base[1]-linear(y,r*.82,r*3.69)]};
    },
    wing(angle,p) {
      const center=[208,320],pivot=[536,320], a=point(center,p.crank,angle);
      const dx=pivot[0]-a[0],dy=pivot[1]-a[1],length=Math.hypot(dx,dy);
      if (length>p.rod+p.arm || length<Math.abs(p.rod-p.arm)) return {center,pivot,a,blocked:true};
      const along=(p.rod**2 - p.arm**2 + length**2)/(2*length);
      const rise=Math.sqrt(Math.max(0,p.rod**2-along**2));
      const b=[a[0]+(along*dx+rise*dy)/length,a[1]+(along*dy-rise*dx)/length];
      const output=Math.atan2(pivot[1]-b[1],b[0]-pivot[0])-rad(120);
      return {center,pivot,a,b,output,tip:point(pivot,190,output)};
    },
    slider(angle,p) {
      const center=[207,265], a=point(center,p.crank,angle);
      return {center,a,tip:[center[0]+p.rod+linear(angle,p.crank,p.rod),center[1]]};
    },
    gear(angle,p) {
      const r1=p.input*2.6,r2=p.output*2.6,center=[420-r1,260],second=[420+r2,260];
      const output=-angle*p.input/p.output;
      return {center,second,r1,r2,output,tip:point(second,r2*.63,output+Math.PI)};
    }
  };
  function evaluate(parts,angle) {
    const result=new Map();
    for (const item of parts) {
      const parent=result.get(item.source);
      if (parent?.blocked) {
        result.set(item.id,{blocked:true,upstream:true});
        continue;
      }
      const input=parent ? parent.output : angle;
      const phase=input+(item.type==="plot" ? 0 : rad(item.params.phase));
      result.set(item.id,{...models[item.type](phase,item.params),input:phase});
    }
    return result;
  }
  return {turn,rad,point,types,part,evaluate};
})();
if (typeof module!=="undefined") module.exports=Mechanics;
