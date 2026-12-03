const DATA=graphSnapshot();
const LOC_COLOR={"北区":"#4a7fb5","南区":"#3f9e8c","西区":"#c8642a"};
const KIND_COLOR = { dept: "#6b7a8f", project: "#d4913a", role: "#4f9d76" };

const LOC_SET = new Set(Object.keys(LOC_COLOR));

const VAGUE_GROUP = new Set(["（不在通讯录）", "公司直属（未分部门）"]);
const KIND_LABEL = { person: "人", dept: "部门 / 地区", project: "项目 / 工作面", role: "岗位" };

function colorOf(n) {
  if (n.kind === "person") return LOC_COLOR[n.location] || "#8b8783";
  return KIND_COLOR[n.kind];
}
function radiusOf(n) {
  if (n.kind === "person") return 4 + Math.sqrt(n.reports || 0) * 1.7;
  if (n.kind === "project") return 9 + Math.sqrt(n.deg) * 1.15;
  if (n.kind === "role") return 7 + Math.sqrt(n.deg) * 0.85;
  return 6 + Math.sqrt(n.deg) * 0.9;
}


const nodes = DATA.nodes.map(n => ({ ...n, x: 0, y: 0, vx: 0, vy: 0, fixed: false,
                                     r: radiusOf(n), color: colorOf(n) }));
const byId = new Map(nodes.map(n => [n.id, n]));
const links = DATA.links
  .map(l => ({ s: byId.get(l.s), t: byId.get(l.t), rel: l.rel }))
  .filter(l => l.s && l.t);

const adj = new Map(nodes.map(n => [n.id, []]));
for (const l of links) {
  adj.get(l.s.id).push({ node: l.t, rel: l.rel, dir: "out" });
  adj.get(l.t.id).push({ node: l.s, rel: l.rel, dir: "in" });
}


for (const n of nodes) {
  if (n.kind === "project") n.reqCount = (n.reqs || []).length;
}


function seed() {



  const R = Math.min(innerWidth, innerHeight) * 0.42;
  const hubs = nodes.filter(n => n.kind !== "person");
  const ppl = nodes.filter(n => n.kind === "person");
  hubs.forEach((n, i) => {
    const a = (i / hubs.length) * Math.PI * 2;
    n.x = Math.cos(a) * R * 0.66; n.y = Math.sin(a) * R * 0.66;
  });
  ppl.forEach((n, i) => {
    const a = (i / ppl.length) * Math.PI * 2 * 3.3;
    const rr = R * (0.85 + (i % 7) * 0.055);
    n.x = Math.cos(a) * rr; n.y = Math.sin(a) * rr;
  });
  for (const n of nodes) { n.vx = n.vy = 0; n.fixed = false; }
}
seed();


const SIDE_W = 232, INFO_W = 720;


const infoW = () => (document.getElementById("info").classList.contains("on") ? INFO_W : 0);



const SIM_BASE = { rep: 2000, spring: 0.019, len: 56, gravity: 0.0011, damp: 0.88,
                   cut: 460, clusterPull: 0.055, n0: 250 };
const SIM = { ...SIM_BASE };

function retune() {
  const vis = nodes.filter(n => n.show).length || 1;
  const k = Math.sqrt(vis / SIM_BASE.n0);
  SIM.rep = SIM_BASE.rep * Math.min(2.2, Math.max(0.7, k));
  SIM.len = SIM_BASE.len * Math.min(1.6, Math.max(0.8, k));
  SIM.cut = SIM_BASE.cut * Math.min(1.6, Math.max(0.9, k));







  let cross = 0, tot = 0;
  for (const l of links) {
    if (!l.s.show || !l.t.show || !ui.edges[l.rel]) continue;
    tot++;
    if (groupOf(l.s) && groupOf(l.t) && groupOf(l.s) !== groupOf(l.t)) cross++;
  }
  const r = tot ? cross / tot : 0;
  SIM.clusterPull = SIM_BASE.clusterPull * (1 + Math.min(1.4, r * 2.2));
}
let alpha = 1;


const anchors = new Map();
const groupOf = n => n.__grp || null;



const GEO={},GEO_FAR={};
const GEO_NONGEO = ["（不在通讯录）", "公司直属（未分部门）", "合作伙伴", "其它"];


let geoFrame = null;

