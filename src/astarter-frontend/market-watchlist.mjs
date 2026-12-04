import {uiGlyph,escapeUI as esc} from './ui-primitives.mjs';
import {tokenIcon,registerTokenMetadata} from './brand-icons.mjs';
import {L} from './execution-views.mjs';
import {watchAssetIcon,watchChain,parseWatchQuery,searchWatchAssets} from './market-watch-assets.mjs';
export * from './market-watch-assets.mjs';

const errorCopy=error=>({INVALID_QUERY:L('输入币名、代码或合约地址','Enter a name, symbol or contract address'),INVALID_ADDRESS:L('合约地址不完整，请检查后重试','Check the full contract address and try again'),RATE_LIMIT:L('查询较多，请稍后重试','Too many requests. Try again shortly.'),WATCHLIST_FULL:L('自选最多保存 200 个，请先移除一些','Watchlist is full (200). Remove an asset first.'),STORAGE_FAILED:L('未能保存，请检查浏览器存储后重试','Could not save. Check browser storage and retry.')}[error?.message]||L('查询失败，请重试','Could not load results. Try again.'));
export function openWatchPicker({assets,isSaved,onAdd,onRemove,savedAssets,onOpenAsset,onClose=()=>{}}){
 const collection=typeof savedAssets==='function';
 const dialog=document.createElement('dialog');dialog.className='product-dialog hub-watch-dialog';dialog.setAttribute('aria-labelledby','hub-watch-title');
 dialog.innerHTML=`<header class="p-dialog-head"><h2 id="hub-watch-title">${collection?L('标的收藏','Watchlist'):L('添加自选','Add to watchlist')}</h2><button class="p-dialog-close" type="button" aria-label="${L('关闭','Close')}">${uiGlyph('close')}</button></header><div class="p-dialog-body"><form class="hub-watch-form"><label class="hub-watch-query">${uiGlyph('search')}<input autofocus type="search" maxlength="100" autocomplete="off" spellcheck="false" aria-label="${L('搜索名称、代码或 CA','Search name, symbol or CA')}" placeholder="${L('搜索名称、代码或粘贴 CA','Search name, symbol or paste CA')}"></label><button type="submit" class="p-button p-primary">${L('搜索','Search')}</button></form>${collection?`<div class="hub-watch-tabs"><button type="button" data-watch-tab="saved" aria-pressed="true">${L('我的追踪','My watchlist')}</button><button type="button" data-watch-tab="browse" aria-pressed="false">${L('添加标的','Add assets')}</button></div>`:''}<p class="hub-watch-feedback" role="status"></p><div class="hub-watch-results"></div></div>`;
 document.body.append(dialog);let queryController=null,sequence=0,adding=false,currentRows=[],showingSaved=collection;
 const input=dialog.querySelector('input'),list=dialog.querySelector('.hub-watch-results'),feedback=dialog.querySelector('[role=status]'),submit=dialog.querySelector('[type=submit]');
 function showRows(rows){
  currentRows=rows;for(const tab of dialog.querySelectorAll('[data-watch-tab]'))tab.setAttribute('aria-pressed',String((tab.dataset.watchTab==='saved')===showingSaved));
  registerTokenMetadata(rows.map(a=>({asset_id:a.id,symbol:a.symbol,chain_id:a.chain,address:a.address,image_url:a.image})));
  list.innerHTML=rows.length?rows.map((a,i)=>{
   const saved=isSaved(a),name=esc(a.symbol||L('未识别标的','Unidentified asset'));
   return `<article class="hub-watch-result">${a.researchSymbol?tokenIcon(a.researchSymbol,{size:32}):watchAssetIcon(a,32)}<div>${onOpenAsset&&!a.unknown?`<button type="button" class="hub-watch-open" data-open="${i}">${name}</button>`:`<b>${name}</b>`}<small>${esc(a.name||a.id)}${a.address?' · '+esc(watchChain(a.chain)):''}</small></div><button type="button" class="dc-button hub-watch-save" data-add="${i}" aria-pressed="${saved}" aria-label="${name} · ${saved?L('移除追踪','Remove from watchlist'):L('添加追踪','Add to watchlist')}" ${saved&&!onRemove?'disabled':''}>${saved?uiGlyph('star'):uiGlyph('plus')}<span>${saved?L('已追踪','Watching'):L('追踪','Watch')}</span></button>${a.address?`<code>${esc(a.address)}</code>`:''}</article>`;
  }).join(''):`<div class="hub-watch-empty"><p>${showingSaved?L('还没有追踪的标的','Your watchlist is empty'):L('没有匹配的标的','No matching assets')}</p>${showingSaved?`<button type="button" class="p-button" data-browse>${L('添加研究标的','Add research assets')}</button>`:''}</div>`;
  list.querySelector('[data-browse]')?.addEventListener('click',()=>{showingSaved=false;showRows(assets().slice(0,12));feedback.textContent=L('选择要添加的资产','Choose an asset to add');input.focus({preventScroll:true});});
  for(const button of list.querySelectorAll('[data-open]'))button.onclick=()=>onOpenAsset(rows[Number(button.dataset.open)]);
  for(const button of list.querySelectorAll('[data-add]'))button.onclick=async()=>{
   if(adding)return;
   const row=rows[Number(button.dataset.add)],remove=isSaved(row);if(remove&&!onRemove)return;
   adding=true;button.disabled=true;button.setAttribute('aria-busy','true');
   try{
    // A favorite needs its validated asset identity; a missing quote remains unavailable.
    await (remove?onRemove(row):onAdd(row));
    if(!dialog.open)return;
    feedback.textContent=(row.symbol||row.name)+' '+(remove?L('已取消追踪','Removed from watchlist'):L('已加入自选','added to watchlist'));
    const next=showingSaved?savedAssets():currentRows;showRows(next);
    const target=list.querySelector(`[data-add="${Math.min(Number(button.dataset.add),next.length-1)}"]`);
    (target||input).focus({preventScroll:true});
   }catch(error){
    if(dialog.open){button.disabled=false;feedback.textContent=error.name==='WatchlistSaveError'?error.message:errorCopy(error);}
   }finally{adding=false;button.removeAttribute('aria-busy');}
  };
 }
 function showDefault(){showingSaved=collection;showRows(collection?savedAssets():assets().slice(0,8));feedback.textContent=collection?'':L('热门资产','Popular assets');}
 showDefault();
 for(const tab of dialog.querySelectorAll('[data-watch-tab]'))tab.onclick=()=>{queryController?.abort();sequence++;submit.disabled=false;submit.removeAttribute('aria-busy');input.value='';showingSaved=tab.dataset.watchTab==='saved';showRows(showingSaved?savedAssets():assets().slice(0,12));feedback.textContent='';};
 dialog.querySelector('form').onsubmit=async event=>{
  event.preventDefault();if(adding)return;
  queryController?.abort();queryController=new AbortController();const own=++sequence;
  if(!input.value.trim()){showingSaved=false;showRows(assets().slice(0,12));feedback.textContent=L('选择要添加的资产','Choose an asset to add');return;}
  try{
   parseWatchQuery(input.value);submit.disabled=true;submit.setAttribute('aria-busy','true');feedback.textContent=L('正在查询…','Searching…');list.innerHTML='';showingSaved=false;
   const result=await searchWatchAssets(input.value,{signal:queryController.signal,local:assets()});
   if(own!==sequence||!dialog.open)return;showRows(result.rows);feedback.textContent=result.partial?L('外部搜索暂不可用，显示已加载资产','External search unavailable. Showing loaded assets.'):result.rows.length?'':L('没有找到，可换个名称或粘贴完整 CA','No matches. Try another name or paste the full CA.');
  }catch(error){if(error.name!=='AbortError'&&own===sequence&&dialog.open)feedback.textContent=errorCopy(error);}
  finally{if(own===sequence){submit.disabled=false;submit.removeAttribute('aria-busy');}}
 };
 input.oninput=()=>{
  queryController?.abort();sequence++;submit.disabled=false;submit.removeAttribute('aria-busy');
  if(adding)return;
  if(!input.value.trim()){showDefault();return;}
  const term=input.value.trim().toLowerCase();showingSaved=false;
  showRows(assets().filter(asset=>[asset.symbol,asset.name,asset.address,asset.id].some(value=>String(value||'').toLowerCase().includes(term))));
  feedback.textContent=L('按回车搜索','Press Enter to search');
 };
 dialog.refresh=()=>{if(dialog.open&&!adding&&showingSaved){const next=savedAssets(),identity=rows=>JSON.stringify(rows.map(row=>[row.id,row.name,row.watchKeys]));if(identity(next)===identity(currentRows))return;const focused=list.querySelector('[data-add]:focus')?.dataset.add;showRows(next);if(focused)list.querySelector(`[data-add="${focused}"]`)?.focus({preventScroll:true});}};
 dialog.querySelector('.p-dialog-close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{sequence++;queryController?.abort();dialog.remove();onClose();},{once:true});
 dialog.showModal();return dialog;
}
