import {BRAIN_PAGE_NAME,brainEntrySearch} from './product-data.mjs';
import {publicResearchSummary} from './workbench-public-evidence.mjs';
import {L} from './execution-views.mjs';
import {t,getLocale} from './locale.mjs';
import {escapeUI as esc} from './product-experience.mjs';
import {uiGlyph,captureProductFocus} from './product-composition.mjs';
import {tokenIcon} from './brand-icons.mjs';
import {MARKET,METRICS,NEWS,POSTS,CALENDAR,SNAPSHOT} from './data-center-fixtures.mjs';
import {marketResearchObservation,marketDepthObservation} from './live-research.mjs';
import {validateResearchBackground} from './market-hub-data.mjs';
import {ROLES} from './simulation.mjs';

const SOURCES=[
 ['trend','行情','Market','chart'],['depth','流动性','Liquidity','sliders'],
 ['chain','链上','On-chain','strategy'],['macro','宏观','Macro','clock'],
 ['social','舆情','Social','chat'],['risk','风险','Risk','shield']
];
// Photonic Landing's seven-stop spectrum and converging fibre geometry.
const SPECTRUM=[[255,75,62],[255,154,43],[255,216,77],[77,255,122],[61,213,255],[74,107,255],[162,77,255]];
const PHASES={queued:['等待线索','Watching'],collect:['收集信息','Collecting'],verify:['交叉比对','Cross-checking'],queuedCore:['等待汇总','Queued for review'],core:['汇聚判断','Reviewing'],complete:['研究完成','Research complete']};
const RUN_PHASES=[['queued','任务接入','Intake'],['collect','数据采集','Collect'],['verify','交叉核验','Verify'],['queuedCore','证据汇聚','Merge'],['core','核心判断','Review'],['complete','结果分流','Route']];
const LIVE_PHASE_LABELS={queued:['角色接入','Role connections'],collect:['行情采集','Market data'],complete:['技术观察','Observations']};
const liveRuntime=(research,tasks)=>research==='live_readonly'||research?.mode==='live_readonly'||tasks.some(task=>task.mode==='live_readonly');
const observedMarket=task=>task.mode==='live_readonly'&&task.observation?.state==='ready'&&(task.evidence||[]).some(item=>item.key==='trend'&&item.status==='retain');
const marketPhase=key=>key==='collect'||key==='complete';
const runtimeIndicator=phase=>phase==='collect'?'EMA20':'RSI 14';
function livePhaseAsset(key,task){
 const symbol=task.symbol,reading=runtimeAssetReading(key,{symbol,state:'done'},task);
 const collecting=key==='collect'&&['loading','reconnecting'].includes(task.observation?.state);
 const state=reading?'done':collecting?'active':'waiting';
 const unavailable=task.observation?.state!=='ready'&&task.title?t(task.title):L('暂无有效读数','Reading unavailable');
 return {symbol,state,progress:reading?100:0,reading,detail:reading?.text||`${runtimeIndicator(key)} · — · ${unavailable}`};
}
// Both scales use the scanner's closed daily observation; waiting assets have no plotted value.
export function runtimeAssetReading(phase,slot,task){
 if(!marketPhase(phase)||slot?.state!=='done'||slot.symbol!==task?.symbol||slot.symbol!==task?.observation?.symbol||!observedMarket(task))return null;
 const trend=phase==='collect',value=trend?task.observation.trend:task.observation.rsi;
 if(!Number.isFinite(value)||!trend&&(value<0||value>100))return null;
 const level=trend?50-Math.max(-3,Math.min(3,value))*50/3:100-value;
 const text=runtimeIndicator(phase)+' · '+(trend?`${value>0?'+':''}${value.toFixed(2)} ATR`:value.toFixed(1));
 return {level,text,label:slot.symbol+' · '+text};
}
function liveRoleSlots(){
 // The live adapter supplies no per-role connection or readiness receipts.
 return ROLES.map(({index:id})=>({id,group:'',symbol:'',version:0,phase:'idle',progress:0,state:'waiting',evidence:0}));
}
function livePhaseSummary(key,tasks,roles){
 const byAsset=marketPhase(key),assets=byAsset?tasks.map(task=>livePhaseAsset(key,task)):[];
 const slots=byAsset?assets:roles,total=slots.length,done=slots.filter(slot=>slot.state==='done').length,active=slots.filter(slot=>slot.state==='active').length;
 return {basis:byAsset?'assets':'roles',assets,total,done,active,progress:Math.round(done/(total||1)*100),state:done&&done===total?'done':active?'active':done?'partial':'waiting'};
}
function liveRuntimeMeasure(phase){
 const {done,total,basis}=phase.summary;
 const label=basis==='roles'?(phase.key==='queued'?L('角色已确认接入','role connections confirmed'):L('角色已确认就绪','roles confirmed ready')):phase.key==='collect'?L('标的已采集','assets collected'):L('标的已观察','assets observed');
 return `${done}/${total} ${label}`;
}
function liveRuntimeRow(phase,slot){
 if(phase.summary.basis==='assets')return [slot.symbol,slot.detail];
 const role=ROLES[slot.id];
 const confirmed=slot.state==='done',status=phase.key==='queued'?(confirmed?L('已确认接入','Connection confirmed'):L('等待接入回执','Awaiting connection confirmation')):(confirmed?L('已确认就绪','Readiness confirmed'):L('等待就绪回执','Awaiting readiness confirmation'));
 return [role.id+' · '+t(role.name),status];
}
export function photonicRuntimeReadings(phase,index=null,expanded=false){
 const {summary}=phase,assets=summary.basis==='assets',slots=assets?summary.assets:phase.roles;
 const rows=expanded?slots:Number.isInteger(index)&&slots[index]?[slots[index]]:[];
 return rows.length?`<dl class="pw-runtime-readings">${rows.map(slot=>{
  const [name,value]=liveRuntimeRow(phase,slot);
  return `<div data-runtime-${assets?'asset':'role'}="${esc(assets?slot.symbol:ROLES[slot.id].id)}" data-state="${slot.state}"><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`;
 }).join('')}</dl>`:'';
}
export function photonicRuntime(research,tasks=[]){
 if(liveRuntime(research,tasks))return RUN_PHASES.map(([key,zh,en])=>{
  [zh,en]=LIVE_PHASE_LABELS[key]||[zh,en];
  const roles=liveRoleSlots(),summary=livePhaseSummary(key,tasks,roles);
  return {key,zh,en,mode:'live_readonly',summary,roles,tasks:tasks.filter((_,i)=>summary.assets[i]&&summary.assets[i].state!=='waiting'),
   motionTasks:key==='collect'?tasks.filter((_,i)=>summary.assets[i].state==='active').map(task=>({...task,phase:'collect',progress:0,executionWaiting:false})):[]};
 });
 return RUN_PHASES.map(([key,zh,en],index)=>({key,zh,en,tasks:tasks.filter(task=>task.phase===key),roles:Array.from({length:18},(_,id)=>{
  const group=research.groups?.find(group=>group.roles.includes(id)),members=tasks.filter(task=>task.group===group?.station),task=members.find(task=>task.symbol===group?.task)||members.find(task=>task.phase!=='complete')||members[0];
  const phase=RUN_PHASES.findIndex(row=>row[0]===task?.phase);
  return {id,group:group?.label||'',symbol:task?.symbol||'',version:task?.version||0,phase:task?.phase||'idle',progress:Math.max(0,Math.min(100,task?.progress||0)),state:!task?'idle':phase>index?'done':phase===index?task.executionWaiting?'waiting':key==='complete'?'done':'active':'waiting',evidence:task?.evidence?.filter(item=>item.status==='retain').length||0};
 })}));
}
export function photonicPatrolSymbol(tasks,current,elapsed=12){
 if(tasks.length<2||!Number.isFinite(elapsed)||elapsed<12)return null;
 return tasks[(tasks.findIndex(task=>task.symbol===current)+1)%tasks.length]?.symbol||null;
}
export function photonicPhaseSummary(key,tasks=[],research=null){
 if(liveRuntime(research,tasks))return livePhaseSummary(key,tasks,liveRoleSlots());
 const index=RUN_PHASES.findIndex(row=>row[0]===key);
 const assets=tasks.map(task=>{const at=RUN_PHASES.findIndex(row=>row[0]===task.phase),state=at>index||at===index&&key==='complete'?'done':at===index&&!task.executionWaiting?'active':'waiting';return {symbol:task.symbol,state,progress:state==='done'?100:state==='active'?Math.max(0,Math.min(100,task.progress||0)):0};});
 const done=assets.filter(a=>a.state==='done').length,active=assets.filter(a=>a.state==='active').length;
 return {assets,done,active,progress:Math.round(assets.reduce((n,a)=>n+a.progress,0)/(assets.length||1)),state:assets.length&&done===assets.length?'done':active?'active':'waiting'};
}
// The coordinator has already validated the report DTO. Bind its presentation to
// the current identity, asset and original request; it does not advance model roles.
export function photonicResearchJobView(task,job,identity,now=Date.now()){
 const clock=value=>Number.isSafeInteger(value)&&value>=0;
 if(task?.mode!=='live_readonly'||job?.mode!=='live_readonly'||job.executionAuthority!=='NONE'||!clock(now)||
  typeof identity?.ownerRef!=='string'||!/^[A-Za-z0-9:_@.\-]{1,256}$/.test(identity.ownerRef)||job.ownerRef!==identity.ownerRef||!clock(identity.expiresAt)||identity.expiresAt<=now||
  typeof job.requestId!=='string'||!/^[A-Za-z0-9:_-]{8,96}$/.test(job.requestId)||!clock(job.createdAt)||job.createdAt>now||
  !Array.isArray(job.symbols)||job.symbols.length!==1||job.symbols[0]!==task.symbol)return null;
 let status=job.status,headline='';
 if(['complete','expired'].includes(status)){
  const result=job.result,source=result?.sources?.[0],output=result?.output;
  if(result?.method!=='ai'||result.executionAuthority!=='NONE'||result.methodVersion!=='closed-market-research-v1'||
   !clock(result.createdAt)||result.createdAt>now||!clock(result.validUntil)||result.validUntil<=result.createdAt||
   !Array.isArray(result.sources)||result.sources.length!==1||source?.symbol!==task.symbol||!Number.isFinite(source.validUntil)||source.validUntil*1000!==result.validUntil||
   !['watch','conflict','insufficient'].includes(output?.outcome)||typeof output.headline!=='string'||!output.headline.trim()||output.headline.length>120||/[\u0000-\u001f\u007f]/.test(output.headline))return null;
  if(result.validUntil<=now)status='expired';
  if(status==='complete')headline=output.headline;
 }else if(status==='service-unavailable'){
  // The existing client uses this status for both a confirmed failed record and
  // transport/admission errors. An unresolved original request stays unconfirmed.
  if(job.queryOriginalRequest===true)status='unknown';
  else if(job.queryOriginalRequest===false&&typeof job.error==='string'&&/^[A-Z][A-Z0-9_]{1,63}$/.test(job.error))status='failed';
  else return null;
 }else if(!['processing','unknown'].includes(status)||job.queryOriginalRequest!==true)return null;
 const labels={processing:['AI 研究进行中','AI research in progress'],complete:['AI 研究完成','AI research complete'],failed:['AI 研究失败','AI research failed'],unknown:['原请求待确认','Original request unconfirmed'],expired:['AI 报告已过期','AI report expired']};
 const words={processing:['分析','Analyze'],failed:['失败','Failed'],unknown:['待确认','Confirm'],expired:['已过期','Expired']};
 const word=status==='complete'?{watch:['观察','Watch'],conflict:['分歧','Conflict'],insufficient:['待证','Evidence']}[job.result.output.outcome]:words[status];
 const label=L(...labels[status]);
 return {status,requestId:job.requestId,word:L(...word),label,heading:`${task.symbol} · ${label}`,headline,
  signature:JSON.stringify([job.ownerRef,job.requestId,job.createdAt,status,job.result?.createdAt,job.result?.validUntil,job.result?.output?.outcome,headline])};
}
// Dot Tiles by Louis Studios (21st #44768, MIT): original glyphs and visual families,
// fitted beside the readout. Demo drift/replay and health metrics are not used.
const DOT_TILE_GLYPHS={"0":[".XXX.","X...X","X...X","X...X","X...X","X...X",".XXX."],"1":["..X..",".XX..","X.X..","..X..","..X..","..X..","XXXXX"],"2":[".XXX.","X...X","....X","..XX.",".X...","X....","XXXXX"],"3":["XXXXX","....X","...X.","..XX.","....X","X...X",".XXX."],"4":["...X","..XX",".X.X","X..X","XXXX","...X","...X"],"5":["XXXXX","X....","X.XX.","XX..X","....X","X...X",".XXX."],"6":["..XX.",".X...","X....","X.XX.","XX..X","X...X",".XXX."],"7":["XXXXX","....X","...X.","...X.","..X..",".X...",".X..."],"8":[".XXX.","X...X","X...X",".XXX.","X...X","X...X",".XXX."],"9":[".XXX.","X...X","X..XX",".XX.X","....X","...X.",".XX.."],":":[".",".","X",".","X",".","."],".":[".",".",".",".",".",".","X"],"-":["...","...","...","XXX","...","...","..."]," ":[".....",".....",".....",".....",".....",".....","....."]};
function dotTileNumber(value){
 const text=String(value).replace('—','-'),cells=[];let x=0;
 for(const [index,ch] of [...text].entries()){
  const glyph=DOT_TILE_GLYPHS[ch]||DOT_TILE_GLYPHS[' '];if(index)x++;
  glyph.forEach((row,y)=>[...row].forEach((cell,c)=>{if(cell==='X')cells.push(`<circle cx="${x+c+.5}" cy="${y+.5}" r="${3.08/7.35}"/>`);}));x+=glyph[0].length;
 }
 return `<svg class="lsdt-number" viewBox="0 0 ${Math.max(1,x)} 7" style="width:${Math.min(118,x*4.65)}px" aria-hidden="true">${cells.join('')}</svg>`;
}
const dotTileX=(i,n)=>8+(n<=1?0:i*84/(n-1));
function liveStageMeter(phase){
 const {summary}=phase,value=summary.done,unit='/'+summary.total;
 const visual={queued:'slider',collect:'steps',verify:'dots',queuedCore:'blocks',core:'rise',complete:'dots'}[phase.key];
 let shape='';
 if(summary.basis==='assets')shape=summary.assets.map((asset,i)=>{
  const x=dotTileX(i,summary.total),ready=asset.state==='done';
  const mark=phase.key==='collect'
   ?`<path class="lsdt-sample" data-state="${ready?'ready':'waiting'}" d="M${x-3.5} 29h7${ready?'m-7 -4h7m-7 -4h7':''}"/>`
   :`<circle class="lsdt-dot" cx="${x}" cy="24" r="${ready?3.5:1}"/>`;
  return `<g data-meter-part="observation-${esc(asset.symbol)}" data-state="${asset.state}" data-count="${ready?1:0}">${mark}</g>`;
 }).join('');
 else shape=phase.roles.map((role,i)=>{
  const x=dotTileX(i,summary.total);
  let mark;
  if(phase.key==='queued')mark=`<rect class="lsdt-tick" data-state="${role.state}" x="${x-.6}" y="17" width="1.2" height="14"/>`;
  else if(phase.key==='verify')mark=`<circle class="lsdt-empty" cx="${x}" cy="${i%2?22:26}" r="1.7"/>`;
  else if(phase.key==='queuedCore')mark=`<rect class="lsdt-empty" x="${x-1.5}" y="21" width="3" height="6" rx=".5"/>`;
  else mark=`<path class="lsdt-review-step" d="M${x} 29v-${i%3?6:12}"/>`;
  return `<g data-meter-part="role-${role.id}" data-state="${role.state}">${mark}</g>`;
 }).join('');
 return `<div class="meter-optical lsdt-face" data-meter="${phase.key}" data-mode="live_readonly" data-basis="${summary.basis}" data-visual="${visual}" role="group" aria-label="${esc(L(phase.zh,phase.en)+' '+liveRuntimeMeasure(phase))}"><div class="lsdt-readout" aria-hidden="true"><strong class="lsdt-value" data-value="${value}">${dotTileNumber(value)}</strong><em>${unit}</em></div><svg class="lsdt-visual" viewBox="0 0 100 48" aria-hidden="true">${shape}</svg></div>`;
}
export function photonicStageMeter(phase,tasks=phase.tasks){
 if(liveRuntime(phase,tasks))return liveStageMeter(phase);
 const live=phase.tasks.length,done=phase.roles.filter(role=>['done','active'].includes(role.state)).length;
 const inputs=tasks.flatMap(task=>task.evidence||[]).filter(item=>item.status!=='na'),available=inputs.filter(item=>!['pending','missing'].includes(item.status)).length;
 const checked=inputs.filter(item=>['retain','context','conflict'].includes(item.status)).length;
 const track=`lsdt-track-${phase.key}`,guide=(i,n)=>`<path class="lsdt-guide" stroke="url(#${track})" d="M${dotTileX(i,n)} 10V38"/>`;
 let shape='',value,label,unit='',detail='',visual='';
 if(phase.key==='queued'){
  visual='slider';value=done;unit='/18';label=L('角色接入','Connected');
  const marker=8+done/18*84;
  shape=phase.roles.map((role,i)=>`<rect class="lsdt-tick" data-state="${role.state}" style="--tick-opacity:${Math.max(.24,.84-.012*Math.abs(dotTileX(i,18)-marker))}" x="${dotTileX(i,18)-.6}" y="17" width="1.2" height="14"/>`).join('')+(done?`<rect class="lsdt-marker" x="${marker-1.8}" y="14" width="3.6" height="20" rx=".6"/>`:'');
 }else if(phase.key==='collect'){
  visual='steps';value=available;unit='/'+inputs.length;label=L('输入可用','Available');
  const groups=SOURCES.map(([key])=>inputs.filter(item=>item.key===key)),pitch=24/Math.max(1,...groups.map(rows=>rows.length));
  shape=SOURCES.map(([key],i)=>{
   const rows=groups[i],n=rows.filter(item=>!['pending','missing'].includes(item.status)).length,x=dotTileX(i,6);
   const ticks=rows.map((item,j)=>`<path class="lsdt-sample" data-state="${['pending','missing'].includes(item.status)?'waiting':'ready'}" d="M${x-3.5} ${36-(j+.5)*pitch}h7" style="stroke-width:${Math.min(1.25,pitch*.42)}"/>`).join('');
   return `<g data-meter-part="source-${key}" data-source="${key}" data-count="${n}" data-total="${rows.length}">${rows.length?ticks:guide(i,6)}</g>`;
  }).join('');
 }else if(phase.key==='verify'){
  visual='dots';value=checked;label=L('输入已核验','Verified');
  shape=SOURCES.map(([key],i)=>{const rows=inputs.filter(item=>item.key===key),n=rows.filter(item=>['retain','context','conflict'].includes(item.status)).length,state=rows.some(item=>item.status==='conflict')?'conflict':n?'ready':'waiting';return `<g data-source="${key}" data-state="${state}" data-count="${n}" data-total="${rows.length}">${rows.length?`<circle class="lsdt-dot" cx="${dotTileX(i,6)}" cy="24" r="${1+2.75*n/rows.length}"/>`:guide(i,6)}</g>`;}).join('');
 }else if(phase.key==='queuedCore'){
  visual='blocks';value=live;label=L('等待汇聚','Pending');
  shape=SOURCES.map(([key],i)=>{const rows=phase.tasks.flatMap(task=>task.evidence||[]).filter(item=>item.key===key&&item.status!=='na'),ready=rows.filter(item=>['collected','retain','context','conflict'].includes(item.status)),state=ready.some(item=>item.status==='conflict')?'conflict':ready.length?'ready':'waiting';return `<g class="lsdt-source-block" data-source="${key}" data-state="${state}" data-count="${ready.length}">${guide(i,6)}${ready.length?`<rect x="${dotTileX(i,6)-3.5}" y="19.5" width="7" height="9" rx=".4"/>`:''}</g>`;}).join('');
 }else if(phase.key==='core'){
  visual='rise';const completed=tasks.filter(task=>task.phase==='complete').length,progress=live?Math.max(0,Math.min(100,phase.tasks.reduce((n,t)=>n+(t.progress||0),0)/live)):0;
  value=live?Math.round(progress):completed||'—';unit=live?'%':'';label=live?L('正在研判','Reviewing'):L('判断已完成','Reviewed');
  // Each step earns only the supplied asset's review progress, never a template height.
  let sum=0;const reviews=live?phase.tasks:tasks;
  const steps=reviews.map((task,i)=>{
   const weight=task.phase==='complete'?1:task.phase==='core'?Math.max(0,Math.min(100,task.progress||0))/100:0,start=8+i*84/reviews.length,end=8+(i+1)*84/reviews.length,y0=36-sum/reviews.length*24;
   sum+=weight;const y1=36-sum/reviews.length*24,state=task.phase==='complete'?'done':weight?'active':'waiting';
   return `<g data-meter-part="review-${esc(task.symbol||i)}" data-state="${state}" data-progress="${weight}">${weight?`<path class="lsdt-review-shade" d="M${start} 36V${y1}H${end}V36Z"/>`:''}<path class="lsdt-review-step" d="M${start} ${y0}V${y1}H${end}"/>${weight?`<circle class="lsdt-review-point" cx="${end}" cy="${y1}" r="${i===reviews.length-1?1.8:1}"/>`:''}</g>`;
  }).join('');
  shape=`<g data-completion="${sum/(reviews.length||1)}"><path class="lsdt-baseline" d="M8 36H92"/>${steps}</g>`;
 }else{
  visual='dots';const counts=['ready','watch','blocked'].map(kind=>phase.tasks.filter(task=>photonicOutcome(task)===kind).length);
  shape=counts.map((n,i)=>`<g data-outcome="${['ready','watch','blocked'][i]}" data-count="${n}" data-state="${n?'ready':'waiting'}">${n?`<circle class="lsdt-dot" cx="${dotTileX(i,3)}" cy="24" r="${1+4.5*n/(live||1)}"/>`:guide(i,3)}</g>`).join('');value=live;label=L('已分流','Routed');detail=` · ${L('候选','Candidates')} ${counts[0]} · ${L('观察','Watching')} ${counts[1]} · ${L('复核','Review')} ${counts[2]}`;
 }
 const guides=visual==='slider'?'':Array.from({length:12},(_,i)=>guide(i+.5,13)).join('');
 return `<div class="meter-optical lsdt-face" data-meter="${phase.key}" data-visual="${visual}" role="group" aria-label="${esc(`${label} ${value}${unit}${detail}`)}"><div class="lsdt-readout" aria-hidden="true"><strong class="lsdt-value" data-value="${value}">${dotTileNumber(value)}</strong><em>${unit}</em></div><svg class="lsdt-visual" viewBox="0 0 100 48" aria-hidden="true"><defs><linearGradient id="${track}" gradientUnits="userSpaceOnUse" x1="0" y1="10" x2="0" y2="38"><stop stop-color="currentColor" stop-opacity="0"/><stop offset=".5" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>${guides}${shape}</svg></div>`;
}

