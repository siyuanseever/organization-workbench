// Standalone, deterministic exercises. Each invocation starts with fresh synthetic state.
const engineeringCases = [
  {
    group:"推荐", title:"同一内容有多个入口，怎样只留一条？",
    problem:"多路召回各自合理，合在一屏时，同一篇内容可能以两个编号、两个带来源参数的链接出现。只按编号去重会漏掉转载。",
    design:"原实现为条目生成多种可比对的键，并按顺序保留首条。合成实验只使用规范化链接和编号；标题相同可能是不同作品，不能单凭标题误删。",
    samples:[
      ["转载与同名作品", [["陶艺入门","a","/kiln?from=letter"],["陶艺入门","b","/kiln?from=home"],["陶艺入门","c","/glaze"]], ["a","c"]],
      ["编号重复但链接更新", [["花窗","a","/glass"],["修订版","a","/glass-new"]], ["a"]]
    ],
    run(rows,log){
      const seen=new Set(), result=[];
      for(const [,id,url] of rows){
        const keys=["id/"+id,"url/"+url.split("?")[0]];
        const duplicate=keys.find(key=>seen.has(key));
        log(duplicate?"跳过 "+id+"，命中 "+duplicate:"保留 "+id);
        if(duplicate)continue;
        keys.forEach(key=>seen.add(key)); result.push(id);
      }
      return result;
    }
  },{
    group:"推荐",title:"候选不足时，补位会不会挤走首选？",
    problem:"小众频道候选很少。直接拼入热门内容会让已有候选掉位，也可能用相同内容补足名义上的条数。",
    design:"保留已有位置，回填只领取空位，并与已有编号去重。补位来源单独标记，才能判断一屏究竟靠个性化还是兜底撑起来。",
    samples:[["缺两个位置",{primary:["木雕"],reserve:["木雕","编篮","拓印"],size:3},["首选·木雕","补位·编篮","补位·拓印"]],["备选也重复",{primary:["木雕"],reserve:["木雕"],size:2},["首选·木雕"]]],
    run({primary,reserve,size},log){
      const selected=new Set(primary),result=primary.map(x=>"首选·"+x);
      for(const x of reserve){
        if(result.length>=size)break;
        if(selected.has(x)){log("候补重复："+x);continue;}
        selected.add(x);result.push("补位·"+x);log("填入空位："+x);
      }
      log("剩余空位 "+(size-result.length));return result;
    }
  },{
    group:"推送",title:"怎样预演一次真实批次，又不发出消息？",
    problem:"如果预演绕过暂停开关，却用正式选稿接口取数，「运营已暂停」很容易被误报成「今天没有内容」。",
    design:"预演和正式发送共用前置校验与内容组装，只在投递之前分流。实验分别记录组装数量和实际投递次数，验证两种结果。",
    samples:[["暂停时预演",{paused:true,preview:true,items:["讲座"]},{state:"暂停",built:0,sent:0}],["正常预演",{paused:false,preview:true,items:["讲座","工坊"]},{state:"预演完成",built:2,sent:0}],["正式发布",{paused:false,preview:false,items:["讲座"]},{state:"已提交",built:1,sent:1}]],
    run({paused,preview,items},log){
      if(paused){log("暂停开关挡在取稿之前");return {state:"暂停",built:0,sent:0};}
      const batch=items.filter(Boolean);log("组装："+batch.join("、"));
      const outbox=[];if(!preview && batch.length)outbox.push(batch);
      log("投递箱收到 "+outbox.length+" 个批次");return {state:preview?"预演完成":"已提交",built:batch.length,sent:outbox.length};
    }
  },{
    group:"推送",title:"回执丢了，再投一次会重复吗？",
    problem:"投递服务已接受批次，本地却因超时没收到确认。此时把超时直接判为失败并生成新批次，用户可能收到两份。",
    design:"原实现把批次标识、服务端重复标记、待确认记录和后续轮询分开。实验模拟支持幂等键的接收方，用原键补查并区分受理与送达。供应方若不支持幂等，就要另设对账路径。",
    samples:[["首次回执丢失",["投递丢回执","重投","查送达"],{deliveries:1,state:"已送达"}],["只有受理回执",["投递","重投"],{deliveries:1,state:"已受理"}]],
    run(events,log){
      const inbox=new Set();let state="未提交";const key="读书会/周四";
      for(const event of events){
        if(event==="查送达"){if(inbox.has(key))state="已送达";}
        else{const existed=inbox.has(key);inbox.add(key);state=event==="投递丢回执"?"待确认":"已受理";log(existed?"接收方识别出旧批次":"接收方创建批次");}
        log(event+" → "+state);
      }
      return {deliveries:inbox.size,state};
    }
  },{
    group:"记忆",title:"高相关的旧记忆，为什么不能进候选池？",
    problem:"临时意向可能已经过期，推测出的偏好也可能不适合当前用途。相似度很高仍不足以证明可以引用。",
    design:"原实现先检查证据类型和生命周期，再让可用记录参与召回。实验固定日期，先筛依据和有效期，再按相关度排序；这样能看到高分记录被挡在哪一步。",
    samples:[["临时记录过期",{day:8,allow:["本人确认"],rows:[["访展",1,7,"本人确认"],["油画",0.7,30,"本人确认"],["拼贴",0.9,30,"推测"]]},["油画"]],["允许探索性建议",{day:6,allow:["本人确认","推测"],rows:[["访展",1,7,"本人确认"],["拼贴",0.9,30,"推测"]]},["访展","拼贴"]]],
    run({day,allow,rows},log){
      return rows.filter(([name,,until,basis])=>{
        const why=!allow.includes(basis)?"依据不适用":day>until?"已过期":"可召回";log(name+"："+why);return why==="可召回";
      }).sort((a,b)=>b[1]-a[1]).map(r=>r[0]);
    }
  },{
    group:"记忆",title:"整理器判断错了，怎样撤回它的影响？",
    problem:"用户先说周末想学陶艺，后来把时间改到下月。如果整理任务直接删除原始记录，误判和纠正都很难追查。",
    design:"把整理建议与读取视图分开。原实现可在读取时隐藏或调低特定记忆的权重。实验对同一组记录切换观察和启用模式，并检查原始证据仍可读取。",
    samples:[["只观察",{apply:false,rows:["周末陶艺","下月陶艺"],hide:["周末陶艺"]},{visible:["周末陶艺","下月陶艺"],sourceCount:2}],["启用整理",{apply:true,rows:["周末陶艺","下月陶艺"],hide:["周末陶艺"]},{visible:["下月陶艺"],sourceCount:2}]],
    run({apply,rows,hide},log){
      const view=rows.filter(x=>!apply||!hide.includes(x));log("整理建议隐藏："+hide.join("、"));log("当前视图："+view.join("、"));return {visible:view,sourceCount:rows.length};
    }
  },{
    group:"工具调用",title:"上一步有结果，下一步真的用到了吗？",
    problem:"工具返回了可预约场次，下一步生成的请求却可能漏掉场次信息。只看两个调用都成功，会把断掉的依赖当成完成。",
    design:"原实现单独记录依赖是否进入实际发送的提示，并区分没有依赖、依赖丢失和依赖存在。实验用虚构场次编号检查实际请求；这能定位传递故障，仍需另验预约结果。",
    samples:[["依赖已传入",{prior:"场次Q9",request:"预留 场次Q9"},"已传入"],["漏传",{prior:"场次Q9",request:"预留一个位置"},"缺失"],["首步独立查询",{prior:null,request:"查空位"},"不适用"]],
    run({prior,request},log){
      log("检查实际请求："+request);return prior===null?"不适用":request.includes(prior)?"已传入":"缺失";
    }
  },{
    group:"工具调用",title:"规划器说可以结束，用户交代的动作还在吗？",
    problem:"助手查到活动时间后就总结了，但用户还要求创建提醒。一次成功查询不能代表整项委托已经完成。",
    design:"原实现从工具能力找出尚未执行的办事步骤，在重规划时保留。实验把查询和产生副作用的动作分开，展示哪些交给下一步处理；保留动作不会自动取得执行权限。",
    samples:[["查询完成但待建提醒",{draft:[["找活动","查询"],["建提醒","变更"]],done:["找活动"]},["建提醒"]],["动作也已完成",{draft:[["建提醒","变更"]],done:["建提醒"]},[]]],
    run({draft,done},log){
      return draft.filter(([task,kind])=>{const keep=kind==="变更"&&!done.includes(task);log(task+"："+(keep?"保留待办":"无需重复"));return keep;}).map(x=>x[0]);
    }
  }
];