function geoLayout(gs, base, ar) {
  const geo = gs.filter(g => GEO[g]);
  if (geo.length < 3) { geoFrame = null; return false; }

  const lat = geo.map(g => GEO[g][0]), lon = geo.map(g => GEO[g][1]);
  const [la1, la2] = [Math.min(...lat), Math.max(...lat)];
  const [lo1, lo2] = [Math.min(...lon), Math.max(...lon)];

  const nx = v => (lo2 - lo1 ? ((v - lo1) / (lo2 - lo1)) * 2 - 1 : 0);
  const ny = v => (la2 - la1 ? 1 - ((v - la1) / (la2 - la1)) * 2 : 0);
  const SX = base * ar * 0.86, SY = base * 0.86;
  const put = (g, x, y) => anchors.set(g, { x: x * SX, y: y * SY });

  for (const g of geo) put(g, nx(GEO[g][1]), ny(GEO[g][0]));
  for (const g of gs) if (GEO_FAR[g]) put(g, GEO_FAR[g][0], GEO_FAR[g][1]);

  
  const rest = gs.filter(g => !GEO[g] && !GEO_FAR[g]);
  const known = rest.filter(g => GEO_NONGEO.includes(g))
                    .sort((a, b) => GEO_NONGEO.indexOf(a) - GEO_NONGEO.indexOf(b));
  const fn = rest.filter(g => !GEO_NONGEO.includes(g)).sort();
  const col = [...known, ...fn];
  const PERCOL = 5, PITCH = 0.52, X0 = 1.34, XSTEP = 0.66;
  col.forEach((g, i) => {
    const c = Math.floor(i / PERCOL), r = i % PERCOL;
    const inCol = Math.min(PERCOL, col.length - c * PERCOL);
    put(g, X0 + c * XSTEP, (r - (inCol - 1) / 2) * PITCH);
  });

  geoFrame = { sx: SX, sy: SY, la1, la2, lo1, lo2,
               nx, ny, restX: col.length ? X0 : null,
               far: gs.filter(g => GEO_FAR[g]).map(g => ({ g, p: GEO_FAR[g] })) };
  return true;
}


