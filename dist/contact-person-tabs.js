let deep;
const day10=value=>value?new Date(value).toISOString().slice(0,10):"";
function stBucket(status){return status==="已验收"?"done":"wip"}
function loadDeep(){
  const reqs=fixtureViews.reqs.filter(r=>r.assigned===deep.name);
  const items=reqs.map(r=>({...r,owner:r.assigned,roles:["负责人"],level:"flat"}));
  const notes=fixtureViews.notes.filter(j=>j.name===deep.name);
  const person=people.find(p=>p.name===deep.name);
  const commits=activities.filter(a=>a.type==="提交"&&a.person===person.id).map(a=>({
    _repo:a.repo,title:a.text,authoredDate:a.date,webUrl:"index.html#repos/"+encodeURIComponent(a.repo)
  }));
  renderDeep(document.getElementById("deep"),{reportKinds:{daily:notes.length,weekly:0},
    reports:{items:deep.tab==="weekly"?[]:notes,page:1,pages:1},
    yunxiao:{items,total:items.length},codeup:{commits,commitCount:commits.length,mrs:[],mrCount:0}});
}
function renderDeep(box, d) {
  const cu = d.codeup, yx = d.yunxiao, rp = d.reports;
  const tab = (k, label, n) =>
    `<button data-tab="${k}" class="${deep.tab === k ? "on" : ""}">${label}${
      n != null ? ` <span style="opacity:.7">${n}</span>` : ""}</button>`;
  let h = `<div class="tabs">
      ${tab("daily", "日报", (d.reportKinds || {}).daily)}
      ${tab("weekly", "周报", (d.reportKinds || {}).weekly)}
      ${tab("yunxiao", "云效需求", yx.total)}
      ${tab("commits", "提交", cu.commitCount)}
      ${tab("mrs", "合并请求", cu.mrCount)}
    </div>`;

  if (deep.tab === "daily" || deep.tab === "weekly") {
    const wk = deep.tab === "weekly";
    h += rp.items.length ? rp.items.map(x => `<div class="rep">
        <div class="hd">${x.day || ""} · ${esc(x.template || "")}
          · ${x.full
              ? `<span style="color:var(--accent)">全文</span>`
              : `<span class="nofull" title="${esc(x.noFull || "")}">🔒 无权限看全文</span>`}</div>
        ${x.full ? "" : `<div class="nofullnote">${esc(x.noFull || "")}</div>`}
        ${x.sections.length
          ? x.sections.map(s => `<div class="k">${esc(s.key)}</div>
              <div class="v">${esc(s.value)}</div>`).join("")
          : `<div class="raw">${esc(x.body || "")}</div>`}
      </div>`).join("")
      : `<div class="warn">没有${wk ? "周报" : "日报"}。</div>`;
    h += pager(rp.page, rp.pages);
  } else if (deep.tab === "yunxiao") {
    
    const yrow = (i, withProj) => {
      const own = i.owner
        ? (i.owner === deep.name ? `<span class="ow"><b>我负责</b></span>`
                                 : `<span class="ow">负责 <b>${esc(i.owner)}</b></span>`)
        : "";
      const lv = i.level === "parent"
        ? `<span class="lv p">父 · ${i.kids}</span>`
        : i.level === "child" ? `<span class="lv">子</span>` : "";
      return `<div class="row ${stBucket(i.status)}${i.level === "child" ? " kid" : ""}">
        <span class="st ${stBucket(i.status)}">${esc(i.status || "")}</span>
        ${lv}
        <span class="t">${i.sn
          ? `<a href="${reqHref(i.sn)}" target="_top">${esc(i.sn || "")} ${esc(i.subject || "")}</a>${yxLink(i.url)}`
          : esc(i.subject || "")}</span>
        ${own}
        <span class="m">${withProj && i.project && i.project.src
            ? esc((i.project.sn || i.project.label || "").slice(0, 22)) + " · " : ""
          }${esc((i.roles || [i.role]).join("/"))} · ${day10(i.modified)}</span>
      </div>`;
    };

    
    const doneBlock = (rows, withProj) => {
      if (!rows.length) return "";
      const last = Math.max(...rows.map(r => r.modified || 0));
      return `<details class="dn"><summary>已完成 / 已关闭 ${rows.length} 条`
        + (last ? ` · 最近 ${day10(last)}` : "") + `</summary>`
        + rows.slice().sort((a, b) => (b.modified || 0) - (a.modified || 0))
              .map(r => yrow(r, withProj)).join("")
        + `</details>`;
    };

    h += `<div class="vsw"><span>排序</span>
      <button data-yx="proj" class="${deep.yxView !== "time" ? "on" : ""}">按项目</button>
      <button data-yx="time" class="${deep.yxView === "time" ? "on" : ""}">按时间</button></div>`;

    if (deep.yxView === "time") {
      
      
      const open_ = yx.items.filter(i => stBucket(i.status) !== "done");
      const done_ = yx.items.filter(i => stBucket(i.status) === "done");
      h += open_.length || done_.length
        ? open_.map(i => yrow(i, true)).join("") + doneBlock(done_, true)
        : `<div class="warn">云效里没有挂在这个名字上的工作项（不含只挂创建人的）。</div>`;
    } else {

    
    const groups = new Map();
    for (const i of yx.items) {
      const k = (i.project && i.project.key) || "none";
      if (!groups.has(k)) groups.set(k, { p: i.project || {}, rows: [] });
      groups.get(k).rows.push(i);
    }
    const ord = { parent: 0, child: 1, flat: 2 };
    const gl = [...groups.values()];
    for (const g of gl) {
      g.last = Math.max(...g.rows.map(r => r.modified || 0));
      g.rows.sort((a, b) => (ord[a.level] - ord[b.level])
        || ((b.modified || 0) - (a.modified || 0)));
      
      const openKids = new Set(g.rows.filter(r => r.level === "child"
        && stBucket(r.status) !== "done").map(r => r.parentSn));
      g.open = g.rows.filter(r => stBucket(r.status) !== "done"
        || (r.level === "parent" && openKids.has(r.sn)));
      g.done = g.rows.filter(r => !g.open.includes(r));
      g.nOpen = g.rows.filter(r => stBucket(r.status) !== "done").length;
    }
    
    gl.sort((a, b) => ((a.nOpen ? 0 : 1) - (b.nOpen ? 0 : 1))
      || ((a.p.src ? 0 : 1) - (b.p.src ? 0 : 1))
      || (b.last - a.last));

    const ghead = g => {
      const tag = g.p.src === "self" || g.p.src === "parent" ? "父需求"
                : g.p.src === "prefix" ? "标题模块" : "无线索";
      const head = g.p.sn && g.p.src !== "self"
        ? `${esc(g.p.sn)} ${esc(g.p.label || "")}`
        : esc(g.p.label || "未归类");
      return `<span class="pt">${head}</span>
          <span class="src">${tag}</span>
          <span class="pn">${g.nOpen ? g.nOpen + "/" : ""}${g.rows.length}</span>`;
    };

    h += gl.length ? gl.map(g => {
      
      if (!g.nOpen) {
        return `<details class="pg dn"><summary class="pgh">${ghead(g)}
          <span style="color:var(--dim)">全部完成</span></summary>
          ${g.rows.map(r => yrow(r)).join("")}</details>`;
      }
      return `<div class="pg"><div class="pgh">${ghead(g)}</div>
        ${g.open.map(r => yrow(r)).join("")}${doneBlock(g.done)}</div>`;
    }).join("")
      : `<div class="warn">云效里没有挂在这个名字上的工作项（不含只挂创建人的）。</div>`;
    }

    
    if (yx.createdOnlyTotal) {
      h += `<details class="co"><summary>▸ 只挂创建人的 ${yx.createdOnlyTotal} 条
        —— 我提的单子，别人在做（默认收起，点开看）</summary>
        ${(yx.createdOnly || []).map(yrow).join("")}
        ${yx.createdOnlyTotal > (yx.createdOnly || []).length
          ? `<div class="trunc">这里最多列 ${(yx.createdOnly || []).length} 条。</div>` : ""}
        </details>`;
    }

    const nTodo = yx.items.filter(i => stBucket(i.status) === "todo").length;
    const nWip = yx.items.filter(i => stBucket(i.status) === "wip").length;
    const nUn = yx.items.filter(i => !(i.project && i.project.src)).length;
  } else if (deep.tab === "commits") {
    if (!cu.commits.length) {
      h += `<div class="warn">这个时间窗里没有提交，或者他的 git 作者名跟通讯录对不上
         。</div>`;
    } else {




      const byRepo = new Map();
      for (const c of cu.commits) {
        const r = c._repo || "(未知仓库)";
        if (!byRepo.has(r)) byRepo.set(r, new Map());
        const g = byRepo.get(r), k = c.title || "";
        if (!g.has(k)) g.set(k, []);
        g.get(k).push(c);
      }
      const repos = [...byRepo.entries()].sort((a, b) => {
        const n = x => [...x[1].values()].reduce((s, v) => s + v.length, 0);
        return n(b) - n(a);
      });
      repos.forEach(([repo, groups], ri) => {
        const rows = [...groups.entries()];
        const n = rows.reduce((s, [, v]) => s + v.length, 0);
        const days = cu.commits.filter(c => (c._repo || "(未知仓库)") === repo)
          .map(c => day10(c.authoredDate)).filter(Boolean).sort();
        const add = cu.commits.filter(c => (c._repo || "(未知仓库)") === repo)
          .reduce((s, c) => s + (c.add || 0), 0);
        const del = cu.commits.filter(c => (c._repo || "(未知仓库)") === repo)
          .reduce((s, c) => s + (c.del || 0), 0);


        rows.sort((a, b) => (b[1][0].authoredDate || "").localeCompare(a[1][0].authoredDate || ""));
        h += `<details class="rg"${ri === 0 ? " open" : ""}>
          <summary><b>${esc(repo)}</b>
            <span class="rgm">${n} 条${rows.length !== n ? ` · ${rows.length} 种` : ""}
            ${days.length ? ` · ${days[0]}~${days[days.length - 1]}` : ""}
            ${add || del ? ` · +${add}/-${del}` : ""}</span></summary>`;


        let lastDay = "";
        h += rows.map(([title, cs]) => {
          const c = cs[0], dd = day10(c.authoredDate);
          const sep = dd && dd !== lastDay
            ? `<div class="dsep">${dd}<span>${
                rows.filter(([, v]) => day10(v[0].authoredDate) === dd)
                    .reduce((a, [, v]) => a + v.length, 0)} 条</span></div>` : "";
          if (dd) lastDay = dd;
          return sep + `<div class="row">
            <span class="t"><a href="${esc(c.webUrl || "#")}" target="_top">${esc(title)}</a>${
              cs.length > 1 ? ` <span class="dup" title="同名提交 ${cs.length} 条——rebase/cherry-pick 会让同一改动在不同分支上有不同 SHA">×${cs.length}</span>` : ""}</span>
            <span class="m">${c.add != null ? `+${c.add}/-${c.del}` : ""}</span>
          </div>`;
        }).join("");
        h += `</details>`;
      });
    }

  } else {
    h += cu.mrs.length ? cu.mrs.map(m => `<div class="row">
        <span class="st">${esc(m.state || "")}</span>
        <span class="t"><a href="${esc(m.webUrl || "#")}" target="_top">!${m.localId} ${esc(m.title || "")}</a></span>
        <span class="m">${esc((m.sourceBranch || "").slice(0, 18))} → ${esc(m.targetBranch || "")}
          · ${day10(m.updatedAt)}</span>
      </div>`).join("")
      : `<div class="warn">没有合并请求。</div>`;
    h += `<div class="trunc">最多列 60 条。</div>`;
  }
  box.innerHTML = h;
  box.querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => {
    deep.tab = b.dataset.tab; deep.page = 1; loadDeep();
  }));
  box.querySelectorAll("[data-page]").forEach(b => b.addEventListener("click", () => {
    deep.page = +b.dataset.page; loadDeep();
  }));
  
  box.querySelectorAll("[data-yx]").forEach(b => b.addEventListener("click", () => {
    deep.yxView = b.dataset.yx; loadDeep();
  }));
}

function pager(page, pages) {
  if (pages <= 1) return "";
  return `<div class="pager">
    <button data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>← 上一页</button>
    <span>${page} / ${pages}</span>
    <button data-page="${page + 1}" ${page >= pages ? "disabled" : ""}>下一页 →</button>
  </div>`;
}

