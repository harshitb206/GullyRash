import {script,bonus,bonuses,climate,conditions,seconds} from "./jobs.js";
import {plans,cities} from "./rules.js";

export function rank(xp) {
  return ["Rookie","Runner","Courier","Fixer","Ace","Headliner","Legend"][Math.min(6,Math.floor(xp/500))];
}
const art = (city)=>'style="--city:url(/city'+city+'.webp)"';
const tag = (v)=>conditions[climate(v)][0];
const time = (v)=>Math.floor(v)+ "s";
const key = (v)=>String(v.round).padStart(2,"0");
function brief(v,solo) {
  const [title,intro]=script(v.variant);
  const weather=conditions[climate(v.variant)];
  const list=plans(v.city,"shift",v.variant).map(o=>'<li><strong>'+ (["tail","chase"].includes(o.type)?"Moving auto":o.name)+'</strong><span>'+o.action+'</span></li>').join("");
  let line=v.team?
    v.spy?"You’re the traitor. Cut GPS or jam a stop, then escape the vote for 65 XP.":"One traitor can jam stops or cut GPS. Two riders can tap Repair GPS to restore it. Compare traces after the run."
    :"Crack a radio mystery after the run for 40 extra XP.";
  return `
    <div class="dispatchArt" ${art(v.city)}>
      <div class="eyebrow">${cities[v.city].name} &nbsp; / &nbsp; ${weather[0]} · ${time(seconds(v.variant))}</div>
      <h2>${title}</h2>
    </div>
    <div class="dispatchBody">
      <div><p>${intro}</p>
      <ol class="missionList">${list}</ol>
      <div class="bounty"><strong>+35 XP</strong> ${bonuses[bonus(v.variant)]}</div></div>
      <div class="dispatchAction">
       <p class="clue ${v.spy?"danger":""}"><b>${v.team?(v.spy?"Traitor":"Crew"):"After hours"}</b>${line}</p>
       <p class="mod">${weather[1]} · ${weather[2]}</p>
       <button class="hot" data-shift="ready" ${v.ready?"disabled":""}>${solo?"Ride now":(v.ready?"Ready":"I'm ready")+" · "+v.count+"/"+v.players}</button>
       ${solo?'<button class="sub" data-shift="swap">Swap job</button>':''}
      </div>
    </div>`;
}
function hearing(v,id){
  const who=i=>v.roster.find(p=>p.id===i)?.name || "Offline";
  const duo=t=>t.map(who).join(" or ");
  const others=v.roster.filter(q=>q.id!==id);
  const signals=v.signals.map(s=>'<div class="transmit"><strong>'+who(s.id)+'</strong> · '+(s.trace?"Trace reads "+duo(s.trace):"I suspect "+who(s.suspect))+'</div>').join("");
  return `
  <h2>Who’s the traitor?</h2>
  <div class="dispatchBody"><div>
  <div class="clue ${v.spy?"danger":""}"><b>${v.spy?"Your forged trace":"Your private trace"}</b>
    ${duo(v.trace)} 
    <p>${v.spy?"You can bluff on radio. Escape the vote after sabotage to earn 65 XP.":"One of these riders is the insider. The insider can forge a trace."}</p>
  </div>
  <p class="mod">${v.log.length?"Jam log · "+v.log.join(" / "):"No jams logged. Compare traces."}</p>
  <div class="airwaves">${signals||"Radio open · Share a trace or call a suspect."}</div>
  <button class="small" data-shift="signal" data-id="0" aria-pressed="${v.signal===0}">${v.spy?"Send forged trace":"Share my trace"}</button></div>
  <div>
  <p>Two or more votes and a clear lead expose the insider. No one sits out.</p>
  <div class="ballot">${others.map(p=>`<div>
  <strong>${p.name}</strong><button data-shift="signal" data-id="${p.id}" aria-pressed="${v.signal===p.id}">Call out</button><button data-shift="accuse" data-id="${p.id}" aria-pressed="${v.vote===p.id}">${v.vote===p.id?"Voted":"Vote"}</button></div>`).join("")}</div>
  <button class="sub" data-shift="accuse" data-id="0">${v.vote===0?"Skipped":"Skip vote"} · ${v.voted}/${v.players} voted</button>
  </div></div>`;
}
function mystery(v,solo){
  return `
  <h2>Trace the jammer</h2>
  <div class="dispatchBody"><div>
    <div class="clue"><b>Intercept · ${v.case.spot}</b>${v.case.clue}</div>
    <p>Three couriers checked in. Pick the one who jammed the signal for <strong>+40 XP</strong>.</p>
  </div><div class="statements">
  ${v.case.logs.map(q=>`<button data-shift="accuse" data-id="${q.id}" aria-pressed="${v.vote===q.id}"><strong>${q.name}</strong><span>${q.line}</span></button>`).join("")}
  <button class="sub" data-shift="accuse" data-id="0">${v.vote===0?"Skipped":"Skip case"}${solo?"":" · "+v.voted+"/"+v.players+" voted"}</button>
  </div></div>`;
}
function recap(v,solo,id){
  const verdict=v.verdict, total=v.gain+v.intel;
  const heading=v.social?verdict.who+(verdict.caught?" exposed":" got away"):v.intel?"Case solved":"Case closed";
  const outcome=v.social?"Insider · "+verdict.who+" / "+verdict.tally.map(t=>t.name+" "+t.n).join(" · "):verdict.answer;
  return `
  <h2>${heading}</h2>
  <p class="reveal">${outcome}</p>
  <div class="dispatchBody"><div>
    <div class="pay"><span>+${total} XP</span><strong>${v.time?"Delivered · "+v.time.toFixed(1)+"s":v.stops+(v.stops===1?" stop cleared":" stops cleared")}</strong></div>
    <p>Route +${v.gain-v.bonus-v.extra} · Bonus +${v.bonus+v.extra} · Intel +${v.intel}</p>
    <div class="bounty"><strong>${rank(v.xp)}</strong> ${v.xp} XP · ${v.streak} in a row</div>
    ${solo?'<p>Progress saved on this device. Pick a job or let dispatch decide.</p>':'<div class="tally">'+v.roster.slice().sort((a,b)=>b.xp-a.xp).map((p,i)=>'<div class="'+(p.id===id?"mine":"")+'">'+(i+1)+' &nbsp; '+p.name+'<span>'+p.xp+' XP</span></div>').join("")+'</div>'}
  </div>
  <div><small>${solo?"Choose your next job":"Vote on the next job"}</small>
    ${v.offers.map((o,i)=>`<button class="offer" ${art(o.city)} data-shift="choose" data-id="${i}" aria-pressed="${v.pick===i}">
      <span>${cities[o.city].name} · ${tag(o.variant)}${solo?"":" / "+o.votes+" votes"}</span>
      <strong>${script(o.variant)[0]}</strong>
      <span>${script(o.variant).slice(2).map(a=>a[0]).join(" → ")}</span>
    </button>`).join("")}
  </div></div>`;
}
export function dispatch(v,id,solo){
  const start=v.phase==="briefing",vote=v.phase==="meeting";
  if(v.phase==="queued")return `<div class="jobBar"><small>Night Shift / ${v.code}</small></div><h2>You're up next</h2><p>The crew is in ${cities[v.city].name}. Watch the current job and ride with everyone from the next briefing.</p><div class="jobFoot"><span>Job ${key(v)} · ${v.players} in play</span><button class="sub" data-shift="leave">Leave shift</button></div>`;
  return `
    <div class="jobBar"><small>Night Shift &nbsp; / &nbsp; ${key(v)}${solo?"":" · "+v.code}</small>
      <span>${start?"Start":vote?"Vote":"Next"} <strong id="jobClock"></strong></span></div>
    ${start?brief(v,solo):vote?(v.social?hearing(v,id):mystery(v,solo)):recap(v,solo,id)}
    <div class="jobFoot"><span>${start?rank(v.xp)+" · "+v.xp+" XP":vote?(v.time?"Delivered":"Route filed")+" · +"+v.gain+" XP":cities[v.city].name+" · Job "+key(v)}</span>
    <button class="sub" data-shift="leave">${solo?"Save & exit":"Leave shift"}</button></div>`;
}
