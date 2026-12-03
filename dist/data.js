/* All records and code examples are synthetic. */
const teams = [
  {id:"product", name:"产品与体验", note:"公共门户、活动报名、空间预约", lead:"lin"},
  {id:"platform", name:"平台工程", note:"账号权限、消息投递、部署", lead:"zhou"},
  {id:"insight", name:"数据与验证", note:"活动统计、反馈、发布回归", lead:"ye"},
];
const people = [
  {id:"lin", name:"林屿", team:"product", role:"产品与体验负责人", focus:"报名流程与交付验收"},
  {id:"su", name:"苏棠", team:"product", role:"前端工程师", focus:"门户和预约表单"},
  {id:"lu", name:"陆希", team:"product", role:"后端工程师", focus:"活动名额和预约冲突处理"},
  {id:"zhou", name:"周岑", team:"platform", role:"平台工程负责人", focus:"成员权限与服务部署"},
  {id:"he", name:"何澄", team:"platform", role:"平台工程师", focus:"通知队列与投递回查"},
  {id:"ye", name:"叶禾", team:"insight", role:"数据与验证负责人", focus:"活动统计口径"},
  {id:"xian", name:"冼宁", team:"insight", role:"测试工程师", focus:"跨业务回归和验收"},
];
const business = [
  {id:"portal", name:"公共活动门户", family:"用户入口", team:"product", owners:["lin","su"],
    summary:"浏览活动、查看可用空间，从同一个入口发起报名或预约。", stage:"production",
    modules:["活动列表与详情","预约入口","访问权限提示"]},
  {id:"events", name:"活动报名", family:"业务系统", team:"product", owners:["lu","lin"],
    summary:"管理活动名额、报名资格、取消和候补补位。", stage:"production",
    modules:["报名资格","名额与候补","取消与补位"]},
  {id:"spaces", name:"空间预约", family:"业务系统", team:"product", owners:["lu","su"],
    summary:"展示可用时段并处理并发预约和释放。", stage:"production",
    modules:["时段目录","冲突检查","预约释放"]},
  {id:"identity", name:"成员与权限", family:"共用能力", team:"platform", owners:["zhou"],
    summary:"提供成员身份、角色和资源访问判断。", stage:"production",
    modules:["会话与成员","角色授权","资源访问判断"]},
  {id:"notify", name:"消息投递", family:"共用能力", team:"platform", owners:["he"],
    summary:"用队列发站内通知并收集投递结果。", stage:"production",
    modules:["模板组装","队列与重试","回执回查"]},
  {id:"insights", name:"活动洞察", family:"数据应用", team:"insight", owners:["ye","xian"],
    summary:"在测试环境汇总报名漏斗和预约利用率。", stage:"test",
    modules:["事件汇总","漏斗统计","利用率看板"]},
];
const dependencies = [
  {from:"portal", to:"events", stage:"production", label:"提交或取消报名", evidence:"public-portal 的报名入口调用 event-service，返回名额与候补状态。"},
  {from:"portal", to:"spaces", stage:"production", label:"查看空闲时段和预约", evidence:"public-portal 读取空间目录，并向 space-booking 提交时段。"},
  {from:"portal", to:"identity", stage:"production", label:"读取成员会话", evidence:"门户在填写报名和预约前读取 identity-service 的成员会话。"},
  {from:"events", to:"identity", stage:"production", label:"检查报名资格", evidence:"event-service 根据成员权限检查活动资格，随后才分配名额。"},
  {from:"events", to:"notify", stage:"production", label:"提交报名结果通知", evidence:"事务提交后将报名、候补补位或取消结果写入通知队列。"},
  {from:"spaces", to:"notify", stage:"production", label:"提交预约回执", evidence:"预约确认后，space-booking 生成通知事件并保留预约 ID。"},
  {from:"insights", to:"events", stage:"test", label:"读取报名漏斗事件", evidence:"测试环境读取报名成功、候补和取消事件；用于演示统计。"},
  {from:"insights", to:"spaces", stage:"test", label:"读取预约利用率事件", evidence:"测试报表读取空间时段使用样本，正式环境状态未提供。"},
];
const repos = [
  {id:"public-portal", name:"public-portal", business:"portal", lang:"TypeScript", owners:["su","lin"], branch:"main", file:"src/entrypoints.ts",
    code:'export const entrypoints = [\n  { path: "/events", service: "event-service" },\n  { path: "/spaces", service: "space-booking" },\n];'},
  {id:"event-service", name:"event-service", business:"events", lang:"TypeScript", owners:["lu"], branch:"main", file:"src/enrolment.ts",
    code:'export function enrolmentStatus(confirmed: number, capacity: number) {\n  return confirmed < capacity ? "confirmed" : "waitlisted";\n}\n\nexport function register(eligible: boolean, confirmed: number, capacity: number) {\n  if (!eligible) return "ineligible";\n  return enrolmentStatus(confirmed, capacity);\n}'},
  {id:"space-booking", name:"space-booking", business:"spaces", lang:"TypeScript", owners:["lu","su"], branch:"main", file:"src/overlap.ts",
    code:'export function overlaps(a, b) {\n  return a.start < b.end && b.start < a.end;\n}'},
  {id:"identity-service", name:"identity-service", business:"identity", lang:"TypeScript", owners:["zhou"], branch:"main", file:"src/permissions.ts",
    code:'export function mayBook(member) {\n  return member.active && member.roles.includes("space-booker");\n}'},
  {id:"dispatch-worker", name:"dispatch-worker", business:"notify", lang:"Python", owners:["he"], branch:"main", file:"worker/retry.py",
    code:'def retry_delay(attempt):\n    """Return a synthetic retry interval, in seconds."""\n    return min(2 ** attempt, 60)'},
  {id:"insight-view", name:"insight-view", business:"insights", lang:"SQL", owners:["ye","xian"], branch:"test", file:"queries/enrolment.sql",
    code:"select status, count(*) as registrations\nfrom synthetic_enrolment_events\ngroup by status;"},
];
const activities = [
  {id:"A-07", date:"2027-02-09", person:"ye", business:"insights", repo:"insight-view", type:"测试", text:"核对合成报名漏斗，把候补与确认分开统计。"},
  {id:"A-06", date:"2027-02-08", person:"xian", business:"spaces", repo:"space-booking", type:"验收", text:"用重叠时段验证预约冲突规则。"},
  {id:"A-05", date:"2027-02-07", person:"he", business:"notify", repo:"dispatch-worker", type:"发布", text:"更新通知队列的重试间隔与回查记录。"},
  {id:"A-04", date:"2027-02-06", person:"su", business:"portal", repo:"public-portal", type:"提交", text:"把空间可用时段入口接入门户。"},
  {id:"A-03", date:"2027-02-05", person:"lu", business:"events", repo:"event-service", type:"提交", text:"实现名额用尽后转入候补的分支。"},
  {id:"A-02", date:"2027-02-04", person:"zhou", business:"identity", repo:"identity-service", type:"提交", text:"增加空间预约的成员权限判断。"},
];