function drawGeoBg(dark) {
  const f = geoFrame;
  if (!f || ui.cluster !== "location") return;
  const line = dark ? "rgba(255,255,255,.07)" : "rgba(20,40,70,.07)";
  const tick = dark ? "rgba(255,255,255,.30)" : "rgba(20,40,70,.30)";
  const STEP = 5;
  const lo0 = Math.floor(f.lo1 / STEP) * STEP, lo9 = Math.ceil(f.lo2 / STEP) * STEP;
  const la0 = Math.floor(f.la1 / STEP) * STEP, la9 = Math.ceil(f.la2 / STEP) * STEP;
  const X = v => f.nx(v) * f.sx, Y = v => f.ny(v) * f.sy;
  ctx.save();
  ctx.lineWidth = 1 / zoom;
  ctx.strokeStyle = line;
  ctx.beginPath();
  for (let lo = lo0; lo <= lo9; lo += STEP) { ctx.moveTo(X(lo), Y(la0)); ctx.lineTo(X(lo), Y(la9)); }
  for (let la = la0; la <= la9; la += STEP) { ctx.moveTo(X(lo0), Y(la)); ctx.lineTo(X(lo9), Y(la)); }
  ctx.stroke();
  ctx.fillStyle = tick;
  ctx.font = `${Math.max(9, 12 / zoom)}px system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (let lo = lo0; lo <= lo9; lo += STEP) ctx.fillText("E" + lo + "\u00b0", X(lo), Y(la0) + 6 / zoom);
  ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (let la = la0; la <= la9; la += STEP) ctx.fillText("N" + la + "\u00b0", X(lo0) - 6 / zoom, Y(la));

  for (const { p } of f.far || []) {
    const cx = p[0] * f.sx, cy = p[1] * f.sy, r = 0.3 * f.sy;
    ctx.setLineDash([5 / zoom, 4 / zoom]);
    ctx.strokeStyle = tick;
    ctx.strokeRect(cx - r, cy - r, r * 2, r * 2);
    ctx.setLineDash([]);
    ctx.textAlign = "center"; ctx.textBaseline = "bottom";
    ctx.fillText("\u4e0d\u6309\u6bd4\u4f8b", cx, cy - r - 4 / zoom);
  }

  if (f.restX != null) {
    const x = (f.restX - 0.30) * f.sx;
    ctx.setLineDash([3 / zoom, 5 / zoom]);
    ctx.strokeStyle = line;
    ctx.beginPath(); ctx.moveTo(x, -1.15 * f.sy); ctx.lineTo(x, 1.15 * f.sy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = tick;
    ctx.textAlign = "left"; ctx.textBaseline = "bottom";
    ctx.fillText("\u65e0\u5730\u7406\u5f52\u5c5e", x + 8 / zoom, -1.15 * f.sy);
  }
  ctx.restore();
}

function rebuildAnchors() {
  anchors.clear();
  for (const n of nodes) n.__grp = null;
  if (ui.cluster === "none") return;

  if (ui.cluster === "location") {
    for (const n of nodes) if (n.kind === "person") n.__grp = n.location || "其它";
  } else {




    const REL = { dept: "dept", role: "role", project: "works_on" }[ui.cluster];
    const MISS = { dept: "（未分部门）", role: "（未标岗位）", project: "（无项目）" }[ui.cluster];
    for (const l of links) {
      if (l.rel !== REL || l.s.kind !== "person" || l.s.__grp) continue;
      if (ui.cluster === "dept" && LOC_SET.has(l.t.label)) continue;
      l.s.__grp = l.t.label;
    }









    for (const n of nodes) {
      if (n.kind !== "person" || n.__grp) continue;
      if (ui.cluster !== "dept") { n.__grp = MISS; continue; }

      if (!n.in_directory) { n.__grp = "（不在通讯录）"; continue; }


      n.__grp = n.location ? `（未分部门）${n.location}` : MISS;
    }
  }



  for (const n of nodes) {
    if (n.kind === "person") continue;
    if (ui.cluster === "location" && LOC_SET.has(n.label)) { n.__grp = n.label; continue; }
    if (ui.cluster === "project" && n.kind === "project") { n.__grp = n.label; continue; }
    if (ui.cluster === "role" && n.kind === "role") { n.__grp = n.label; continue; }
    if (ui.cluster === "dept" && n.kind === "dept" && !LOC_SET.has(n.label)) { n.__grp = n.label; continue; }


    const tally = {};
    for (const e of adj.get(n.id)) {
      const g = e.node.kind === "person" ? e.node.__grp : null;
      if (g) tally[g] = (tally[g] || 0) + 1;
    }



    const rank = Object.entries(tally).sort((a, b) => b[1] - a[1]);
    const best = rank.find(([g]) => !VAGUE_GROUP.has(g)) || rank[0];
    if (best) n.__grp = best[0];
  }
  const gs = [...new Set(nodes.filter(n => n.show).map(groupOf).filter(Boolean))].sort();







  const base = Math.min(innerWidth, innerHeight) * (gs.length > 10 ? 0.66 : 0.48);
  const ar = Math.min(2.2, Math.max(1, (innerWidth - SIDE_W - infoW()) / innerHeight));





  if (ui.cluster === "location" && geoLayout(gs, base, ar)) return;

  gs.forEach((g, i) => {
    const a = (i / gs.length) * Math.PI * 2 - Math.PI / 2;
    anchors.set(g, { x: Math.cos(a) * base * ar, y: Math.sin(a) * base });
  });
  retune();
}

function step() {
  const vis = nodes.filter(n => n.show);
  const m = vis.length;
  const cut2 = SIM.cut * SIM.cut;
  for (let i = 0; i < m; i++) {
    const a = vis[i];
    for (let j = i + 1; j < m; j++) {
      const b = vis[j];
      let dx = b.x - a.x, dy = b.y - a.y;
      let d2 = dx * dx + dy * dy;


      if (d2 > cut2) continue;
      if (d2 < 1) { d2 = 1; dx = (Math.random() - .5); dy = (Math.random() - .5); }
      const minD = a.r + b.r + 5;

      const w = (1 + a.deg * 0.075) * (1 + b.deg * 0.075);
      const f = SIM.rep * w / d2 + (d2 < minD * minD ? 34 / Math.sqrt(d2) : 0);
      const d = Math.sqrt(d2), fx = (dx / d) * f, fy = (dy / d) * f;
      a.vx -= fx; a.vy -= fy; b.vx += fx; b.vy += fy;
    }
  }
  for (const l of links) {
    if (!l.s.show || !l.t.show || !ui.edges[l.rel]) continue;
    const dx = l.t.x - l.s.x, dy = l.t.y - l.s.y;
    const d = Math.hypot(dx, dy) || 1;

    const want = SIM.len * (l.rel === "works_on" ? 1.25 : 1) *
                 (1 + Math.min(l.s.deg, l.t.deg) * 0.055);
    const f = (d - want) * SIM.spring;
    const fx = (dx / d) * f, fy = (dy / d) * f;
    l.s.vx += fx; l.s.vy += fy; l.t.vx -= fx; l.t.vy -= fy;
  }
  for (const n of vis) {
    const g = groupOf(n), a = g && anchors.get(g);
    if (a) {
      n.vx += (a.x - n.x) * SIM.clusterPull;
      n.vy += (a.y - n.y) * SIM.clusterPull;
    } else {
      n.vx -= n.x * SIM.gravity; n.vy -= n.y * SIM.gravity;
    }
    if (n.fixed) { n.vx = n.vy = 0; continue; }
    n.vx *= SIM.damp; n.vy *= SIM.damp;
    n.x += n.vx * alpha; n.y += n.vy * alpha;
  }


  alpha = Math.max(0.02, alpha * 0.985);
}


const cv = document.getElementById("cv"), ctx = cv.getContext("2d");
let dpr = 1, W = 0, H = 0;

let scaleX = 1, scaleY = 1, cvLeft = 0, cvTop = 0;
let zoom = 1, panX = 0, panY = 0;
let selected = null, hovered = null, matchSet = null;



function metrics() {
  const r = cv.getBoundingClientRect();
  W = Math.max(1, r.width); H = Math.max(1, r.height);
  cvLeft = r.left; cvTop = r.top;
  scaleX = cv.width / W; scaleY = cv.height / H;
  return r;
}

function resize() {
  dpr = window.devicePixelRatio || 1;
  metrics();
  cv.width = Math.max(1, Math.round(W * dpr));
  cv.height = Math.max(1, Math.round(H * dpr));
  metrics();
  if (!panX && !panY) { panX = (W + 232) / 2; panY = H / 2; }
}
addEventListener("resize", () => { resize(); kick(); });


if (window.ResizeObserver) new ResizeObserver(() => { resize(); kick(); }).observe(cv);


(function watchDpr() {
  const mq = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
  const on = () => { resize(); kick(); watchDpr(); };
  if (mq.addEventListener) mq.addEventListener("change", on, { once: true });
  else if (mq.addListener) mq.addListener(on);
})();


const toWorld = (px, py) => {
  metrics();
  return { x: (px - cvLeft - panX) / zoom, y: (py - cvTop - panY) / zoom };
};


const ui = {
  kinds: { person: true, dept: true, project: true, role: true },



  edges: { dept: true, manages: true, works_on: false, role: false },


  cluster: new URLSearchParams(location.search).get("cluster") || "location",
  loc: "", onlyrep: false, hideiso: false, hidegone: false,
};

function applyFilter() {
  for (const n of nodes) {
    let ok = ui.kinds[n.kind];
    if (ok && ui.loc && n.kind === "person" && n.location !== ui.loc) ok = false;
    if (ok && ui.loc && n.kind === "dept" && n.location && n.location !== ui.loc) ok = false;
    if (ok && ui.onlyrep && n.kind === "person" && !n.reports) ok = false;
    if (ok && ui.hidegone && n.gone) ok = false;
    n.show = ok;
  }
  if (ui.hideiso) {
    const live = new Set();
    for (const l of links) if (l.s.show && l.t.show) { live.add(l.s.id); live.add(l.t.id); }
    for (const n of nodes) if (n.show && !live.has(n.id)) n.show = false;
  }
  const vn = nodes.filter(n => n.show).length;
  const vl = links.filter(l => l.s.show && l.t.show && ui.edges[l.rel]).length;
  document.getElementById("stat").textContent = `${vn} 个节点 · ${vl} 条连线`;
  rebuildAnchors();
  kick();
}


function draw() {
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;


  metrics();
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.setTransform(zoom * scaleX, 0, 0, zoom * scaleY,
                   panX * scaleX, panY * scaleY);

  let near = null;
  if (selected) {
    near = new Set([selected.id]);
    for (const e of adj.get(selected.id)) near.add(e.node.id);
  }


  const focus = near || matchSet;

  drawGeoBg(dark);



  if (ui.cluster !== "none") {
    const named = new Set(nodes.filter(n => n.show && n.kind !== "person").map(n => n.label));


    const rad = new Map();
    for (const n of nodes) {
      if (!n.show || !n.__grp || named.has(n.__grp)) continue;
      const a = anchors.get(n.__grp); if (!a) continue;
      const d = Math.hypot(n.x - a.x, n.y - a.y);
      if (d > (rad.get(n.__grp) || 0)) rad.set(n.__grp, d);
    }
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = `600 ${Math.max(14, 22 / zoom)}px system-ui, sans-serif`;
    ctx.fillStyle = dark ? "rgba(255,255,255,.42)" : "rgba(20,30,45,.34)";
    for (const [g, a] of anchors) {
      if (named.has(g)) continue;
      const r = rad.get(g) || 0;
      let wy = a.y - r - 14 / zoom;


      if (wy * zoom + panY < 34) { wy = a.y + r + 20 / zoom; ctx.textBaseline = "top"; }
      else ctx.textBaseline = "bottom";
      ctx.fillText(g, a.x, wy);
    }
    ctx.restore();
  }

  ctx.lineWidth = 1 / zoom;
  for (const l of links) {
    if (!l.s.show || !l.t.show) continue;


    const ownedBySel = selected && (l.s === selected || l.t === selected);
    if (!ui.edges[l.rel] && !ownedBySel) continue;
    const on = !focus || (focus.has(l.s.id) && focus.has(l.t.id));
    if (near && !on) continue;
    ctx.strokeStyle = on
      ? (l.rel === "manages" ? (dark ? "#7a8ec4" : "#5b6ec4")
        : l.rel === "works_on" ? (dark ? "#8a6a3f" : "#d9ae76")
        : l.rel === "role" ? (dark ? "#3f7a5f" : "#9ecfb5")
        : (dark ? "#3d3d46" : "#dcdad6"))
      : (dark ? "#26262c" : "#eeece8");
    ctx.lineWidth = (on && l.rel === "manages" ? 1.6 : 1) / zoom;
    ctx.beginPath();
    ctx.moveTo(l.s.x, l.s.y);
    ctx.lineTo(l.t.x, l.t.y);
    ctx.stroke();
  }

  for (const n of nodes) {
    if (!n.show) continue;
    const on = !focus || focus.has(n.id);
    ctx.globalAlpha = on ? 1 : 0.16;
    ctx.beginPath();
    if (n.kind === "project") {
      const s = n.r * 0.92;
      ctx.rect(n.x - s, n.y - s, s * 2, s * 2);
    } else if (n.kind === "dept") {
      ctx.moveTo(n.x, n.y - n.r); ctx.lineTo(n.x + n.r, n.y);
      ctx.lineTo(n.x, n.y + n.r); ctx.lineTo(n.x - n.r, n.y);
      ctx.closePath();
    } else if (n.kind === "role") {
      ctx.moveTo(n.x, n.y - n.r);
      ctx.lineTo(n.x + n.r * 0.92, n.y + n.r * 0.72);
      ctx.lineTo(n.x - n.r * 0.92, n.y + n.r * 0.72);
      ctx.closePath();
    } else {
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    }
    if (n.gone) {


      ctx.globalAlpha *= 0.30;
      ctx.fillStyle = n.color;
      ctx.fill();
      ctx.globalAlpha /= 0.30;
      ctx.setLineDash([2.5 / zoom, 2 / zoom]);
      ctx.lineWidth = 1.2 / zoom;
      ctx.strokeStyle = n.color;
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = n.color;
      ctx.fill();
    }
    if (n === selected || n === hovered) {
      ctx.lineWidth = 2.5 / zoom;
      ctx.strokeStyle = dark ? "#fff" : "#1f1e1c";
      ctx.stroke();
    } else if (n.fixed) {
      ctx.lineWidth = 1.5 / zoom;
      ctx.strokeStyle = dark ? "#9a96a0" : "#6b6862";
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (n.kind === "project" && n.reqCount) {
      const bx = n.x + n.r * 0.92, by = n.y - n.r * 0.92, br = Math.max(6, n.r * 0.42) / 1;
      ctx.beginPath();
      ctx.arc(bx, by, br / zoom, 0, Math.PI * 2);
      ctx.fillStyle = dark ? "#1f1e1c" : "#fff";
      ctx.fill();
      ctx.lineWidth = 1 / zoom;
      ctx.strokeStyle = n.color;
      ctx.stroke();
      ctx.fillStyle = n.color;
      ctx.font = `700 ${Math.max(9, br * 1.15) / zoom}px -apple-system, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(n.reqCount > 99 ? "99+" : String(n.reqCount), bx, by + 0.5 / zoom);
      ctx.textBaseline = "top";
    }
  }


  ctx.textAlign = "center"; ctx.textBaseline = "top";
  const boxes = [];
  const rank = n => (n === selected ? 0 : n === hovered ? 1
    : (matchSet && matchSet.has(n.id)) ? 2
    : n.kind === "project" ? 3 : n.kind === "dept" ? 4
    : 5 - Math.min(0.9, (n.reports || 0) / 12));
  const queue = nodes.filter(n => n.show && (!focus || focus.has(n.id) ||
    n === selected || n === hovered)).sort((a, b) => rank(a) - rank(b));

  for (const n of queue) {
    const must = n === selected || n === hovered || (matchSet && matchSet.has(n.id));
    const fs = (n.kind === "person" ? 11 : 12) / zoom;
    ctx.font = `${n.kind === "person" ? 400 : 600} ${fs}px -apple-system, "PingFang SC", sans-serif`;
    const w = ctx.measureText(n.label).width, h = fs * 1.15;
    const x = n.x - w / 2, y = n.y + n.r + 2.5 / zoom;
    const pad = 2 / zoom;

    if (!must) {
      let clash = false;
      for (const b of boxes) {
        if (x < b.x2 + pad && x + w > b.x - pad && y < b.y2 + pad && y + h > b.y - pad) {
          clash = true; break;
        }
      }
      if (clash) continue;
    }
    boxes.push({ x, y, x2: x + w, y2: y + h });
    const on = !focus || focus.has(n.id);
    ctx.lineWidth = 3.5 / zoom;
    ctx.strokeStyle = dark ? "rgba(22,22,26,.9)" : "rgba(251,251,250,.92)";
    ctx.strokeText(n.label, n.x, y);
    ctx.fillStyle = dark ? "#e8e6e3" : "#1f1e1c";
    ctx.globalAlpha = on ? 1 : 0.35;
    ctx.fillText(n.label, n.x, y);
    ctx.globalAlpha = 1;
  }
}