// Keep the actual SVG nodes when the data is unchanged; browser serialization is not a data revision.
export function updatePhotonicMeter(node,markup,animate=false){
 if(node._pwMarkup===markup)return;
 const before=new Map([...node.querySelectorAll('[data-meter-part]')].map(part=>[part.dataset.meterPart,part.outerHTML]));
 const changed=node._pwMarkup!==undefined;node._pwMarkup=markup;node.innerHTML=markup;
 if(changed&&animate){
  const parts=[...node.querySelectorAll('[data-meter-part]')],targets=parts.length?parts.filter(part=>before.get(part.dataset.meterPart)!==part.outerHTML):[node.querySelector('.lsdt-face')];
  targets.forEach(part=>part.animate([{opacity:.72},{opacity:1}],{id:'pw-reading-change',duration:160,easing:'ease-out'}));
 }
}
const STATES={pending:['收集中','Collecting'],collected:['正在比对','Comparing'],retain:['已纳入判断','Used in review'],context:['背景参考','Context'],conflict:['存在分歧','Conflicting'],missing:['等待补充','Needs more data'],na:['不适用','Not applicable']};
const channelAvailable=field=>field.available??field.status!=='na';
export const photonicOutcome=task=>task.phase!=='complete'?'research':task.outcome==='candidate'?'ready':['conflict','missing'].includes(task.outcome)?'blocked':'watch';

export function photonicEvidenceSummary(task){
 const evidence=(task?.evidence||[]).filter(item=>item.status!=='na');
 return {total:evidence.length,used:evidence.filter(item=>item.status==='retain').length};
}

export function photonicCoverage(projection,mode='inputs'){
 const evidence=mode==='evidence',summary=projection.mode==='live_readonly'?{used:projection.sources.filter(source=>source.available>0&&source.status==='retain').length,total:projection.sources.filter(source=>source.status!=='na').length}:photonicEvidenceSummary(projection.task);
 const groups=projection.sources.map(source=>({key:source.key,ticks:projection.channels.filter(field=>field.source===source.key).map(field=>channelAvailable(field)&&(!evidence||source.status==='retain'))}));
 return {groups,count:evidence?summary.used:groups.reduce((sum,group)=>sum+group.ticks.filter(Boolean).length,0),total:evidence?summary.total:projection.channels.length};
}

export function photonicResult(task){
 const complete=task.phase==='complete',candidate=complete&&task.outcome==='candidate'&&task.domain==='Crypto';
 return {
  title:t(complete?task.title:L(...(PHASES[task.phase]||PHASES.queued))),
  reason:t(complete?task.thesis:task.reason||L('正在收集与比较来源','Collecting and comparing sources')),
  next:candidate?L('查看机会，再选择策略与核对保护','Review opportunity, then choose strategy & safeguards'):t(complete?task.next:L('等待本轮研究完成','Waiting for this research round')),
  action:candidate?L('查看机会','Review opportunity'):L('研究详情','Research details'),
  basis:(task.evidence||[]).filter(item=>complete?item.status==='retain':['collected','retain'].includes(item.status)).map(item=>item.key)
 };
}

export function photonicResultRow(task){
 const result=photonicResult(task),complete=task.phase==='complete',evidence=photonicEvidenceSummary(task);
 const status=task.phase==='queued'?L('排队中','Queued'):task.executionWaiting?L('待核对','On hold'):L('研究中','Researching');
 const progress=Number.isFinite(task.progress)&&task.progress>=0&&task.progress<=100?Math.round(task.progress)+'%':'';
 const count=complete?(evidence.total?`${evidence.used}/${evidence.total} ${L('依据','sources')}`:L('暂无依据','No evidence')):progress;
 return `<button type="button" class="pw-result" data-pw-result="${esc(task.symbol)}" aria-label="${esc(task.symbol+' · '+result.action+' · '+result.reason)}" title="${esc([result.title,result.reason,result.next].join(' · '))}"><small>${tokenIcon(task.symbol,{size:18})}<span>${esc(task.symbol)}</span></small>${complete?'':`<em>${status}</em>`}<strong>${esc(result.reason||result.title)}</strong><span class="pw-result-next">${count}${uiGlyph('arrow')}</span></button>`;
}

export function photonicChannels(task,research,execution='unassigned',marketRows=[]){
 if(research?.mode==='live_readonly'){
  // Use the same source, session and expiry validation as the research model. A
  // fixture conclusion or trading status cannot make a missing feed available.
  const matches=marketRows.filter(row=>row.symbol===task?.symbol),row=matches.length===1?matches[0]:null;
  const observed=row&&marketResearchObservation(row,research.now?.()??Date.now()/1000),market=observed?.state==='ready'?observed:null;
  const depthObserved=row&&marketDepthObservation(row,research.now?.()??Date.now()/1000),depth=depthObserved?.state==='ready'?depthObserved:null;
  const number=(value,d=2)=>Number.isFinite(value)?value.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d}):'—';
  const notional=(value,complete)=>{
   const formatter=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2,roundingMode:complete?'halfExpand':'floor'});
   return (complete?'':'≥')+(complete||formatter.resolvedOptions().roundingMode==='floor'?formatter.format(value):String(value))+' USDT';
  };
  const series=market&&row.priceSeries?.length&&row.priceSeries.every(value=>Number.isFinite(value)&&value>0)?row.priceSeries:null;
  const background=new Map(),contextTask=research.task?.(task?.symbol);
  for(const [key,resource,symbols,id,zh,en]of [['social','sentiment',['BTC'],'btcSentiment','BTC 日度情绪','BTC daily sentiment'],['chain','chains',['ETH','SOL'],'chainTvl','公链 TVL','Chain TVL'],['macro','stablecoins',['BTC','ETH','SOL'],'stablecoinSupply','稳定币总供应','Stablecoin supply']]){
   const evidence=task?.evidence?.find(item=>item.key===key),canonical=contextTask?.evidence?.find(item=>item.key===key),state=research.background?.[resource];
   if(!symbols.includes(task?.symbol)||evidence?.status!=='context'||canonical?.status!=='context'||state?.state!=='ready'||evidence.sourceId!==canonical.sourceId||evidence.text!==canonical.text)continue;
   try{
    const snapshot=validateResearchBackground(state.snapshot,resource,Math.round((research.now?.()??Date.now()/1000)*1000));
    if(evidence.source!==snapshot.provider||evidence.asOf!==snapshot.asOf||evidence.receivedAt!==snapshot.receivedAt||evidence.validUntil!==snapshot.validUntil)continue;
    const value=resource==='sentiment'?snapshot.data.value:resource==='stablecoins'?snapshot.data.totalUsd:snapshot.data.find(item=>item.name===(task.symbol==='SOL'?'Solana':'Ethereum'))?.tvl;
    if(!Number.isFinite(value))continue;
    const text=resource==='sentiment'?value+' / 100':new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(value)+' USD';
    background.set(key,{id,source:key,zh,en,text,series:null,available:true,status:'context',origin:'background',provider:snapshot.provider,asOf:new Date(snapshot.asOf??snapshot.receivedAt).toISOString(),receivedAt:new Date(snapshot.receivedAt).toISOString(),timeBasis:snapshot.asOf===null?'retrieval-time':'daily-source-time',contextSummary:canonical.text});
   }catch{}
  }
  const facts=contextTask?.publicVersion===task?.publicVersion?(contextTask?.publicFacts||[]):[];
  const news=facts.filter(fact=>fact.kind==='news'),topic=facts.find(fact=>fact.kind==='topic'),posts=facts.filter(fact=>fact.kind==='kol');
  const publicChannel=(id,zh,en,text,provider,at,retrieved=false)=>({id,source:'social',zh,en,text,series:null,available:true,status:'context',origin:'background',provider,asOf:new Date(at).toISOString(),timeBasis:retrieved?'retrieval-time':'source-time',contextSummary:publicResearchSummary(facts)});
  const livePublic=new Map();
  if(news.length)livePublic.set('news',publicChannel('news','律动快讯','BlockBeats news',String(news.length),'BlockBeats',news[0].at));
  if(topic){
   const metric=[[topic.posts24h,'主题帖子 · 24h','Topic posts · 24h'],[topic.interactions24h,'主题互动 · 24h','Topic interactions · 24h'],[topic.contributors24h,'主题作者 · 24h','Topic contributors · 24h']].find(([value])=>value!==null);
   const score=Object.entries(topic.sentimentByNetwork)[0],network=score?.[0];
   if(metric||score)livePublic.set('posts',publicChannel('posts',metric?.[1]??(network+' 情绪'),metric?.[2]??(network+' sentiment'),metric?metric[0].toLocaleString('en-US'):score[1]+' / 100','LunarCrush',topic.at,topic.retrieved));
  }
  if(posts.length&&!livePublic.has('posts'))livePublic.set('posts',publicChannel('posts','精选 KOL 原帖','Curated KOL posts',String(posts.length),'LunarCrush',posts[0].at));
  if(posts.length&&topic&&!background.has('social'))livePublic.set('sources',publicChannel('sources','精选 KOL 原帖','Curated KOL posts',String(posts.length),'LunarCrush',posts[0].at));
  const fields=[
   ['price','trend','日线收盘','Daily close',market?number(market.price,market.price<10?4:2)+(market.unit==='%'?'%':''):'—',series],
   ['change','trend','单日涨跌','Daily change',market?number(market.change)+'%':'—',series],
   ['volume','trend','交易日','Session',market?new Intl.DateTimeFormat('en-CA',{timeZone:market.timezone,month:'2-digit',day:'2-digit'}).format(new Date(market.sampleAt*1000)):'—'],
   ['spread','depth','买卖价差','Bid–ask spread',depth?(depth.spreadBps<.01?'<0.01':number(depth.spreadBps))+' bps':'—'],
   ['bidDepth','depth','买盘 ±1%','Bids ±1%',depth?notional(depth.bidNotional,depth.bidCoverageComplete):'—'],
   ['askDepth','depth','卖盘 ±1%','Asks ±1%',depth?notional(depth.askNotional,depth.askCoverageComplete):'—'],
   ['netflow','chain','交易所净流向','Exchange flows'],['whales','chain','大额转账','Large transfers'],['activity','chain','活跃地址','Active addresses'],
   ['calendar','macro','高影响事件','Key events'],['dollar','macro','美元指数收盘','US dollar close'],['yield','macro','美债收益率收盘','US Treasury close'],
   ['news','social','消息线索','News leads'],['posts','social','社媒观点','Social posts'],['sources','social','出处比对','Source checks'],
   ['liquidation','risk','24h 清算','24h liquidations'],['risk','risk','风险资料','Risk evidence'],['authorization','risk','交易状态','Trading status']
  ];
  return fields.map(([id,source,zh,en,text='—',series=null])=>{
   if(livePublic.has(id))return livePublic.get(id);
   if(id===({chain:'activity',macro:'yield',social:'sources'})[source]&&background.has(source))return background.get(source);
   const available=source==='trend'?Boolean(market):source==='depth'&&Boolean(depth),na=source==='chain'&&task?.domain==='TradFi';
   return {id,source,zh,en,text,series,available,...(source==='depth'&&depth?{magnitude:id==='bidDepth'?depth.bidNotional:id==='askDepth'?depth.askNotional:depth.spreadBps}:{}),direction:id==='change'&&market?market.change>0?'up':market.change<0?'down':'flat':null,status:na?'na':available?'retain':'missing',asOf:available?new Date(source==='depth'?depth.receivedAt:market.closedAt*1000).toISOString():null,origin:available?source==='depth'?'depth':'market':na?'not_applicable':'unavailable'};
  });
 }
 const asset=task&&MARKET.find(row=>row.symbol===task.symbol),symbol=task?.symbol;
 const metric=id=>METRICS.find(item=>item.id===id&&item.asset===symbol);
 const evidence=key=>task?.evidence.find(item=>item.key===key);
 const number=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d}):'—';
 const compact=v=>Number.isFinite(v)?new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2}).format(v):'—';
 const value=(v,unit='',d=2)=>Number.isFinite(v)?`${number(v,d)}${unit}`:'—';
 const quote=key=>marketRows.find(row=>row.symbol===key&&row.state==='ready');
 const market=quote(symbol),current=market?.price;
 const netflow=metric('netflow'),whales=metric('whales'),active=metric('active');
 const status=key=>evidence(key)?.status||'pending',stateValue=key=>L(...(STATES[status(key)]||STATES.pending));
 const fields=[
  ['price','trend','日线收盘','Daily close',value(current,asset?.unit==='%'?'%':'',current<10?4:2),market?.priceSeries],
  ['change','trend','单日涨跌','Daily change',value(market?.change,'%'),market?.priceSeries],
  ['volume','trend','交易日','Session',market?.sessionDate|| (market?new Date(market.sampleAt*1000).toISOString().slice(5,10):'—'),null],
  ['oi','depth','合约持仓','Open interest',Number.isFinite(asset?.oi)?'$'+compact(asset.oi*1e6):'—',asset?.series],
  ['funding','depth','资金费率 / 8h','Funding / 8h',value(asset?.funding,'%',4),asset?.series],
  ['ratio','depth','多空比','Long / short',Number.isFinite(asset?.long)?value(asset.long/(100-asset.long)):'—',null],
  ['netflow','chain','交易所净流向','Exchange flows',netflow?`${compact(netflow.value)} ${netflow.unit}`:'—',netflow?.series],
  ['whales','chain','大额转账','Large transfers',whales?`${number(whales.value,0)} ${L('笔','txs')}`:'—',whales?.series],
  ['activity','chain','活跃地址','Active addresses',active?compact(active.value):'—',active?.series],
  ['calendar','macro','高影响事件','Key events',task?`${CALENDAR.filter(item=>item.assets.includes(symbol)&&item.impact==='高').length} ${L('项','events')}`:'—',null],
  ['dollar','macro','美元指数收盘','US dollar close',value(quote('DXY')?.price),quote('DXY')?.priceSeries],
  ['yield','macro','美债收益率收盘','US Treasury close',value(quote('US10Y')?.price,'%'),quote('US10Y')?.priceSeries],
  ['news','social','消息线索','News leads',task?`${NEWS.filter(item=>item.assets.includes(symbol)).length} ${L('条','items')}`:'—',null],
  ['posts','social','社媒观点','Social posts',task?`${POSTS.filter(item=>item.asset===symbol).length} ${L('条','posts')}`:'—',null],
  ['sources','social','出处比对','Source checks',task?stateValue('social'):'—',null],
  ['liquidation','risk','24h 清算','24h liquidations',Number.isFinite(asset?.liquidation)?'$'+compact(asset.liquidation*1e6):'—',null],
  ['risk','risk','风险资料','Risk evidence',task?stateValue('risk'):'—',null],
  ['authorization','risk','交易状态','Trading status',task?L(...({unassigned:['未开启','Not started'],blocked:['需处理','Needs attention'],paused:['已暂停','Paused'],approval:['等你批准','Your approval'],pending:['订单处理中','Order pending'],position:['持仓中','Position open'],running:['运行中','Running'],finished:['已结束','Finished']}[execution]||['未开启','Not started'])):'—',null]
 ];
 return fields.map(([id,source,zh,en,text,series])=>{const actual=['price','change','volume','dollar','yield'].includes(id),row=id==='dollar'?quote('DXY'):id==='yield'?quote('US10Y'):market;return {id,source,zh,en,text,series,direction:id==='change'&&Number.isFinite(market?.change)?market.change>0?'up':market.change<0?'down':'flat':null,status:text==='—'?'na':status(source),asOf:actual&&row?new Date(row.closedAt*1000).toISOString():['sources','risk','authorization'].includes(id)?null:SNAPSHOT,origin:actual?'market':'simulation'};});
}