// Independent synthetic records. A trace is a dated observation, not a measure of attendance.
const requirements = [
  {id:"Q-101",name:"活动名额满后进入候补",business:"events",owner:"lu",state:"已验收",activity:"A-03",criteria:"名额已满时，新报名返回候补状态。"},
  {id:"Q-102",name:"预约前检查时段冲突",business:"spaces",owner:"su",state:"验证中",activity:"A-06",criteria:"两个时段重叠时提示冲突，并保留原预约。"},
  {id:"Q-103",name:"漏斗单列候补报名",business:"insights",owner:"ye",state:"测试中",activity:"A-07",criteria:"报表分别列出候补和确认数量。"}
];
const journals = [
  {id:"J-1",date:"2027-02-09",person:"ye",text:"按确认、候补两类重算报名漏斗，测试样本已核对。下一步检查取消后重复计数。",req:"Q-103"},
  {id:"J-2",date:"2027-02-08",person:"xian",text:"已复测相邻时段和重叠时段。相邻时段可预约，重叠请求触发冲突提示。",req:"Q-102"},
  {id:"J-3",date:"2027-02-05",person:"lu",text:"实现名额耗尽后的候补分支，已提交验收。",req:"Q-101"}
];
const rosterEvents = [
  {date:"2027-02-01",team:"platform",person:"he",type:"转入",note:"开始维护消息投递与回执。"},
  {date:"2027-02-03",team:"insight",person:"xian",type:"加入",note:"加入跨业务验证工作。"}
];

// Reproducible scale fixture. Each team maintains one additional component.
const teamNames=["空间运营","内容编辑","志愿服务","公共设施","活动交付","会员服务","开放接口","服务质量","设计系统"];
teamNames.forEach((name,i)=>teams.push({id:"unit-"+i,name,note:name+"服务与交付",lead:""}));
const surnames=[..."沈陈许江余梁顾周唐温韩夏陆程苏林杨钟"];
const given=[..."青帆宁岚桐舟禾初澄溪远"];
for(let i=people.length;i<200;i++){
  const team=teams[(i-7)%teams.length];
  const name=surnames[Math.floor((i-7)/given.length)]+given[(i-7)%given.length];
  const p={id:"m"+i,name,team:team.id,role:["开发工程师","验证工程师","应用工程师"][Math.floor(i/teams.length)%3],focus:team.name+"交付与验证"};
  if(!team.lead) team.lead=p.id;
  people.push(p);
}
teams.forEach((t,i)=>{
  const id="delivery-"+i;
  const owners=people.filter(p=>p.team===t.id && p.id.startsWith("m")).map(p=>p.id);
  const name=t.name+"交付台";
  business.push({id,name,team:t.id,family:"团队服务",owners,stage:"test",summary:"汇总团队交付记录并校验发布条件。",modules:["记录录入","条件校验","变更归档"]});
  repos.push({id:"delivery-kit-"+i,name:"delivery-kit-"+i,business:id,lang:"TypeScript",owners,branch:"test",file:"src/ready.ts",code:"export function ready(checks: boolean[]) {\n  return checks.length > 0 && checks.every(Boolean);\n}"});
});
const rosterBaseline={date:"2026-09-30",count:178};
const formerPeople=[];
for(let i=0;i<29;i++){
  const p=people[171+i];
  const date=new Date(Date.UTC(2026,9,3+i*4)).toISOString().slice(0,10);
  rosterEvents.push({date,team:p.team,person:p.id,type:"加入",note:"登记进入团队名册。"});
}
for(let i=0;i<8;i++){
  const p={id:"former-"+i,name:["田榆","方岑","何晴","乔竹","梅白","朱遥","蒋闻","罗琪"][i]};
  formerPeople.push(p);
  rosterEvents.push({date:new Date(Date.UTC(2026,9,14+i*15)).toISOString().slice(0,10),team:teams[i].id,person:p.id,type:"离开",note:"从在册名册移出。"});
}
