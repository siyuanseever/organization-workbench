const main = document.querySelector("main");
const stages = {production:"生产",test:"测试"};
const pages = new Set(["overview","business","org","people","repos","activity"]);
let environment = "all";
let teamFilter = "all";
let query = "";
let previousPage = "";

function lookup(rows,id) {
  return rows.find(row => row.id === id);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;",
  })[char]);
}

function link(page,row,label=row.name) {
  return `<a href="#${page}/${row.id}">${escapeHtml(label)}</a>`;
}

function links(page,rows) {
  return rows.map(row => link(page,row)).join(" · ");
}

function owners(ids) {
  return links("people",ids.map(id => lookup(people,id)));
}

function badge(stage) {
  return `<span class="badge ${stage}">${stages[stage]}</span>`;
}

function heading(title,description) {
  return `<header class="page-head"><div><h1>${title}</h1><p>${description}</p></div><span class="badge">合成样例</span></header>`;
}

function table(headers,rows) {
  const head = headers.map(label => `<th scope="col">${label}</th>`).join("");
  const body = rows.length ? rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join("")}</tr>`).join("") :
    `<tr><td colspan="${headers.length}">没有符合条件的记录。</td></tr>`;
  return `<div class="table-scroll"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function option(value,label,selected) {
  return `<option value="${value}"${selected===value?" selected":""}>${label}</option>`;
}

function activityRows(rows) {
  return table(["日期","成员","类型","业务与代码","记录"],rows.map(item => [
    item.date,link("people",lookup(people,item.person)),item.type,
    link("business",lookup(business,item.business)) + " · " + link("repos",lookup(repos,item.repo)),item.text,
  ]));
}

function overview() {
  const metrics = [[teams.length,"团队","#org"],[people.length,"成员","#people"],
    [business.length,"业务模块","#business"],[repos.length,"代码仓库","#repos"]];
  return heading("组织总览","从团队、业务、代码和协作记录查看同一个组织。") +
    `<div class="metrics">${metrics.map(([count,label,href]) =>
      `<section class="box metric"><strong>${count}</strong><a href="${href}">${label}</a></section>`).join("")}</div>
    <section class="box stack"><h2>业务运行环境</h2>
      <div class="data-group">${business.map(row => `<span>${link("business",row)} ${badge(row.stage)}</span>`).join("")}</div></section>
    <section class="box stack" style="margin-top:.8rem"><h2>近期协作</h2>${activityRows(activities.slice(0,3))}<a href="#activity">查看全部协作记录</a></section>`;
}

const nodePositions = {
  portal:[26,106], events:[333,56], spaces:[333,221],
  identity:[660,56], notify:[660,221], insights:[26,322],
};
const edgeRoutes = [
  ["M231 134 H280 V89 H333",274,81],
  ["M231 160 H273 V261 H333",271,185],
  ["M128 106 V27 H762 V56",448,21],
  ["M538 100 H660",599,91],
  ["M538 127 H600 V249 H660",602,168],
  ["M538 270 H660",599,261],
  ["M231 343 H302 V136 H333",302,315],
  ["M231 376 H318 V292 H333",317,366],
];

function businessDetails(id) {
  const row = lookup(business,id);
  if (row) {
    const sourceRepos = repos.filter(repo => repo.business===id);
    const edges = dependencies.map((edge,index) => [edge,index]).filter(([edge])=>edge.from===id || edge.to===id);
    return `<h2>${row.name}</h2>${badge(row.stage)}<p>${row.summary}</p>
      <h3>负责成员</h3><p>${owners(row.owners)}</p>
      <h3>实现模块</h3><ul>${row.modules.map(name=>`<li>${name}</li>`).join("")}</ul>
      <h3>代码仓库</h3><p>${links("repos",sourceRepos)}</p>
      <h3>相邻依赖</h3><ul>${edges.map(([edge,index])=>`<li><a href="#business/edge-${index}">${edge.label}</a> ${badge(edge.stage)}</li>`).join("")}</ul>`;
  }
  const match = /^edge-(\d+)$/.exec(id);
  const edge = match ? dependencies[Number(match[1])] : null;
  if (edge) {
    return `<h2>${edge.label}</h2>${badge(edge.stage)}
      <h3>调用方</h3><p>${link("business",lookup(business,edge.from))}</p>
      <h3>提供方</h3><p>${link("business",lookup(business,edge.to))}</p>
      <h3>样例证据</h3><p>${edge.evidence}</p>
      <p>${links("repos",repos.filter(repo=>[edge.from,edge.to].includes(repo.business)))}</p>`;
  }
  return `<h2>关系详情</h2><p>选择一个业务框或一条连线，查看负责人、仓库和样例接口。</p>
    <h3>依赖清单</h3><ul class="link-list">${dependencies.map((edge,index)=>
      `<li${environment!=="all" && edge.stage!==environment?" hidden":""}><a href="#business/edge-${index}">${edge.label}</a> ${badge(edge.stage)}</li>`).join("")}</ul>`;
}

