function recordBrowser(page,rows,id,detail) {
  if(!rows.length) return '<p>当前样例没有记录。</p>';
  const current=lookup(rows,id)||rows[0];
  return `<div class="record-split"><aside class="box record-index">${rows.map(r=>
    `<a href="#${page}/${r.id}" ${r.id===current.id?'aria-current="true"':''}>${escapeHtml(r.name)}</a>`).join("")}</aside>
    <article class="box stack">${detail(current)}</article></div>`;
}
function requirementsView(id) {
  return heading("需求","按需求追踪负责人、验收条件与交付记录。")+recordBrowser("reqs",requirements,id,r=>{
    const a=lookup(activities,r.activity);
    return `<small>${r.id} · ${r.state}</small><h2>${r.name}</h2><p>${link("business",lookup(business,r.business))} · ${owners([r.owner])}</p><h3>验收条件</h3><p>${r.criteria}</p><h3>关联记录</h3>${activityRows(a?[a]:[])}`;
  });
}
function traceView(id) {
  return heading("在岗痕迹","按成员查看有日期的活动。空白日期表示样例缺少记录。")+recordBrowser("attend",people,id,p=>{
    const rows=activities.filter(a=>a.person===p.id);
    const notes=journals.filter(j=>j.person===p.id);
    return `<h2>${p.name}</h2><p>${p.role} · ${link("org",lookup(teams,p.team))}</p>
      <h3>有记录日期</h3>${table(["日期","来源","内容"],[...rows.map(a=>[a.date,a.type,a.text]),...notes.map(j=>[j.date,"日报",link("reports",j,j.text)])].sort((a,b)=>b[0].localeCompare(a[0])))}
      <p>${link("people",p,"查看成员与业务")}</p>`;
  });
}
function reportView(id) {
  const rows=journals.map(j=>({...j,name:j.date+" · "+lookup(people,j.person).name}));
  return heading("日报浏览","按日期与作者浏览全文，并回到关联需求。")+recordBrowser("reports",rows,id,j=>
    `<small>${j.date}</small><h2>${owners([j.person])}的日报</h2><p>${j.text}</p><h3>关联需求</h3>${link("reqs",lookup(requirements,j.req))}`);
}
function changesView() {
  const ordered=[...rosterEvents].sort((a,b)=>a.date.localeCompare(b.date));
  const totals=new Map([[rosterBaseline.date,rosterBaseline.count]]);
  let count=rosterBaseline.count;
  for(const e of ordered){
    count+=e.type==="加入"?1:e.type==="离开"?-1:0;
    totals.set(e.date,count);
  }
  const points=[...totals];
  const low=Math.min(...totals.values())-2,high=Math.max(...totals.values())+2;
  const first=Date.parse(points[0][0]),last=Date.parse(points.at(-1)[0]);
  const x=date=>52+((Date.parse(date)-first)/Math.max(1,last-first))*870;
  const y=n=>156-128*(n-low)/(high-low);
  const path=points.map(([date,n],i)=>i?`H${x(date)} V${y(n)}`:`M52 ${y(n)}`).join(" ");
  const ticks=[points[0],...points.filter(([d],i)=>i && d.slice(0,7)!==points[i-1][0].slice(0,7) && x(d)>130 && x(d)<850),points.at(-1)];
  const grid=[low,Math.round((low+high)/2),high].map(n=>`<line x1="52" x2="922" y1="${y(n)}" y2="${y(n)}" stroke="#e4e6df"/><text x="12" y="${y(n)+4}">${n}</text>`).join("");
  return heading("人员变动","按登记日期计算期末在册人数，团队内部转入对组织总人数的影响为零。")+
    `<section class="box"><h2>历史在册人数</h2><p>${rosterBaseline.date} 起始 ${rosterBaseline.count} 人　·　加入 ${ordered.filter(e=>e.type==="加入").length}　·　离开 ${ordered.filter(e=>e.type==="离开").length}　·　期末 <strong>${count} 人</strong></p>
    <svg viewBox="0 0 960 192" style="width:100%;max-height:255px;font:12px system-ui" role="img" aria-label="在册人数趋势，期初${rosterBaseline.count}人，期末${count}人">${grid}<path d="${path}" fill="none" stroke="#916437" stroke-width="3"/>${ticks.map(([d])=>`<text x="${x(d)}" y="183" text-anchor="middle">${d}</text>`).join("")}</svg></section>
    <h2 style="margin:18px 0 8px">变动明细</h2>`+table(["日期","成员","变动","团队","登记说明"],ordered.reverse().map(e=>
    [e.date,lookup(people,e.person)?owners([e.person]):escapeHtml(lookup(formerPeople,e.person).name),e.type,link("org",lookup(teams,e.team)),e.note]));
}
function focusedBusiness(row) {
  const incoming=dependencies.filter(e=>e.to===row.id);
  const outgoing=dependencies.filter(e=>e.from===row.id);
  const branch=(edges,side)=>edges.length?edges.map(e=>{
    const neighbor=lookup(business,side==="from"?e.from:e.to);
    return `<div class="neighbor">${link("business",neighbor)} ${badge(e.stage)}<br><a href="#business/edge-${dependencies.indexOf(e)}">${escapeHtml(e.label)}</a></div>`;
  }).join(""):"<small>样例未登记</small>";
  return heading("工作布局","业务依赖与交付依据")+`<section class="box focus-map"><header><a href="#business">← 返回全图</a>　 /　${row.family}　 /　${row.name}</header>
    <div class="record-split focus-grid"><div><h2>${row.name}　${badge(row.stage)}</h2><p>${row.summary}</p><div class="dependency-columns">
    <section><h3>调用方 →</h3>${branch(incoming,"from")}</section>
    <section class="center-node"><h3>${row.name}</h3>${row.modules.map(m=>`<p>${escapeHtml(m)}</p>`).join("")}</section>
    <section><h3>→ 依赖服务</h3>${branch(outgoing,"to")}</section></div>
    <p>负责人　${owners(row.owners)}</p><p>代码仓库　${links("repos",repos.filter(r=>r.business===row.id))}</p>
    <h3>交付记录</h3>${activityRows(activities.filter(a=>a.business===row.id))}</div>
    <aside class="record-index"><h3>其他业务</h3>${links("business",business.filter(b=>b.id!==row.id)).replaceAll(" · ","")}</aside></div></section>`;
}
