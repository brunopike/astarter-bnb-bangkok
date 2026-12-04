import {TOKEN_IDS} from './brand-icon-data.mjs';
import {normalizeHubResource} from './market-hub-data.mjs';
import {tokenIcon,approvedTokenImageURL,registerTokenMetadata} from './brand-icons.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CG='https://api.coingecko.com/api/v3',DEX='https://api.dexscreener.com';
export const WATCH_ASSETS_KEY='hive.market.watch-assets.v1';
const validId=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9._-]{0,149}$/.test(id);
const addressKey=address=>/^0x/i.test(address)?address.toLowerCase():address;
const validAddress=address=>typeof address==='string'&&(/^(?:0x[\da-f]{40}|0x[\da-f]{64})$/i.test(address)||/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address));
export function sameWatchAssetKey(a,b){
 const valid=key=>{
  if(typeof key!=='string')return false;
  if(key.startsWith('coin:'))return validId(key.slice(5));
  if(key.startsWith('ca:')){const parts=key.split(':');return parts.length===3&&validId(parts[1])&&validAddress(parts[2]);}
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,149}$/.test(key);
 };
 if(!valid(a)||!valid(b))return false;
 const canonical=key=>key.startsWith('coin:')?TOKEN_IDS[key.slice(5)]||key:key;
 return canonical(a)===canonical(b);
}
const finite=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
export function parseWatchQuery(value){
 const query=String(value??'').trim();
 if(!query||query.length>100||/[\u0000-\u001f]/.test(query))throw new Error('INVALID_QUERY');
 if(/^0x/i.test(query)&&!validAddress(query))throw new Error('INVALID_ADDRESS');
 return {query,isAddress:validAddress(query)};
}
export function watchAssetKey(asset){return asset.chain&&asset.address?'ca:'+asset.chain+':'+addressKey(asset.address):'coin:'+asset.id;}
export const isWatchAsset=(asset,keys)=>keys.includes(watchAssetKey(asset))||(!asset.address&&TOKEN_IDS[asset.id]===asset.symbol&&keys.includes(asset.symbol));
export const watchChain=chain=>({ethereum:'Ethereum',bsc:'BNB Chain',solana:'Solana',base:'Base',arbitrum:'Arbitrum',polygon:'Polygon',optimism:'Optimism',avalanche:'Avalanche',sui:'Sui',ton:'TON'})[chain]||chain;
export function normalizeDexAssets(body,query='',receivedAt=Date.now()){
 const pairs=Array.isArray(body)?body:body?.pairs;if(!Array.isArray(pairs)||pairs.length>3000)throw new Error('INVALID_DATA');
 const byIdentity=new Map();
 for(const pair of pairs){
  const token=pair?.baseToken,chain=pair?.chainId,price=finite(pair?.priceUsd);
  if(!token||!validAddress(token.address)||!validId(chain)||typeof token.symbol!=='string'||!token.symbol.trim()||token.symbol.length>30||typeof token.name!=='string'||token.name.length>120||price===null||price<=0)continue;
  if(query&&addressKey(token.address)!==addressKey(query))continue;
  const row={id:'ca:'+chain+':'+addressKey(token.address),chain,address:token.address,symbol:token.symbol.toUpperCase(),name:token.name,price,cap:finite(pair.marketCap),volume:finite(pair.volume?.h24),change:finite(pair.priceChange?.h24),change7d:null,rank:null,high:null,low:null,image:approvedTokenImageURL(pair.info?.imageUrl),asOf:null,receivedAt,series:[],provider:'DEX Screener',liquidity:finite(pair.liquidity?.usd),venue:typeof pair.dexId==='string'?pair.dexId.slice(0,50):''};
  const old=byIdentity.get(row.id);if(!old||(row.liquidity??0)>(old.liquidity??0))byIdentity.set(row.id,row);
 }
 return [...byIdentity.values()].sort((a,b)=>(b.liquidity??0)-(a.liquidity??0));
}
async function request(url,{signal,fetchImpl=globalThis.fetch}={}){
 const browser=typeof window!=='undefined';
 let target=url,relay=false;
 if(browser&&url.startsWith(CG)){const upstream=new URL(url);target=upstream.pathname.endsWith('/search')?'/api/market-hub?resource=search&query='+encodeURIComponent(upstream.searchParams.get('query')):'/api/market-hub?resource=watch-assets&ids='+encodeURIComponent(upstream.searchParams.get('ids'));relay=true;}
 const response=await fetchImpl(target,{credentials:'omit',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(10000)]):AbortSignal.timeout(10000),headers:{Accept:'application/json'}});
 if(!response.ok)throw new Error(response.status===429?'RATE_LIMIT':'FETCH_FAILED');
 const text=await response.text();if(text.length>2001000)throw new Error('INVALID_DATA');const result=JSON.parse(text);if(relay){if(result?.schema!=='public-market-relay-v1'||!['search','watch-assets'].includes(result.resource))throw new Error('INVALID_DATA');return result.body;}return result;
}
export async function searchWatchAssets(value,{signal,fetchImpl,local=[]}={}){
 const {query,isAddress}=parseWatchQuery(value),term=query.toLowerCase();
 if(isAddress)return {rows:normalizeDexAssets(await request(DEX+'/latest/dex/search?q='+encodeURIComponent(query),{signal,fetchImpl}),query),partial:false};
 const matched=local.filter(a=>[a.name,a.symbol,a.id].some(v=>String(v).toLowerCase().includes(term)));
 let body;try{body=await request(CG+'/search?query='+encodeURIComponent(query),{signal,fetchImpl});}catch(error){if(signal?.aborted||!matched.length)throw error;return {rows:matched,partial:true};}
 if(!Array.isArray(body?.coins))throw new Error('INVALID_DATA');
 const rows=body.coins.slice(0,40).filter(a=>validId(a.id)&&typeof a.name==='string'&&a.name.length<=120&&typeof a.symbol==='string'&&a.symbol.length<=30).map(a=>local.find(row=>row.id===a.id)||{id:a.id,symbol:a.symbol.toUpperCase(),name:a.name,image:approvedTokenImageURL(a.large||a.thumb),rank:a.market_cap_rank,price:null,cap:null,volume:null,change:null,change7d:null,series:[],asOf:null,provider:'CoinGecko'});
 return {rows:[...new Map([...matched,...rows].map(a=>[a.id,a])).values()],partial:false};
}
export async function fetchWatchAssets(rows,options={}){
 const tasks=[],coins=rows.filter(a=>!a.address),chains=new Map();
 for(let i=0;i<coins.length;i+=100)tasks.push(request(CG+'/coins/markets?vs_currency=usd&ids='+encodeURIComponent(coins.slice(i,i+100).map(a=>a.id).join(','))+'&per_page=100&sparkline=true&price_change_percentage=24h,7d',options).then(body=>normalizeHubResource('assets',body).data));
 for(const a of rows.filter(a=>a.address)){if(!chains.has(a.chain))chains.set(a.chain,[]);chains.get(a.chain).push(a.address);}
 for(const [chain,addresses]of chains)for(let i=0;i<addresses.length;i+=30)tasks.push(request(DEX+'/tokens/v1/'+encodeURIComponent(chain)+'/'+addresses.slice(i,i+30).map(encodeURIComponent).join(','),options).then(body=>normalizeDexAssets(body)));
 const results=await Promise.allSettled(tasks),updated=new Map(results.flatMap(r=>r.status==='fulfilled'?r.value:[]).map(a=>[a.id,a]));
 if(options.signal?.aborted)throw new DOMException('Aborted','AbortError');
 return {rows:rows.map(a=>updated.get(a.id)||a),failed:rows.filter(a=>!updated.has(a.id)).length};
}
export function loadWatchAssets(storage=globalThis.localStorage){
 try{const parsed=JSON.parse(storage?.getItem(WATCH_ASSETS_KEY)||'[]');if(!Array.isArray(parsed))return [];return parsed.slice(0,200).filter(a=>a&&typeof a.symbol==='string'&&a.symbol.length<=30&&typeof a.name==='string'&&a.name.length<=120&&Array.isArray(a.series)&&(a.address?validId(a.chain)&&validAddress(a.address)&&a.id==='ca:'+a.chain+':'+addressKey(a.address):validId(a.id))).map(a=>({...a,image:approvedTokenImageURL(a.image),series:a.series.filter(n=>Number.isFinite(n)&&n>0).slice(-168),price:finite(a.price),cap:finite(a.cap),volume:finite(a.volume),change:finite(a.change),change7d:finite(a.change7d),asOf:finite(a.asOf),receivedAt:finite(a.receivedAt)}));}catch{return [];}
}
export function watchAssetIcon(a,size=28){return tokenIcon({symbol:a.symbol,asset_id:a.id,chain_id:a.chain,address:a.address,image_url:a.image},{size});}
