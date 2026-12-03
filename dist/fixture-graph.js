function graphSnapshot() {
  const rows = [], links = [];
  function add(kind, id, label, fields={}) {
    rows.push({kind,id:kind+":"+id,label,aliases:[],deg:0,...fields});
  }
  const locations=["北区","南区","西区"];
  teams.forEach((t,i)=>add("dept",t.id,t.name,{location:locations[i%3]}));
  for(const role of new Set(people.map(p=>p.role))) add("role",role,role);
  business.forEach(b=>add("project",b.id,b.name));
  for(const p of people){
    const t=teams.find(t=>t.id===p.team);
    add("person",p.id,p.name,{title:p.role,role:p.role,team:t.name,dept2:t.name,in_directory:true,
      location:locations[teams.indexOf(t)%3],reports:journals.filter(j=>j.person===p.id).length});
    function edge(rel,to){links.push({s:"person:"+p.id,t:to,rel})}
    edge("dept","dept:"+t.id);
    edge("role","role:"+p.role);
    if(t.lead!==p.id) edge("manages","person:"+t.lead);
    for(const b of business.filter(b=>b.owners.includes(p.id))) edge("works_on","project:"+b.id);
  }
  const byId=new Map(rows.map(row=>[row.id,row]));
  for(const edge of links){byId.get(edge.s).deg++;byId.get(edge.t).deg++}
  return {nodes:rows,links,meta:{snapshot:"2027-02-09",report_range:"2027-02-05 ~ 2027-02-09",report_count:journals.length,people_with_reports:new Set(journals.map(j=>j.person)).size}};
}
