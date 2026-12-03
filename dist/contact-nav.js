(function () {
  if (document.getElementById("topnav")) return;
  var NAV_H = 38;
  
  var items=[['org', '组织图'], ['reqs', '需求'], ['people', '人员状态'], ['attend', '在岗痕迹'], ['reports', '日报浏览'], ['repos', '代码协作'], ['business', '工作布局'], ['engineering', '工程案例'], ['changes', '人员变动'], ['overview', '组织总览'], ['activity', '协作记录']];
  var css = document.createElement("style");
  css.textContent =
    "#topnav{position:fixed;top:0;left:0;right:0;height:" + NAV_H + "px;z-index:50;" +
    "display:flex;align-items:center;gap:2px;padding:0 12px;overflow-x:auto;" +
    "background:var(--panel,#fff);border-bottom:1px solid var(--line,#e6e3dd);" +
    "font:13px/1 -apple-system,'PingFang SC','Helvetica Neue',sans-serif}" +
    "#topnav b{font-weight:600;margin-right:12px;white-space:nowrap;" +
    "color:var(--ink,var(--text,#23211e))}" +
    "#topnav a{padding:6px 10px;border-radius:6px;text-decoration:none;white-space:nowrap;" +
    "color:var(--dim,#7d7871)}" +
    "#topnav a:hover{background:var(--chip,#f0ece5);color:var(--ink,var(--text,#23211e))}" +
    "#topnav a.on{background:var(--chip,#f0ece5);color:var(--accent,#8a5a2b);font-weight:600}" +
    "body.has-topnav{padding-top:" + NAV_H + "px}";
  document.head.appendChild(css);
  var nav = document.createElement("nav");
  nav.id = "topnav";
  nav.setAttribute("aria-label","工作台导航");
  var h="<b>青屿协作社</b>";
  for(const [page,label] of items)h+='<a href="#'+page+'" data-page="'+page+'">'+label+'</a>';
  h+='<small style="margin-left:auto;white-space:nowrap">本地 · 合成数据</small>';
  nav.innerHTML = h;
  function mount() {
    document.body.insertBefore(nav, document.body.firstChild);
    if (!document.body.hasAttribute("data-nav-absolute"))
      document.body.classList.add("has-topnav");
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
  window.TOPNAV_H = NAV_H;
})();
