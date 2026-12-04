import {createHalftoneFace,opticalFace} from './optical-face.mjs';
export {halftoneStep,createHalftoneFace,opticalFace} from './optical-face.mjs';
import {L} from './execution-views.mjs';
import {workbenchAccount} from './workbench-insights.mjs';

const walletAmount=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const walletDetailAmount=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:18});
const walletWhole=new Intl.NumberFormat('en-US');

function walletAmounts({usdt,exactUsdt}){
 const parts=typeof exactUsdt==='string'&&/^(\d+)(?:\.(\d{1,18}))?$/.exec(exactUsdt);
 if(parts){
  const whole=BigInt(parts[1]),fraction=parts[2]||'';
  const cents=whole*100n+BigInt(fraction.padEnd(2,'0').slice(0,2));
  const rounded=cents+(Number(fraction[2]||0)>=5?1n:0n);
  const subCent=cents===0n&&/[1-9]/.test(fraction);
  const amount=subCent?'<0.01':walletWhole.format(rounded/100n)+'.'+String(rounded%100n).padStart(2,'0');
  return {amount,detail:walletWhole.format(whole)+'.'+fraction.replace(/0+$/,'').padEnd(2,'0')};
 }
 if(!Number.isFinite(usdt)||usdt<0)return null;
 return {amount:usdt>0&&usdt<.01?'<0.01':walletAmount.format(usdt),detail:walletDetailAmount.format(usdt)};
}

export function workbenchWalletMetric(snapshot){
 const name=L('钱包余额','Wallet balance')+' · USDT',source=L('BSC 链上余额','BSC on-chain balance');
 if(snapshot?.status==='guest')return {label:name,amount:'0.00',description:[name,'0.00',source,L('登录钱包','Sign in to wallet')].join(' · ')};
 const reading=snapshot?.status==='ready'?walletAmounts(snapshot):null;
 if(!reading){
  const state=snapshot?.status==='loading'?L('读取中','Loading'):L('读取失败','Read failed');
  return {label:name+' · '+state,amount:'—',description:[name,state,source].join(' · ')};
 }
 const readAt=Number.isFinite(snapshot.updatedAt)?new Date(snapshot.updatedAt):null;
 const timestamp=readAt&&Number.isFinite(readAt.getTime())?readAt.toISOString():'';
 const readTime=timestamp?L('读取于','Read at')+' '+timestamp.slice(0,10)+' '+timestamp.slice(11,19)+' UTC':L('读取时间未知','Read time unavailable');
 return {label:name+' · BSC'+(timestamp?' '+readAt.toTimeString().slice(0,5):''),amount:reading.amount,description:[name,reading.detail,source,readTime].join(' · ')};
}

export function workbenchEquityLabel(account){
 const environment=account?.accountSummary?.environment||account?.environment||'DEMO';
 return environment==='DEMO'?L('模拟盘权益','Paper equity'):L('账户权益','Account equity');
}

export function opticalHeaderMetrics(tasks=[],trade={}){
 const assets=new Set(),inputs=new Set(),domains=new Set();
 for(const task of tasks){
  assets.add(task.symbol);
  for(const item of task.evidence||[]){
   if(['na','pending','missing'].includes(item.status))continue;
   inputs.add(`${task.symbol}:${item.key}:${item.sourceId||''}`);domains.add(item.key);
  }
 }
 const account=workbenchAccount({orders:[],totalFees:0,...trade});
 return {equity:account.equity,
  positionValue:account.held,
  inputs:inputs.size,assets:assets.size,domains:domains.size,
  candidates:tasks.filter(t=>t.phase==='complete'&&t.outcome==='candidate').length};
}

export function mountSweepingTitle(heading){
 if(!heading)return null;
 const title=heading.querySelector('.dot-text').textContent;
 const face=createHalftoneFace(heading,true);
 // Standalone headings have no data updates to drive the wordmark's sweep.
 const timer=setInterval(()=>face.setValue(title,false),1000);
 return ()=>{clearInterval(timer);face.dispose();};
}
export function createOpticalHeader(root){
 const wordmark='THINKING LAYER';
 root.innerHTML=`<div class="lw-halftone-brand" data-no-translate>${opticalFace(wordmark,'h1')}</div><div class="lw-header-metrics"><button type="button" data-terminal-action="wallet" aria-haspopup="dialog"><small></small>${opticalFace('—')}<span></span></button><div><small></small>${opticalFace('—')}<span></span></div><div class="lw-header-candidates"><small></small>${opticalFace('—')}<span></span></div></div>`;
 const fields=[...root.querySelector('.lw-header-metrics').children],surfaces=[...root.querySelectorAll('.lw-dot-face')].map((node,i)=>createHalftoneFace(node,i===0));
 return {update(tasks,balance,paused,scanRows=[]){
  const ready=scanRows.filter(r=>r.state==='ready'),samples=ready.reduce((n,row)=>n+row.bars,0),signals=ready.filter(r=>r.signal&&r.signal!=='balanced').length;
  const rows=[
   [balance.label,balance.amount,''],
   [L('已扫描 K 线','Candles analysed'),ready.length?samples.toLocaleString('en-US'):'—',`${ready.length} / ${scanRows.length||new Set(tasks.map(task=>task.symbol)).size} ${L('标的 · 日线核验','assets · daily study')}`],
   [L('技术观察','Technical watch'),ready.length?String(signals):'—',paused?L('已暂停','Paused'):L('突破 / RSI 极值','Breakouts / RSI extremes')]
  ];
  surfaces[0].setValue(wordmark,paused);
  rows.forEach((values,i)=>{fields[i].firstElementChild.textContent=values[0];fields[i].lastElementChild.textContent=values[2];fields[i].lastElementChild.hidden=true;fields[i].setAttribute('aria-label',i===0?balance.description:values.join(' · '));surfaces[i+1].setValue(values[1],paused);});
  fields[0].title=balance.description;
 },dispose(){surfaces.forEach(surface=>surface.dispose());}};
}