function fitView(pad = 46) {
  const vis = nodes.filter(n => n.show);
  if (!vis.length) return;
  const q = (arr, p) => arr[Math.max(0, Math.min(arr.length - 1, Math.floor((arr.length - 1) * p)))];
  const xs = vis.map(n => n.x).sort((a, b) => a - b);
  const ys = vis.map(n => n.y).sort((a, b) => a - b);



  const m = vis.length > 100 ? 0.005 : 0;
  const pr = Math.max(...vis.map(n => n.r));
  let x1 = q(xs, m) - pr, x2 = q(xs, 1 - m) + pr;
  let y1 = q(ys, m) - pr, y2 = q(ys, 1 - m) + pr;
  const availW = W - SIDE_W - infoW() - pad * 2, availH = H - pad * 2;
  zoom = Math.min(6, Math.max(0.15, Math.min(availW / (x2 - x1 || 1), availH / (y2 - y1 || 1))));
  panX = 232 + pad + (availW - (x2 - x1) * zoom) / 2 - x1 * zoom;
  panY = pad + (availH - (y2 - y1) * zoom) / 2 - y1 * zoom;
}

let raf = null, idle = 0, fitted = false, frames = 0;


const MAX_FRAMES = 420;
function loop() {
  frames++;
  step(); draw();



  if (frames > 40 && frames % 60 === 0 && !fitted && !userMoved) { fitView(); }
  if (frames > MAX_FRAMES) {
    if (!fitted) { fitted = true; fitView(); draw(); }
    raf = null; return;
  }




  const moving = nodes.some(n => n.show && !n.fixed && Math.hypot(n.vx, n.vy) * alpha > 0.4);
  idle = moving ? 0 : idle + 1;
  if (!moving && !fitted) { fitted = true; fitView(); draw(); }
  raf = idle > 20 ? null : requestAnimationFrame(loop);
}
function kick(a) {
  if (a) alpha = Math.max(alpha, a);
  idle = 0;
  if (!raf) raf = requestAnimationFrame(loop);
}


