import {fresh, validCity, limit, plans,mapFor,dist} from "./rules.js";
import {jobs, wonBonus, shuffle, climate, conditions} from "./jobs.js";

const pick = a=>a[Math.floor(Math.random()*a.length)];
const deck = ()=>shuffle(jobs.map((_,i)=>i));
const variant = (i,weather=pick(conditions.map((_,j)=>j)))=>100*(6*(1+Math.floor(Math.random()*3200000))+weather)+i;
const otherTowns = (r)=>shuffle([0,1,2,3,4,5].filter(i=>i!==r.city && i!==r.prevCity));
function offers(r){
  const towns=otherTowns(r), next=r.deck.slice();
  if(next.length<2)next.push(...deck().filter(i=>i!==r.variant%100&&!next.includes(i)));
  const oldShape=conditions[climate(r.variant)][2];
  const climates=shuffle(conditions.map((_,i)=>i).filter(i=>conditions[i][2]!==oldShape));
  const weather=[climates[0],climates.find(i=>conditions[i][2]!==conditions[climates[0]][2])];
  return [0,1].map(i=>({city:towns[i],variant:variant(next[i],weather[i])}));
}
export function startShift(r,save) {
  const list=r.ps.filter(p=>p.s);
  for(const p of list) {
    p.xp=save?.xp||0; p.streak=save?.streak||0;
  }
  r.round=save?.round||0;
  r.deck=save?.deck?.slice()||deck();
  // A first-time rider opens on a short job with a straightforward first stop.
  let job=save?.offer || {city:validCity(r.base),variant:variant(pick([0,3,6,14,17]))};
  startJob(r,job);
}
function startJob(r,job,swap=false) {
  if(!swap)r.round++;
  r.prevCity=r.city;
  r.city=job.city;
  r.variant=job.variant;
  const index=r.deck.indexOf(job.variant%100);
  if(index>=0) r.deck.splice(index,1);
  else r.deck=deck().filter(i=>i!==job.variant%100);
  if(!r.deck.length)r.deck=deck().filter(i=>i!==job.variant%100);
  r.phase="briefing";
  r.tick=0;
  r.pause=(r.round===1?14:10)*20;
  r.case=null;
  r.verdict=null;
  r.offers=null;
  r.deadline=limit(r.city,"shift",r.variant)*20+25;
  const players=r.ps.filter(p=>p.s);
  const g={ps:players,events:[],uses:2,next:4,log:[]};
  r.groups=[g];
  if(players.length>=3) {
    g.spy=pick(players.filter(p=>p.id!==r.lastSpy));
    r.lastSpy=g.spy.id;
  }
  players.forEach((p,k)=>{
    p.streak??=0;p.xp??=0;
    p.car={...fresh(r.city,k,r.variant),c:k,id:p.id,paint:p.paint,name:p.name};
    p.g=0;
    p.ready=false;
    p.pass=false;
    p.vote=p.signal=p.pick=p.trace=null;
    p.award=p.bonus=p.intel=0;
  });
}
function launch(r) {
  r.phase="race";
  r.tick=-52;
}
const aliases=["Kite","Chilli","Torque","Falcon","Radio","Indigo","Piston","Neon","Switch","Flash"];
// Smaller teams get a solvable case. Each statement can be checked against
// the public recording. All matching facts are unique within that case.
function caseFile(r){
  const route=plans(r.city,"shift",r.variant);
  const spot=pick(route.filter(o=>!["chase","tail"].includes(o.type))).name;
  const names=shuffle([...aliases]).slice(0,3), culprit=pick([0,1,2]);
  const t=pick([0,1,2,3]);
  const facts=shuffle(["scooter","taxi","auto"]);
  const colours=shuffle(["red","silver","blue"]);
  const a=pick([12,19,25,33]), b=a+pick([3,4,5]), c=b+pick([3,4,5]);
  const order=shuffle([0,1,2]);
  const target=order.indexOf(culprit);
  const times=[a,b,c];
  const logs=names.map((name,i)=>{
    let line;
    if(t===0)line="I drove the "+colours[i]+" "+facts[i]+".";
    if(t===1)line="I arrived at 11:"+times[order.indexOf(i)]+".";
    if(t===2)line="I was rider "+(i+1)+", carrying "+(2+order[i])+" bags.";
    if(t===3)line="I left on the "+facts[i]+" at 11:"+times[order.indexOf(i)]+".";
    return {name,id:i+1,line};
  });
  const clue=[
    "A mirror caught a "+colours[culprit]+" vehicle. The other two colours were cleared.",
    "The signal cut out "+(target===0?(b-a)+" minutes before the second arrival":target===1?"between the first and last arrival":(c-b)+" minutes after the second arrival")+". Match the exact arrival.",
    "The courier with "+(6-order[culprit])+" kg of kit triggered the jam. Each courier carried 8 kg total, including 1 kg per bag. Subtract the bag weight.",
    "The jammer left "+(target===0?"first":target===1?"second":"last")+". Compare the departure times.",
  ][t];
  return {logs,clue,spot,culprit:culprit+1,answer:names[culprit]+" — “"+logs[culprit].line+"”"};
}
export function meeting(r) {
  const g=r.groups[0], live=g.ps.filter(p=>p.s);
  r.phase="meeting";
  const social=!!g.spy && !!g.spy.s && live.length>=3;
  r.pause=(social?28:19)*20;
  r.social=social;
  if(social){
    const crew=shuffle(live.filter(p=>p!==g.spy));
    // An honest log contains the insider and one innocent rider. In a trio, one witness can clear themselves.
    // The insider can plant a forged log, so compare sources before voting.
    crew.forEach((p,i)=>{
      p.trace=shuffle([g.spy.id,crew[crew.length===2?0:(i+1)%crew.length].id]);
    });
    g.spy.trace=crew.length===2?shuffle([g.spy.id,crew[1].id]):shuffle([crew[0].id,crew[1].id]);
  }else r.case=caseFile(r);
  for(const p of g.ps){
    const c=p.car;
    p.streak=c.done?p.streak+1:0;
    p.bonus=wonBonus(c)?35:0;
    p.award=(c.extra||0)+c.n*15+(c.done?70+Math.min(p.streak,5)*10:0)+p.bonus;
  }
}
function payday(r){
  const g=r.groups[0], live=g.ps.filter(p=>p.s);
  let target=r.case?.culprit, caught=false;
  if(r.social){
    target=g.spy.id;
    const tally=live.map(p=>({id:p.id,name:p.name,n:live.filter(q=>q.vote===p.id).length})).sort((a,b)=>b.n-a.n);
    caught=tally[0]?.id===target && tally[0].n>=2 && tally[0].n>(tally[1]?.n||0);
    r.verdict={caught,who:g.spy.name,tally};
  } else r.verdict={who:r.case.logs[target-1].name,answer:r.case.answer};
  for(const p of live){
    p.intel=r.social && p===g.spy ? (!caught&&g.log.length?65:0) : (p.vote===target?40:0)+(caught?15:0);
    p.xp+=p.award+p.intel;
  }
  r.phase="payday";
  r.pause=13*20;
  r.offers=offers(r);
  r.tie=pick([0,1]);
}
export function winner(r) {
  const diff=r.groups[0].ps.reduce((n,p)=>!p.s||p.pick===null?n:n+(p.pick===1?1:-1),0);
  return diff? (diff>0?1:0):r.tie;
}
function advance(r){
  startJob(r,r.offers[winner(r)]);
}
export function tickShift(r){
  if(r.phase==="lobby")return;
  const g=r.groups[0];
  if(r.phase==="race"){
    if(++r.tick<1)return;
    if(r.tick>=r.deadline || g.ps.every(p=>!p.s || p.car.done || p.pass))meeting(r);
  }else if(--r.pause<=0){
    if(r.phase==="briefing")launch(r);
    else if(r.phase==="meeting")payday(r);
    else if(r.phase==="payday")advance(r);
  }
}
export function shiftAction(r,p,a) {
  if(r.phase==="lobby"||!p.s||a.round!==r.round)return;
  const g=r.groups[0];
  if(!g.ps.includes(p))return;
  const all=(key)=>g.ps.every(q=>!q.s||q[key]!==null);
  if(r.phase==="briefing"){
    if(a.cmd==="ready"){
      p.ready=true;
      if(g.ps.every(q=>!q.s||q.ready))launch(r);
    }
    if(a.cmd==="swap" && r.solo)startJob(r,offers(r)[0],true);
  }else if(r.phase==="race"){
    if(a.cmd==="pass"){
      p.pass=true;
      if(g.ps.every(q=>!q.s || q.pass || q.car.done)) meeting(r);
    }
    // Once per job the insider can cut navigation. Two distinct riders can
    // repair it early. Both powers share the same charge and cooldown budget.
    const now=r.tick/20;
    if(a.cmd==="blackout" && g.spy===p && !p.pass && !p.car.done && !g.cut && g.uses && now>=g.next){
      g.cut={until:now+14,repairs:[]};
      g.log.push("GPS cut · "+Math.floor(now)+"s");
      g.uses--;g.next=now+17;
    }
    if(a.cmd==="repair" && g.cut?.until>now && p!==g.spy && !g.cut.repairs.includes(p.id)){
      g.cut.repairs.push(p.id);
      if(g.cut.repairs.length>=2)g.cut.until=now;
    }
    if(a.cmd==="jam" && g.spy===p && !p.pass && !p.car.done && g.uses && r.tick>=g.next*20){
      const sites=[...plans(r.city,"shift",r.variant),mapFor(r.city,r.variant).alt], o=sites.find(q=>q.q===a.site&&!["tail","chase"].includes(q.type));
      if(!o)return;
      const t=r.tick/20;
      g.events.push({x:o.x,z:o.z,at:t,until:t+18,radius:16,owner:p.id});
      const nearest=mapFor(r.city,r.variant).spots.slice().sort((a,b)=>dist(a,p.car)-dist(b,p.car))[0];
      g.log.push(o.name+" · "+Math.floor(t)+"s · sent near "+nearest.name);
      g.uses--;g.next=t+17;
    }
  }else if(r.phase==="meeting"){
    if(r.social && a.cmd==="signal"){
      if(!p.trace)return;
      if(a.id===0 || g.ps.some(q=>q.id===a.id && q!==p && q.s))p.signal=a.id;
    }
    if(a.cmd==="accuse" && (a.id===0 || (r.social ? g.ps.some(q=>q.id===a.id&&q!==p&&q.s):r.case.logs.some(q=>q.id===a.id)))) {
      p.vote=a.id;
      if(all("vote"))payday(r);
    }
  }else if(r.phase==="payday" && a.cmd==="choose" && [0,1].includes(a.index)){
    p.pick=a.index;
    if(all("pick")) advance(r);
  }
}
export function viewShift(r,p,base={}){
  const g=r.groups[0], spy=p===g.spy, live=g.ps.filter(q=>q.s);
  const pending=!g.ps.includes(p);
  const v={...base,mode:"shift",phase:r.phase,round:r.round,city:r.city,variant:r.variant,
    xp:p.xp,streak:p.streak,spy,team:!!g.spy,players:live.length,pause:r.pause/20};
  if(pending&& (r.phase!=="race"||!live.length))return {...v,phase:"queued",waiting:r.phase};
  if(r.phase==="race"){
    v.t=r.tick/20;
    v.cars=live.map(q=>q.pass?{...q.car,retired:true}:q.car).sort((a,b)=>(a.done||1e4)-(b.done||1e4)||b.n-a.n||a.id-b.id);
    v.events=g.events.map(({owner,...e})=>e);
    v.watch=p.pass||pending;v.pending=pending;
    v.clue=g.log.at(-1)?.split(" · sent")[0];
    if(g.cut?.until>v.t){
      v.blackout=g.cut.until;v.repairs=g.cut.repairs.length;
      v.fixed=g.cut.repairs.includes(p.id);
    }
    if(spy){v.canCut=!g.cut;v.uses=g.uses;v.next=g.next;}
  }else if(r.phase==="briefing"){
    v.ready=p.ready;
    v.count=live.filter(q=>q.ready).length;
  }else{
    v.stops=p.car.n; v.time=p.car.done; v.gain=p.award; v.bonus=p.bonus;v.extra=p.car.extra||0;
    v.social=r.social;
    v.roster=live.map(q=>({id:q.id,name:q.name,xp:q.xp}));
    if(r.phase==="meeting"){
      v.voted=live.filter(q=>q.vote!==null).length;
      v.vote=p.vote;
      if(r.social) {
        v.trace=p.trace||[];
        v.log=g.log;
        v.signal=p.signal;
        v.signals=live.filter(q=>q.signal!==null).map(q=>({id:q.id,trace:q.signal===0?q.trace:null,suspect:q.signal||null}));
      }else v.case={spot:r.case.spot,clue:r.case.clue,logs:r.case.logs};
    }else{
      v.verdict=r.verdict;
      v.intel=p.intel;
      v.offers=r.offers.map((o,i)=>({...o,votes:live.filter(q=>q.pick===i).length}));
      v.pick=p.pick;
    }
  }
  return v;
}
