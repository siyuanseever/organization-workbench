const orgFilters = {team:"", search:"", people:true, business:true, edges:true, ownership:true, zoom:1};
const orgKinds = {org:"团队",people:"成员",business:"业务"};

function organizationPage() {
  return `<div class="org-workspace"><aside class="org-controls"><h1>组织关系图</h1>
    <p class="scope-count"></p><label>搜索节点<input id="org-query" type="search" placeholder="姓名、团队或业务"></label>
    <label>团队范围<select id="org-team"><option value="">全部团队</option>${teams.map(t=>option(t.id,t.name,orgFilters.team)).join("")}</select></label>
    <fieldset><legend>显示图层</legend>${[["people","成员"],["business","业务"],["edges","团队归属"],["ownership","成员负责业务 · 虚线"]].map(([key,label])=>
    `<label><input type="checkbox" data-layer="${key}" ${orgFilters[key]?"checked":""}> ${label}</label>`).join("")}</fieldset>
    <small>拖空白平移，拖节点调整位置。滚轮缩放，自动排布可复位当前视图。</small><footer><span class="key org">团队</span><span class="key people">成员</span><span class="key business">业务</span></footer></aside>
    <section class="org-stage" aria-label="组织关系画布"><div class="graph-tools"><button data-zoom="out" aria-label="缩小">−</button><button data-zoom="reset">适应画布</button><button data-zoom="in" aria-label="放大">＋</button><button data-zoom="layout">自动排布</button><a href="#org" id="org-home">全组织</a></div>
    <div class="org-scroll"></div><aside class="org-detail" hidden></aside></section></div>`;
}