function engineeringView(){
  return heading("工程案例","从一次具体故障出发，展开看设计取舍，再运行合成样例。")+
    '<section class="box"><button type="button" id="run-engineering">运行全部样例</button> <output id="engineering-status" aria-live="polite"></output></section>'+
    ["推荐","推送","记忆","工具调用"].map(group=>'<section class="box stack"><h2>'+group+'</h2>'+
    engineeringCases.map((c,i)=>c.group===group?`<details class="engineering-case"><summary>${escapeHtml(c.title)}</summary>
    <h3>当时解决的问题</h3><p>${escapeHtml(c.problem)}</p><h3>设计取舍</h3><p>${escapeHtml(c.design)}</p>
    ${c.samples.map(([label,input,expected],j)=>`<section class="engineering-sample"><h4>${escapeHtml(label)}</h4>
    <pre>输入　${escapeHtml(JSON.stringify(input))}\n预期　${escapeHtml(JSON.stringify(expected))}</pre><button type="button" data-sample="${i}/${j}">运行样例</button><pre class="result" aria-live="polite"></pre></section>`).join("")}</details>`:"").join("")+'</section>').join("");
}

function runEngineering(button){
  const [i,j]=button.dataset.sample.split("/").map(Number);
  const c=engineeringCases[i], [,input,expected]=c.samples[j], trace=[];
  let ok=false;
  try{
    const actual=c.run(JSON.parse(JSON.stringify(input)),message=>trace.push(message));
    ok=JSON.stringify(actual)===JSON.stringify(expected);
    trace.push("实际　"+JSON.stringify(actual));
  }catch(error){trace.push("运行错误　"+error.message);}
  button.parentNode.querySelector(".result").textContent=[ok?"通过":"未通过",...trace].join("\n");
  return ok;
}
document.addEventListener("click",event=>{
  if(event.target.matches("button[data-sample]"))runEngineering(event.target);
  if(event.target.id==="run-engineering"){
    const buttons=[...main.querySelectorAll("[data-sample]")];
    const passed=buttons.filter(runEngineering).length;
    document.getElementById("engineering-status").textContent=passed+" / "+buttons.length+" 通过，可展开查看实测轨迹。";
  }
});