// Read-only projection: a research conclusion never implies an authorized trade.
export function photonicProjection(research,focus,tasks,trade={},marketRows=[]){
 const task=focus?.task&&tasks.includes(focus.task)?focus.task:tasks[0]||null;
 const live=research.mode==='live_readonly',liveChannels=live?new Map(tasks.map(item=>[item,photonicChannels(item,research,'unassigned',marketRows)])):null;
 const complete=tasks.filter(item=>item.phase==='complete');
 const buckets={ready:complete.filter(item=>item.outcome==='candidate'),watch:tasks.filter(item=>item.phase!=='complete'||!['candidate','conflict','missing'].includes(item.outcome)),blocked:complete.filter(item=>['conflict','missing'].includes(item.outcome))};
 const sources=SOURCES.map(([key])=>{
  if(live){
   const fields=liveChannels.get(task)?.filter(field=>field.source===key)||[],available=fields.filter(channelAvailable).length,na=key==='chain'&&task?.domain==='TradFi';
   const context=fields.find(field=>field.available&&field.status==='context');
   return {key,status:na?'na':context?'context':available?'retain':'missing',text:na?L('该资产不适用链上资金证据','On-chain flow evidence does not apply to this asset'):context?context.contextSummary:available?key==='depth'?L('现货盘口已读取','Spot depth observed'):L('已核对日线行情','Daily market data checked'):L('尚未接入','Not connected'),received:tasks.filter(item=>liveChannels.get(item).some(field=>field.source===key&&channelAvailable(field))).length,total:tasks.filter(item=>key!=='chain'||item.domain!=='TradFi').length,signature:fields.map(field=>`${field.id}:${field.text}:${field.status}:${field.asOf||''}`).join('|')};
  }
  const evidence=task?.evidence.find(item=>item.key===key);
  const items=tasks.flatMap(item=>item.evidence.filter(e=>e.key===key&&e.status!=='na'));
  return {key,status:evidence?.status||'pending',text:evidence?.text||'',received:items.filter(item=>!['pending','na'].includes(item.status)).length,total:items.length,signature:items.map(item=>`${item.sourceId}:${item.status}`).join('|')};
 });
 const linked=Boolean(task&&focus?.task===task&&focus.linked);
 const execution=!linked?'unassigned':trade.pending?.status==='unknown'||trade.state==='blocked'?'blocked':trade.signal&&trade.session?.mode==='confirm'?'approval':trade.pending?'pending':trade.position?'position':trade.state==='running'?'running':trade.state==='paused'?'paused':'finished';
 const channels=photonicChannels(task,research,execution,marketRows);
 for(const source of sources)source.available=channels.filter(field=>field.source===source.key&&channelAvailable(field)).length;
 return {task,sources,channels,buckets,linked,execution,stages:focus?.task===task?focus.stages||[]:[],received:sources.reduce((n,s)=>n+s.received,0),total:sources.reduce((n,s)=>n+s.total,0),completed:complete.length,...(live?{mode:'live_readonly'}:{})};
}

const rgb=(lane,dark)=>{
 const u=lane*6,k=Math.min(5,Math.floor(u)),mix=u-k;
 return SPECTRUM[k].map((v,i)=>Math.round((v+(SPECTRUM[k+1][i]-v)*mix)*(dark?1:.74)));
};

// Presentation time never advances the research engine.
export function createPhotonicCadence(phase=null){
 const state={time:0,rate:0,mode:'idle'};let previous=null,base=0,impulse=0;
 return {state,observe(tasks,enabled=true){
  const work=phase?tasks.filter(task=>task.phase===phase):tasks;
  const next=new Map(work.map(task=>[task.symbol,JSON.stringify([task.version,task.phase,Boolean(task.executionWaiting),task.progress,(task.evidence||[]).map(item=>[item.key,item.status,item.text]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))])]));
  const active=work.filter(task=>!task.executionWaiting&&['collect','verify','core'].includes(task.phase));
  const waiting=work.some(task=>task.phase!=='complete')||phase&&tasks.some(task=>RUN_PHASES.findIndex(row=>row[0]===task.phase)<RUN_PHASES.findIndex(row=>row[0]===phase));
  state.mode=active.length?'busy':waiting?'waiting':'idle';
  base=active.length?active.reduce((n,task)=>n+({collect:1.25,verify:1.05,core:.72}[task.phase]),0)/active.length+Math.min(.3,(active.length-1)*.1):waiting?.12:0;
  // Keep the main light flowing after completion; stage instruments still rest.
  if(!phase&&work.length)base=Math.max(.55,base);
  // Selecting another asset is not an arrival of new evidence.
  if(!phase&&next.size===1&&previous?.size===1&&!previous.has(work[0].symbol)){previous=null;impulse=0;}
  if(enabled&&previous&&active.length){const changed=active.filter(task=>previous.get(task.symbol)!==next.get(task.symbol)).length;if(changed)impulse=Math.max(impulse,.8+.6*changed/active.length);}
  previous=next;
 },update(dt,enabled=true){
  if(!enabled){state.rate=0;impulse=0;previous=null;return state;}
  const step=Math.max(0,Math.min(.1,dt)),target=(base+impulse)*1.7;
  state.rate+=(target-state.rate)*(1-Math.exp(-(target>state.rate?8:2)*step));
  impulse*=Math.exp(-2*step);if(!base&&state.rate<.01&&impulse<.01)state.rate=0;
  state.time+=step*state.rate;return state;
 }};
}

export function syncPhotonicCadence(root,rate,enabled=true){
 for(const animation of root.getAnimations({subtree:true})){
  if(!enabled&&animation.id==='pw-reading-change'){animation.cancel();continue;}
  if(!['telemetry-live','telemetry-wait','ph-equalize','ph-bus-packet','ph-label-drift','ph-source-sample','ph-packet','ph-scan'].includes(animation.animationName))continue;
  if(!animation.effect?.target?.closest('.pw-runtime-track,.pw-inputs,.pw-stages,.pw-research-operation,.pw-optics'))continue;
  const stage=animation.effect.target.closest('[data-run-meter],[data-run-phase]');
  const sourceRate=animation.animationName==='ph-source-sample'&&root.dataset.liveObservation==='true'?1:rate;
  const localRate=enabled?(stage?Number(stage.dataset.motionRate)||0:sourceRate):0;
  // Data redraws retain this instrument's phase instead of restarting every pulse.
  if(stage&&animation.animationName.startsWith('telemetry-')&&!animation._pwCadenceBound){animation.currentTime=(Number(stage.dataset.motionClock)||0)*1000;animation._pwCadenceBound=true;}
  if(Math.abs(animation.playbackRate-localRate)>.025||localRate===0&&animation.playbackRate!==0)animation.updatePlaybackRate(localRate);
 }
}

// Landing's bit-reversed reveal and damping, driven only by the current research state.
export function createPhotonicLaneMotion(reducedMotion=false){
 const state={m:1,L:0,t:0,fail:-1,spare:-1,hover:-1,hoverA:0,failT:0};
 const strengths=new Float32Array(68);
 const order=Array.from({length:64},(_,i)=>parseInt(i.toString(2).padStart(6,'0').split('').reverse().join(''),2));
 let previousTime=0,previousKey=null,conflictAt=0;
 return {state,strengths,update(time,sources,{key='',phase='queued',running=true,rate=1}={}){
  const settled=reducedMotion||!running||rate===0;
  if(key!==previousKey){previousKey=key;previousTime=time;state.L=0;strengths.fill(0);state.fail=state.spare=state.hover=-1;state.hoverA=0;}
  const dt=running&&!reducedMotion?Math.max(0,Math.min(.1,time-previousTime)):0;
  previousTime=time;
  state.t+=dt*({collect:130,verify:170,queuedCore:110,core:110,complete:60,queued:60,idle:0}[phase]??60)/130*rate;
  state.L=settled?64:state.L+(64-state.L)*(1-Math.exp(-8*dt));
  state.hoverA=settled?1:state.hoverA+(1-state.hoverA)*(1-Math.exp(-12*dt));
  const conflict=sources.findIndex(source=>source.status==='conflict'&&source.available>0);
  const fail=conflict<0?-1:Math.floor((conflict+.5)*64/6);
  if(fail!==state.fail){state.fail=fail;state.spare=fail<0?-1:64+conflict%4;conflictAt=time;}
  // Keep the failure flash in seconds when the texture speed changes between stages.
  state.failT=state.t-(settled?2:time-conflictAt);
  for(let i=0;i<68;i++){
   const source=sources[Math.min(5,Math.floor(i/64*6))];
   const weight=({retain:1,collected:.92,context:.78,conflict:.5,missing:.3,pending:.55,na:.08}[source?.status]??.28)*((source?.available||0)/3||.1);
   let target=i<64?Math.max(0,Math.min(1,state.L-order[i]))*weight:0;
   if(i===state.fail)target=0;
   if(i===state.spare&&(settled||time-conflictAt>.55))target=1;
   strengths[i]=settled?target:strengths[i]+(target-strengths[i])*(1-Math.exp(-(i===state.fail?14:6)*dt));
  }
 }};
}

// Only the selected backup is visible, inside its failed source's colour band.
export function photonicLaneSlot(index,state){
 return index<64?index:index===state.spare&&state.fail>=0?Math.min(63,state.fail+.42):null;
}

export function photonicMonitorSource(sources,time=0){
 const available=sources.filter(item=>item.available);
 return available.length?available[Math.floor(Math.max(0,time)/1.2)%available.length].key:null;
}

export function photonicSourceGraphic(key,fields,series=[]){
 const sample=(shape,i)=>shape.replace('class="','class="pw-micro-sample ').replace('/>',` style="--sample:${i}"/>`);
 const alpha=field=>!field||field.status==='na'?.12:field.status==='pending'?.32:field.status==='context'?.58:1;
 let art='';
 if(fields.some(field=>field.origin==='background'&&field.available)){
  art=`<title>${L('背景快照，仅表示来源可用','Context snapshot; source availability only')}</title><path class="pw-micro-base" d="M2 23H74"/>`+sample('<circle class="" cx="38" cy="23" r="3"/>',0)+'<circle class="pw-context-ring" cx="38" cy="23" r="4"/>';
 }else if(key==='trend'&&series.length>1){
  const tail=series.slice(-14).filter(Number.isFinite),lo=Math.min(...tail),span=Math.max(...tail)-lo||1;
  const points=tail.map((v,i)=>[2+i*72/Math.max(1,tail.length-1),25-(v-lo)/span*20]);
  const path=points.map(p=>p.join(',')).join(' ');
  art=`<path class="pw-micro-base" d="M2 29H74"/><polyline class="pw-micro-line" points="${path}"/><polyline class="pw-price-trace" points="${path}" pathLength="100"/>`+points.filter((_,i)=>i%3===0||i===points.length-1).map(([x,y],i)=>sample(`<circle class="" cx="${x}" cy="${y}" r="1.7"/>`,i)).join('');
 }else if(key==='depth'){
  const ratio=Number(fields.find(f=>f.id==='ratio')?.text),known=Number.isFinite(ratio)&&ratio>0;
  const bid=fields.find(f=>f.id==='bidDepth')?.magnitude,ask=fields.find(f=>f.id==='askDepth')?.magnitude;
  const shares=Number.isFinite(bid)&&Number.isFinite(ask)&&bid+ask>0?[bid/(bid+ask),ask/(bid+ask)]:known?[ratio/(1+ratio),1/(1+ratio)]:[0,0];
  art=(Number.isFinite(bid)?`<title>${L('已观测的前 100 档挂单，不代表完整盘口或买卖强弱','Observed top 100 levels, not full-book depth or directional strength')}</title>`:'')+shares.map((share,row)=>Array.from({length:10},(_,i)=>{const fill=Math.max(0,Math.min(1,share*10-i));return `<rect class="pw-micro-base" x="${2+i*7.4}" y="${5+row*14}" width="5.5" height="8"/>`+(fill?sample(`<rect class="" x="${2+i*7.4}" y="${5+row*14}" width="${5.5*fill}" height="8"/>`,i+row*3):'');}).join('')).join('');
 }else if(key==='chain'){
  art='<path class="pw-micro-base" d="M10 22L38 8L66 22M10 22H66"/>'+fields.map((f,i)=>sample(`<circle class="" cx="${[10,38,66][i]}" cy="${[22,8,22][i]}" r="4" fill-opacity="${alpha(f)}" stroke-opacity="${alpha(f)}"/>`,i)).join('');
 }else if(key==='macro'){
  const count=parseInt(fields[0]?.text)||0;
  art='<path class="pw-micro-base" d="M2 23H74M14 19v8M38 19v8M62 19v8"/>'+Array.from({length:Math.min(count,8)},(_,i)=>sample(`<path class="" d="M${14+i*7} 8l3 4-3 4-3-4Z"/>`,i)).join('');
 }else if(key==='social'){
  art=fields.slice(0,2).map((f,row)=>Array.from({length:12},(_,i)=>`<circle class="${i<(parseInt(f.text)||0)?'pw-micro-sample':'pw-micro-base'}" cx="${3+i*6.3}" cy="${9+row*14}" r="2.1" style="--sample:${i+row*3}"/>`).join('')).join('');
 }else if(key==='risk'){
  art=fields.map((f,i)=>sample(`<path class="" d="M38 3a13 13 0 0 1 11.26 19.5" fill="none" stroke="currentColor" stroke-width="3" transform="rotate(${i*120} 38 16)" fill-opacity="${alpha(f)}" stroke-opacity="${alpha(f)}"/>`,i)).join('')+'<circle class="pw-micro-line" cx="38" cy="16" r="3"/>';
 }
 return `<svg viewBox="0 0 76 32" aria-hidden="true">${art}</svg>`;
}