function redraw() { if (!raf) draw(); }


function pick(sx, sy) {
  const w = toWorld(sx, sy);
  let best = null, bd = Infinity;
  for (const n of nodes) {
    if (!n.show) continue;
    const d = Math.hypot(n.x - w.x, n.y - w.y);
    const hit = Math.max(n.r, 7 / zoom);
    if (d < hit && d < bd) { best = n; bd = d; }
  }
  return best;
}


let drag = null, panning = null, down = null;


let userMoved = false;


const CLICK_SLOP = 4;
const isClick = e => down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < CLICK_SLOP;

cv.addEventListener("mousedown", e => {
  userMoved = true;
  const n = pick(e.clientX, e.clientY);
  down = { x: e.clientX, y: e.clientY };
  if (n) { drag = n; n.fixed = true; }
  else { panning = { x: e.clientX - panX, y: e.clientY - panY }; cv.classList.add("dragging"); }
});
addEventListener("mousemove", e => {
  if (drag) {
    if (isClick(e)) return;
    const w = toWorld(e.clientX, e.clientY);
    drag.x = w.x; drag.y = w.y; drag.vx = drag.vy = 0;
    kick(0.5); return;
  }
  if (panning) { panX = e.clientX - panning.x; panY = e.clientY - panning.y; redraw(); return; }
  const n = pick(e.clientX, e.clientY);
  const tip = document.getElementById("tip");
  if (n !== hovered) { hovered = n; redraw(); }
  if (n) {
    const extra = n.kind === "person"
      ? (n.gone ? " · 🚪疑似已离职" : "")
        + (n.title ? ` · ${n.title}` : "") + (n.reports ? ` · ${n.reports} 篇日报` : " · 无日报")
      : ` · ${adj.get(n.id).length} 个关联`;
    tip.textContent = n.label + extra;
    tip.style.display = "block";
    tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + "px";
    tip.style.top = (e.clientY + 14) + "px";
  } else tip.style.display = "none";
});
addEventListener("mouseup", e => {
  if (isClick(e)) {
    if (drag) { drag.fixed = false; select(drag); }
    else if (panning) select(null);
  }
  drag = null; panning = null; down = null; cv.classList.remove("dragging");
});
cv.addEventListener("dblclick", e => {
  const n = pick(e.clientX, e.clientY);
  if (!n) return;
  n.fixed = false;
  panX = (W + 232) / 2 - n.x * zoom;
  panY = H / 2 - n.y * zoom;
  select(n); kick(0.6);
});
cv.addEventListener("wheel", e => {
  userMoved = true;
  e.preventDefault();
  const k = Math.exp(-e.deltaY * 0.0016);
  const nz = Math.min(6, Math.max(0.15, zoom * k));


  const cx = e.clientX - cvLeft, cy = e.clientY - cvTop;
  panX = cx - (cx - panX) * (nz / zoom);
  panY = cy - (cy - panY) * (nz / zoom);
  zoom = nz; redraw();
}, { passive: false });
addEventListener("keydown", e => { if (e.key === "Escape") { select(null); document.getElementById("q").value = ""; search(""); } });


