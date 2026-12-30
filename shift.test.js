import {test} from "node:test";
import assert from "node:assert/strict";
import {act,tick,view} from "./engine.js";
import {district,jobs,conditions,calls} from "./public/jobs.js";
import {fresh,step,goal,encode,bits,plans,mapFor,inside,route,dist,dir,angle,cities} from "./public/rules.js";
import {dispatch} from "./public/dispatch.js";
import {startShift} from "./public/shift.js";
const players=n=>Array.from({length:n},(_,i)=>({name:"Rider"+i,id:i+1,s:true}));
function create(n){
  let ps=players(n),r={code:"EEEEEE",mode:"shift",base:5,phase:"lobby",ps,host:ps[0],round:0};
  act(r,ps[0],{cmd:"start"},assert.fail);
  assert.equal(r.phase,"briefing");return r;
}
const run=(r,n)=>{for(let i=0;i<n;i++)tick(r)};
const action=(r,p,cmd,o={})=>act(r,p,{cmd,round:r.round,...o},assert.fail);
const all=(r,cmd,o={})=>r.ps.forEach(p=>action(r,p,cmd,o));
test("720 layouts have clear spawns, six unique accessible landmarks, bounded geometry and alternate jobs",()=>{
 let names=new Set(),shapes=new Set(),skies=new Set(),headings=new Set(),alts=new Set();
 for(let i=0;i<720;i++){
  const city=(i*7)%6,v=(15577+i*103)*100+i%jobs.length;
  const m=mapFor(city,v),p=fresh(city,0,v);
  assert(m.width<1900&&m.height<1900&&m.width>900&&m.height>900);
  assert.equal(new Set(m.spots.map(s=>s.name)).size,6);
  assert.equal(new Set(m.spots.map(s=>s.x+" "+s.z)).size,6);
  names.add(m.spots[0].landmark);shapes.add(m.shape);skies.add(m.weather);headings.add(p.a);alts.add(m.alt.type);
  assert(Math.abs(angle(dir(p,m.spots[0])-p.a))<1e-5);
  for(let k=0;k<8;k++){const c=fresh(city,k,v);assert(!inside(m,c.x,c.z,1))}
  for(const o of m.spots) {
    assert(!inside(m,o.x,o.z,1));
    const path=route(p,o);
    for(let j=1;j<path.length;j++){
      const a=path[j-1],b=path[j];
      for(let f=0;f<=1;f+=0.05)
        assert(!inside(m,a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f,.65));
    }
  }
  assert.notEqual(m.alt.type,m.job[1].type);
  assert(m.alt.q>=4);
  assert.deepEqual(district(v).labels,m.spots.map(s=>s.landmark));
 }
 assert.deepEqual([names.size,shapes.size,skies.size,headings.size,alts.size],[6,4,conditions.length,4,calls.length]);
});
test("Every step in all 18 scripts and the optional radio branches can clear with ordinary controls",()=>{
 const doneTypes=new Set();
 for(let i=0;i<jobs.length;i++)for(const branch of [false,true]){
  const city=i%6,v=(i*83+101)*100+i;
  const p=fresh(city,0,v), list=plans(city,"shift",v);
  let n=0;
  for(let index=0;index<list.length;index++){
    if(index===1 && branch){
      step(p,++n/20,encode(0,0,bits.detour),"shift");
      assert(p.detour);
      assert.equal(goal(p,n/20,"shift").q,mapFor(city,v).alt.q);
    }
    let type=goal(p,n/20,"shift").type;doneTypes.add(type);
    let keys={jump:bits.jump,scan:bits.use,drift:bits.drift,sprint:bits.nitro,boost:bits.nitro}[type]||0;
    // Start just inside each ring, testing the action condition, including timers.
    p.foot=type==="foot"||type==="sprint";
    p.slow=p.turn=p.slip=p.boost=p.j=p.v=0;
    if(type==="speed")p.v=22;
    if(type==="drift")p.v=12;
    for(let j=0;j<90&&p.n===index;j++){
      const o=goal(p,(++n)/20,"shift");
      p.x=o.x;p.z=o.z;
      step(p,n/20,encode(type==="drift"?0.7:0,type==="hold"||type==="scan"?0:1,keys),"shift");
    }
    assert.equal(p.n,index+1,"uncleared "+type);
    if(type==="hold"||type==="tail")assert.equal(p.meter,0);
  }
  assert(p.done);
  assert.equal(p.extra||0,branch?45:0);
 }
 assert.equal(doneTypes.size,11);
});
test("A soft stop, a true drift and three seconds of tracking are enforced",()=>{
 for(const [i,n] of [[3,1],[1,1],[2,0]]){
  const v=75500+i,p=fresh(4,0,v);p.n=n;
  const o=goal(p,0,"shift");
  p.x=o.x;p.z=o.z;p.v=12;
  step(p,.05,encode(0,1,bits.drift),"shift");
  assert.equal(p.n,n);
  if(o.type==="hold")assert(!p.meter);
  if(o.type==="tail")assert.equal(p.meter,1);
 }
});
test("Shift prediction matches authoritative driving, resends and detour selection",()=>{
  const r=create(4);all(r,"ready");run(r,52);
  const p=r.ps[1],c={...p.car};
  let toggled=false;
  for(let n=1;n<=200;n++){
    const key=c.n===1&&!toggled?bits.detour:0;if(key)toggled=true;
    const input=encode(0,1,key);tick(r);step(c,n/20,input,"shift");c.ack=n;
    for(let i=0;i<2;i++)action(r,p,"drive",{inputs:[input],first:n});
    assert.deepEqual(p.car,c);
  }
  assert(toggled);
});
test("100 consecutive jobs rotate towns, layouts, roles and choices without a rematch lobby",()=>{
  const r=create(4);let spy,city,scriptNum;
  for(let n=1;n<=100;n++){
    assert.equal(r.phase,"briefing");
    assert.equal(n,r.round);
    const g=r.groups[0];
    assert.notEqual(spy,g.spy.id);spy=g.spy.id;
    assert.notEqual(city,r.city);city=r.city;
    assert.notEqual(scriptNum,r.variant%100);scriptNum=r.variant%100;
    assert.equal(g.ps.length,4);
    run(r,r.pause);
    assert.equal(r.phase,"race");run(r,r.deadline-r.tick);
    assert.equal(r.phase,"meeting");run(r,r.pause);assert.equal(r.phase,"payday");
    assert.equal(new Set(r.offers.map(o=>o.city)).size,2);
    assert.notEqual(r.offers[0].variant%100,r.offers[1].variant%100);
    assert(r.offers.every(o=>o.city!==city&&o.variant%100!==scriptNum));
    if(n%2)run(r,r.pause);
    else {const offer=r.offers[1];all(r,"choose",{index:1});assert.equal(r.variant,offer.variant)}
  }
  assert.equal(r.round,101);
});
test("Insider jams are private, time-gated and bounded. Real traces, forged leads and secret votes resolve once",()=>{
 for(let n of [3,4,8]){
  const r=create(n),g=r.groups[0],spy=g.spy,other=r.ps.find(p=>p!==spy);
  for(let p of r.ps){
    const v=view(r,p);assert.equal(v.spy,p===spy);
    assert(!v.verdict&&!v.trace&&!v.log);
    assert(!dispatch(v,p.id,false).includes("undefined"));
  }
  all(r,"ready");
  let site=plans(r.city,"shift",r.variant).find(q=>q.type==="ride").q;
  action(r,spy,"jam",{site});assert.equal(g.events.length,0);
  run(r,160);
  action(r,other,"jam",{site});assert.equal(g.events.length,0);
  action(r,spy,"jam",{site});action(r,spy,"jam",{site});
  assert.equal(g.events.length,1);
  run(r,350);action(r,spy,"jam",{site});assert.equal(g.uses,0);
  const publicView=view(r,other);assert(!publicView.events[0].owner&&!publicView.uses&&!publicView.spy);
  all(r,"pass");
  assert.equal(r.phase,"meeting");assert(r.social);
  for(let p of g.ps.filter(p=>p!==spy)){
    let v=view(r,p);assert(v.trace.includes(spy.id));assert(!v.verdict&&!v.signals.length);
  }
  action(r,spy,"signal",{id:0});assert.equal(view(r,other).signals.length,1);
  action(r,other,"accuse",{id:other.id});assert.equal(other.vote,null);
  action(r,other,"accuse",{id:spy.id});
  assert.equal(view(r,spy).vote,null);assert(!view(r,spy).roster.some(q=>"vote" in q));
  action(r,spy,"accuse",{id:0});
  for(let p of g.ps.filter(p=>p!==other&&p!==spy))action(r,p,"accuse",{id:spy.id});
  assert.equal(r.phase,"payday");assert(r.verdict.caught);assert.equal(other.xp,55);assert.equal(spy.xp,0);
  action(r,other,"accuse",{id:spy.id});assert.equal(other.xp,55);
  const o=r.offers[0];
  action(r,spy,"choose",{index:1});
  for(const p of g.ps.filter(p=>p!==spy))action(r,p,"choose",{index:0});
  assert.equal(r.city,o.city);assert.equal(r.variant,o.variant);
  act(r,other,{cmd:"ready",round:1});assert(!other.ready);
 }
});
test("A jammed run with a split vote rewards the insider. A quiet run earns no sabotage bonus",()=>{
  for(let jam of [true,false]){
    const r=create(3);const spy=r.groups[0].spy;
    all(r,"ready");run(r,160);
    if(jam)action(r,spy,"jam",{site:0});
    r.ps[0].car.n=1;
    all(r,"pass");
    r.ps.forEach((p,i)=>action(r,p,"accuse",{id:r.ps[(i+1)%3].id}));
    assert(!r.verdict.caught);
    assert.equal(spy.intel,jam?65:0);
  }
});
test("Two players and solo use private courier cases. A saved job restarts with banked XP",()=>{
  const r=create(2);all(r,"ready");all(r,"pass");
  assert.equal(r.social,false);
  let v=view(r,r.host);
  assert.equal(v.case.logs.length,3);assert(!v.case.culprit);assert(!v.case.answer);
  action(r,r.host,"accuse",{id:r.case.culprit});action(r,r.ps[1],"accuse",{id:0});
  assert.equal(r.host.xp,40);assert.equal(r.ps[1].xp,0);
  const solo={ps:players(1),mode:"shift",solo:true};
  startShift(solo,{offer:r.offers[0],round:1,deck:r.deck,xp:40,streak:1});
  assert.equal(solo.ps[0].xp,40);assert.equal(solo.round,2);
  assert.equal(solo.variant,r.offers[0].variant);
  action(solo,solo.ps[0],"swap");assert.notEqual(solo.variant,r.offers[0].variant);
});
test("Late arrival can watch and enter the next job without affecting votes",()=>{
  const r=create(3),late={id:4,s:true,name:"New arrival"};
  r.ps.push(late);
  assert.equal(view(r,late).phase,"queued");
  all(r,"ready");run(r,70);assert(view(r,late).watch);
  action(r,late,"drive",{first:1,inputs:[encode(0,1)]});
  assert(!late.car);
  all(r,"pass");assert.equal(view(r,late).phase,"queued");
  all(r,"accuse",{id:0});all(r,"choose",{index:1});
  assert.equal(late.xp,0);assert.equal(r.groups[0].ps.length,4);
  assert.equal(view(r,late).phase,"briefing");
});
test("Traitor can cut GPS once, two different crew repair it and timeout also works",()=>{
 for(const restore of [true,false]){
  const r=create(4),g=r.groups[0],spy=g.spy,[a,b]=r.ps.filter(p=>p!==spy);
  all(r,"ready");run(r,160);
  action(r,a,"blackout");assert(!g.cut);
  action(r,spy,"blackout");assert(view(r,a).blackout);assert.equal(g.uses,1);
  action(r,spy,"repair");action(r,a,"repair");action(r,a,"repair");
  assert.equal(view(r,b).repairs,1);assert(!view(r,b).fixed);
  if(restore)action(r,b,"repair");else run(r,281);
  assert(!view(r,a).blackout);
  run(r,350);action(r,spy,"blackout");assert.equal(g.uses,1);
 }
});