// Drawing functions below are reused from landing/photonic-source/behavior.js, Dt.
// Only lifecycle, theme contrast and actual research inputs are adapted for the workbench.
function createLandingPhotonicBeam(t,reducedMotion){
 const f={ctx:t.getContext('2d'),W:1,H:1,dpr:1},W=reducedMotion;
 const oe=(value,min,max)=>Math.min(max,Math.max(min,value));
 const motion=createPhotonicLaneMotion(reducedMotion),l=motion.state;
 let insetL=0,insetR=0,edgeTop=null,edgeBottom=null;
 const R=motion.strengths,q=Array.from({length:68},(_,i)=>rgb(Math.min(i,63)/63,true));
  function N() {
    let { W: r, H: d } = f, s = r < 560;
    return { W: r, H: d, xa: r * 0.115 + 2, xb: r * 0.885 - 2, x1: r * (s ? 0.34 : 0.31), x2: r * (s ? 0.66 : 0.69), top: d * (s ? 0.3 : 0.25), bot: d * (s ? 0.7 : 0.75), yc: d * 0.5 };
  }
  let j = (r, d) => r.top + (r.bot - r.top) * d / 67;
  function B(r, d, s, A) {
    let L = d.yc + (j(d, s) - d.yc) * A, w = (d.x1 - d.xa) * 0.55, S = (d.x1 - d.xa) * 0.42;
    r.moveTo(d.xa, L), r.bezierCurveTo(d.xa + w, L, d.x1 - S, d.yc, d.x1, d.yc), r.lineTo(d.x2, d.yc), r.bezierCurveTo(d.x2 + S, d.yc, d.xb - w, L, d.xb, L);
  }
  function te(r, d, s) {
    let A = j(r, d), L;
    if (s <= r.x1) L = [[r.xa, A], [r.xa + (r.x1 - r.xa) * 0.55, A], [r.x1 - (r.x1 - r.xa) * 0.42, r.yc], [r.x1, r.yc]];
    else if (s >= r.x2) L = [[r.x2, r.yc], [r.x2 + (r.x1 - r.xa) * 0.42, r.yc], [r.xb - (r.x1 - r.xa) * 0.55, A], [r.xb, A]];
    else return r.yc;
    let w = (C, D) => (1 - C) ** 3 * L[0][D] + 3 * (1 - C) ** 2 * C * L[1][D] + 3 * (1 - C) * C * C * L[2][D] + C ** 3 * L[3][D], S = 0, $ = 1;
    for (let C = 0; C < 18; C++) {
      let D = (S + $) / 2;
      w(D, 0) < s ? S = D : $ = D;
    }
    return w((S + $) / 2, 1);
  }
  function le(r, d) {
    let s = N();
    if (r < s.xa || r > s.xb || r > s.x1 && r < s.x2) return -1;
    let A = -1, L = 1e9;
    for (let w = 0; w < 68; w++) {
      if (R[w] < 0.3) continue;
      let S = Math.abs(te(s, w, r) - d);
      S < L && (L = S, A = w);
    }
    return L < Math.max(8, (s.bot - s.top) / 68) ? A : -1;
  }
  let b = document.createElement("canvas");
  b.width = b.height = 64;
  {
    let r = b.getContext("2d"), d = r.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, "rgba(255,120,40,.9)"), d.addColorStop(0.4, "rgba(255,80,20,.25)"), d.addColorStop(1, "rgba(255,60,10,0)"), r.fillStyle = d, r.fillRect(0, 0, 64, 64);
  }
  let y = document.createElement("canvas"), M = document.createElement("canvas");
  y.setAttribute("aria-hidden", "true"), t.before(y);
  let v = y.getContext("2d"), T = M.getContext("2d"), F = null, H = 1, Y = "";
  function re() {
    for (let S of [M, y]) S.width = t.width, S.height = t.height;
    let r = f.dpr, d = document.createElement("canvas");
    H = Math.round(560 * r), d.width = H, d.height = Math.round(120 * r);
    let s = d.getContext("2d");
    s.fillStyle = "#fff";
    let A = 7, L = () => (A = A * 16807 % 2147483647) / 2147483647, w = 1.5 * r;
    for (let S = 0; S < d.height; S += w) {
      let $ = L() * 20 * r;
      for (; $ < H; ) {
        let C = (3 + L() * 14) * r, D = (3 + L() * 16) * r;
        s.fillRect($, S, Math.min(C, H - $), w + 0.5), $ += C + D;
      }
    }
    F = f.ctx.createPattern(d, "repeat"), Y = "";
  }
  function J(r) {
    let d = 0.15 + 0.85 * l.m, s = oe(l.L / 64, 0, 1), A = f.dpr;
    for (let w of [T, v]) w.setTransform(1, 0, 0, 1, 0, 0), w.clearRect(0, 0, y.width, y.height), w.setTransform(A, 0, 0, A, 0, 0);
    let L = v.createLinearGradient(r.x1 - 40, 0, r.x2 + 40, 0);
    L.addColorStop(0, "rgba(236,235,230,0)"), L.addColorStop(0.12, "rgba(236,235,230,.22)"), L.addColorStop(0.88, "rgba(236,235,230,.22)"), L.addColorStop(1, "rgba(236,235,230,0)"), v.strokeStyle = L, v.lineWidth = 1, v.beginPath(), v.moveTo(r.x1 - 40, r.yc - 7.5), v.lineTo(r.x2 + 40, r.yc - 7.5), v.moveTo(r.x1 - 40, r.yc + 7.5), v.lineTo(r.x2 + 40, r.yc + 7.5), v.stroke(), v.globalCompositeOperation = T.globalCompositeOperation = "lighter";
    for (let [w, S] of [[18, 0.05], [8, 0.08], [3, 0.16]]) {
      let $ = v.createLinearGradient(r.x1, 0, r.x2, 0), C = S * (0.3 + 0.7 * s);
      $.addColorStop(0, "rgba(235,245,255,0)"), $.addColorStop(0.1, `rgba(235,245,255,${C})`), $.addColorStop(0.9, `rgba(235,245,255,${C})`), $.addColorStop(1, "rgba(235,245,255,0)"), v.strokeStyle = $, v.lineWidth = w, v.beginPath(), v.moveTo(r.x1, r.yc), v.lineTo(r.x2, r.yc), v.stroke();
    }
    for (let w = 0; w < 68; w++) {
      let S = R[w], $ = Math.max(w === l.hover ? l.hoverA : 0, w === l.spare ? oe(1 - (l.t - l.failT - 3) / 2, 0, 1) * S : 0), [C, D, K] = q[w];
      v.beginPath(), B(v, r, w, d), v.lineWidth = 1 + $ * 1.5, v.strokeStyle = `rgba(${C},${D},${K},${0.05 + (w >= 64 ? 0.12 : 0.1) * (1 - S) + S * (0.22 + $ * 0.5)})`, v.stroke(), !(S < 0.02) && (T.beginPath(), B(T, r, w, d), T.lineWidth = 1.4 + $, T.strokeStyle = `rgba(${C},${D},${K},${0.85 * S})`, T.stroke());
    }
    if (v.globalCompositeOperation = T.globalCompositeOperation = "source-over", l.fail >= 0) {
      v.beginPath(), B(v, r, l.fail, d), v.setLineDash([2, 5]), v.lineWidth = 1.2, v.strokeStyle = "rgba(255,110,90,.55)", v.stroke(), v.setLineDash([]);
    }
  }
  function Ze() {
    let { ctx: r, dpr: d } = f;
    if (!f.W) return;
    (!F || M.width !== t.width || M.height !== t.height) && re();
    let s = N();
    r.setTransform(1, 0, 0, 1, 0, 0), r.clearRect(0, 0, t.width, t.height);
    let A = l.m, L = W ? 0 : l.t;
    if (A > 0.01) {
      let S = 0;
      for (let U = 0; U < 68; U++) S += R[U] * (U + 1);
      let $ = l.spare >= 0 ? oe(1 - (l.t - l.failT - 3) / 2, 0, 1) : 0, C = `${A.toFixed(3)}|${S.toFixed(2)}|${l.hover}|${l.hoverA.toFixed(2)}|${l.fail}|${$.toFixed(2)}|${f.W}x${f.H}`;
      C !== Y && (Y = C, J(s));
      let D = d, K = Math.floor((s.xa - 4) * D), _ = Math.floor((s.top - 6) * D), O = Math.ceil((s.xb - s.xa + 8) * D), ne = Math.ceil((s.bot - s.top + 12) * D);
      if (r.globalAlpha = A, r.drawImage(M, K, _, O, ne, K, _, O, ne), r.globalAlpha = 1, r.globalCompositeOperation = "destination-in", F.setTransform(new DOMMatrix([1, 0, 0, 1, L * 130 * D % H, 0])), r.fillStyle = F, r.fillRect(K, _, O, ne), r.globalCompositeOperation = "lighter", r.setTransform(d, 0, 0, d, 0, 0), l.fail >= 0) {
        let U = Math.max(0, 1 - (l.t - l.failT) / 1.6);
        if (U > 0) {
          let ae = s.xa + (s.x1 - s.xa) * 0.3, tt = te(s, l.fail, ae);
          r.globalAlpha = U * A, r.drawImage(b, ae - 30, tt - 30, 60, 60);
        }
      }
      r.globalAlpha = 1, r.globalCompositeOperation = "source-over";
    }
    r.setTransform(d, 0, 0, d, 0, 0);
    let w = 1 - A;
    if (w > 0.01) {
      r.globalAlpha = w;
      let S = s.xa + (s.xb - s.xa) * 0.4;
      r.lineWidth = 7, r.lineCap = "round";
      let $ = r.createLinearGradient(s.xa, 0, s.xb, 0);
      $.addColorStop(0, "#b4643a"), $.addColorStop(1, "#8a4a2a"), r.strokeStyle = $, r.beginPath(), r.moveTo(s.xa, s.yc), r.lineTo(s.xb, s.yc), r.stroke(), r.lineWidth = 1, r.strokeStyle = "rgba(255,190,150,.35)", r.beginPath(), r.moveTo(s.xa, s.yc - 2.5), r.lineTo(s.xb, s.yc - 2.5), r.stroke(), r.globalCompositeOperation = "lighter";
      let C = [s.xa + (s.xb - s.xa) * 0.18, s.xa + (s.xb - s.xa) * 0.82];
      for (let _ of C) {
        let O = 0.75 + 0.25 * Math.sin(L * 7 + _);
        r.globalAlpha = w * 0.9 * O, r.drawImage(b, _ - 60, s.yc - 60, 120, 120);
      }
      for (let _ = 0; _ < 9; _++) {
        let O = s.xa + (s.xb - s.xa) * (_ + 0.5) / 9;
        r.globalAlpha = w * (0.25 + 0.12 * Math.sin(L * 3 + _ * 1.7)), r.drawImage(b, O - 30, s.yc - 22, 60, 44);
      }
      r.globalCompositeOperation = "source-over", r.globalAlpha = w;
      let D = s.xb - s.xa, K = D * 0.18;
      for (let _ = 0; _ < 16; _++) {
        let O = s.xa + (L * K + _ * D / 16) % D, ne = (O - (O < C[0] ? s.xa : O < C[1] ? C[0] : C[1])) / (S - s.xa), U = Math.max(0, 1 - ne * 1.1);
        if (U <= 0) continue;
        let ae = 6 + (1 - U) * 26;
        r.fillStyle = `rgba(255,214,170,${0.85 * U})`, r.fillRect(O - ae / 2, s.yc - 2, ae, 4);
      }
      for (let _ of C) {
        r.fillStyle = "#1a1210", r.strokeStyle = "rgba(255,150,90,.8)", r.lineWidth = 1;
        let O = Math.max(16, Math.min(26, s.H * 0.06));
        r.fillRect(_ - O / 2, s.yc - O / 2, O, O), r.strokeRect(_ - O / 2 + 0.5, s.yc - O / 2 + 0.5, O - 1, O - 1);
      }
      r.globalAlpha = 1;
    }
  }

 // Workbench adaptation of the Landing geometry: fibres start and end beside the side columns and spread over a taller band; the curve drawing above is unchanged.
 const landingShape=N,landingPath=B;
 j=(shape,index)=>shape.top+(shape.bot-shape.top)*(photonicLaneSlot(index,l)??0)/63;
 B=function(ctx,shape,index,spread){if(photonicLaneSlot(index,l)!==null)landingPath(ctx,shape,index,spread);};
 N=function(){const s=landingShape(),narrow=s.W<560,xa=Math.max(s.xa,insetL),xb=Math.min(s.xb,s.W-insetR);return {...s,xa,xb,x1:xa+(s.W*.5-xa)*(narrow?.50:.60),x2:xb-(xb-s.W*.5)*(narrow?.50:.60),top:edgeTop??s.H*(narrow?.18:.06),bot:edgeBottom??s.H*(narrow?.82:.94)};};
 let theme=null;
 return {
  resize(width,height,dpr){f.W=width;f.H=height;f.dpr=dpr;re();},
  setInsets(left,right,top=null,bottom=null){if(left===insetL&&right===insetR&&top===edgeTop&&bottom===edgeBottom)return;insetL=left;insetR=right;edgeTop=top;edgeBottom=bottom;Y='';},
  hover(x,y){const lane=le(x,y);if(lane!==l.hover){l.hover=lane;l.hoverA=0;Y='';}return lane<0?-1:Math.floor((lane<64?lane:l.fail)/64*6);},
  clearHover(){l.hover=-1;l.hoverA=0;Y='';},
  render(time,sources,dark,complete,options){
   if(theme!==dark){theme=dark;for(let i=0;i<68;i++)q[i]=rgb(Math.min(i,63)/63,dark);Y='';}
   motion.update(time,sources,options);if(l.spare>=64)q[l.spare]=rgb(l.fail/63,dark);
   Ze();
   if(!complete){const gradient=f.ctx.createLinearGradient(t.width*.55,0,t.width*.885,0);gradient.addColorStop(0,'rgba(0,0,0,1)');gradient.addColorStop(1,'rgba(0,0,0,.18)');f.ctx.save();f.ctx.setTransform(1,0,0,1,0,0);f.ctx.globalCompositeOperation='destination-in';f.ctx.fillStyle=gradient;f.ctx.fillRect(0,0,t.width,t.height);f.ctx.restore();}
   if(!dark){f.ctx.save();f.ctx.setTransform(1,0,0,1,0,0);f.ctx.drawImage(t,0,0);f.ctx.setTransform(f.dpr,0,0,f.dpr,0,0);const shape=N();f.ctx.strokeStyle='#6b8295';f.ctx.lineWidth=.8;f.ctx.beginPath();f.ctx.moveTo(shape.x1,shape.yc);f.ctx.lineTo(shape.x2,shape.yc);f.ctx.stroke();f.ctx.restore();}
  }
 };
}

// Original Landing px-art SVGs; rings and routes follow its It() construction.
const LANDING_RESEARCH_ART=`<svg data-px-art="engine" viewBox="0 115 600 285">
<defs><linearGradient id="pw-op-spec" x1="0" x2="1"><stop offset="0.0" stop-color="#ff4b3e"/><stop offset="0.16666666666666666" stop-color="#ff9a2b"/><stop offset="0.3333333333333333" stop-color="#ffd84d"/><stop offset="0.5" stop-color="#4dff7a"/><stop offset="0.6666666666666666" stop-color="#3dd5ff"/><stop offset="0.8333333333333334" stop-color="#4a6bff"/><stop offset="1.0" stop-color="#a24dff"/></linearGradient></defs><g class="px-l px-l0">
<path class="px-plate" d="M300 236 520 300 300 364 80 300Z"></path><path class="px-edge" d="M80 300v10l220 64 220-64v-10"></path>
</g>
<g class="px-l px-l1">
<path class="px-plate px-die" d="M248 220 372 256 248 292 124 256Z"></path>
<path class="px-edge" d="M248 234 324 256 248 278 172 256ZM210 245l76 22M286 245l-76 22"></path>
<path class="px-plate px-chip" d="M380 252 450 272 380 292 310 272Z"></path>
<path class="px-trace" d="M300 274 344 287"></path>
</g>
<g class="px-l px-l2"><g class="px-rings" data-px-rings><path class="px-rplate" d="M380 252 450 272 380 292 310 272Z"/><ellipse cx="380.0" cy="254.5" rx="3.4" ry="1.2" stroke="rgb(255,75,62)"/><ellipse cx="388.8" cy="257.0" rx="3.4" ry="1.2" stroke="rgb(255,83,60)"/><ellipse cx="397.5" cy="259.5" rx="3.4" ry="1.2" stroke="rgb(255,90,58)"/><ellipse cx="406.2" cy="262.0" rx="3.4" ry="1.2" stroke="rgb(255,98,57)"/><ellipse cx="415.0" cy="264.5" rx="3.4" ry="1.2" stroke="rgb(255,105,55)"/><ellipse cx="423.8" cy="267.0" rx="3.4" ry="1.2" stroke="rgb(255,113,53)"/><ellipse cx="432.5" cy="269.5" rx="3.4" ry="1.2" stroke="rgb(255,120,51)"/><ellipse cx="441.2" cy="272.0" rx="3.4" ry="1.2" stroke="rgb(255,128,49)"/><ellipse cx="371.2" cy="257.0" rx="3.4" ry="1.2" stroke="rgb(255,135,48)"/><ellipse cx="380.0" cy="259.5" rx="3.4" ry="1.2" stroke="rgb(255,143,46)"/><ellipse cx="388.8" cy="262.0" rx="3.4" ry="1.2" stroke="rgb(255,150,44)"/><ellipse cx="397.5" cy="264.5" rx="3.4" ry="1.2" stroke="rgb(255,157,45)"/><ellipse cx="406.2" cy="267.0" rx="3.4" ry="1.2" stroke="rgb(255,163,48)"/><ellipse cx="415.0" cy="269.5" rx="3.4" ry="1.2" stroke="rgb(255,169,51)"/><ellipse cx="423.8" cy="272.0" rx="3.4" ry="1.2" stroke="rgb(255,175,54)"/><ellipse cx="432.5" cy="274.5" rx="3.4" ry="1.2" stroke="rgb(255,181,58)"/><ellipse cx="362.5" cy="259.5" rx="3.4" ry="1.2" stroke="rgb(255,186,61)"/><ellipse cx="371.2" cy="262.0" rx="3.4" ry="1.2" stroke="rgb(255,192,64)"/><ellipse cx="380.0" cy="264.5" rx="3.4" ry="1.2" stroke="rgb(255,198,67)"/><ellipse cx="388.8" cy="267.0" rx="3.4" ry="1.2" stroke="rgb(255,204,71)"/><ellipse cx="397.5" cy="269.5" rx="3.4" ry="1.2" stroke="rgb(255,210,74)"/><ellipse cx="406.2" cy="272.0" rx="3.4" ry="1.2" stroke="rgb(255,216,77)"/><ellipse cx="415.0" cy="274.5" rx="3.4" ry="1.2" stroke="rgb(238,220,81)"/><ellipse cx="423.8" cy="277.0" rx="3.4" ry="1.2" stroke="rgb(221,223,86)"/><ellipse cx="353.8" cy="262.0" rx="3.4" ry="1.2" stroke="rgb(204,227,90)"/><ellipse cx="362.5" cy="264.5" rx="3.4" ry="1.2" stroke="rgb(187,231,94)"/><ellipse cx="371.2" cy="267.0" rx="3.4" ry="1.2" stroke="rgb(170,235,98)"/><ellipse cx="380.0" cy="269.5" rx="3.4" ry="1.2" stroke="rgb(153,238,103)"/><ellipse cx="388.8" cy="272.0" rx="3.4" ry="1.2" stroke="rgb(136,242,107)"/><ellipse cx="397.5" cy="274.5" rx="3.4" ry="1.2" stroke="rgb(119,246,111)"/><ellipse cx="406.2" cy="277.0" rx="3.4" ry="1.2" stroke="rgb(102,249,116)"/><ellipse cx="415.0" cy="279.5" rx="3.4" ry="1.2" stroke="rgb(85,253,120)"/><ellipse cx="345.0" cy="264.5" rx="3.4" ry="1.2" stroke="rgb(76,253,128)"/><ellipse cx="353.8" cy="267.0" rx="3.4" ry="1.2" stroke="rgb(75,249,141)"/><ellipse cx="362.5" cy="269.5" rx="3.4" ry="1.2" stroke="rgb(73,245,154)"/><ellipse cx="371.2" cy="272.0" rx="3.4" ry="1.2" stroke="rgb(72,241,166)"/><ellipse cx="380.0" cy="274.5" rx="3.4" ry="1.2" stroke="rgb(70,237,179)"/><ellipse cx="388.8" cy="277.0" rx="3.4" ry="1.2" stroke="rgb(69,233,192)"/><ellipse cx="397.5" cy="279.5" rx="3.4" ry="1.2" stroke="rgb(67,229,204)"/><ellipse cx="406.2" cy="282.0" rx="3.4" ry="1.2" stroke="rgb(66,225,217)"/><ellipse cx="336.2" cy="267.0" rx="3.4" ry="1.2" stroke="rgb(64,221,230)"/><ellipse cx="345.0" cy="269.5" rx="3.4" ry="1.2" stroke="rgb(63,217,242)"/><ellipse cx="353.8" cy="272.0" rx="3.4" ry="1.2" stroke="rgb(61,213,255)"/><ellipse cx="362.5" cy="274.5" rx="3.4" ry="1.2" stroke="rgb(62,203,255)"/><ellipse cx="371.2" cy="277.0" rx="3.4" ry="1.2" stroke="rgb(63,193,255)"/><ellipse cx="380.0" cy="279.5" rx="3.4" ry="1.2" stroke="rgb(65,183,255)"/><ellipse cx="388.8" cy="282.0" rx="3.4" ry="1.2" stroke="rgb(66,173,255)"/><ellipse cx="397.5" cy="284.5" rx="3.4" ry="1.2" stroke="rgb(67,163,255)"/><ellipse cx="327.5" cy="269.5" rx="3.4" ry="1.2" stroke="rgb(68,152,255)"/><ellipse cx="336.2" cy="272.0" rx="3.4" ry="1.2" stroke="rgb(70,142,255)"/><ellipse cx="345.0" cy="274.5" rx="3.4" ry="1.2" stroke="rgb(71,132,255)"/><ellipse cx="353.8" cy="277.0" rx="3.4" ry="1.2" stroke="rgb(72,122,255)"/><ellipse cx="362.5" cy="279.5" rx="3.4" ry="1.2" stroke="rgb(73,112,255)"/><ellipse cx="371.2" cy="282.0" rx="3.4" ry="1.2" stroke="rgb(78,106,255)"/><ellipse cx="380.0" cy="284.5" rx="3.4" ry="1.2" stroke="rgb(87,103,255)"/><ellipse cx="388.8" cy="287.0" rx="3.4" ry="1.2" stroke="rgb(95,100,255)"/><ellipse cx="318.8" cy="272.0" rx="3.4" ry="1.2" stroke="rgb(103,97,255)"/><ellipse cx="327.5" cy="274.5" rx="3.4" ry="1.2" stroke="rgb(112,94,255)"/><ellipse cx="336.2" cy="277.0" rx="3.4" ry="1.2" stroke="rgb(120,91,255)"/><ellipse cx="345.0" cy="279.5" rx="3.4" ry="1.2" stroke="rgb(128,88,255)"/><ellipse cx="353.8" cy="282.0" rx="3.4" ry="1.2" stroke="rgb(137,86,255)"/><ellipse cx="362.5" cy="284.5" rx="3.4" ry="1.2" stroke="rgb(145,83,255)"/><ellipse cx="371.2" cy="287.0" rx="3.4" ry="1.2" stroke="rgb(154,80,255)"/><ellipse cx="380.0" cy="289.5" rx="3.4" ry="1.2" stroke="rgb(162,77,255)"/></g></g>
<g class="px-l px-l3">
<path class="px-fibre" d="M432 276C480 290 520 270 590 250" pathLength="1"></path>
</g>

<g class="px-call" aria-hidden="true">
<path d="M222 256V120H120" pathLength="1"/><text data-pw-call="market" x="120" y="110">市场信息</text>
<path d="M392 224V92H460" pathLength="1"/><text data-pw-call="research" text-anchor="end" x="460" y="82">多维协作</text>
<path d="M300 352V405H170" pathLength="1"/><text data-pw-call="evidence" x="170" y="402">共享依据</text>
<path d="M560 258V170" pathLength="1"/><text data-pw-call="risk" text-anchor="end" x="590" y="160">风险复核</text>
</g>
</svg>`;
const LANDING_STRATEGY_ART=`<svg data-px-art="fabric" viewBox="0 115 600 285">
<g class="px-l px-l0"><ellipse class="px-ring" cx="300" cy="250" rx="250" ry="92"></ellipse></g>
<g class="px-l px-l1"><g class="px-links" data-px-links><path d="M545.0 268.3Q422.5 156.0 300 186" stroke="rgb(255,75,62)" style="--path-order:0"/><path d="M507.4 301.4Q403.7 156.0 300 186" stroke="rgb(255,107,54)" style="--path-order:1"/><path d="M438.1 326.7Q369.1 156.0 300 186" stroke="rgb(255,138,47)" style="--path-order:2"/><path d="M347.9 340.3Q323.9 156.0 300 186" stroke="rgb(255,166,50)" style="--path-order:3"/><path d="M250.3 340.2Q275.2 156.0 300 186" stroke="rgb(255,191,63)" style="--path-order:4"/><path d="M160.3 326.3Q230.2 156.0 300 186" stroke="rgb(255,216,77)" style="--path-order:5"/><path d="M91.6 300.8Q195.8 156.0 300 186" stroke="rgb(184,232,95)" style="--path-order:6"/><path d="M54.6 267.6Q177.3 156.0 300 186" stroke="rgb(113,247,113)" style="--path-order:7"/><path d="M55.0 231.7Q177.5 156.0 300 186" stroke="rgb(74,247,149)" style="--path-order:8"/><path d="M92.6 198.6Q196.3 156.0 300 186" stroke="rgb(67,230,202)" style="--path-order:9"/><path d="M161.9 173.3Q230.9 143.3 300 186" stroke="rgb(61,213,255)" style="--path-order:10"/><path d="M252.1 159.7Q276.1 129.7 300 186" stroke="rgb(66,171,255)" style="--path-order:11"/><path d="M349.7 159.8Q324.8 129.8 300 186" stroke="rgb(71,128,255)" style="--path-order:12"/><path d="M439.7 173.7Q369.8 143.7 300 186" stroke="rgb(92,101,255)" style="--path-order:13"/><path d="M508.4 199.2Q404.2 156.0 300 186" stroke="rgb(127,89,255)" style="--path-order:14"/><path d="M545.4 232.4Q422.7 156.0 300 186" stroke="rgb(162,77,255)" style="--path-order:15"/></g></g>
<g class="px-l px-l2">
<path class="px-plate px-chip" d="M300 168 362 186 300 204 238 186Z"></path><path class="px-edge" d="M238 186v26l62 18 62-18v-26M300 204v26"></path>
</g>
<g class="px-l px-l3"><g data-px-nodes><path class="px-node" d="M545.0166444603104 261.2775784331456l15 7-15 7-15-7Z"/><path class="px-node" d="M507.3589975878934 294.3913628780756l15 7-15 7-15-7Z"/><path class="px-node" d="M438.1328230467135 319.6812781886831l15 7-15 7-15-7Z"/><path class="px-node" d="M347.87717837383065 333.2971640125814l15 7-15 7-15-7Z"/><path class="px-node" d="M250.33266730123472 333.16612516139423l15 7-15 7-15-7Z"/><path class="px-node" d="M160.3495573965337 319.30811111234476l15 7-15 7-15-7Z"/><path class="px-node" d="M91.62696144379589 293.8328788811906l15 7-15 7-15-7Z"/><path class="px-node" d="M54.627271704941904 260.61880164156963l15 7-15 7-15-7Z"/><path class="px-node" d="M54.9833555396896 224.72242156685436l15 7-15 7-15-7Z"/><path class="px-node" d="M92.64100241210664 191.6086371219244l15 7-15 7-15-7Z"/><path class="px-node" d="M161.8671769532865 166.3187218113169l15 7-15 7-15-7Z"/><path class="px-node" d="M252.1228216261693 152.7028359874186l15 7-15 7-15-7Z"/><path class="px-node" d="M349.66733269876534 152.83387483860577l15 7-15 7-15-7Z"/><path class="px-node" d="M439.6504426034664 166.69188888765527l15 7-15 7-15-7Z"/><path class="px-node" d="M508.3730385562041 192.1671211188094l15 7-15 7-15-7Z"/><path class="px-node" d="M545.3727282950581 225.38119835843028l15 7-15 7-15-7Z"/></g></g>

<g class="px-call" aria-hidden="true">
<path d="M300 160V64H180" pathLength="1"/><text data-pw-call="strategy" x="180" y="54">策略机制</text>
<path d="M528 236V120H560" pathLength="1"/><text data-pw-call="limits" text-anchor="end" x="590" y="110">选择与约束</text>
<path d="M120 312V362H200" pathLength="1"/><text data-pw-call="review" x="40" y="374">复盘记录</text>
</g>
</svg>`;