const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));


const reqHref=sn=>"index.html#reqs/"+encodeURIComponent(sn);
function yxLink(){return ""}
function select(n) {
  selected = n;
  const box = document.getElementById("info"), body = document.getElementById("body");
  if (!n) { box.classList.remove("on"); redraw(); return; }
  const es = adj.get(n.id);
  const grp = { dept: [], project: [], role: [], person_in: [], person_out: [] };
  for (const e of es) {
    if (e.rel === "works_on") grp.project.push(e);
    else if (e.rel === "dept") grp.dept.push(e);
    else if (e.rel === "role") grp.role.push(e);
    else grp[e.dir === "out" ? "person_out" : "person_in"].push(e);
  }
  const link = e => `<a class="pick" data-id="${esc(e.node.id)}">${esc(e.node.label)}</a>`;
  let h = `<h2>${esc(n.label)}</h2><div class="sub">${esc(KIND_LABEL[n.kind])}`;
  if (n.kind === "person") {
    h += (n.title ? ` · ${esc(n.title)}` : "") + (n.location ? ` · ${esc(n.location)}` : "");
  }
  h += `</div>`;

  if (n.kind === "person") {




    h += `<div id="stwrap"></div>`;




    const rows = [
      ["地区", n.location], ["部门", n.dept2], ["岗位", n.role], ["职级", n.seniority],
      ["通讯录职位原文", n.title && n.title !== n.role && n.title !== n.seniority ? n.title : ""],
    ].filter(([, v]) => v);
    if (rows.length)
      h += `<section><label>归属</label>` + rows.map(([k, v]) =>
        `<div>${k}：<b>${esc(v)}</b></div>`).join("") + `</section>`;
    if (n.overridden && n.overridden.length)
      h += `<section><label>人工修正</label>字段 ${n.overridden.map(esc).join("、")} 来自本人说明，`
         + `写在 graph.py 的 <code>OVERRIDE</code> 里（通讯录里查不到）。</section>`;
    else if (n.guessed)
      h += `<section><label>注意</label>归属是从<b>日报自填部门</b>推的（通讯录里这个人挂在公司根节点、`
         + `没有部门）—— 不是通讯录事实。自填原文：${(n.declared || []).map(esc).join("、") || "无"}</section>`;
    if (n.aliases.length)
      h += `<section><label>日报里的其它署名</label>${n.aliases.map(a => `<span class="tag">${esc(a)}</span>`).join("")}</section>`;
    if (n.org)
      h += `<section><label>组织路径</label>${esc(n.org)}</section>`;
    if (n.gone)
      h += `<section><label>🚪 疑似已离职（推定，不是结论）</label>${esc(n.goneWhy || "")}
        <br><span style="color:var(--dim)">钉钉里<b>没有</b>"在职/离职"这个字段 —— 人离职是直接从通讯录消失，
        不留标记。所以这只能从"活动停了"往回推：<b>曾规律写日报（≥8 篇），且日报、提交、群发言
        三样都停了 >14 天</b>。长假、转岗、换了日报模板都会误判，别当结论用。
        <br>判据只减不加 —— 任何一条更近的痕迹都能把这个标撤掉，但没有哪条能把它加上。
        云效需求的变动<b>不算</b>反证：那是"单子被谁动过"，动的人可能不是他。</span></section>`;
    if (grp.project.length)
      h += `<section><label>负责业务（${grp.project.length}）</label><ul>${grp.project.map(e => `<li>${link(e)}</li>`).join("")}</ul></section>`;
    if (grp.person_out.length)
      h += `<section><label>汇报给</label>${grp.person_out.map(link).join("、")}</section>`;
    if (grp.person_in.length)
      h += `<section><label>下面有（团队成员）</label>${grp.person_in.map(link).join("、")}</section>`;
    if (grp.dept.length)
      h += `<section><label>归属节点</label>${grp.dept.map(link).join("、")}</section>`;
    if (grp.role.length)
      h += `<section><label>同岗位</label>${grp.role.map(link).join("、")}</section>`;
    if (!n.reports)
      h += `<section><label>日报</label>这段时间群里没抓到他/她的日报。</section>`;

    const key=n.id.slice(7);
    h+="<section><label>需求与日报</label>"+[...requirements.filter(r=>r.owner===key).map(r=>`<a target="_top" href="index.html#reqs/${encodeURIComponent(r.id)}">${esc(r.name)}</a>`),...journals.filter(j=>j.person===key).map(j=>`<a target="_top" href="index.html#reports/${encodeURIComponent(j.id)}">${esc(j.date)} 日报</a>`)].join(" · ")+"</section>";
    const owned=repos.filter(r=>r.owners.includes(key));
    h+="<section><label>代码仓库</label>"+owned.map(r=>`<a target="_top" href="index.html#repos/${encodeURIComponent(r.id)}">${esc(r.name)}</a> · ${esc(r.file)}`).join("<br>")+"</section>";
  } else {

    const reqs = n.reqs || [];
    const ppl = es.map(e => e.node)
      .sort((a, b) => (b.reports || 0) - (a.reports || 0));
    const hdr = n.kind === "project" ? "负责成员" : n.kind === "role" ? "这个岗位的人" : "成员";
    if (ppl.length) {
      h += `<section><label>${hdr}（${ppl.length}）</label><ul>`;
      h += ppl.map(p => `<li><a class="pick" data-id="${esc(p.id)}">${esc(p.label)}</a>`
        + `<span style="color:var(--dim)"> ${esc(p.title || p.location || "")}`
        + (p.reports ? ` · ${p.reports} 篇` : "") + `</span></li>`).join("");
      h += `</ul></section>`;
      if (n.kind === "project")
        h += `<div class="trunc">来自合成业务归属记录。</div>`;
    }
    if (reqs.length) {
      h += `<section><label>云效需求（${reqs.length}）</label><ul>`;
      h += reqs.map(r => `<li><a href="${reqHref(r.sn)}" target="_blank">${esc(r.sn)}</a> `
        + `${esc(r.subject)}${yxLink(r.url)}<span style="color:var(--dim)"> ${esc(r.status || "")}`
        + `${r.owner ? " · " + esc(r.owner) : ""}</span></li>`).join("");
      h += `</ul></section>`;
    }
  }
  if(n.kind==="person")h+='<section id="deep"></section>';
  body.innerHTML = h;
  if(n.kind==="person"){deep={name:n.label,tab:"yunxiao",page:1,yxView:"proj"};loadDeep()}
  box.classList.add("on");
  body.querySelectorAll("a.pick").forEach(a =>
    a.addEventListener("click", () => {
      const t = byId.get(a.dataset.id);
      if (t) { if (!t.show) { ui.kinds[t.kind] = true; syncKinds(); applyFilter(); } select(t); }
    }));
  redraw();
}