const manualLayouts=new Map();
let orgResize;
function mountOrganization(rawId) {
  orgResize?.disconnect();
  const [kind,key]=rawId.includes("~")?rawId.split("~"):["org",rawId];
  const person=kind==="people"?lookup(people,key):null;
  const product=kind==="business"?lookup(business,key):null;
  const teamId=person?.team||product?.team||(lookup(teams,key)?key:"");
  const team=lookup(teams,teamId);
  const stage=main.querySelector(".org-scroll");
  const search=main.querySelector("#org-query");
  const select=main.querySelector("#org-team");
  const panel=main.querySelector(".org-detail");
  const camera={x:0,y:0,k:1};
  const w=156,h=46;
  let nodes=[],lines=[],drag=null;
  const storageKey="organization-layout-v2-"+(teamId||"all");
  let saved=manualLayouts.get(storageKey);
  if(!saved){
    try{saved=new Map(JSON.parse(localStorage.getItem(storageKey)||"[]"))}catch{saved=new Map()}
    manualLayouts.set(storageKey,saved);
  }
  function persist(){
    try{localStorage.setItem(storageKey,JSON.stringify([...saved]))}catch{}
  }
  function node(type,row,x,y,info,href){
    const id=type+"~"+row.id, pos=saved.get(id);
    return {id,type,label:row.name,info,href,x:pos?.x??x,y:pos?.y??y};
  }
  function build(){
    nodes=[];lines=[];
    const q=search.value.trim().toLowerCase();
    const match=row=>[row.name,row.role].join(" ").toLowerCase().includes(q);
    if(q){
      const hits=[...people.filter(p=>orgFilters.people&&(!team||p.team===teamId)&&match(p)).map(row=>["people",row]),
        ...business.filter(b=>orgFilters.business&&(!team||b.team===teamId)&&match(b)).map(row=>["business",row]),
        ...teams.filter(t=>match(t)).map(row=>["org",row])];
      hits.forEach(([type,row],i)=>nodes.push(node(type,row,20+(i%4)*184,20+Math.floor(i/4)*64,lookup(teams,row.team)?.name||"团队","#org/"+type+"~"+row.id)));
    } else if(!team){
      teams.forEach((t,i)=>{
        const col=i%4,band=Math.floor(i/4);
        const count=people.filter(p=>p.team===t.id).length;
        nodes.push(node("org",t,col*204,band*96,count+" 位成员 · "+business.filter(b=>b.team===t.id).length+" 项业务","#org/org~"+t.id));
      });
    } else {
      const members=people.filter(p=>p.team===teamId);
      const products=business.filter(b=>b.team===teamId || (person&&b.owners.includes(person.id)));
      if(orgFilters.people)members.forEach((p,i)=>nodes.push(node("people",p,(i%3)*180,Math.floor(i/3)*64,p.role,"#org/people~"+p.id)));
      if(orgFilters.business)products.forEach((b,i)=>nodes.push(node("business",b,605,i*83,b.modules.length+" 个实现模块","#org/business~"+b.id)));
      if(orgFilters.ownership)for(const b of products)for(const owner of b.owners){
        if(person && person.id!==owner || product && product.id!==b.id)continue;
        lines.push(["people~"+owner,"business~"+b.id]);
      }
    }
  }
  function showPanel(){
    const row=person||product;
    panel.hidden=!row;
    if(!row)return;
    const products=person?business.filter(b=>b.owners.includes(key)):[product];
    const code=repos.filter(r=>person?r.owners.includes(key):r.business===key);
    panel.innerHTML=`<a class="dismiss" href="#org/org~${teamId}" aria-label="返回团队">×</a><small>${escapeHtml(team.name)} / ${person?"成员":"业务"}</small><h2>${escapeHtml(row.name)}</h2>
    <p>${escapeHtml(row.role||row.summary)}</p><h3>负责业务 · ${products.length}</h3>${links("business",products)||"暂无"}
    <h3>代码仓库 · ${code.length}</h3>${code.map(r=>`<p>${link("repos",r)}<br><small>${escapeHtml(r.file)}</small></p>`).join("")||"暂无"}
    <h3>交付依据</h3>${activities.filter(a=>person?a.person===key:a.business===key).map(a=>`<p>${a.date} · ${escapeHtml(a.text)}</p>`).join("")||"暂无登记"}
    <p>${links("reqs",requirements.filter(r=>person?r.owner===key:r.business===key))}</p><p>${journals.filter(j=>person?j.person===key:lookup(requirements,j.req)?.business===key).map(j=>link("reports",j,j.date+" 日报")).join(" · ")}</p>`;
  }
  function paint(){
    const byId=new Map(nodes.map(n=>[n.id,n]));
    let paths="";
    if(!team&&!search.value&&orgFilters.edges&&nodes.length){
      const ys=nodes.map(n=>n.y+h/2);
      paths+=`<line x1="-20" x2="-20" y1="${Math.min(...ys)}" y2="${Math.max(...ys)}"/>`;
      for(let i=0;i<nodes.length;i+=4){
        const row=nodes.slice(i,i+4);
        const top=Math.min(...row.map(n=>n.y))-12;
        paths+=`<path d="M-20 ${row[0].y+h/2} V${top} H${Math.max(...row.map(n=>n.x+w/2))}" fill="none" stroke="#c6cbc4"/>`;
        for(const n of row)paths+=`<line x1="${n.x+w/2}" x2="${n.x+w/2}" y1="${top}" y2="${n.y}"/>`;
      }
    }
    for(const [a,b] of lines){
      const f=byId.get(a),t=byId.get(b);
      if(f&&t)paths+=`<line class="ownership" x1="${f.x+w}" y1="${f.y+h/2}" x2="${t.x}" y2="${t.y+h/2}"/>`;
    }
    stage.innerHTML=`<svg class="interactive-org" aria-label="组织关系画布"><g transform="translate(${camera.x} ${camera.y}) scale(${camera.k})">${paths}${nodes.map(n=>
      `<a href="${n.href}" data-node="${n.id}" class="org-card ${n.type} ${n.id===kind+"~"+key?"active":""}" transform="translate(${n.x} ${n.y})"><rect width="${w}" height="${h}" rx="5"/><text x="10" y="18">${escapeHtml(n.label)}</text><text class="sub" x="10" y="35">${escapeHtml(n.info)}</text></a>`).join("")}</g></svg>`;
  }
  function fit(){
    const xs=nodes.map(n=>n.x),ys=nodes.map(n=>n.y);
    const left=Math.min(0,...xs)-30,top=Math.min(0,...ys)-22;
    const width=Math.max(0,...xs)+w-left,height=Math.max(0,...ys)+h-top;
    camera.k=Math.min(1.5,Math.max(.2,(stage.clientWidth-36)/width),Math.max(.2,(stage.clientHeight-90)/height));
    camera.x=(stage.clientWidth-width*camera.k)/2-left*camera.k;
    camera.y=(stage.clientHeight-height*camera.k)/2-top*camera.k+12;
    paint();
  }
  function populate(){
    build();fit();
    main.querySelector(".scope-count").textContent=`${people.length} 位在册 · ${teams.length} 个团队｜${team?team.name:"全组织"} · 当前 ${nodes.length} 个节点${nodes.length?"":"，无匹配结果"}`;
  }
  function zoom(factor,x,y){
    const k=Math.max(.15,Math.min(4,camera.k*factor));
    camera.x=x-(x-camera.x)*k/camera.k;camera.y=y-(y-camera.y)*k/camera.k;camera.k=k;paint();
  }
  search.value=orgFilters.search;select.value=teamId;
  search.oninput=()=>{orgFilters.search=search.value;populate()};
  select.onchange=()=>{orgFilters.search="";location.hash=select.value?"org/org~"+select.value:"org"};
  main.querySelector("#org-home").onclick=()=>{orgFilters.search="";search.value="";populate()};
  main.querySelectorAll("[data-layer]").forEach(el=>el.onchange=()=>{orgFilters[el.dataset.layer]=el.checked;populate()});
  main.querySelectorAll("[data-zoom]").forEach(el=>el.onclick=()=>{
    const action=el.dataset.zoom;
    if(action==="layout"){saved.clear();persist();populate()}
    else if(action==="reset")fit();
    else zoom(action==="in"?1.25:.8,stage.clientWidth/2,stage.clientHeight/2);
  });
  stage.onwheel=e=>{e.preventDefault();const b=stage.getBoundingClientRect();zoom(Math.exp(-Math.max(-150,Math.min(150,e.deltaY))*.005),e.clientX-b.left,e.clientY-b.top)};
  stage.onpointerdown=e=>{
    if(e.button!==0)return;
    const id=e.target.closest("[data-node]")?.dataset.node;
    const n=nodes.find(n=>n.id===id);
    drag={x:e.clientX,y:e.clientY,n,ox:n?.x??camera.x,oy:n?.y??camera.y,moved:false};
    stage.setPointerCapture(e.pointerId);e.preventDefault();
  };
  stage.onpointermove=e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved && Math.hypot(dx,dy)<4)return;
    drag.moved=true;
    if(drag.n){drag.n.x=drag.ox+dx/camera.k;drag.n.y=drag.oy+dy/camera.k}
    else{camera.x=drag.ox+dx;camera.y=drag.oy+dy}
    paint();
  };
  function settle(n){
    const start={x:n.x,y:n.y};
    const free=(x,y)=>nodes.every(other=>other===n || x+w+5<=other.x || other.x+w+5<=x || y+h+5<=other.y || other.y+h+5<=y);
    if(free(n.x,n.y))return;
    for(let ring=1;;ring++){
      for(let dx=-ring;dx<=ring;dx++)for(let dy=-ring;dy<=ring;dy++){
        if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
        const x=start.x+dx*18,y=start.y+dy*18;
        if(free(x,y)){n.x=x;n.y=y;return}
      }
    }
  }
  stage.onpointerup=()=>{
    if(!drag)return;
    const {n,moved}=drag;drag=null;
    if(n&&moved){settle(n);paint();saved.set(n.id,{x:n.x,y:n.y});persist()}
    if(n&&!moved){
      orgFilters.search="";
      location.hash=n.href;
    }
  };
  stage.onpointercancel=()=>{drag=null};
  showPanel();populate();
  orgResize=new ResizeObserver(fit);orgResize.observe(stage);
}