export function prismLabelSize(width,height,emWidth){
 return Math.min(height*.12,width*.16,width*.36/Math.max(.1,emWidth));
}

export function prismDragRotation(start,dx,dy){
 return {yaw:Math.max(-.85,Math.min(.85,start.yaw+dx*.008)),pitch:Math.max(-.4,Math.min(.4,start.pitch+dy*.006))};
}

export function prismLocalRect(prism,canvas){
 if(prism.width<2||prism.height<2||canvas.width<2||canvas.height<2)return null;
 return {left:prism.left-canvas.left,top:prism.top-canvas.top,width:prism.width,height:prism.height,right:prism.left-canvas.left+prism.width};
}

export function createPhotonicRenderGate(panels,optics,render,onEnter){
 const visible=new Set();let chart=null,timer=0,disposed=false;
 const canRender=()=>!disposed&&!document.hidden&&(panels.some(node=>visible.has(node))||chart&&visible.has(chart));
 const request=()=>{if(timer||!canRender())return;timer=setTimeout(()=>{timer=0;if(canRender())render();},0);};
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){if(entry.isIntersecting)visible.add(entry.target);else visible.delete(entry.target);}
  if(visible.has(optics))onEnter();request();
 });
 for(const node of [...panels,optics])observer.observe(node);
 return {request,
  watchChart(node){if(node===chart)return;if(chart){observer.unobserve(chart);visible.delete(chart);}chart=node;if(chart)observer.observe(chart);},
  get opticsVisible(){return visible.has(optics);},get analysisVisible(){return Boolean(chart&&visible.has(chart));},
  dispose(){disposed=true;clearTimeout(timer);observer.disconnect();visible.clear();}
 };
}

