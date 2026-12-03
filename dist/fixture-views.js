// Translate the offline records into the original views' input schemas.
const fixtureViews=(()=>{
  const who=id=>people.find(p=>p.id===id);
  const team=id=>teams.find(t=>t.id===id).name;
  const generated="2027-02-09T18:00:00", from="2027-02-04", to="2027-02-09",workdays=4;
  const reqs=requirements.map(r=>({sn:r.id,subject:r.name,assigned:who(r.owner).name,creator:who(r.owner).name,status:r.state,type:"需求",mine:r.owner==="su",modified:Date.parse(activities.find(a=>r.activity===a.id).date)}));
  const notes=journals.map(j=>({id:j.id,day:j.date,name:who(j.person).name,kind:"daily",template:"日报",dept_name:team(who(j.person).team),source:"合成记录",full:true,body:j.text,sections:[],req:j.req}));
  function reports(params){
    const items=notes.filter(n=>["kind","day","name"].every(k=>!params.get(k)||n[k]===params.get(k))&&n.body.includes(params.get("q")||""));
    return {items,total:items.length,page:1,pages:1};
  }
  const code=repos.map(r=>{
    const entries=activities.filter(a=>a.repo===r.id&&a.type==="提交");
    const authors=[...new Set(entries.map(a=>who(a.person).name))];
    return {name:r.name,project:business.find(b=>b.id===r.business).name,source:"local",lineStats:false,eventsTruncated:0,authors,
      branchNames:[r.branch],events:entries.map(a=>[a.id,Date.parse(a.date)/1000,authors.indexOf(who(a.person).name),0,0,null,null,a.text]),
      people:authors.map(name=>({name,commits:entries.filter(a=>who(a.person).name===name).length,merges:0,syncs:0,cadd:null,last:entries.at(0)?.date})),total:entries.length,dirs:[],mrs:[],file:r.file,code:r.code};
  });
  const daysFor=p=>{
    const days={};
    function record(date,type){const day=days[date]||={n:{},first:"待核",last:"待核"};day.n[type]=(day.n[type]||0)+1;if(type==="code")day.nc=(day.nc||0)+1}
    activities.filter(a=>a.person===p.id&&a.type==="提交").forEach(a=>record(a.date,"code"));
    journals.filter(j=>j.person===p.id).forEach(j=>record(j.date,"rep"));
    return days;
  };
  function attend(){
    const entries=people.map(p=>{const days=daysFor(p),dates=Object.keys(days);
      const covered=dates.filter(d=>![0,6].includes(new Date(d+"T12:00:00").getDay())).length;
      return [p.name,{title:p.role,team:team(p.team),days,sum:{from,to,workdays,covered,spread:0,nc:Object.values(days).reduce((s,v)=>s+(v.nc||0),0)}}]});
    return {window:{from,to,workdays},generated,people:Object.fromEntries(entries)};
  }
  function status(){
    const rows=people.map(p=>{
      const commits=activities.filter(a=>a.type==="提交"&&a.person===p.id),tasks=requirements.filter(r=>r.owner===p.id),reports=journals.filter(j=>j.person===p.id);
      const measured=commits.length+tasks.length+reports.length;
      return {name:p.name,kind:p.role,title:p.role,team:team(p.team),org:team(p.team),state:measured?"有记录":"无数据",
        code:{on:!!commits.length,commits:commits.length,mrs:0,repos:commits.map(a=>[a.repo,1])},
        req:{on:!!tasks.length,total:tasks.length},rep:{on:!!reports.length,days:reports.length,workdays,bar:Math.round(100*reports.length/workdays)},
        ai:{line:p.focus},score:-1};
    });
    for(const [key,field] of [["code","commits"],["req","total"]]){
      const group=rows.filter(r=>r[key].on);
      group.forEach(r=>r[key].bar=Math.round(100*group.filter(s=>s[key][field]<=r[key][field]).length/group.length));
    }
    return {rows,window:{reportFrom:from,reportTo:to,workdays,codeSince:from},generated,
      coverage:{repos:code.length,orgName:"青屿",since:from,total:code.reduce((s,r)=>s+r.total,0),attributed:code.reduce((s,r)=>s+r.total,0)}};
  }
  const summary={total:notes.length,days:[...new Set(notes.map(n=>n.day))].map(day=>({day,n:notes.filter(n=>n.day===day).length})),
    people:people.filter(p=>notes.some(n=>n.name===p.name)).map(p=>({name:p.name,team:team(p.team),title:p.role,n:notes.filter(n=>n.name===p.name).length}))};
  function changes(){
    const ordered=[...rosterEvents].sort((a,b)=>a.date.localeCompare(b.date));let n=rosterBaseline.count;
    const series=new Map([[rosterBaseline.date,n]]);
    const events=ordered.map(e=>{
      n+=e.type==="加入"?1:e.type==="离开"?-1:0;series.set(e.date,n);
      const p=who(e.person)||formerPeople.find(p=>p.id===e.person);
      return {day:e.date,kind:{"加入":"join","转入":"move","离开":"leave"}[e.type],name:p.name,team:team(e.team),title:p.role};
    });
    return {headcount:[...series].map(([day,n])=>({day,n,exact:true})),events,snaps:{count:0},generated};
  }
  return {reqs,summary,reports,code,attend,status,changes,person:who,notes,generated,from};
})();