document.querySelector("#info .close").addEventListener("click", () => select(null));


let matchBest = null;   

function search(q) {
  q = q.trim().toLowerCase();
  if (!q) { matchSet = null; matchBest = null; redraw(); return; }
  matchSet = new Set();
  let best = null, bestScore = 99;
  
  const pys = SEARCH.batch(nodes.map(n => (n.show ? n.py : "") || ""), q);
  const pyas = SEARCH.batch(nodes.map(n => (n.show ? n.pya : "") || ""), q);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (!n.show) continue;
    const lab = (n.label || "").toLowerCase();
    const als = (n.aliases || []).map(a => String(a).toLowerCase());
    const rest = [n.title, n.team, n.location].join(" ").toLowerCase();
    
    const py = pys[i];                      
    let sc = 99;
    if (lab === q) sc = 0;
    else if (als.includes(q)) sc = 1;
    else if (py === 0) sc = 2;
    else if (lab.startsWith(q)) sc = 3;
    else if (lab.includes(q)) sc = 4;
    else if (py === 1) sc = 5;
    else if (als.some(a => a.includes(q))) sc = 6;
    else if (py >= 2) sc = 7;
    else if (pyas[i] >= 0) sc = 8;          
    else if (rest.includes(q)) sc = 9;
    if (sc === 99) continue;
    matchSet.add(n.id);
    
    if (sc < bestScore) { bestScore = sc; best = n; }
  }
  if (!matchSet.size) { matchSet = null; matchBest = null; }
  else matchBest = best;
  redraw();
}
const qEl = document.getElementById("q");
const SN_RE = /^[A-Za-z][A-Za-z0-9]{0,15}-\d{1,8}$/;
qEl.addEventListener("input", () => search(qEl.value));
qEl.addEventListener("keydown", e => {
  
  if (e.key === "Enter" && SN_RE.test(qEl.value.trim())) {
    window.open(reqHref(qEl.value.trim().toUpperCase()), "_blank");
    return;
  }
  if (e.key !== "Enter" || !matchSet) return;
  
  const first = matchBest || nodes.find(n => matchSet.has(n.id));
  if (first) { panX = (W + 232) / 2 - first.x * zoom; panY = H / 2 - first.y * zoom; select(first); redraw(); }
});