export function createPhotonicWorkbench(container,labelContainer,{getContext,onSelectSymbol,onOpen,reducedMotion=false}={}){
 document.body.dataset.renderer='photonic';
 labelContainer.replaceChildren();
 const root=document.createElement('section');root.className='photonic-workbench';root.setAttribute('data-localized-ui','');
 root.innerHTML=`<div class="pw-stages">${RUN_PHASES.map(([key],i)=>`<div data-run-meter="${key}" style="--phase:${i}"><span>0${i+1}</span><b></b><small></small><div class="pw-stage-instrument"></div><i class="pw-stage-flow" aria-hidden="true"></i></div>`).join('')}</div>
  <div class="pw-optics"><canvas aria-hidden="true"></canvas><div class="pw-inputs">${SOURCES.map(([key,,,icon])=>`<button type="button" data-pw-source="${key}" style="--pw-color:var(--optical-${key})">${uiGlyph(icon)}<span></span><small></small><b class="pw-source-value"></b><i></i><span class="pw-src-tag"></span><span class="pw-src-viz" aria-hidden="true"></span><span class="pw-src-meter" aria-hidden="true"><i></i></span><span class="pw-source-metrics"></span></button>`).join('')}</div>
 <div class="pw-core"><div class="pw-core-subject"></div><div class="pw-prism" role="group" tabindex="0"><canvas aria-hidden="true"></canvas></div><div class="pw-core-state"></div></div>
 <div class="pw-outputs" tabindex="0" role="region" aria-label="${L('研究结果，可独立上下滚动','Research results, scroll independently')}">${['ready','watch','blocked'].map((key,i)=>`<div class="pw-output" data-pw-output="${key}" style="--pw-color:${['var(--pw-ready)','var(--pw-watch)','var(--pw-blocked)'][i]}"><button type="button" class="pw-output-filter" data-pw-filter="${key}"><span></span><b>0</b></button><i aria-hidden="true"></i><div class="pw-out-runs"></div></div>`).join('')}</div></div>
 <section class="pw-lane-summary"><div class="pw-lane-controls pw-runtime-controls"><div class="pw-runtime-heading"><b></b><span></span><a class="brain-entry" data-brain-route="brain" href="${esc(brainEntrySearch())}"></a></div><button type="button" class="pw-patrol" data-pw-patrol aria-pressed="true"></button><div class="pw-runtime-track">${RUN_PHASES.map(([key],i)=>`<button type="button" data-run-phase="${key}" style="--phase:${i};--runtime-color:hsl(${i*52} 88% 65%)" aria-expanded="false" aria-controls="pw-runtime-detail"><span class="pw-runtime-title"><span class="pw-runtime-name"></span><span class="pw-runtime-count" aria-hidden="true"></span></span><span class="pw-runtime-bars" aria-hidden="true"></span><small></small></button>`).join('')}<section id="pw-runtime-detail" class="pw-runtime-detail" hidden><header><span><i></i><span id="pw-runtime-detail-title"></span></span><b></b><button type="button" data-runtime-close hidden>${uiGlyph('close')}</button></header><p class="pw-runtime-measure" hidden></p><div class="pw-runtime-detail-body"></div></section></div></div><dl class="pw-lane-stats">${Array.from({length:4},()=>'<div><dt></dt><dd><span></span><small></small></dd><p></p></div>').join('')}</dl></section>
 <div class="pw-task"><div class="pw-assets" role="group"></div><div class="pw-task-summary"><div class="pw-task-status"></div><button class="pw-task-open" type="button">${uiGlyph('arrow')}</button></div><p class="pw-task-evidence"></p></div>
 <section class="pw-operations" aria-label="${L('AI 协作与策略处理','AI research and strategy operations')}">
 <article class="pw-operation pw-research-operation"><header><h3>${L('协作研究','Collaborative research')}</h3></header><div class="pw-operation-readout pw-research-readout"></div><div class="pw-operation-art">${LANDING_RESEARCH_ART}</div><div class="pw-research-sources"></div></article>
 <article class="pw-operation pw-strategy-operation"><header><h3>${L('策略与保护','Strategy & protection')}</h3><span class="pw-strategy-state"></span></header><div class="pw-operation-readout pw-strategy-readout"></div><div class="pw-operation-art">${LANDING_STRATEGY_ART}</div><ol class="pw-task-route" aria-label="${L('研究与执行进度','Research and execution progress')}"></ol></article>
 </section>`;
 container.replaceChildren(root);
 const meterObserver=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
   target.dataset.inView=String(isIntersecting);
   if(target.matches('.pw-stages'))root.dataset.metersVisible=String(isIntersecting);
  }
 });
 root.querySelectorAll('.pw-stages,.pw-inputs,.pw-runtime-track').forEach(el=>meterObserver.observe(el));
 const runtimeTrack=root.querySelector('.pw-runtime-track'),runtimeDetail=runtimeTrack.querySelector('.pw-runtime-detail'),runtimeBody=runtimeDetail.querySelector('.pw-runtime-detail-body'),runtimeClose=runtimeDetail.querySelector('[data-runtime-close]');
 root.querySelectorAll('.px-rings ellipse').forEach((el,i)=>{el.style.setProperty('--i',i);el.style.setProperty('--diagonal',Math.floor(i/8)+i%8);el.style.color=el.getAttribute('stroke');});
 // Material and light use the original Landing surfaces and paths.
 const svgNS='http://www.w3.org/2000/svg';
 for(const [index,art] of [...root.querySelectorAll('.pw-operation-art>svg')].entries()){
  const defs=document.createElementNS(svgNS,'defs');
  defs.innerHTML=`<linearGradient id="pw-surface-${index}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--plate-light)"/><stop offset=".48" style="stop-color:var(--plate-mid)"/><stop offset="1" style="stop-color:var(--plate-dark)"/></linearGradient>`;
  art.prepend(defs);art.querySelectorAll('.px-plate').forEach(el=>el.style.fill=`url(#pw-surface-${index})`);
 }
 // Scan light is clipped to the original Landing plates, without rebuilding the geometry.
 const researchArt=root.querySelector('.pw-research-operation svg');root.querySelectorAll('.pw-operation-art>svg').forEach(art=>art.setAttribute('viewBox','20 38 580 380'));
 researchArt.querySelectorAll('.px-fibre').forEach(el=>el.remove());
 const bus=document.createElementNS(svgNS,'g');bus.setAttribute('class','pw-packet-bus');
 bus.innerHTML=SOURCES.map(([key],i)=>`<path class="pw-bus-base" d="M418 ${270+i*1.5}L452 ${281+i*1.5}L508 ${249+i*1.5}" pathLength="1" style="--bus-color:var(--optical-${key})"/><path class="pw-bus-packet" d="M418 ${270+i*1.5}L452 ${281+i*1.5}L508 ${249+i*1.5}" pathLength="1" style="--bus-color:var(--optical-${key});--packet:${i}"/>`).join('')+'<path class="pw-review-gate" d="M506 228L552 244L524 262L478 246Z M478 246V255L524 271L552 253V244 M524 262V271"/><path class="pw-gate-core" d="M506 238L531 246L522 252L497 244Z"/>';
 researchArt.querySelector('.px-call').before(bus);

 researchArt.querySelector('defs').insertAdjacentHTML('beforeend','<linearGradient id="pw-scan-light"><stop stop-color="#6fe3ff" stop-opacity="0"/><stop offset=".7" stop-color="#6fe3ff" stop-opacity=".12"/><stop offset=".94" stop-color="#e6fcff" stop-opacity=".85"/><stop offset="1" stop-color="#6fe3ff" stop-opacity="0"/></linearGradient>');
 for(const [i,plate] of [...researchArt.querySelectorAll('.px-die,.px-rplate')].entries()){
  const clip=document.createElementNS(svgNS,'clipPath'),shape=plate.cloneNode(false);shape.removeAttribute('class');shape.removeAttribute('style');clip.id=`pw-scan-clip-${i}`;clip.append(shape);researchArt.querySelector('defs').append(clip);
  const scan=document.createElementNS(svgNS,'g');scan.setAttribute('clip-path',`url(#${clip.id})`);scan.setAttribute('class','px-surface-scan');
  scan.innerHTML=`<rect class="px-scan-light" x="${i?230:40}" y="210" width="120" height="100" fill="url(#pw-scan-light)" style="--scan-delay:${i?'-1.2s':'0s'}"/>`;plate.parentNode.append(scan);
  const edge=plate.cloneNode(false);edge.removeAttribute('style');edge.setAttribute('class','px-perimeter');edge.setAttribute('pathLength','1');edge.setAttribute('aria-hidden','true');plate.parentNode.append(edge);
 }
 root.querySelectorAll('.pw-inputs>[data-pw-source]').forEach((el,i)=>el.style.setProperty('--source-order',i));
 root.querySelectorAll('[data-pw-call]').forEach((el,i)=>el.style.setProperty('--call',i));
 researchArt.querySelector('[data-pw-call=evidence]').setAttribute('y','386');
 root.querySelectorAll('.px-node').forEach((el,i)=>el.style.setProperty('--i',i));
 // Travelling highlights reuse the original Landing paths; they never advance a business stage.
 for(const path of root.querySelectorAll('.px-fibre,.px-links path')){
  const pulse=path.cloneNode(false);pulse.setAttribute('class',path.matches('.px-fibre')?'px-fibre-pulse':'px-link-pulse');
  pulse.setAttribute('pathLength','1');pulse.setAttribute('aria-hidden','true');pulse.style.color=path.getAttribute('stroke')||'#8ae9ff';path.after(pulse);
 }
 // Landing px-card interaction: pointer tilt, a sweep that follows the pointer and lifted layers; touch screens activate cards in view.
 const finePointer=matchMedia('(hover: hover) and (pointer: fine)').matches;let cardObserver=null;let evidenceMark='',freshTimer=0;
 root.querySelectorAll('.pw-operation').forEach(card=>{
  const sweep=document.createElement('i');sweep.className='pw-sweep';sweep.setAttribute('aria-hidden','true');card.prepend(sweep);
  if(!finePointer)return;let frame=0,mx=0,my=0;
  const move=()=>{frame=0;const r=card.getBoundingClientRect();card.style.setProperty('--mx',mx+'px');card.style.setProperty('--my',my+'px');if(!reducedMotion){card.style.setProperty('--ry',((mx/r.width-.5)*5).toFixed(2)+'deg');card.style.setProperty('--rx',((.5-my/r.height)*4).toFixed(2)+'deg');}};
  card.addEventListener('pointerenter',()=>card.classList.add('is-on'));
  card.addEventListener('pointermove',event=>{const r=card.getBoundingClientRect();mx=event.clientX-r.left;my=event.clientY-r.top;frame||=requestAnimationFrame(move);});
  card.addEventListener('pointerleave',()=>{card.classList.remove('is-on');card.style.setProperty('--rx','0deg');card.style.setProperty('--ry','0deg');});
 });
 if(!finePointer){cardObserver=new IntersectionObserver(entries=>entries.forEach(entry=>entry.target.classList.toggle('is-on',entry.isIntersecting)),{rootMargin:'-25% 0px -25% 0px'});root.querySelectorAll('.pw-operation').forEach(card=>cardObserver.observe(card));}
 const canvas=root.querySelector('canvas');
 const decision=document.createElement('section');decision.className='pw-decision';decision.setAttribute('data-localized-ui','');
 const inputBank=document.createElement('section');inputBank.className='pw-input-bank';inputBank.setAttribute('data-localized-ui','');
 inputBank.addEventListener('click',event=>{
  const button=event.target.closest('[data-pw-channel]');if(!button)return;
  source=button.dataset.pwChannel;lastUI='';const context=getContext?.();if(context)renderUI(context);
  if(matchMedia('(max-width:900px)').matches){
   document.querySelector('[data-cockpit-pane=network]')?.click();
   if(event.detail===0)root.querySelector('.pw-inputs [aria-pressed=true]')?.focus();
  }
  redraw=true;
 });
 let decisionStamp='';
 decision.addEventListener('click',event=>{if(event.target.closest('button')&&projection?.task)onOpen?.(projection.task.symbol);});
 let uiTime=1;
 let width=1,height=1,dpr=1,dark=true,clock=0,lastUI='',projection=null,source='trend',output=null,disposed=false,patrol=!matchMedia('(max-width:900px)').matches,patrolElapsed=0,patrolAt=performance.now(),holdUntil=0,completedSymbol='';
 let runtimePhases=[],runtimeButton=null,runtimeAnchor=null,runtimeExpanded=false,runtimeMarkup='';
 document.body.dataset.researchHold='false';
 let redraw=true,lastPaint=0,fps=null,nativeBlock=null,moving=false,wasRunning=false,beamKey='',sway=0;
 const beam=createLandingPhotonicBeam(canvas,reducedMotion);
 const cadence=createPhotonicCadence();
 const stageCadences=new Map(RUN_PHASES.map(([key])=>[key,createPhotonicCadence(key)]));
 const optics=root.querySelector('.pw-optics'),laneTip=document.createElement('div');
 laneTip.className='pw-lane-tip';laneTip.setAttribute('role','tooltip');laneTip.hidden=true;optics.append(laneTip);
 let hoverPoint=null;
 function clearLaneHover(){hoverPoint=null;laneTip.hidden=true;delete optics.dataset.laneActive;beam.clearHover();redraw=true;}
 function showLaneTip(point){
  const index=beam.hover(point.x,point.y),item=projection?.sources[index];
  if(!item){laneTip.hidden=true;delete optics.dataset.laneActive;return;}
  laneTip.textContent=`${L(SOURCES[index][1],SOURCES[index][2])} · ${L(...(STATES[item.status]||STATES.pending))}`;
  laneTip.style.setProperty('--lane-color',`var(--optical-${item.key})`);
  laneTip.style.left=Math.max(8,Math.min(width-224,point.x+12))+'px';laneTip.style.top=Math.max(8,Math.min(height-44,point.y-44))+'px';
  laneTip.hidden=false;optics.dataset.laneActive='true';return item.key;
 }
 optics.addEventListener('pointermove',event=>{
  if(!finePointer||event.pointerType!=='mouse'||event.target.closest('button,.pw-prism')){if(hoverPoint)clearLaneHover();return;}
  const rect=canvas.getBoundingClientRect();hoverPoint={x:event.clientX-rect.left,y:event.clientY-rect.top};showLaneTip(hoverPoint);redraw=true;
 });
 optics.addEventListener('pointerleave',clearLaneHover);
 optics.addEventListener('click',event=>{
  if(!finePointer||event.target.closest('button,.pw-prism')||(event.pointerType&&event.pointerType!=='mouse'))return;
  const rect=canvas.getBoundingClientRect(),key=showLaneTip({x:event.clientX-rect.left,y:event.clientY-rect.top});
  if(key){document.dispatchEvent(new CustomEvent('hive:photonic-source',{detail:key}));document.dispatchEvent(new CustomEvent('hive:workbench-information',{detail:key}));}
 });
 const prismEl=root.querySelector('.pw-prism'),backdrop=document.createElement('canvas'),backdropCtx=backdrop.getContext('2d');
 backdrop.width=800;backdrop.height=1040;
 let rotation={yaw:0,pitch:0},drag=null;
 const turn=()=>{prismEl.dataset.yaw=rotation.yaw.toFixed(3);prismEl.dataset.pitch=rotation.pitch.toFixed(3);redraw=true;paint();};
 prismEl.addEventListener('pointerdown',event=>{if(event.button!==0)return;drag={id:event.pointerId,x:event.clientX,y:event.clientY,...rotation};prismEl.setPointerCapture(event.pointerId);prismEl.dataset.dragging='true';clearLaneHover();});
 prismEl.addEventListener('pointermove',event=>{if(!drag||drag.id!==event.pointerId)return;rotation=prismDragRotation(drag,event.clientX-drag.x,event.clientY-drag.y);turn();});
 const release=()=>{drag=null;delete prismEl.dataset.dragging;};
 prismEl.addEventListener('pointerup',release);prismEl.addEventListener('pointercancel',release);prismEl.addEventListener('lostpointercapture',release);
 prismEl.addEventListener('dblclick',()=>{rotation={yaw:0,pitch:0};turn();});
 prismEl.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','Escape'].includes(event.key))return;event.preventDefault();rotation=['Home','Escape'].includes(event.key)?{yaw:0,pitch:0}:prismDragRotation(rotation,event.key==='ArrowLeft'?-12:event.key==='ArrowRight'?12:0,event.key==='ArrowUp'?-12:event.key==='ArrowDown'?12:0);turn();});
 let lens={word:'',index:'',previous:'',changed:0},lensLayout=null,lensFont='',lensMono='monospace';
 function setLens(word,index){if(lens.word===word&&lens.index===index)return;lens={word,index,previous:lens.word,changed:performance.now()};redraw=true;}
 // The glass refracts this backdrop only: the beam directly behind it plus the current research step, as the Landing headline does.
 function paintLensBackdrop(){
  const pr=lensLayout;if(!pr)return;
  const w=backdrop.width,h=backdrop.height;
  const ctx=backdropCtx,kx=canvas.width/width,ky=canvas.height/height,sx=pr.left*kx,sy=pr.top*ky;
  ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.fillStyle=dark?'#050608':'#eef1f4';ctx.fillRect(0,0,w,h);
  ctx.setTransform(1,0,0,-1,0,h);
  for(const layer of [canvas.previousElementSibling,canvas])if(layer?.tagName==='CANVAS')ctx.drawImage(layer,sx,sy,pr.width*kx,pr.height*ky,0,0,w,h);
  if(dark){const gain=lensGain(),cy=h/2;ctx.globalCompositeOperation='lighter';
   for(const [lw,al] of [[h*.2,.07],[h*.085,.2],[h*.034,.9]]){const g=ctx.createLinearGradient(0,cy-lw/2,0,cy+lw/2);g.addColorStop(0,'rgba(235,245,255,0)');g.addColorStop(.5,`rgba(255,255,255,${al*(.6+.4*gain)})`);g.addColorStop(1,'rgba(235,245,255,0)');ctx.fillStyle=g;ctx.fillRect(0,cy-lw/2,w,lw);}
   for(const [dy,c] of [[-h*.03,'255,75,62'],[-h*.022,'255,216,77'],[h*.022,'61,213,255'],[h*.03,'162,77,255']]){ctx.fillStyle=`rgba(${c},${.3+.25*gain})`;ctx.fillRect(0,cy+dy-h*.004,w,h*.008);}
   ctx.globalCompositeOperation='source-over';}
  const font=lensFont,ink=dark?'245,247,250':'21,28,38',elapsed=performance.now()-lens.changed;
  ctx.setTransform(w/pr.width,0,0,-h/pr.height,0,h);ctx.textAlign='center';ctx.textBaseline='middle';
  const cx=pr.width*.53,cy=pr.height/2;
  const word=(text,alpha,dy)=>{if(!text||alpha<=.01)return;ctx.font=`400 100px ${font}`;const size=prismLabelSize(pr.width,pr.height,ctx.measureText(text).width/100);ctx.globalAlpha=alpha;ctx.fillStyle=`rgb(${ink})`;ctx.font=`450 ${size}px ${font}`;ctx.fillText(text,cx,cy-pr.height*.16+dy);};
  const incoming=!moving||reducedMotion?1:Math.min(1,Math.max(0,(elapsed-100)/180)),outgoing=!moving||reducedMotion?0:Math.max(0,1-elapsed/100);
  word(lens.previous,outgoing*.94,-6*(1-outgoing));word(lens.word,incoming*.94,5*(1-incoming));
  ctx.globalAlpha=.66;ctx.font=`500 ${Math.min(10,pr.width*.057)}px ${lensMono}`;ctx.fillStyle=`rgb(${ink})`;ctx.fillText(L('持续研究','RESEARCH'),cx,cy-pr.height*.32);
  const step=parseInt(lens.index)||0,cell=pr.width*.05;
  for(let i=0;i<6;i++){ctx.globalAlpha=i<step?.75:.15;ctx.fillRect(cx-cell*3+i*cell,cy-pr.height*.265,cell*.65,1);}
  ctx.globalAlpha=.66;ctx.font=`500 ${Math.min(10,pr.width*.055)}px ${font}`;ctx.fillText(getLocale()==='zh'?'AI 交易':'LENSWAVE',cx,cy+pr.height*.29);
  const monitor=projection?.sources.find(item=>item.key===root.dataset.monitor);
  if(monitor){const index=SOURCES.findIndex(item=>item[0]===monitor.key),text=L(SOURCES[index][1],SOURCES[index][2]),phase=cadence.state.time%1.2;ctx.font=`400 100px ${font}`;const size=Math.min(12,pr.width*.36/(ctx.measureText(text).width/100));ctx.font=`400 ${size}px ${font}`;ctx.globalAlpha=.78*(moving&&cadence.state.rate>.02?Math.min(1,phase/.18,(1.2-phase)/.18):1);ctx.fillText(text,cx,cy+pr.height*.13);}
  ctx.globalAlpha=1;
 }
 // Light meeting the glass: soft glows where the white beam enters and leaves the lens.
 function lensGain(){const p=projection;if(!p?.task)return .25;const ratio=p.total?p.received/p.total:0,base=.35+.65*ratio;return p.task.phase==='complete'?1:base*(reducedMotion?1:.88+.12*Math.sin(cadence.state.time*2.1));}
 function paintLensGlow(){
  const pr=lensLayout;if(!pr||!dark)return;
  const ctx=canvas.getContext('2d'),y=pr.top+pr.height/2,inset=pr.width*.2,pulse=reducedMotion?1:.82+.18*Math.sin(cadence.state.time*1.7);
  ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalCompositeOperation='lighter';
  for(const x of [pr.left+inset,pr.right-inset]){const g=ctx.createRadialGradient(x,y,0,x,y,34);g.addColorStop(0,`rgba(235,245,255,${.42*pulse})`);g.addColorStop(.35,`rgba(200,222,255,${.12*pulse})`);g.addColorStop(1,'rgba(200,222,255,0)');ctx.fillStyle=g;ctx.fillRect(x-36,y-36,72,72);}
  ctx.restore();
 }
 function resize(){
  if(disposed)return;
  // Cache canvas-relative geometry before writes; scrolling does not change the optical alignment.
  const r=canvas.getBoundingClientRect(),pr=prismEl.getBoundingClientRect(),pw=prismEl.clientWidth,ph=prismEl.clientHeight,style=getComputedStyle(root);
  lensLayout=prismLocalRect(pr,r);lensFont=style.fontFamily;lensMono=style.getPropertyValue('--mono')||'monospace';
  const side=el=>{const b=el?.getBoundingClientRect();return b&&b.width&&b.top<r.top+r.height/2&&b.bottom>r.top+r.height/2?b:null;};
  const li=side(root.querySelector('.pw-inputs')),ro=side(root.querySelector('.pw-outputs'));
  width=Math.max(1,r.width);height=Math.max(1,r.height);dpr=Math.min(devicePixelRatio||1,1.5);
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);beam.resize(width,height,dpr);redraw=true;
  if(pw>1&&ph>1)nativeBlock?.resize(pw,ph,Math.min(Math.max(devicePixelRatio||1,2),2.5));
  beam.setInsets(li?li.right-r.left+10:0,ro?r.right-ro.left+10:0,li?li.top-r.top+2:null,li?li.bottom-r.top-2:null);
 }
 const observer=new ResizeObserver(resize);for(const el of [root.querySelector('.pw-optics'),canvas,prismEl])observer.observe(el);
 const restoreLayout=()=>{patrolAt=performance.now();if(document.hidden){root.dataset.motionEnabled='false';cadence.update(0,false);for(const stage of stageCadences.values())stage.update(0,false);root.dataset.motionRate='0.000';syncPhotonicCadence(root,0,false);}else resize();};
 document.addEventListener('hive:locale',resize);document.addEventListener('visibilitychange',restoreLayout);document.fonts?.addEventListener('loadingdone',resize);
 function setTheme(){dark=document.documentElement.dataset.theme==='dark';root.dataset.dark=String(dark);resize();}
 function paint(){if(disposed||document.hidden||!renderGate.opticsVisible||width<2)return;beam.render(clock,projection?.sources||[],dark,Boolean(projection?.completed),{key:beamKey,phase:projection?.task?.phase||'idle',running:moving,rate:cadence.state.rate});paintLensGlow();if(nativeBlock){paintLensBackdrop();if(!reducedMotion&&!drag&&moving)sway=Math.sin(cadence.state.time*.36)*.045;nativeBlock.render(cadence.state.time,lensGain(),rotation.yaw+(drag?0:sway),rotation.pitch);prismEl.dataset.renderYaw=(rotation.yaw+(drag?0:sway)).toFixed(4);}redraw=false;}
 function refreshRuntimeDetail(){
  if(!runtimeButton)return;
  const phase=runtimePhases.find(item=>item.key===runtimeButton.dataset.runPhase);if(!phase)return;
  const summary=phase.summary||photonicPhaseSummary(phase.key,getContext().tasks);
  const slot=runtimeAnchor?.closest('[data-run-slot]'),index=slot?Number(slot.dataset.runSlot):null;
  const state=summary.state==='waiting'?(summary.basis==='assets'?L('等候行情','Awaiting market data'):summary.basis==='roles'?L('等待回执','Awaiting confirmation'):L('等待任务','Awaiting tasks')):L(...({active:['处理中','Processing'],partial:['部分完成','Partially complete'],done:['已完成','Complete']}[summary.state]));
  runtimeDetail.hidden=false;runtimeDetail.dataset.view=runtimeExpanded?'list':'preview';runtimeDetail.dataset.phase=phase.key;
  runtimeDetail.style.setProperty('--runtime-color',runtimeButton.style.getPropertyValue('--runtime-color'));
  runtimeDetail.setAttribute('role',runtimeExpanded?'region':'tooltip');
  if(runtimeExpanded)runtimeDetail.setAttribute('aria-labelledby','pw-runtime-detail-title');else runtimeDetail.removeAttribute('aria-labelledby');
  runtimeBody.tabIndex=runtimeExpanded?0:-1;
  runtimeDetail.querySelector('#pw-runtime-detail-title').textContent=L(phase.zh,phase.en);
  runtimeDetail.querySelector('header b').textContent=state;
  const measure=runtimeDetail.querySelector('.pw-runtime-measure');measure.hidden=!phase.summary;
  if(phase.summary)measure.textContent=liveRuntimeMeasure(phase);
  runtimeClose.hidden=!runtimeExpanded;runtimeClose.setAttribute('aria-label',L('关闭阶段详情','Close stage details'));
  const markup=phase.summary?photonicRuntimeReadings(phase,index,runtimeExpanded):`<div class="pw-runtime-assets" aria-label="${esc(summary.assets.map(a=>a.symbol).join(', '))}">${summary.assets.slice(0,8).map(asset=>`<span data-state="${asset.state}" title="${esc(asset.symbol)}">${tokenIcon(asset.symbol,{size:27})}</span>`).join('')}${summary.assets.length>8?`<span class="pw-runtime-more">+${summary.assets.length-8}</span>`:''}</div><div class="pw-runtime-progress"><i style="width:${summary.progress}%"></i></div><dl><div><dt>${L('处理中','Processing')}</dt><dd>${summary.active}</dd></div><div><dt>${L('已完成','Complete')}</dt><dd>${summary.done}<small> / ${summary.assets.length}</small></dd></div></dl>`;
  if(markup!==runtimeMarkup){runtimeBody.innerHTML=markup;runtimeMarkup=markup;}
  if(runtimeExpanded){
   const columns=getComputedStyle(runtimeTrack).gridTemplateColumns.split(' ').length;
   runtimeDetail.style.gridRow=String(Math.floor(runtimePhases.indexOf(phase)/columns)+2);
  }else{
   runtimeDetail.style.removeProperty('grid-row');
   const track=runtimeTrack.getBoundingClientRect(),anchor=(slot||runtimeButton).getBoundingClientRect(),w=runtimeDetail.offsetWidth,h=runtimeDetail.offsetHeight;
   const left=Math.max(0,Math.min(track.width-w,anchor.left-track.left+(anchor.width-w)/2)),above=anchor.top-h-10;
   runtimeDetail.style.left=left+'px';runtimeDetail.style.top=((above>=12?above:anchor.bottom+10)-track.top)+'px';
  }
 }
 function hideRuntime(restoreFocus=false){
  if(!runtimeButton)return;
  if(restoreFocus)runtimeButton.focus({preventScroll:true});
  runtimeButton.setAttribute('aria-expanded','false');runtimeButton.removeAttribute('aria-describedby');
  runtimeDetail.hidden=true;runtimeButton=null;runtimeAnchor=null;runtimeExpanded=false;
 }
 function showRuntime(button,anchor=button,expanded=false){
  if(runtimeButton===button&&runtimeAnchor===anchor&&runtimeExpanded===expanded)return;
  hideRuntime();
  runtimeButton=button;runtimeAnchor=anchor;runtimeExpanded=expanded;
  button.setAttribute('aria-expanded','true');
  if(!expanded)button.setAttribute('aria-describedby',runtimeDetail.id);
  refreshRuntimeDetail();runtimeBody.scrollTop=0;
 }
 function renderUI(context){
   const {research,focus,tasks,trade,marketRows}=context;projection=photonicProjection(research,focus,tasks,trade,marketRows);
  const {task,sources,buckets,stages,execution}=projection;
  const live=projection.mode==='live_readonly',runtime=photonicRuntime(research,tasks),job=live?photonicResearchJobView(task,context.researchJob,context.researchIdentity):null,phaseLabel=job?.label||(task?.phase==='complete'&&live?L('行情观察完成','Market observation complete'):task?L(...PHASES[task.phase]):L('等待线索','Listening'));
  const adopted=photonicCoverage(projection,'evidence'),evidenceSummary={used:adopted.count,total:adopted.total};
   root.dataset.motionEnabled=String(moving&&!document.hidden);
   root.dataset.liveObservation=String(live);
   cadence.observe(task?[task]:[],moving&&!document.hidden);
   root.dataset.motionRate=cadence.state.rate.toFixed(3);root.dataset.motionClock=cadence.state.time.toFixed(3);
   root.dataset.motionState=cadence.state.mode;
   for(const [key,stage] of stageCadences)stage.observe(live?runtime.find(phase=>phase.key===key).motionTasks:tasks,moving&&!document.hidden);
   root.querySelectorAll('[data-run-meter],[data-run-phase]').forEach(el=>{const state=stageCadences.get(el.dataset.runMeter||el.dataset.runPhase).state;el.dataset.motionRate=state.rate.toFixed(3);el.dataset.motionClock=state.time.toFixed(3);el.dataset.motionState=state.mode;});
   const currentMonitor=photonicMonitorSource(sources,cadence.state.time)||'';
   if(root.dataset.monitor!==currentMonitor){root.dataset.monitor=currentMonitor;root.querySelectorAll('[data-pw-source]').forEach(el=>{el.dataset.monitoring=String(el.dataset.pwSource===currentMonitor);});}
   container.dataset.motionTime=clock.toFixed(3);container.dataset.strands='64';
  prismEl.setAttribute('aria-label',L('光学棱镜：拖动或方向键旋转，双击或 Home 归位','Optical prism: drag or arrow keys to rotate; double-click or Home to reset'));prismEl.title=L('拖动旋转 · 双击归位','Drag to rotate · Double-click to reset');
  const nextBeamKey=task?`${task.symbol}:${task.version}`:'';
  if(nextBeamKey!==beamKey){beamKey=nextBeamKey;clearLaneHover();}else if(hoverPoint)showLaneTip(hoverPoint);
  const sourceData=document.querySelector('.ops-source-data');if(sourceData&&!inputBank.isConnected)sourceData.append(inputBank);
  const consoleHost=document.querySelector('.console-scroll .ops-information-panel');if(consoleHost&&!decision.isConnected)consoleHost.prepend(decision);
  const decisionKey=[task?.symbol,task?.phase,task?.title,task?.thesis,task?.version,execution,document.documentElement.lang].join('|');
  if(decisionStamp!==decisionKey){
   decisionStamp=decisionKey;decision.hidden=!task;
   const outcome=task?photonicOutcome(task):'research';decision.dataset.outcome=outcome;
   const headline=outcome==='ready'?L('有可跟进的机会','An opportunity to review'):outcome==='blocked'?L('暂缓，先确认信息','On hold for more evidence'):outcome==='watch'?L('继续观察','Keep watching'):L('正在比较多方信息','Comparing evidence');
   decision.innerHTML=task?`<div class="pw-decision-asset">${tokenIcon(task.symbol,{size:24})}<b>${esc(task.symbol)}</b><span>${projection.linked?L('已关联执行','Execution linked'):L('当前判断','Current finding')}</span></div><h3>${headline}</h3><p>${esc(t(task.phase==='complete'?task.thesis:L(...PHASES[task.phase])))}</p><button type="button">${outcome==='ready'?L('查看并选策略','Review & choose strategy'):L('查看研究','Review research')}${uiGlyph('arrow')}</button>`:'';
  }
  const stamp=[document.documentElement.lang,research.mode,source,output,task?.symbol,task?.phase,task?.version,task?.title,task?.progress,job?.signature,execution,Math.floor(research.time/1.5),tasks.map(item=>[item.symbol,item.phase,item.version].join(':')).join(','),sources.map(item=>item.signature).join(','),stages.map(s=>s.state).join(',')].join('|');
  if(lastUI===stamp){syncPhotonicCadence(root,cadence.state.rate,moving&&!document.hidden);return;}lastUI=stamp;redraw=true;
  const channels=projection.channels,channelStamp=[document.documentElement.lang,research.mode,task?.symbol,source,...channels.map(item=>[item.text,item.status,item.asOf,item.provider].join(':'))].join('|');
  if(inputBank.dataset.stamp!==channelStamp){
   inputBank.dataset.stamp=channelStamp;
   const opened=inputBank.querySelector('details')?.open,restoreFocus=captureProductFocus(inputBank),focusedChannel=inputBank.contains(document.activeElement)?document.activeElement.dataset.channelId:null;
   const oldValues=new Map([...inputBank.querySelectorAll('[data-channel-id]')].map(el=>[el.dataset.channelId,el.dataset.value]));
   inputBank.innerHTML=`<header><b>${live?L('行情与证据','Markets & evidence'):L('18 路研究','18 research channels')}</b><span>${esc(task?.symbol||'')}</span><details><summary aria-label="${L('输入资料来源','Input sources')}">i</summary><div><b>${live?L('行情来源','Market sources'):L('数据中心资料','Data Center records')}</b><span>${live?esc(channels.find(item=>item.asOf)?.asOf||'—'):SNAPSHOT}</span><p>${live?L('按各来源原时间展示；背景参考不等于核验结论，缺项显示 —。','Original source times are retained. Context is not a verified conclusion; missing fields show —.'):L('行情与美元、利率取自市场扫描的已收盘日线；其余来源与协作流程为模拟。缺少数据时显示 —。','Prices, dollar and yields use the scanner’s closed daily candles. Other sources and collaboration are simulated. Missing fields show —.')}</p></div></details></header>`+
    SOURCES.map(([key,zh,en],index)=>`<section class="pw-channel-group" data-pw-group="${key}" style="--pw-channel-color:var(--optical-${key})"><header><span>${L(zh,en)}</span><i>${channels.filter(item=>item.source===key&&channelAvailable(item)).length}/3</i></header>${channels.filter(item=>item.source===key).map(item=>{
     const points=item.series?.slice(-18),min=points?.length?Math.min(...points):0,max=points?.length?Math.max(...points):1;
     const path=points?.map((v,i)=>`${i?'L':'M'}${i*2.6},${18-(v-min)/(max-min||1)*14}`).join('');
     return `<button type="button" data-channel-id="${item.id}" data-pw-channel="${key}" data-value="${esc(item.text)}" data-status="${item.status}" data-direction="${item.direction||'flat'}" aria-pressed="${source===key}" title="${esc([L(item.zh,item.en),item.provider,item.origin==='background'?(item.timeBasis==='retrieval-time'?L('获取时间','Retrieved at'):L('数据时间','Source time')):null,item.asOf||L('当前图表','Current chart')].filter(Boolean).join(' · '))}"><span>${L(item.zh,item.en)}</span>${path?`<svg viewBox="0 0 46 22" aria-hidden="true"><path d="${path}"/></svg>`:'<i class="pw-channel-signal" aria-hidden="true"></i>'}<b>${esc(item.text)}</b></button>`;
    }).join('')}</section>`).join('');
   if(opened)inputBank.querySelector('details').open=true;
   restoreFocus();if(focusedChannel)[...inputBank.querySelectorAll('[data-channel-id]')].find(el=>el.dataset.channelId===focusedChannel)?.focus({preventScroll:true});
   if(!reducedMotion&&!document.hidden)for(const el of inputBank.querySelectorAll('[data-channel-id]'))if(oldValues.has(el.dataset.channelId)&&oldValues.get(el.dataset.channelId)!==el.dataset.value){el.animate([{background:'color-mix(in srgb,var(--pw-channel-color) 16%,transparent)'},{background:'transparent'}],{duration:380,easing:'ease-out'});}
  }
  root.querySelectorAll('.pw-stages>div').forEach((el,i)=>{
   const phase=runtime[i];el.querySelector('b').textContent=L(phase.zh,phase.en);el.querySelector('b').title=L(phase.zh,phase.en);
   el.querySelector('small').textContent=live?liveRuntimeMeasure(phase):phase.tasks.length?`${phase.tasks.length} ${L('项','assets')}`:'';
   el.dataset.active=String(live?phase.summary.state!=='waiting':phase.tasks.length>0);el.dataset.processing=String(live?phase.summary.active>0:phase.key!=='complete'&&phase.tasks.some(t=>!t.executionWaiting));el.dataset.current=String(live?Boolean(task&&(observedMarket(task)?phase.key==='complete':phase.key==='collect')):phase.key===task?.phase);el.style.setProperty('--stage-progress',`${live?phase.summary.progress:phase.roles.filter(role=>role.state==='done'||role.state==='active').length/18*100}%`);
   const meter=el.querySelector('.pw-stage-instrument');
   const markup=photonicStageMeter(phase,tasks);updatePhotonicMeter(meter,markup,moving&&!reducedMotion&&!document.hidden&&root.dataset.metersVisible==='true'&&document.documentElement.dataset.reducedMotion!=='true'&&root.dataset.phase!=='idle');
  });
  root.querySelector('.pw-research-operation h3').textContent=L('协作研究','Collaborative research');
  root.querySelector('.pw-strategy-operation h3').textContent=L('策略与保护','Strategy & protection');
  root.querySelector('.pw-operations').setAttribute('aria-label',L('AI 协作与策略处理','AI research and strategy operations'));
  const monitorIndex=SOURCES.findIndex(item=>item[0]===root.dataset.monitor),monitorSource=SOURCES[Math.max(0,monitorIndex)],monitor=sources[Math.max(0,monitorIndex)];
  const callouts={market:[`${task?.symbol||'—'} · ${L('市场信息','Market inputs')}`,channels[0]?.text||'—'],research:[L('多维协作','Shared research'),`${L(monitorSource[1],monitorSource[2])} · ${L(...(STATES[monitor?.status]||STATES.pending))}`],evidence:[L('共享依据','Shared evidence'),`${evidenceSummary.used} / ${evidenceSummary.total} ${L('已采用','used')}`],risk:[L('风险复核','Risk review'),L(...(STATES[sources[5]?.status]||STATES.pending))],strategy:[L('策略机制','Strategy core'),`${buckets.ready.length} ${L('项候选待评估','candidates to assess')}`],limits:[L('选择与约束','Selection & limits'),projection.linked?L('关联执行保护','Linked protection'):L('研究与预警','Research & alerts')],review:[live?L('技术观察','Technical observations'):L('复盘记录','Review records'),`${projection.completed} / ${tasks.length} ${live?L('已观察','observed'):L('已汇总','reviewed')}`]};
  root.querySelectorAll('[data-pw-call]').forEach(text=>{const values=callouts[text.dataset.pwCall],key=values.join('|');if(text.dataset.content!==key){text.dataset.content=key;const x=text.getAttribute('x');text.innerHTML=`<tspan x="${x}">${esc(values[0])}</tspan><tspan class="pw-call-value" x="${x}" dy="17">${esc(values[1])}</tspan>`;}text.closest('g').dataset.monitor=monitorSource[0];});
  const laneControls=root.querySelector('.pw-lane-controls'),tracked=document.querySelector('[data-terminal-filter="tracked"][aria-pressed="true"]'),auto=patrol&&!tracked&&tasks.length>1;
  root.dataset.patrol=String(auto);document.body.dataset.researchPatrol=String(auto);
  const brainEntry=laneControls.querySelector('.pw-runtime-heading .brain-entry');
  brainEntry.textContent=L(...BRAIN_PAGE_NAME)+' ↗';
  laneControls.querySelector('.pw-runtime-heading b').textContent=L('运行光谱','LensWave runtime');laneControls.querySelector('.pw-runtime-heading span').textContent=job?.heading||(live?L('行情观察','Market observation'):`18 ${L('角色','roles')} × 6 ${L('阶段','stages')}`);
  const patrolButton=root.querySelector('[data-pw-patrol]');patrolButton.textContent=auto&&holdUntil?L('阅读中 · 继续轮巡','Reading · Resume patrol'):auto?`${L('轮巡中','Patrol')} · ${task?.symbol||'—'} · ${L('持续研究','Researching')}`:L('固定标的 · 开启轮巡','Pinned · Start patrol');patrolButton.setAttribute('aria-pressed',String(auto));
  document.querySelectorAll('[data-insight-patrol]').forEach(button=>{button.textContent=auto&&holdUntil?L('继续轮巡','Resume patrol'):auto?L('自动轮巡','Auto patrol'):L('固定标的','Pinned asset');button.setAttribute('aria-pressed',String(auto));});
  runtimePhases=runtime;
  laneControls.querySelectorAll('[data-run-phase]').forEach((button,i)=>{
   const phase=runtime[i],name=L(phase.zh,phase.en);
   button.querySelector('.pw-runtime-name').textContent=`0${i+1} ${name}`;
   button.querySelector('.pw-runtime-count').textContent=live?`${phase.summary.done}/${phase.summary.total}`:'';
   button.querySelector('small').textContent=live?(phase.key==='collect'?L('距 EMA20 · ±3 ATR','EMA20 distance · ±3 ATR'):phase.key==='complete'?'RSI 14 · 0–100':phase.key==='queued'?L('等待接入回执','Awaiting connection confirmation'):L('等待就绪回执','Awaiting readiness confirmation')):phase.tasks.length?phase.tasks.map(item=>item.symbol).join(' · '):L('等待任务','Awaiting tasks');
   button.setAttribute('aria-label',name+' · '+(live?liveRuntimeMeasure(phase)+' · '+L('展开详情，左右键逐项查看','Open details or use the arrow keys to inspect each item'):`${phase.tasks.length} ${L('项任务；方向键查看18个角色','tasks; arrow keys inspect 18 roles')}`));
   const bars=button.querySelector('.pw-runtime-bars');
   const assets=phase.summary?.basis==='assets';
   const slots=assets?phase.summary.assets:phase.roles;
   bars.dataset.basis=assets?'assets':'roles';
   if(live)bars.dataset.graphic=phase.key;else delete bars.dataset.graphic;
   if(bars.children.length!==slots.length)bars.innerHTML=slots.map((_,j)=>`<i data-run-slot="${j}" style="--role:${j}"></i>`).join('');
   slots.forEach((slot,j)=>{
    const bar=bars.children[j];bar.dataset.state=slot.state;
    const reading=slot.reading;
    if(reading)bar.style.setProperty('--reading-y',reading.level+'%');else bar.style.removeProperty('--reading-y');
    bar.toggleAttribute('data-measured',Boolean(reading));
    if(assets)bar.dataset.symbol=slot.symbol;else delete bar.dataset.symbol;
    if(live)bar.title=liveRuntimeRow(phase,slot).join(' · ');else bar.removeAttribute('title');
   });
  });
  refreshRuntimeDetail();
  const available=channels.filter(channelAvailable).length,roles=research.groups?.flatMap(group=>group.roles).length||0;
  const summaryMetrics=[
   [L('研究输入','Research inputs'),available,'/ 18',`${task?.symbol||'—'} · ${sources.filter(item=>item.available>0).length} / 6 ${L('来源域','source groups')}`],
   [live?L('行情观察完成','Market observations checked'):L('研究完成','Research reviewed'),projection.completed,`/ ${tasks.length}`,live?job?.heading||L('技术观察，尚无当前 AI 报告','Technical observations; no current AI report'):`${roles} ${L('研究角色','research roles')} · ${tasks.length-projection.completed} ${L('进行中','in progress')}`],
   [L('机会候选','Opportunities'),buckets.ready.length,L('项',buckets.ready.length===1?'asset':'assets'),`${buckets.watch.length} ${L('观察','monitoring')} · ${buckets.blocked.length} ${L('待复核','need review')}`],
   [L('执行状态','Execution status'),channels.find(item=>item.id==='authorization')?.text||'—','',task?`${task.symbol} · ${projection.linked?L('已关联执行任务','Execution linked'):L('研究与预警','Research & alerts')}`:L('尚未选择研究资产','No research asset selected')]
  ];
  root.querySelectorAll('.pw-lane-stats>div').forEach((card,i)=>{const [label,value,unit,note]=summaryMetrics[i];card.querySelector('dt').textContent=label;card.querySelector('dd>span').textContent=value;card.querySelector('dd>small').textContent=unit;card.querySelector('p').textContent=note;});
  root.querySelectorAll('.pw-inputs>[data-pw-source]').forEach((button,i)=>{
   const item=sources[i];button.setAttribute('aria-pressed',String(source===item.key));button.dataset.status=item.status;
   button.querySelector('span').textContent=L(SOURCES[i][1],SOURCES[i][2]);button.querySelector('small').textContent=item.status==='na'?L('不适用','N/A'):`${item.available}/3`;
   const fields=channels.filter(field=>field.source===item.key),field=fields.find(field=>field.status==='context'&&field.available)||fields[0];
   const valueEl=button.querySelector('.pw-source-value'),nextValue=field?.text||'—';
   const reading=[task?.symbol,field?.id,document.documentElement.lang].join('|');
   const changed=button._pwReading===reading&&valueEl.textContent!==nextValue;
   button._pwReading=reading;
   if(changed&&field&&channelAvailable(field)&&moving&&!document.hidden&&button.parentElement.dataset.inView==='true')valueEl.animate([{textShadow:'0 0 9px var(--pw-color)'},{textShadow:'0 0 0 transparent'}],{id:'pw-reading-change',duration:500,easing:'ease-out'});
   valueEl.textContent=nextValue;valueEl.dataset.label=field?.status==='context'?L(field.zh,field.en):live&&item.key==='depth'?L('价差','Spread'):L(...({trend:['收盘','Close'],depth:['持仓','OI'],chain:['净流向','Flows'],macro:['事件','Events'],social:['消息','News'],risk:['清算 24h','Liq 24h']}[item.key]));
   const detail=button.querySelector('.pw-source-metrics');
   const shortLabels={change:['单日','Day'],volume:['交易日','Session'],funding:['费率 / 8h','Funding / 8h'],ratio:['多空比','Long / short'],whales:['大额转账','Transfers'],activity:['活跃地址','Active'],dollar:['美元指数','DXY'],yield:['美债 10Y','10Y yield'],posts:['社媒观点','Social posts'],sources:['出处核验','Source checks'],risk:['风险资料','Evidence'],authorization:['交易状态','Trading']};
   const detailHTML=fields.filter(item=>item!==field).map(field=>`<span data-status="${field.status}"><small>${L(...(field.status==='context'?[field.zh,field.en]:shortLabels[field.id]||[field.zh,field.en]))}</small><b>${esc(field.text)}</b></span>`).join('');
   if(detail.innerHTML!==detailHTML)detail.innerHTML=detailHTML;
   if(item.key==='trend'&&(!live||item.available)){valueEl.dataset.origin='D1';valueEl.title=L('与市场离散图同源的已收盘日线','Same closed daily candle as the market map')+' · '+(field?.asOf||'—');}else if(live&&item.key==='depth'&&item.available){valueEl.dataset.origin='SPOT';valueEl.title=L('Binance 现货前 100 档；±1% 以中间价为基准，≥ 表示未覆盖完整范围；时间为请求收取时间。','Binance Spot top 100 levels; ±1% from midpoint. ≥ is a lower bound where coverage is incomplete. Time is receipt time.')+' · '+field.asOf;}else if(live&&item.status==='context'){valueEl.dataset.origin='CTX';valueEl.title=[field.provider,field.timeBasis==='retrieval-time'?L('获取时间','Retrieved at'):L('数据时间','Source time'),field.asOf,item.text].join(' · ');}else if(live){valueEl.dataset.origin='';valueEl.title=item.text;}else{valueEl.dataset.origin=L('模拟','SIM');valueEl.title=L('模拟研究资料，不代表已接通实时数据','Simulated research input, not a connected live source');}
   button.dataset.available=String(item.available>0);
   button.dataset.sampling=String(!task?.executionWaiting&&['collect','verify'].includes(task?.phase)&&item.available>0);
   button.querySelector('.pw-src-tag').textContent=live?item.status==='na'?L('不适用','N/A'):item.status==='context'?L('背景参考','Context'):item.available?L('已核对','Checked'):L('未接入','Not connected'):item.available?L(...({retain:['已采用','Reviewed'],collected:['已收集','Collected'],context:['背景参考','Context'],conflict:['有分歧','Conflicting'],missing:['待补充','Missing'],pending:['收集中','Collecting']}[item.status]||['收集中','Collecting'])):L('不适用','N/A');
   const weight=({retain:1,collected:.8,context:.6,conflict:.45,missing:.3,pending:.5,na:0}[item.status]??.3)*Math.min(1,item.available/3);
   button.style.setProperty('--pw-meter',(weight*100).toFixed(0)+'%');
   const series=channels.filter(channel=>channel.source===item.key&&channel.series?.length).map(channel=>channel.series)[0];
   const tail=series?.slice(-14)||null;
   const graphic=photonicSourceGraphic(item.key,fields,tail||[]),viz=button.querySelector('.pw-src-viz');
   if(viz._pwGraphic!==graphic){viz._pwGraphic=graphic;viz.innerHTML=graphic;}
   button.title=field?[L(field.zh,field.en),field.text,L(...(STATES[item.status]||STATES.pending)),field.provider,field.timeBasis==='retrieval-time'?L('获取时间','Retrieved at'):null,field.asOf].filter(Boolean).join(' · '):L('尚无这项数据','No data for this source');
  });
  const labels={ready:L('机会候选','Opportunities'),watch:L('持续观察','Monitoring'),blocked:L('需要复核','Needs review')};
  for(const group of root.querySelectorAll('[data-pw-output]')){const key=group.dataset.pwOutput,filter=group.querySelector('.pw-output-filter');filter.querySelector('span').textContent=labels[key];filter.querySelector('b').textContent=buckets[key].length;filter.setAttribute('aria-pressed',String(output===key));filter.disabled=buckets[key].length===0;group.dataset.empty=String(filter.disabled);group.dataset.selected=String(output===key);
   const runs=group.querySelector('.pw-out-runs'),list=buckets[key],runStamp=[document.documentElement.lang,...list.map(item=>[item.symbol,item.version,item.phase,Math.round(item.progress),item.executionWaiting,item.title,item.thesis,item.reason,item.next,item.evidence.map(e=>e.key+e.status).join(',')].join(':'))].join('|');
   if(runs.dataset.stamp!==runStamp){const focusedAsset=runs.contains(document.activeElement)?document.activeElement.closest('[data-pw-result]')?.dataset.pwResult:null,restore=captureProductFocus(runs);runs.dataset.stamp=runStamp;runs.innerHTML=list.map(photonicResultRow).join('');const next=focusedAsset?[...runs.querySelectorAll('[data-pw-result]')].find(el=>el.dataset.pwResult===focusedAsset):null;if(next)next.focus({preventScroll:true});else restore();}
   list.forEach((item,k)=>{const row=runs.children[k];if(row)row.dataset.working=String(item.phase!=='complete');});}
  root.querySelector('.pw-core-subject').textContent='';
  {const steps={queued:['寻迹','Discover'],collect:['捕捉','Capture'],verify:['核验','Verify'],queuedCore:['汇聚','Converge'],core:['研判','Assess']},order=['queued','collect','verify','queuedCore','core','complete'];
   const done=task?.phase==='complete'?(live?['观察','Observe']:projection.linked?['执行','Execute']:task.outcome==='candidate'?['发现','Signal']:task.outcome==='watch'?['追踪','Track']:['复核','Review']):null;
   const label=task?done||steps[task.phase]||steps.queued:['待命','Idle'];
   setLens(job?.word||L(...label),live?L('只读','Read-only'):task?`0${Math.max(1,order.indexOf(task.phase)+1)} / 06`:'00 / 06');}
  root.querySelector('.pw-core-state').innerHTML=`<b>${lens.index}</b><span>${phaseLabel}</span>`;root.querySelector('.pw-core-state').title=job?.headline||'';root.dataset.researchJob=job?.status||'none';
  const visible=output?tasks.filter(item=>buckets[output].includes(item)):tasks;
  const assets=root.querySelector('.pw-assets'),assetStamp=visible.map(item=>`${item.symbol}:${item.phase}:${item.outcome}:${task?.symbol===item.symbol}`).join('|');
  if(assets.dataset.stamp!==assetStamp){const focusedAsset=assets.contains(document.activeElement)?document.activeElement.dataset.pwAsset:null;assets.dataset.stamp=assetStamp;assets.setAttribute('aria-label',L('选择研究资产','Select research asset'));assets.innerHTML=visible.length?visible.map(item=>`<button type="button" data-pw-asset="${esc(item.symbol)}" aria-pressed="${task?.symbol===item.symbol}" data-outcome="${item.phase==='complete'?item.outcome:'working'}">${tokenIcon(item.symbol,{size:20})}<span>${esc(item.symbol)}</span><i></i></button>`).join(''):`<span class="pw-empty">${L('当前没有这类资产','No assets in this group')}</span>`;if(focusedAsset)[...assets.querySelectorAll('[data-pw-asset]')].find(el=>el.dataset.pwAsset===focusedAsset)?.focus({preventScroll:true});}
  const status=root.querySelector('.pw-task-status'),open=root.querySelector('.pw-task-open');
  status.innerHTML=task?`<span class="pw-status-light" data-phase="${task.phase}" data-outcome="${task.outcome}"></span><b>${esc(t(task.phase==='complete'?task.title:L(...PHASES[task.phase])))}</b><span>${task.phase==='complete'?(live?L('已观察','Observed'):L('已汇总','Reviewed')):Math.round(task.progress)+'%'} </span>`:`<b>${L('等待研究任务','Waiting for research')}</b>`;
  open.hidden=!task;open.innerHTML=`${task?photonicResult(task).action:L('研究详情','Research details')}${uiGlyph('arrow')}`;
  const item=sources.find(s=>s.key===source),evidence=root.querySelector('.pw-task-evidence');
  evidence.innerHTML=task?`<span data-status="${item.status}">${L(...(STATES[item.status]||STATES.pending))}</span><span>${esc(t(item.text||L('正在收集这项信息','Collecting this source')))}</span>`:L('从数据中心或 AI 信号加入追踪，开始持续观察。','Watch an asset from Data or AI Signals to follow its research.');
  const steps=[[L('收集','Collect'),stages[0]?.state],[L('判断','Review'),stages[1]?.state],[L('策略','Strategy'),stages[2]?.state],[L('保护','Protect'),stages[3]?.state],[L('执行','Execute'),stages[4]?.state],[L('结果','Results'),stages[5]?.state]];
  root.querySelector('.pw-task-route').innerHTML=steps.map(([name,state],index)=>`<li data-state="${state||'waiting'}"><i aria-hidden="true">${uiGlyph(['search','chart','strategy','shield','pulse','clock'][index])}</i><span>${name}</span></li>`).join('');
  const evidenceStats=evidenceSummary;
  root.querySelector('.pw-research-readout').innerHTML=`<span><b>${available}<small>/18</small></b>${L('输入可用','inputs available')}</span><span><b>${evidenceStats.used}<small>/${evidenceStats.total}</small></b>${L('依据采用','evidence used')}</span>`;
  root.querySelector('.pw-strategy-readout').innerHTML=`<span><b>${buckets.ready.length}</b>${L('待评估机会','opportunities to review')}</span><span class="pw-route-mode"><i></i>${projection.linked?L('执行已关联','Execution linked'):L('研究与预警','Research & alerts')}</span>`;
  root.querySelector('.pw-strategy-state').textContent=projection.linked?L(...({running:['执行中','Running'],paused:['已暂停','Paused'],blocked:['需要处理','Needs attention'],approval:['等待批准','Awaiting approval'],pending:['订单处理中','Order pending'],position:['持仓保护中','Protecting position'],finished:['运行结束','Finished']}[execution]||['规则检查','Checking rules'])):L(...({ready:['有机会可跟进','Opportunity ready'],watch:['持续监测','Monitoring'],blocked:['等待补充依据','More evidence needed'],research:['等待研究结果','Awaiting research']}[task?photonicOutcome(task):'research']));
  root.querySelector('.pw-research-sources').innerHTML=sources.map((item,index)=>`<button type="button" data-pw-source="${item.key}" data-monitoring="${item.key===root.dataset.monitor}" data-status="${item.available?item.status:'na'}" aria-pressed="${source===item.key}" style="--pw-color:var(--optical-${item.key})"><i></i>${L(SOURCES[index][1],SOURCES[index][2])}</button>`).join('');
  root.querySelector('.pw-research-operation').dataset.active=String(Boolean(task&&task.phase!=='complete'));
  root.querySelector('.pw-strategy-operation').dataset.active=String(projection.linked&&['running','pending','position'].includes(execution));
  root.dataset.execution=execution;root.dataset.phase=task?.phase||'idle';{const mark=task?task.symbol+':'+task.evidence.map(item=>item.key+item.status+item.text).join('|'):'';if(evidenceMark&&mark&&mark!==evidenceMark&&mark.split(':')[0]===evidenceMark.split(':')[0]){root.dataset.fresh='true';clearTimeout(freshTimer);freshTimer=setTimeout(()=>{root.dataset.fresh='false';},1800);}evidenceMark=mark;}root.dataset.outcome=task?photonicOutcome(task):'idle';container.dataset.process=task?.phase||'watch';
  syncPhotonicCadence(root,cadence.state.rate,moving&&!document.hidden);
 }
 root.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button===runtimeClose){hideRuntime(true);return;}
  if(button.dataset.runPhase){
   if(runtimeExpanded&&runtimeButton===button)hideRuntime();
   else{
    showRuntime(button,button,true);
    if(event.detail===0)runtimeClose.focus({preventScroll:true});
    if(!finePointer||innerWidth<=600)runtimeDetail.querySelector('header').scrollIntoView({block:'nearest',behavior:'instant'});
   }
   return;
  }
   if(button.hasAttribute('data-pw-patrol'))togglePatrol();
  if(button.dataset.pwSource){source=button.dataset.pwSource;}
  if(button.dataset.pwFilter){output=output===button.dataset.pwFilter?null:button.dataset.pwFilter;const first=projection?.buckets[output]?.[0];if(first)onSelectSymbol?.(first.symbol);}
  if(button.dataset.pwResult){onSelectSymbol?.(button.dataset.pwResult);onOpen?.(button.dataset.pwResult);}
  if(button.dataset.pwAsset)onSelectSymbol?.(button.dataset.pwAsset);
  if(button.classList.contains('pw-task-open')&&projection?.task)onOpen?.(projection.task.symbol);
  const context=getContext?.();if(context)renderUI(context);redraw=true;paint();
  if(button.dataset.pwSource)document.dispatchEvent(new CustomEvent('hive:workbench-information',{detail:source}));
 });
 const pinPatrol=event=>{
  if(document.body.dataset.page!=='workbench'||document.body.dataset.workbenchView!=='photonic'||event.target.closest('[data-insight-patrol],[data-tc-action=study-resume]'))return;
  const selector=event.type==='pointerover'?'.terminal-insight-market':'[data-scan-symbol],[data-terminal-symbol],[data-pw-asset],[data-pw-result],.trading-chart,.insight-track-name,[data-insight-event],.pw-decision button,.pw-task-open,.pw-information summary,[data-desk-open],.pw-runtime-track,[data-pw-channel],[data-terminal-action=details]';
  if(event.target.closest(selector)){patrolAt=performance.now();holdUntil=patrolAt+30000;document.body.dataset.researchHold='true';patrolElapsed=0;completedSymbol='';lastUI='';}
 };
 const togglePatrol=()=>{patrol=holdUntil>performance.now()?true:!patrol;holdUntil=0;document.body.dataset.researchHold='false';patrolAt=performance.now();patrolElapsed=0;lastUI='';if(patrol)document.querySelector('.insight-market-frame[data-pending=false] [data-tc-action="study-resume"]')?.click();};
 const renderGate=createPhotonicRenderGate([root,decision,inputBank],optics,()=>{const context=getContext?.();if(context)renderUI(context);},()=>{redraw=true;});
 const studyComplete=event=>{if(disposed)return;const context=getContext?.();if(context?.focus?.task?.symbol===event.detail?.symbol)completedSymbol=event.detail.symbol;};
 const marketDisplayed=()=>{patrolAt=performance.now();patrolElapsed=0;completedSymbol='';renderGate.watchChart(document.querySelector('.insight-market-frame[data-pending=false] .trading-chart[data-study-state]'));};
 marketDisplayed();
 document.addEventListener('hive:market-displayed',marketDisplayed);
 document.addEventListener('hive:analysis-complete',studyComplete);
 document.addEventListener('pointerdown',pinPatrol);document.addEventListener('keydown',pinPatrol);document.addEventListener('pointerover',pinPatrol);document.addEventListener('wheel',pinPatrol,{passive:true});document.addEventListener('hive:photonic-patrol',togglePatrol);
 runtimeTrack.addEventListener('pointermove',event=>{
  if(runtimeExpanded||event.pointerType!=='mouse')return;
  const button=event.target.closest('[data-run-phase]');if(button)showRuntime(button,event.target.closest('[data-run-slot]')||button);
 });
 runtimeTrack.addEventListener('pointerleave',()=>{if(!runtimeExpanded)hideRuntime();});
 runtimeTrack.addEventListener('focusin',event=>{
  const button=event.target.closest('[data-run-phase]');if(!runtimeExpanded&&button?.matches(':focus-visible'))showRuntime(button);
 });
 runtimeTrack.addEventListener('focusout',event=>{if(!runtimeExpanded&&!runtimeTrack.contains(event.relatedTarget))hideRuntime();});
 runtimeTrack.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&runtimeButton){event.preventDefault();hideRuntime(runtimeDetail.contains(document.activeElement));return;}
  const button=event.target.closest('[data-run-phase]');
  if(!button||!['ArrowLeft','ArrowRight'].includes(event.key))return;
  const slots=button.querySelectorAll('[data-run-slot]');if(!slots.length)return;
  event.preventDefault();
  const direction=event.key==='ArrowRight'?1:-1,slot=runtimeButton===button?runtimeAnchor?.dataset.runSlot:undefined;
  const index=slot===undefined?(direction===1?0:slots.length-1):(Number(slot)+direction+slots.length)%slots.length;
  showRuntime(button,slots[index]);
 });
 const focusSource=event=>{const index=SOURCES.findIndex(item=>item[0]===event.detail);if(index<0)return;source=event.detail;lastUI='';redraw=true;};
 document.addEventListener('hive:photonic-source',focusSource);
 setTheme();
 root.dataset.lensState='loading';
 import('./photonic-prism.mjs').then(({createPhotonicPrism})=>{
  if(disposed)return null;
  return createPhotonicPrism(prismEl.querySelector('canvas'),backdrop);
 }).then(instance=>{
  if(!instance)return;
  if(disposed){instance.dispose();return;}nativeBlock=instance;root.dataset.lensState='ready';resize();redraw=true;}).catch(error=>{root.dataset.lensState='error';console.error('Landing block could not initialize',error);});
 return {
  update(model,dt,running,{forceUI=false}={}){
    const runningChanged=wasRunning!==running;
    wasRunning=running;moving=running&&!reducedMotion&&document.documentElement.dataset.reducedMotion!=='true';
    cadence.update(dt,moving&&!document.hidden);
    for(const stage of stageCadences.values())stage.update(dt,moving&&!document.hidden);
    uiTime+=dt;if(forceUI||runningChanged||redraw||uiTime>=.18){renderGate.request();uiTime=0;}
   if(running&&!reducedMotion)clock+=dt;
   if(holdUntil&&performance.now()>=holdUntil){holdUntil=0;patrolAt=performance.now();document.body.dataset.researchHold='false';lastUI='';if(patrol)document.querySelector('.insight-market-frame[data-pending=false] [data-tc-action="study-resume"]')?.click();}
   if(running&&!reducedMotion&&!document.hidden&&patrol&&!holdUntil&&root.dataset.patrol==='true'&&renderGate.analysisVisible){
    patrolElapsed=(performance.now()-patrolAt)/1000;const context=getContext?.(),symbol=context?.focus?.task?.symbol;
    if(completedSymbol===symbol){const next=photonicPatrolSymbol(context?.tasks||[],symbol,patrolElapsed);if(next){patrolElapsed=0;completedSymbol='';onSelectSymbol?.(next);}}
   }else patrolAt=performance.now();
   const now=performance.now();if(renderGate.opticsVisible&&!document.hidden&&(redraw||moving&&cadence.state.rate>0&&now-lastPaint>1000/30)){fps=lastPaint?Math.round(1000/(now-lastPaint)):null;lastPaint=now;paint();}
  },
  focus(){redraw=true;},setVisual(){},setRotate(){},zoom(){},reset(){redraw=true;},setTheme,resize,
  get needsRender(){return redraw;},get fps(){return fps;},get drawCalls(){return 1;},
   dispose(){disposed=true;renderGate.dispose();meterObserver.disconnect();delete document.body.dataset.researchHold;document.removeEventListener('wheel',pinPatrol);document.removeEventListener('hive:market-displayed',marketDisplayed);document.removeEventListener('pointerover',pinPatrol);document.removeEventListener('hive:analysis-complete',studyComplete);document.removeEventListener('pointerdown',pinPatrol);document.removeEventListener('keydown',pinPatrol);document.removeEventListener('hive:photonic-patrol',togglePatrol);nativeBlock?.dispose();observer.disconnect();cardObserver?.disconnect();clearTimeout(freshTimer);document.removeEventListener('hive:photonic-source',focusSource);document.removeEventListener('hive:locale',resize);document.removeEventListener('visibilitychange',restoreLayout);document.fonts?.removeEventListener('loadingdone',resize);decision.remove();inputBank.remove();container.replaceChildren();labelContainer.replaceChildren();}
 };
}