function workMap(id) {
  const arrows = dependencies.map((edge,index)=>{
    if (environment!=="all" && edge.stage!==environment) return "";
    const [path,x,y] = edgeRoutes[index];
    const stageClass = edge.stage==="test" ? " edge-test" : "";
    const name = lookup(business,edge.from).name + " 到 " + lookup(business,edge.to).name + " · " + edge.label + " · " + stages[edge.stage];
    return `<a class="map-edge${id==="edge-"+index?" selected":""}" href="#business/edge-${index}" aria-label="${name}">
      <path class="edge-line${stageClass}" d="${path}" marker-end="url(#arrow-${edge.stage})"/>
      <path class="edge-hit" d="${path}"/>
      <text x="${x}" y="${y}" text-anchor="middle">${index+1}</text></a>`;
  }).join("");
  const nodes = business.map(row=>{
    const [x,y] = nodePositions[row.id];
    return `<a class="map-node${id===row.id?" selected":""}" href="#business/${row.id}" aria-label="${row.name} · ${stages[row.stage]}">
      <rect x="${x}" y="${y}" width="205" height="88" rx="9"/>
      <text x="${x+13}" y="${y+27}" class="title">${row.name}</text>
      <text x="${x+13}" y="${y+50}" class="detail">${row.modules.length} 个模块 · ${row.owners.length} 位负责人</text>
      <text x="${x+13}" y="${y+72}" class="state ${row.stage}">${stages[row.stage]}${row.family==="数据应用"?" · "+row.family:""}</text></a>`;
  }).join("");
  return heading("业务关系","箭头从调用方指向被调用方。选择节点或连线看证据。") +
    `<div class="workbench">
    <section class="box canvas-box" aria-label="业务依赖图">
      <div class="canvas-bar"><label>依赖环境 <select id="env">
        ${option("all","全部",environment)}${option("production","生产",environment)}${option("test","测试",environment)}</select></label>
        <div class="legend"><span><i></i>生产调用</span><span><i class="test"></i>测试调用</span></div></div>
      <div class="graph-scroll" tabindex="0" aria-label="业务关系画布，可横向滚动">
        <svg class="business-map" viewBox="0 0 890 440" aria-labelledby="diagram-title">
          <title id="diagram-title">用户入口、业务系统与共用能力</title>
          <defs>
            <marker id="arrow-production" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="#367a68"/></marker>
            <marker id="arrow-test" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="#a4642a"/></marker>
          </defs>
          <text x="26" y="87" class="map-label">用户入口</text>
          <text x="333" y="49" class="map-label">业务系统</text>
          <text x="660" y="49" class="map-label">共用能力</text>
          ${arrows}${nodes}
        </svg>
      </div>
    </section>
    <section class="box stack inspector" aria-label="选中项详情">${businessDetails(id)}</section>
  </div>`;
}

function org(id) {
  const team = lookup(teams,id);
  return heading("组织结构","展开团队和成员，查看他们负责的业务及代码。") +
    `<section class="box"><div class="org-root">青屿协作社</div><div class="org-chart">${teams.map(item=>
      `<section class="box team-node"><h2>${link("org",item)}</h2><p class="meta">${item.note}</p>
      <div class="org-members">${people.filter(person=>person.team===item.id).map(person=>
        link("people",person,person.name + " · " + (person.id===item.lead ? "团队负责人" : person.role))).join("")}</div></section>`).join("")}</div></section>` +
    (team ? `<section class="box stack" style="margin-top:.8rem"><h2>${team.name}</h2><p>负责人 ${link("people",lookup(people,team.lead))}</p><p>负责业务 ${links("business",business.filter(row=>row.team===team.id))}</p></section>` : "");
}

