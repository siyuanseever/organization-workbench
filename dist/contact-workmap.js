(()=>{
const byId = (id) => document.getElementById(id);
const create = (tag, value, className) => {
  const el = document.createElement(tag);
  if (value) el.textContent = value;
  if (className) el.className = className;
  return el;
};
function link(label, href, className) {
  const el = create("a", label, className);
  el.href = href; if (href.startsWith("index.html")) el.target="_top";
  return el;
}
let detailView = ["#coverage","#game-catalog","#repo-inventory","#relations"].includes(location.hash);
let data, onlyMine = false, focusedCard, focusedModule;

function buttonFor(label, className, onClick) {
  const button = create("button", label, className);
  button.type = "button";
  button.onclick = onClick;
  return button;
}

function navigateFocus(card, module, options = {}) {
  const previous = focusedCard;
  focusedCard = card;
  focusedModule = module;
  renderMap();
  if (options.scroll) byId("diagram").scrollIntoView({block:"start", behavior:"instant"});
  if (!card && previous) {
    byId("map").querySelector(`[data-business="${previous.id}"] > .node`)?.focus({preventScroll:true});
  }
  if (card) {
    const focus = module ? byId("map").querySelector(".focus-node[aria-pressed=true]") : byId("focus-title");
    focus?.focus({preventScroll:true});
  }
}

function renderModuleEvidence(card, module) {
  const panel = create("section", null, "focus-evidence");
  const root = create("h3", module[0], "focus-root");
  const description = create("p", module[1]);
  const tree = create("div", null, "focus-children");
  panel.append(description, root, tree);
  const proof = contributionFor(card, module[0]);
  if (proof) {
    const evidence = create("div", null, "evidence-set");
    evidence.append(create("h4", proof.role + " · " + usageLabels[proof.usage]), create("p", proof.text),
      create("p", proof.refs.join(" · ")));
    if (proof.usageDetail) evidence.append(create("p", proof.usageDetail));
    if (proof.reuse) evidence.append(create("p", "跨业务复用 · " + proof.reuse));
    tree.append(evidence);
  }
  const repos = moduleRepos(card, module);
  const repoSet = create("div", null, "evidence-set");
  repoSet.append(create("h4", "对应仓库"));
  if (repos.length) {
    const nodes = create("div", null, "evidence-nodes");
    for (const repo of repos) {
      const entry = link(repo.name, "index.html#repos/" + encodeURIComponent(repo.name));
      if (repo.mine) entry.append(create("small", "仓库有本人署名", "my-repo"));
      nodes.append(entry);
    }
    repoSet.append(nodes);
  } else {
    repoSet.append(create("p", "当前快照未匹配到独立仓库。"));
  }
  tree.append(repoSet);

  const tickets = card.tickets.filter(ticket => (module[3] || []).includes(ticket.sn));
  if (tickets.length) {
    const workSet = create("div", null, "evidence-set");
    const nodes = create("div", null, "evidence-nodes");
    workSet.append(create("h4", "本人相关工单"), nodes);
    for (const ticket of tickets) {
      const entry = link(ticket.subject || ticket.sn, "index.html#reqs/" + encodeURIComponent(ticket.sn));
      entry.append(create("small", [ticket.sn, ticket.role, ticket.status].filter(Boolean).join(" · ")));
      nodes.append(entry);
    }
    tree.append(workSet);
  }
  const audit = auditByLeaf.get(module[0]);
  if (audit) {
    const auditSet = create("div", null, "evidence-set");
    auditSet.append(create("h4", audit.badge), create("p", audit.usage), create("p", audit.owner),
      link("查看核对记录", "#audit-" + audit.id, "source"));
    tree.append(auditSet);
  }
  return panel;
}
function renderFocus(map) {
  const card = focusedCard;
  const header = create("nav", null, "focus-nav");
  header.setAttribute("aria-label", "业务图层级");
  header.append(buttonFor("← 返回全图", "", () => navigateFocus(null, null, {scroll:true})),
    create("span", "青屿"), create("span", "›"),
    buttonFor(card.name, "", () => navigateFocus(card, null)));
  if (focusedModule) header.append(create("span", "›"), create("span", focusedModule[0]));

  const frame = create("div", null, "focus-frame");
  const branch = create("section", null, "focus-branch");
  const title = create("h2", card.name);
  title.id = "focus-title";
  title.tabIndex = -1;
  const children = modulesFor(card);
  const diagram = create("div", null, "focus-tree");
  const nodes = create("div", null, "focus-children");
  for (const module of children) {
    const button = buttonFor(module[0], "focus-node", () =>
      navigateFocus(card, focusedModule?.[0] === module[0] ? null : module));
    button.setAttribute("aria-pressed", String(focusedModule?.[0] === module[0]));
    decorateModule(card, module, button);
    nodes.append(button);
  }
  diagram.append(create("div", "子系统", "focus-root"), nodes);
  branch.append(title, create("p", card.description), diagram);
  const technical = topology[card.id];
  if (technical) {
    branch.removeChild(diagram);
    branch.append(renderTopology(card, technical));
    const inGraph = new Set(technical.columns.flatMap(column => column.slice(1)));
    const remaining = children.filter(module => !inGraph.has(module[0]));
    if (remaining.length) {
      const more = create("div", null, "focus-related");
      const links = create("div", null, "focus-links");
      for (const module of remaining) {
        const button = buttonFor(module[0], "focus-neighbor", () => navigateFocus(card, module));
        decorateModule(card, module, button);
        links.append(button);
      }
      more.append(create("h3", "其他模块 · 暂无已核对连线"), links);
      branch.append(more);
    }
  } else {
    diagram.querySelector(".focus-root").textContent = "模块归类 · 暂无源码连线";
  }
  if (focusedModule) branch.append(renderModuleEvidence(card, focusedModule));


  const cards = data.sections.flatMap(section => section.cards);
  const related = dependencies.filter(edge => edge.from === card.id || edge.to === card.id);
  if (related.length) {
    const section = create("section", null, "focus-related");
    const links = create("div", null, "focus-links");
    const note = create("div",null,"relation-note");
    note.setAttribute("aria-live","polite");
    for (const edge of related) {
      const direction = edge.back ? "↔" : edge.from === card.id ? "→" : "←";
      const btn = buttonFor(direction + " " + edge.label + " · " + stageNames[edge.stage], "focus-neighbor",
        () => renderDependency(note,edge));
      links.append(btn);
    }
    section.append(create("h3", "关联业务"), links,note);
    branch.append(section);
  }
  if (dependencyBoundaries[card.id]) {
    const boundary = create("section",null,"focus-related");
    boundary.append(create("h3","已核对的接入范围"),create("p",dependencyBoundaries[card.id]));
    branch.append(boundary);
  }

  const context = create("aside", null, "focus-context");
  context.append(create("h2", "其它业务"));
  for (const section of data.sections) {
    const peers = create("div");
    for (const other of section.cards.filter(candidate => candidate.id !== card.id)) {
      const button = buttonFor(other.name, "mini-business", () => navigateFocus(other, null, {scroll:true}));
      button.append(create("span", modulesFor(other).length + " 个模块"));
      peers.append(button);
    }
    if (peers.childElementCount) context.append(create("h3", section.name), peers);
  }
  frame.append(branch, context);
  map.append(header, frame);
}
function sumScores(scores) {
  return scores.reduce((total,score) => total + score,0);
}

function axisPoints(score, evidence) {
  return evidence ? [score * evidence[0] / 100, score * evidence[1] / 100] : [0, 0];
}

function summarizeComplexity(cards) {
  const axes = complexityAxes.map(() => ({score:0, low:0, high:0, min:0, max:0}));
  let rated = 0, modules = 0, attributed = 0, inferred = 0;
  for (const card of cards) {
    for (const module of modulesFor(card)) {
      modules++;
      const complexity = complexityFor(card,module);
      if (!complexity) {
        const estimate = inferenceFor(card,module);
        if (estimate) {
          inferred++;
          axes.forEach((axis,index) => {
            axis.min += estimate[0][index];
            axis.max += estimate[1][index];
          });
        }
        continue;
      }
      rated++;
      const responsibility = responsibilityFor(card,module);
      if (responsibility) attributed++;
      complexity.scores.forEach((score,index) => {
        const [low, high] = axisPoints(score,responsibility?.[index]);
        axes[index].score += score;
        axes[index].low += low;
        axes[index].high += high;
      });
    }
  }
  return {
    axes, rated, modules, attributed, inferred,
    min:axes.reduce((sum,axis) => sum + axis.min,0),
    max:axes.reduce((sum,axis) => sum + axis.max,0),
    score:axes.reduce((sum, axis) => sum + axis.score, 0),
    low:axes.reduce((sum, axis) => sum + axis.low, 0),
    high:axes.reduce((sum, axis) => sum + axis.high, 0),
  };
}

const pointFormat = new Intl.NumberFormat("zh-CN",{maximumFractionDigits:2});
function pointRange(low,high) {
  return low === high ? pointFormat.format(low) : pointFormat.format(low) + "–" + pointFormat.format(high);
}

function totalComplexity(summary) {
  return pointRange(summary.score + summary.min,summary.score + summary.max);
}

function personalComplexityShare(summary) {
  return pointRange(100 * summary.low / (summary.score + summary.max),
    100 * summary.high / (summary.score + summary.min)) + "%";
}

function personalComplexityEstimate(summary) {
  const yours = (summary.low + summary.high) / 2;
  const total = summary.score + (summary.min + summary.max) / 2;
  const percent = (100 * yours / total).toFixed(1) + "%";
  return "本人估约 " + percent + "（" + yours.toFixed(1) + " / " + pointFormat.format(total) + " 分）";
}

function stackedBar(maximum, parts) {
  const bar = create("div",null,"bar-track");
  bar.setAttribute("aria-hidden","true");
  for (const [amount,style] of parts) {
    const segment = create("span",null,style);
    segment.style.width = (maximum ? 100 * amount / maximum : 0) + "%";
    bar.append(segment);
  }
  return bar;
}

function mapMeter(summary, maximum, className, includePersonal) {
  const header = create("div",null,"map-meter " + className);
  const label = "总复杂度 " + totalComplexity(summary) + " 分"
    + (includePersonal && summary.attributed ? "，本人估 " + pointRange(summary.low,summary.high) + " 分" : "");
  header.setAttribute("role","img");
  header.setAttribute("aria-label",label + "，横条刻度上限 " + maximum + " 分");
  header.title = label;
  header.append(stackedBar(maximum,[[summary.score,"bar-total"],[summary.min,"bar-inferred"],
    [summary.max-summary.min,"bar-inferred"]]));
  if (includePersonal && summary.attributed) {
    header.append(stackedBar(maximum,[[summary.low,"bar-confirmed"],[summary.high-summary.low,"bar-interval"]]));
  }
  return header;
}

function renderTopology(card,spec,inline = false) {
  const section = create("section",null,inline ? "technical technical-inline" : "technical");
  if (!inline) {
    section.append(create("h3","代码调用与处理拓扑"),
      create("p","点节点看实现。点编号看调用顺序及代码位置。"));
  }
  const scroll = create("div",null,"technical-scroll");
  const board = create("div",null,"technical-board");
  board.dataset.topology = card.id;
  board.style.setProperty("--columns",spec.columns.length);
  for (const [name,...names] of spec.columns) {
    const column = create("section",null,"tech-layer");
    column.append(create("h4",name));
    for (const label of names) {
      const module = detailModule(card,label);
      const node = buttonFor(label,"focus-node tech-node",() => navigateFocus(card,module,{scroll:inline}));
      node.dataset.tech = label;
      node.setAttribute("aria-pressed",String(focusedModule?.[0] === label));
      decorateModule(card,module,node);
      column.append(node);
    }
    board.append(column);
  }
  const wires = svgElement("svg",{class:"technical-wires","aria-hidden":"true"});
  board.append(wires);
  scroll.append(board);
  section.append(scroll);
  const sources = create("div",null,"tech-sources");
  const note = create("p",inline ? "" : spec.sourceRoot || "");
  note.setAttribute("aria-live","polite");
  for (const [i,[from,to,verb,file]] of spec.edges.entries()) {
    const b = buttonFor((i+1) + " · " + verb,"focus-neighbor",() => {
      const relative = !file.includes("/") || /^(data|service|logic|news_fetcher)\//.test(file);
      note.textContent = from + " → " + to + "。 " + (relative ? spec.sourceRoot || "" : "") + file;
      [...sources.children].forEach((item,j) => item.setAttribute("aria-pressed",String(j===i)));
      [...wires.children].forEach((item,j) => item.classList.toggle("selected-wire",j===i));
    });
    b.setAttribute("aria-pressed","false");
    sources.append(b);
  }
  if (inline) {
    const details = create("details",null,"technical-inline-details");
    details.append(create("summary",spec.edges.length + " 条内部关系"),sources,note);
    section.append(details);
  } else {
    section.append(sources,note);
  }
  return section;
}

function drawTechnical(map) {
  for (const board of map.querySelectorAll(".technical-board")) {
    const layer = board.querySelector("svg");
    const frame = board.getBoundingClientRect();
    const positions = new Map([...board.querySelectorAll("[data-tech]")].map(node => [
      node.dataset.tech,node.getBoundingClientRect()
    ]));
    const section = board.closest(".technical");
    const inline = section.classList.contains("technical-inline");
    const active = section.querySelector(".tech-sources [aria-pressed=true]");
    const activeIndex = active ? [...active.parentElement.children].indexOf(active) : -1;
    layer.replaceChildren();
    layer.setAttribute("viewBox",`0 0 ${frame.width} ${frame.height}`);
    const edges = topology[board.dataset.topology].edges;
    for (const [i,[from,to]] of edges.entries()) {
      const a = positions.get(from), b = positions.get(to);
      if (!a || !b) continue;
      const forward = a.left < b.left;
      const dx = forward ? 1 : -1;
      const x1 = (forward ? a.right : a.left) - frame.left;
      const x2 = (forward ? b.left : b.right) - frame.left;
      const out = edges.filter(edge => edge[0] === from).length;
      const outgoing = edges.slice(0,i).filter(edge => edge[0] === from).length;
      const incoming = edges.slice(0,i).filter(edge => edge[1] === to).length;
      const ins = edges.filter(edge => edge[1] === to).length;
      const y1 = a.top - frame.top + a.height * (outgoing+1)/(out+1);
      const y2 = b.top - frame.top + b.height * (incoming+1)/(ins+1);
      const cx = (x1+x2)/2;
      const intervening = Math.abs(x2-x1) > (inline ? 30 : 62);
      const lane = inline ? 3 + i%2*4 : 9 + i%4*7;
      const stub = inline ? 6 : 12;
      const shape = intervening
        ? `M${x1},${y1} H${x1+dx*stub} V${lane} H${x2-dx*stub} V${y2} H${x2}`
        : `M${x1},${y1} H${cx} V${y2} H${x2}`;
      const holder = svgElement("g",{class:i===activeIndex ? "selected-wire" : ""});
      const tip = inline ? 4 : 6;
      holder.append(svgElement("path",{d:shape}),
        svgElement("polygon",{points:`${x2},${y2} ${x2-dx*tip},${y2-tip/2} ${x2-dx*tip},${y2+tip/2}`}));
      if (!inline) {
        const cy = intervening ? lane : y1+(y2-y1)*.52;
        holder.append(svgElement("circle",{cx,cy,r:7}));
        const number = svgElement("text",{x:cx,y:cy});
        number.textContent = i+1;
        holder.append(number);
      }
      layer.append(holder);
    }
  }
}

function svgElement(tag, attrs) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

function drawFocusConnectors(map) {
  for (const tree of map.querySelectorAll(".focus-tree, .focus-evidence")) {
    tree.querySelector(".focus-connectors")?.remove();
    const frame = tree.getBoundingClientRect();
    const root = tree.querySelector(".focus-root").getBoundingClientRect();
    const layer = svgElement("svg", {class:"focus-connectors", "aria-hidden":"true",
      viewBox:`0 0 ${frame.width} ${frame.height}`});
    const cx = root.left + root.width / 2 - frame.left;
    const cy = root.bottom - frame.top;
    const rows = new Map();
    for (const node of tree.querySelector(".focus-children").children) {
      const rect = node.getBoundingClientRect();
      const y = Math.round(rect.top - frame.top);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(rect.left + rect.width / 2 - frame.left);
    }
    const paths = [];
    const gutter = 5;
    const firstLane = Math.min(...rows.keys()) - 7;
    const lastLane = Math.max(...rows.keys()) - 7;
    paths.push(`M${cx},${cy} V${firstLane} H${gutter} V${lastLane}`);
    for (const [y, xs] of rows) {
      const lane = y - 7;
      paths.push(`M${gutter},${lane} H${Math.max(...xs, lane === firstLane ? cx : gutter)}`);
      for (const x of xs) paths.push(`M${x},${lane} V${y}`);
    }
    layer.append(svgElement("path", {d:paths.join(" ")}));
    tree.prepend(layer);
  }
}

function compactWire(a,b,frame,rails,index) {
  const nearRow = Math.abs(a.top-b.top) < 4;
  const offset = (index%4-1.5)*4;
  if (nearRow && (a.right <= b.left ? b.left-a.right : a.left-b.right) < 28) {
    const rightward = b.left > a.left;
    const x = (rightward ? a.right : a.left)-frame.left;
    const endX = (rightward ? b.left : b.right)-frame.left;
    const y = a.top-frame.top+23+offset;
    return {path:`M${x},${y} H${endX}`,x:endX,y,dx:rightward ? 1 : -1,dy:0,
      labelX:(x+endX)/2,labelY:y,sourceX:x,sourceY:y,sx:rightward ? -1 : 1,sy:0};
  }
  const overlapLeft = Math.max(a.left,b.left);
  const overlapRight = Math.min(a.right,b.right);
  const down = b.top > a.top;
  const exitY = (down ? a.bottom : a.top)-frame.top;
  const enterY = (down ? b.top : b.bottom)-frame.top;
  if (!nearRow && overlapRight-overlapLeft > 26 && Math.abs(enterY-exitY) < 27) {
    const x = (overlapLeft+overlapRight)/2-frame.left+offset;
    return {path:`M${x},${exitY} V${enterY}`,x,y:enterY,dx:0,dy:down ? 1 : -1,
      labelX:x,labelY:(exitY+enterY)/2,sourceX:x,sourceY:exitY,sx:0,sy:down ? -1 : 1};
  }

  const sourceY = a.top-frame.top;
  const targetY = b.top-frame.top;
  const x1 = a.left+a.width*.48-frame.left+offset;
  const x2 = b.left+b.width*.55-frame.left+offset;
  const sourceLane = sourceY-6-4*(index%3);
  const targetLane = targetY-6-4*(index%3);
  const middle = (rails[0]+rails[1])/2;
  const rail = (x1+x2)/2 < middle ? rails[0]-4-index%3*2 : rails[1]+4+index%3*2;
  return {
    path:`M${x1},${sourceY} V${sourceLane} H${rail} V${targetLane} H${x2} V${targetY}`,
    x:x2,y:targetY,dx:0,dy:1,labelX:x1+(rail-x1)*(.32+.12*(index%3)),labelY:sourceLane,
    sourceX:x1,sourceY,sx:0,sy:1
  };
}

function relationChip(markers,index,edge,x,y) {
  let chip = markers.querySelector(`[data-relation="${index}"]`);
  if (!chip) {
    chip = buttonFor(String(index+1),"edge-marker",() => showRelation(index));
    chip.dataset.relation = index;
    chip.setAttribute("aria-label",edge.label + " · " + stageNames[edge.stage]);
    chip.title = edge.label + " · " + stageNames[edge.stage];
    markers.append(chip);
  }
  const muted = activeRelation !== null && activeRelation !== index;
  chip.className = "edge-marker edge " + edge.stage + (muted ? " edge-muted" : "");
  chip.style.left = x + "px";
  chip.style.top = y + "px";
  chip.setAttribute("aria-pressed",String(activeRelation === index));
  return chip;
}

function drawCompactEdges(layer, markers, links, nodes, frame) {
  const visible = links.filter(({edge,index}) => activeRelation === null ? compactLinks.has(edge.label) : activeRelation === index);
  const present = new Set(visible.map(({index}) => String(index)));
  for (const chip of markers.children) chip.hidden = !present.has(chip.dataset.relation);
  layer.setAttribute("viewBox",`0 0 ${frame.width} ${frame.height}`);
  const rects = Object.values(nodes);
  const rails = [Math.min(...rects.map(rect => rect.left))-frame.left,
    Math.max(...rects.map(rect => rect.right))-frame.left];
  for (const {edge,index} of visible) {
    const r = compactWire(nodes[edge.from],nodes[edge.to],frame,rails,index);
    const path = svgElement("g",{class:`edge ${edge.stage}${index === activeRelation ? " active" : ""}`});
    const arrow = (x,y,dx,dy) => svgElement("polygon",{points:
      `${x},${y} ${x-6*dx+3*dy},${y-6*dy-3*dx} ${x-6*dx-3*dy},${y-6*dy+3*dx}`});
    path.append(svgElement("path",{d:r.path}),arrow(r.x,r.y,r.dx,r.dy));
    if (edge.back) path.append(arrow(r.sourceX,r.sourceY,r.sx,r.sy));
    layer.append(path);
    relationChip(markers,index,edge,r.labelX,r.labelY).hidden = false;
  }
}

function drawArrows() {
  const map = byId("map");
  const layer = map.querySelector(".edge-layer");
  if (!layer) {
    drawFocusConnectors(map);
    drawTechnical(map);
    return;
  }
  layer.replaceChildren();
  const frame = map.getBoundingClientRect();
  const nodes = Object.fromEntries([...map.querySelectorAll("[data-business]")].map(node => [
    node.dataset.business, node.getBoundingClientRect()
  ]));
  const markers = map.querySelector(".edge-markers");
  const links = dependencies.map((edge,index) => ({edge,index})).filter(({edge}) => nodes[edge.from] && nodes[edge.to]);
  drawCompactEdges(layer,markers,links,nodes,frame);
  drawTechnical(map);
}

function renderDependency(note, edge) {
  const cards = data.sections.flatMap(section => section.cards);
  const from = cards.find(card => card.id === edge.from);
  const to = cards.find(card => card.id === edge.to);
  note.replaceChildren(create("h3",edge.label),create("p",stageNames[edge.stage] + " · " + edge.detail),
    create("p","依据 · " + edge.source));
  if (data.me && edge.contribution) note.append(create("p",edge.contribution));
  const actions = create("div",null,"relation-actions");
  for (const [card,name] of [[from,edge.fromModule],[to,edge.toModule]]) {
    if (!card) continue;
    const module = name ? modulesFor(card).find(entry => entry[0] === name) : null;
    actions.append(buttonFor("查看 " + (module?.[0] || card.name),"focus-neighbor",() =>
      navigateFocus(card,module || null,{scroll:true})));
  }
  if (edge.ticket) actions.append(link(edge.ticket,"index.html#reqs/" + edge.ticket));
  note.append(actions);
}

function showRelation(index) {
  activeRelation = activeRelation === index ? null : index;
  const edge = dependencies[activeRelation];
  const note = byId("relation-note");
  const inMap = byId("map-relation-note");
  byId("dependency-pick").value = edge ? String(activeRelation) : "";
  for (const [i,btn] of [...byId("relation-buttons").children].entries()) {
    btn.setAttribute("aria-pressed",String(i === activeRelation));
  }
  if (edge) {
    renderDependency(note,edge);
    if (inMap) {
      inMap.hidden = false;
      renderDependency(inMap,edge);
    }
  } else {
    note.replaceChildren(create("p","选择一条依赖，查看调用链和环境依据。"));
    if (inMap) inMap.hidden = true;
  }
  drawArrows();
}

function initRelations() {
  const select = byId("dependency-pick");
  select.addEventListener("change", () => {
    if (select.value !== "") showRelation(Number(select.value));
    else if (activeRelation !== null) showRelation(activeRelation);
  });
  for (const [index, edge] of dependencies.entries()) {
    const option = create("option", `${index + 1} · ${edge.label} · ${stageNames[edge.stage]}`);
    option.value = String(index);
    select.append(option);
    const btn = create("button", `${index + 1} · ${edge.label} · ${stageNames[edge.stage]}`);
    btn.type = "button";
    btn.dataset.stage = edge.stage;
    btn.setAttribute("aria-pressed", "false");
    btn.addEventListener("click", () => showRelation(index));
    byId("relation-buttons").append(btn);
  }
  byId("relation-note").append(create("p", "选择一条依赖查看依据。"));
  new ResizeObserver(drawArrows).observe(byId("map"));
}

function overviewModule(card, module, shortLabel) {
  const button = buttonFor(module[0],"module",() => navigateFocus(card,module,{scroll:true}));
  decorateModule(card,module,button);
  if (shortLabel) {
    button.querySelector(".module-label").textContent = shortLabel;
    button.setAttribute("aria-label",module[0]);
  }
  return button;
}

function panoramaSize(summary) {
  const score = summary.score + (summary.min + summary.max) / 2;
  return {score,columns:score >= 52 ? 6 : score >= 34 ? 4 : score >= 23 ? 3 : 2,
    preview:score >= 52 ? 4 : score >= 34 ? 3 : score >= 16 ? 2 : 1};
}

function renderOverviewModules(group,card,modules,budget) {
  const spec = topology[card.id];
  const inside = new Set(spec?.columns.flatMap(column => column.slice(1)) || []);
  if (spec) group.append(renderTopology(card,spec,true));

  const available = modules.filter(module => !inside.has(module[0]));
  const byName = new Map(available.map(module => [module[0],module]));
  const featured = (featuredModules[card.id] || []).map(name => byName.get(name)).filter(Boolean);
  const limit = inside.size ? Math.max(0,budget-1) : budget;
  const preview = [...new Set([...featured,...available])].slice(0,limit);
  const remaining = available.filter(module => !preview.includes(module));
  if (!available.length) return;
  const strip = create("div",null,"module-previews");
  strip.append(...preview.map(module => overviewModule(card,module,null)));
  group.append(strip);
  if (!remaining.length) return;

  const list = create("ul",null,"leaves module-list");
  list.id = "more-modules-" + card.id;
  for (const module of remaining) {
    const item = create("li");
    item.append(overviewModule(card,module));
    list.append(item);
  }
  const toggle = buttonFor("", "module-reveal", () => {
    if (expandedBusinesses.has(card.id)) expandedBusinesses.delete(card.id);
    else expandedBusinesses.add(card.id);
    update();
    drawArrows();
  });
  toggle.setAttribute("aria-controls",list.id);
  function update() {
    const open = expandedBusinesses.has(card.id);
    toggle.textContent = open ? "收起" : "+" + remaining.length;
    toggle.setAttribute("aria-label", (open ? "收起" : "展开") + card.name + "的其余" + remaining.length + "个模块");
    toggle.title = toggle.getAttribute("aria-label");
    toggle.setAttribute("aria-expanded",String(open));
    list.hidden = !open;
  }
  update();
  strip.append(toggle);
  group.append(list);
}

function renderMap() {
  const map = byId("map");
  const compact = !detailView && !focusedCard;
  map.classList.toggle("compact",compact);
  byId("diagram").classList.toggle("compact-mode",compact);
  byId("compact-view").setAttribute("aria-pressed",String(compact));
  byId("detail-view").setAttribute("aria-pressed",String(!compact));
  byId("coverage-link").hidden = compact;
  map.classList.toggle("highlight", onlyMine);
  map.classList.toggle("focused",Boolean(focusedCard));
  map.classList.toggle("overview",!focusedCard);
  byId("dependency-pick").hidden = compact || Boolean(focusedCard);
  map.replaceChildren(byId("controls"));
  byId("all").setAttribute("aria-pressed", String(!onlyMine));
  byId("mine").setAttribute("aria-pressed", String(onlyMine));
  if (data.me) {
    const count = data.sections.flatMap(section => section.cards)
      .reduce((sum, card) => sum + modulesFor(card).filter(module => contributionFor(card, module[0])).length, 0);
    byId("legend").textContent = onlyMine ? count + " 个模块有具体交付证据 · 点模块看来源" : "开启高亮可查看已核对的具体交付";
  }
  if (focusedCard) {
    renderFocus(map);
    drawFocusConnectors(map);
    drawTechnical(map);
    return;
  }
  const root = create("div", null, "root");
  const cards = data.sections.flatMap(section => section.cards);
  const totalsByCard = new Map(cards.map(card => [card.id,summarizeComplexity([card])]));
  const cardMaximum = Math.max(1,...[...totalsByCard.values()].map(total => total.score + total.max));
  const total = summarizeComplexity(cards);
  root.append(create("strong","青屿"),
    create("span","业务全图 · 总复杂度 " + totalComplexity(total) + " 分"));
  if (total.attributed) {
    const share = create("span",personalComplexityEstimate(total),"root-share");
    share.title = "分数区间取中点，估算范围 " + personalComplexityShare(total);
    root.append(share);
  }
  root.append(mapMeter(total,total.score+total.max,"root-meter",onlyMine));
  const sets = create("div", null, "sets");
  const note = create("div",null,"map-relation");
  note.id = "map-relation-note";
  note.setAttribute("aria-live","polite");
  note.hidden = compact || activeRelation === null;
  if (!note.hidden) renderDependency(note,dependencies[activeRelation]);
  map.append(note);
  const ordered = cards.map(card => ({card,totals:totalsByCard.get(card.id),
    dimensions:panoramaSize(totalsByCard.get(card.id))})).sort((a,b) => b.dimensions.score-a.dimensions.score);
  for (const {card,totals,dimensions} of ordered) {
    const childrenModules = modulesFor(card);
    const group = create("article",null,"group");
    group.dataset.business = card.id;
    group.style.setProperty("--business-columns",dimensions.columns);
    group.style.setProperty("--business-height",Math.round(61 + .55 * dimensions.score) + "px");
    const node = create("button",null,"node");
    node.type = "button";
    if (totals.inferred) group.classList.add("estimated-group");
    node.append(create("span",card.name,"map-card-name"),
      create("span",(totals.inferred ? "估 " : "") + totalComplexity(totals) + " 分","map-card-score"));
    node.title = card.name + " · " + childrenModules.length + " 个模块 · 查看业务结构";
    node.onclick = () => navigateFocus(card,null,{scroll:true});
    group.append(node);
    const indicator = create("div",null,"scale my-scale score-strip");
    indicator.append(mapMeter(totals,cardMaximum,"group-meter",onlyMine));
    if (onlyMine && totals.attributed) {
      indicator.append(create("span","本人估 " + pointRange(totals.low,totals.high) + " 分"));
    }
    if (compact) {
      const chips = create("div",null,"module-previews overview-tags");
      const tags = overviewTags[card.id] || childrenModules.slice(0,3).map(module => [module[0]]);
      for (const [name,label] of tags) {
        const module = childrenModules.find(entry => entry[0] === name);
        if (module) {
          const chip = overviewModule(card,module,label);
          chip.removeAttribute("title");
          chips.append(chip);
        }
      }
      group.append(chips);
    }
    group.append(indicator);
    if (!compact) renderOverviewModules(group,card,childrenModules,dimensions.preview);

    sets.append(group);
  }
  map.append(root,sets);
  if (compact) return;
  map.append(svgElement("svg",{class:"edge-layer","aria-hidden":"true"}),create("div",null,"edge-markers"));
  drawArrows();
}

for (const [id,detail] of [["compact-view",false],["detail-view",true]]) {
  byId(id).onclick = () => {
    detailView = detail;
    navigateFocus(null,null);
  };
}
byId("all").onclick = () => { onlyMine = false; navigateFocus(null, null); };
byId("mine").onclick = () => { onlyMine = true; renderMap(); };
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && focusedCard) navigateFocus(null, null, {scroll:true});
});

