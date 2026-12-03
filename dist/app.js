const main = document.querySelector("main");
const stages = {production:"生产",test:"测试"};
const pages = new Set(["overview","business","org","people","repos","activity","reqs","attend","reports","changes","engineering"]);
let mapMode="overview";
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

function render() {
  const [destination,id=""] = location.hash.slice(1).split("/");
  const page = pages.has(destination) ? destination : "org";
  for (const item of document.querySelectorAll("nav a")) {
    item.classList.toggle("on",item.dataset.page===page);
    if (item.dataset.page===page) item.setAttribute("aria-current","page");
    else item.removeAttribute("aria-current");
  }
  const original=["org","business","changes","reports","repos","attend","people","reqs"].includes(page);
  main.classList.toggle("graph-page",original);
  if(original){
    const graph=page==="org";
    const title=document.querySelector("nav [aria-current=page]").textContent;
    const target=graph?(id.includes("~")?id.replace("people~","person:").replace("org~","dept:").replace("business~","project:"):id?"dept:"+id:""):id;
    const file="contact-"+(page==="reqs" && id?"req":{org:"graph",business:"workmap"}[page]||page)+".html";
    main.innerHTML=`<iframe title="${title}" src="${file}?id=${encodeURIComponent(target)}" style="display:block;width:100%;height:calc(100dvh - 39px);border:0"></iframe>`;
    document.title=title+" · 青屿协作社";
    return;
  }
  const views = {overview, engineering:engineeringView,
    activity:()=>heading("协作记录","按日期看提交、测试、验收和发布的合成记录。")+
      `<section class="box">${activityRows(activities)}</section>`};
  main.innerHTML = views[page](id);
  document.title = main.querySelector("h1").textContent + " · 青屿协作社";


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