function directoryRows() {
  const term = query.trim().toLowerCase();
  return table(["姓名","团队","角色","负责业务"],people.filter(row=>
    (teamFilter==="all" || row.team===teamFilter) && [row.name,row.role,row.focus,lookup(teams,row.team).name]
      .some(text=>text.toLowerCase().includes(term))).map(row=>[
    link("people",row),link("org",lookup(teams,row.team)),row.role,
    links("business",business.filter(item=>item.owners.includes(row.id))),
  ]));
}

function peoplePage(id) {
  const person = lookup(people,id);
  if (person) {
    return heading(person.name,person.role + " · " + person.focus) +
      `<section class="box stack"><p>团队 ${link("org",lookup(teams,person.team))}</p>
      <p>负责业务 ${links("business",business.filter(row=>row.owners.includes(id)))}</p>
      <p>代码仓库 ${links("repos",repos.filter(row=>row.owners.includes(id))) || "样例中无直接归属"}</p></section>
      <section class="box stack" style="margin-top:.8rem"><h2>协作记录</h2>${activityRows(activities.filter(row=>row.person===id))}</section>`;
  }
  return heading("人员目录","按团队或姓名筛选。人员页关联业务、仓库和样例协作记录。") +
    `<section class="box"><div class="filter"><label>搜索成员 <input type="search" id="people-search" value="${escapeHtml(query)}"></label>
      <label>团队 <select id="team-filter">${option("all","全部团队",teamFilter)}${teams.map(row=>option(row.id,row.name,teamFilter)).join("")}</select></label></div>
      <div id="directory">${directoryRows()}</div></section>`;
}

function repoPage(id) {
  const record = lookup(repos,id);
  if (record) {
    return heading(record.name,"合成代码仓库 · " + record.lang) +
      `<section class="box stack"><p>分支 <code>${record.branch}</code> · 关联业务 ${link("business",lookup(business,record.business))}</p>
      <p>维护成员 ${owners(record.owners)}</p>
      <h2>${record.file}</h2><pre><code>${escapeHtml(record.code)}</code></pre></section>
      <section class="box stack" style="margin-top:.8rem"><h2>相关协作</h2>${activityRows(activities.filter(row=>row.repo===id))}</section>`;
  }
  return heading("代码仓库","按仓库查看所属业务、维护人和可展开的合成源码。") +
    `<section class="box">${table(["仓库","语言","样例分支","关联业务","维护成员"],repos.map(row=>[
      link("repos",row),row.lang,row.branch,link("business",lookup(business,row.business)),owners(row.owners),
    ]))}</section>`;
}

function render() {
  const [destination,id=""] = location.hash.slice(1).split("/");
  const page = pages.has(destination) ? destination : "business";
  for (const item of document.querySelectorAll("nav a")) {
    if (item.dataset.page===page) item.setAttribute("aria-current","page");
    else item.removeAttribute("aria-current");
  }
  const views = {overview,business:workMap,org,people:peoplePage,repos:repoPage,
    activity:()=>heading("协作记录","按日期看提交、测试、验收和发布的合成记录。")+
      `<section class="box">${activityRows(activities)}</section>`};
  main.innerHTML = views[page](id);
  document.title = main.querySelector("h1").textContent + " · 青屿协作社";

  document.querySelector("#env")?.addEventListener("change",event=>{
    environment = event.target.value;
    render();
    document.querySelector("#env").focus();
  });
  document.querySelector("#people-search")?.addEventListener("input",event=>{
    query = event.target.value;
    document.querySelector("#directory").innerHTML = directoryRows();
  });
  document.querySelector("#team-filter")?.addEventListener("change",event=>{
    teamFilter = event.target.value;
    document.querySelector("#directory").innerHTML = directoryRows();
  });
}

document.querySelector(".skip").addEventListener("click",event=>{
  event.preventDefault();
  main.focus();
});
window.addEventListener("hashchange",()=>{
  const [page] = location.hash.slice(1).split("/");
  render();
  if (previousPage !== page) window.scrollTo(0,0);
  previousPage = page;
});
previousPage = location.hash.slice(1).split("/")[0];
render();