function syncKinds() {
  document.querySelectorAll("#kinds input").forEach(i => { i.checked = ui.kinds[i.dataset.kind]; });
}
(function initUI() {
  const cnt = {};
  for (const n of nodes) cnt[n.kind] = (cnt[n.kind] || 0) + 1;
  document.getElementById("kinds").innerHTML = ["person", "dept", "role", "project"].map(k =>
    `<label class="chk"><input type="checkbox" data-kind="${k}"${ui.kinds[k] ? " checked" : ""}>
     <span class="dot" style="background:${k === "person" ? "#4a7fb5" : KIND_COLOR[k]}"></span>
     <span>${KIND_LABEL[k]}</span><span class="cnt">${cnt[k] || 0}</span></label>`).join("");
  document.querySelectorAll("#kinds input").forEach(i =>
    i.addEventListener("change", () => { ui.kinds[i.dataset.kind] = i.checked; applyFilter(); }));

  const locs = [...new Set(nodes.filter(n => n.kind === "person").map(n => n.location))].filter(Boolean).sort();
  document.getElementById("loc").innerHTML =
    `<option value="">全部（${locs.length} 个）</option>` +
    locs.map(l => `<option value="${esc(l)}">${esc(l)}</option>`).join("");
  document.getElementById("loc").addEventListener("change", e => { ui.loc = e.target.value; applyFilter(); });

  const cnt2 = {};
  for (const l of links) cnt2[l.rel] = (cnt2[l.rel] || 0) + 1;
  for (const [id, rel] of [["e_dept", "dept"], ["e_manages", "manages"],
                           ["e_works", "works_on"], ["e_role", "role"]]) {
    document.getElementById("c_" + id.slice(2)).textContent = cnt2[rel] || 0;
    document.getElementById(id).addEventListener("change", e => {
      ui.edges[rel] = e.target.checked; fitted = false; frames = 0; applyFilter(); kick(0.8);
    });
  }


  document.getElementById("cluster").value = ui.cluster;
  document.getElementById("cluster").addEventListener("change", e => {
    ui.cluster = e.target.value;

    const need = { dept: "dept", role: "role", project: "works_on" }[ui.cluster];
    if (need && !ui.edges[need]) {
      ui.edges[need] = true;
      document.getElementById({ dept: "e_dept", role: "e_role", works_on: "e_works" }[need]).checked = true;
    }
    seed(); fitted = false; frames = 0; applyFilter(); kick(1);
  });

  document.getElementById("onlyrep").addEventListener("change", e => { ui.onlyrep = e.target.checked; applyFilter(); });
  document.getElementById("hidegone").addEventListener("change", e => { ui.hidegone = e.target.checked; applyFilter(); });
  document.getElementById("hideiso").addEventListener("change", e => { ui.hideiso = e.target.checked; applyFilter(); });
  document.getElementById("relayout").addEventListener("click", () => {
    seed(); fitted = false; frames = 0; applyFilter(); kick(1);
  });
  document.getElementById("reset").addEventListener("click", () => {
    userMoved = false; fitView(); redraw();
  });

  const m = DATA.meta;
  document.getElementById("meta").textContent =
    `通讯录快照 ${m.snapshot} · 日报 ${m.report_range}（${m.report_count} 篇 / ${m.people_with_reports} 人）`;
})();

resize();
applyFilter();
kick(1);


const requested=new URLSearchParams(location.search).get("id");
if(requested){const n=byId.get(requested);if(n)select(n)}