const cards=business.map(b=>({...b,description:b.summary,repos:repos.filter(r=>r.business===b.id),tickets:[]}));
data={me:"苏棠",sections:[...new Set(cards.map(c=>c.family))].map(name=>({name,cards:cards.filter(c=>c.family===name)}))};
function modulesFor(card){return card.modules.map(name=>[name,card.description])}
function moduleRepos(card){return card.repos}
function detailModule(card,name){return modulesFor(card).find(m=>m[0]===name)}
const complexityAxes=["决策","边界","状态"];
function complexityFor(card,module){
  const index=card.modules.indexOf(module[0]);
  const scores=[1+index,1+Math.min(3,fixtureEdges.filter(e=>e.from===card.id).length),1+Number(card.stage==="production")];
  return {scores,total:sumScores(scores),reason:"合成演示评分"};
}
function decorateModule(card,module,el){
  el.append(create("small"," · "+complexityFor(card,module).total+" 分","module-number"));
  el.title=module[1];
  const proof=contributionFor(card,module[0]);
  if(proof){el.classList.add("proved");if(onlyMine)el.append(create("small",proof.short,"module-proof"))}
}
const responsibilityFor=()=>null,inferenceFor=()=>null;
const usageLabels={test:"合成测试",production:"合成生产"};
function contributionFor(card,name){
  const evidence=activities.find(a=>a.person==="su" && a.business===card.id && a.type==="提交");
  if(!evidence || name!=="预约入口")return null;
  return {role:"提交",usage:card.stage,text:evidence.text,refs:[evidence.id+" · "+evidence.repo],short:"预约入口接入"};
}
const auditByLeaf=new Map(),topology={events:{
  columns:[["输入校验","报名资格"],["名额判断","名额与候补"]],
  edges:[["报名资格","名额与候补","资格通过后检查剩余名额","src/enrolment.ts"]],
  sourceRoot:"event-service · register → enrolmentStatus"
}},dependencyBoundaries={},featuredModules={},overviewTags={};
const svgNS="http://www.w3.org/2000/svg",expandedBusinesses=new Set();
let activeRelation=null;
const dependencies=fixtureEdges.map(e=>({...e,stage:e.stage==="production"?"prod":"test",source:e.evidence,detail:e.evidence}));
const stageNames={prod:"合成生产记录",test:"合成测试记录"};
const compactLinks=new Set(dependencies.map(e=>e.label));
byId("diagram").hidden=false;byId("controls").hidden=false;
byId("mine").textContent="高亮苏棠的贡献";
byId("coverage-link").style.display="none";
initRelations();
focusedCard=cards.find(c=>c.id===new URLSearchParams(location.search).get("id"));
renderMap();

})();
