// The low two digits select a script. The remaining digits seed its streets,
// weather, layout, objective positions and optional challenge. No private data.
export const jobs = [
  ["Last metro","A sound engineer left the master on the platform. Get it to the last train.",["ride","Pick up the reel"],["boost","Boost through the gate"],["ride","Make the train"]],
  ["Stunt double","The lead is late. Get one clean take before the market opens.",["jump","Jump for camera A"],["drift","Drift in the ring"],["ride","Reach the film van"]],
  ["The missing auto","There’s a second transmitter on the move. Stay close enough to copy its signal.",["tail","Shadow the auto"],["scan","Brake and scan"],["ride","Meet the reporter"]],
  ["Power cut","The final over just went dark. Bring the lights back before the replay.",["ride","Grab the battery"],["hold","Park for 2s"],["speed","Pass at 60 km/h"]],
  ["Silent entry","A street theatre troupe needs a projector. Slip past the audience on foot.",["ride","Collect the projector"],["foot","Enter on foot"],["sprint","Sprint on foot"]],
  ["Double exposure","Two photographers have different halves of a photo finish. Find both.",["chase","Catch the auto"],["jump","Jump for the shot"],["hold","Park for 2s"]],
  ["Chai express","The night crew is still editing. Get their chai there while it’s hot.",["ride","Pick up the flask"],["speed","Pass at 60 km/h"],["foot","Deliver on foot"]],
  ["Ghost frequency","Somebody is broadcasting a fake score. Fix the feed from two rooftop relays.",["scan","Scan the first relay"],["boost","Boost past the mast"],["scan","Scan the second relay"]],
  ["Wedding detour","A baraat has swallowed the camera car. Loop around it and meet on foot.",["ride","Take the invitation"],["drift","Drift for the camera"],["jump","Jump the ribbon"],["foot","Find the groom on foot"]],
  ["Runaway trophy","A mix-up outside the venue sent the trophy home in an auto.",["chase","Intercept the auto"],["hold","Park for 2s"],["ride","Return the trophy"]],
  ["The night trial","A mechanic needs a rider for a prototype. Put the bike through its paces.",["speed","Pass at 60 km/h"],["jump","Jump in the ring"],["drift","Drift through the bend"],["boost","Boost over the line"]],
  ["Street broadcast","The studio’s gone quiet. Catch a street interview and carry it to the van.",["foot","Meet on foot"],["hold","Stay still for 2s"],["sprint","Sprint on foot"],["ride","Reach the van"]],
  ["False start","The clocks disagree. Calibrate the timing gate and give the marshals a flying lap.",["hold","Park for 2s"],["speed","Pass at 60 km/h"],["speed","Pass at 60 km/h"],["scan","Scan the finish clock"]],
  ["Courier switch","Two vans went the wrong way. Exchange the bags and catch the real courier.",["ride","Grab the red bag"],["scan","Check the seal"],["chase","Catch the courier"]],
  ["Radio silence","An unmarked auto is jamming the radio. Lock onto it, then take the evidence to air.",["ride","Get the receiver"],["tail","Shadow the auto"],["boost","Boost into the studio"]],
  ["Flood drill","Send a runner through the alley and test the backup siren before the downpour.",["sprint","Sprint on foot"],["scan","Test the siren"],["ride","Reach high ground"]],
  ["Rooftop reel","The director wants a single take. Start on the bike, finish on your feet.",["drift","Drift under the lights"],["boost","Boost through the arch"],["foot","Dismount at the stairs"],["jump","Jump for the finale"]],
  ["Closing time","The gates are shutting. Collect the passes and make one last delivery.",["ride","Collect the passes"],["jump","Jump the barrier"],["scan","Scan your pass"],["sprint","Sprint on foot"]],
];
export const conditions = [
  ["Blue hour","Extra boost pads","boulevards"],
  ["Monsoon","Wet turns slide wider","gardens"],
  ["Rush hour","Twice the usual traffic","arcades"],
  ["After dark","Boost refills twice as fast","lanes"],
  ["Roadworks","More barriers to jump","gardens"],
  ["Golden hour","Light traffic","boulevards"],
];
export const bonuses = ["Finish with no more than 2 hits","Reach 115 km/h","Jump 3 times","Hit a teal boost pad","Finish with 25s to spare","Drift for 2s total"];
export const script = v => jobs[v%100];
export const climate = v => Math.floor(v/100)%conditions.length;
export const bonus = v => Math.floor(v/1000)%bonuses.length;
export const seconds = v => (script(v).length-2)*46+(script(v).slice(2).some(([type])=> type==="tail" || type==="sprint")?20:5);
export function wonBonus(c) {
  return !!c.done && [c.hits<=2,c.peak>=115,c.jumps>=3,!!c.pad,c.done<=seconds(c.variant)-25,c.slides>=40][bonus(c.variant)];
}
export function seeded(n){
  return ()=> {
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    return n/4294967296;
  };
}
export function shuffle(a, rand=Math.random) {
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1)); [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
// Walk outward from the dispatch intersection. Bound each leg, avoid overlapping
// objectives, and vary the approaches. The moving auto always circles the hub.
export function district(v){
  const rand=seeded(v^0x8eed73b), weather=climate(v);
  const shape=conditions[weather][2];
  const dims={boulevards:[12,9],lanes:[13,10],gardens:[11,11],arcades:[9,13]}[shape];
  const [nx,nz]=rand()<0.5?dims:[...dims].reverse();
  const heading=Math.floor(rand()*4), dx=[0,1,0,-1][heading], dz=[1,0,-1,0][heading];
  const start=[4-dx,4-dz], stops=[[4,4]], choices=[];
  for(let x=1;x<nx;x++) for(let z=1;z<nz;z++) if((x!==4||z!==4)&&(x!==start[0]||z!==start[1])) choices.push([x,z]);
  for(let k=1;k<6;k++){
    const [x,z]=stops.at(-1);
    shuffle(choices,rand);
    const index=choices.findIndex(([u,w])=>{
      const d=Math.abs(x-u)+Math.abs(z-w);
      return d>=4 && d<=(k===1?5:7) && (k!==1 || (u-x)*dx+(w-z)*dz>=0);
    });
    stops.push(choices.splice(index===-1?0:index,1)[0]);
  }
  return {nx,nz,stops,labels:shuffle([0,1,2,3,4,5],rand),start,dx,dz,heading,weather,shape,rand};
}

// A live radio offer replaces the middle stop if the rider accepts it.
// Keep the shared start and finish so the two routes still meet.
export const calls = [
  ["Cut the feed","A pirate broadcast is drowning out the match. Find its relay and shut it down.","scan","Stop and scan"],
  ["Stunt fee","The local camera crew is paying for a shot over the barricade.","jump","Jump in the ring"],
  ["Getaway take","A film crew has one last corner to shoot. Drift past their camera.","drift","Turn and drift"],
  ["Press pass","The press gate is closing. They’ll only let a runner in.","sprint","Sprint on foot"],
  ["Flash delivery","A camera battery is waiting at the gate. Fly through to grab it.","speed","Pass at 60 km/h"],
  ["Voice note","A fan wants to record a shout-out. Stop by and hold still for two seconds.","hold","Park for 2s"],
  ["Express gate","A second crew opened a faster checkpoint. Boost past their timing sensor.","boost","Boost in the ring"],
  ["Market handoff","A runner has spotted another copy of the tape. Collect it on foot.","foot","Collect on foot"]
];
