import {serveSitePage} from './site-seo.mjs';
import {handleWalletAuth,readWalletSession} from './wallet-auth.mjs';
import http from 'node:http';
import {createHash} from 'node:crypto';
import handleAssistantChat from './api/assistant-chat.mjs';
import {handleCommerce} from './commerce-api.mjs';
import {handleNotifications,startNotifications} from './notification-service.mjs';
import {loadNotificationConfig} from './notification-config.mjs';
import {readFile,stat} from 'node:fs/promises';
import {staticCacheControl,staticEtag,staticNotModified} from './static-cache.mjs';
import path from 'node:path';
import {homedir} from 'node:os';
import { fileURLToPath } from 'node:url';
import {handlePublicData} from './public-data-proxy.mjs';
import {handleAssistantExchange} from './assistant-exchange-relay.mjs';
import {handleMarketHub} from './licensed-feeds.mjs';
import handleWealthMarket from './api/wealth-market.mjs';
import {allowed,walletAsset,isBrainHistoryFile} from './public-assets.mjs';
import {createLocalSimHandler} from './local-sim-api.mjs';
import {createTradingConnectionService} from './trading-connection-service.mjs';
import {handleMemory} from './living-brain.mjs';
import {handleAtlasFeeds} from './atlas-feed-master.mjs';
import {handleAtlasPrices} from './market-source-adapters.mjs';

let paperProof;
const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4188);
let localSimOwner;
if(process.env.LOCAL_SIM_DB||process.env.LOCAL_SIM_FIXTURE){
  if(!process.env.LOCAL_SIM_DB||!process.env.LOCAL_SIM_FIXTURE)throw Error('LOCAL_SIM_CONFIGURATION_INCOMPLETE');
  const {createLocalSimOwner}=await import('./local-sim-owner.mjs');
  localSimOwner=createLocalSimOwner({databasePath:process.env.LOCAL_SIM_DB,fixtureId:process.env.LOCAL_SIM_FIXTURE});
  localSimOwner.start();
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{localSimOwner.close();process.exit(0);});
}
const handleLocalSim=createLocalSimHandler({owner:localSimOwner,origin:`http://127.0.0.1:${port}`});
const tradingConnections=createTradingConnectionService({persistPath:process.env.ASTARTER_CONNECTION_STORE||path.join(homedir(),'.config/astarter/trading-connections.json'),sessionOf:readWalletSession});
if(tradingConnections.configured)tradingConnections.check().catch(()=>{});
if(!localSimOwner){
  loadNotificationConfig({legacyFile:path.join(root,'.env.notifications.local')});
  startNotifications();
}
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.woff2': 'font/woff2', '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.txt':'text/plain; charset=utf-8' };
const assetVersions=new Map();
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const file = url.pathname.slice(1) || 'index.html';
  res.setHeader('X-App-Build', 'hive-motion-0.35-integrated');
  res.setHeader('X-App-Mode', 'simulation-only');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', /^fonts\/[a-z-]+-[0-9a-f]{12}\.woff2$/.test(file)?'public, max-age=31536000, immutable':'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' https://s3.tradingview.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://coin-images.coingecko.com https://assets.coingecko.com https://cdn.dexscreener.com https://pbs.twimg.com https://avatars.githubusercontent.com https://api.web3modal.com https://api.web3modal.org; connect-src 'self' https://api.fxtwitter.com https://swolecharts.com https://api.routescan.io https://mempool.space https://www.tradingview-widget.com https://api.dexscreener.com https://api.coingecko.com https://api.llama.fi https://stablecoins.llama.fi https://api.alternative.me https://data-api.binance.vision wss://data-stream.binance.vision wss://fstream.binance.com wss://stream.bybit.com https://bsc-dataseed.binance.org https://rpc.walletconnect.com https://rpc.walletconnect.org https://relay.walletconnect.com https://relay.walletconnect.org wss://relay.walletconnect.com wss://relay.walletconnect.org https://api.web3modal.com https://api.web3modal.org; font-src 'self'; frame-src 'self' https://algoros.ai https://www.tradingview-widget.com https://verify.walletconnect.com https://verify.walletconnect.org; object-src 'none'; base-uri 'none'; frame-ancestors 'self'");
  if(['account-access.html','membership.html','crystal-character.html'].includes(file)||file.startsWith('vendor/')&&file.endsWith('.html'))res.setHeader('X-Robots-Tag','noindex, follow');
  // An isolated acceptance process must not lazily open the user's stores or notification transport.
  if(localSimOwner){
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'");
  }
  if(localSimOwner)res.setHeader('X-Robots-Tag','noindex, follow');
  if(await serveSitePage(req,res,path.join(root,'index.html')))return;
  if(localSimOwner&&file.startsWith('api/')&&!file.startsWith('api/local-sim/')){
    res.writeHead(503,{'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify({error:'LOCAL_SIMULATION_ISOLATED',mode:'simulation-only'}));return;
  }
  if(file==='api/brain/proof'){
    try{
      const {createBrainProofService}=await import('../deep-brain/api/brain-proof-service.mjs');
      paperProof??=createBrainProofService();
      await paperProof(req,res);
    }catch{res.writeHead(503);res.end('Paper proof unavailable');}
    return;
  }
  if(file==='paper-replay'){
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});res.end();return;}
    try{
      const en=new URL(req.url,'http://localhost').searchParams.get('lang')!=='zh';
      const {paperPageHTML}=await import('../deep-brain/paper-replay/page.mjs');
      const html=await paperPageHTML(en,{asset:new URL(req.url,'http://localhost').searchParams.get('asset')});
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(req.method==='HEAD'?undefined:html);
    }catch{
      res.writeHead(302,{Location:'/?page=brain'});res.end();
    }
    return;
  }
  if(file==='api/assistant/chat'){await handleAssistantChat(req,res);return;}
  if(await handleWalletAuth(req,res))return;
  if(await handleMemory(req,res))return;
  if(await handleAtlasFeeds(req,res))return;
  if(await handleAtlasPrices(req,res))return;
  if(await handleCommerce(req,res))return;
  if(await handleNotifications(req,res))return;
  if(await handleMarketHub(req,res))return;
  if(file==='api/wealth/market'||file==='api/wealth-market'){
    await handleWealthMarket(req,res);return;
  }
  if(await handleAssistantExchange(req,res,{port}))return;
  if(await handleLocalSim(req,res))return;
  if(await tradingConnections.handle(req,res))return;
  if(await handlePublicData(req,res,{port}))return;
  if (file === 'favicon.ico') { res.writeHead(204); res.end(); return; }
  if (file === 'release.json') {
    try {
      const content = await readFile(path.join(root, 'dist', 'release.json'));
      res.writeHead(200, {'Content-Type':'application/json; charset=utf-8'});
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch { res.writeHead(404); res.end('Not found'); }
    return;
  }
  const rawFile=req.url.split('?')[0].slice(1);
  const bootAsset=/^boot\/(?:app|part-[A-Z0-9]+)\.js$/.test(file);
  if (rawFile.startsWith('wallet-ui/')?!walletAsset(rawFile):!allowed.has(file)&&!bootAsset&&!isBrainHistoryFile(file)) { res.writeHead(404); res.end('Not found'); return; }
  try {
    let full=path.join(root,file);
    let info;
    if(isBrainHistoryFile(file)){
      const mirror=process.env.ASTARTER_HISTORY_ROOT || path.join(homedir(),'.local','share','astarter','history');
      const external=path.join(mirror,file.slice('brain-evidence/'.length));
      try{info=await stat(external);full=external;}
      catch(error){if(error.code!=='ENOENT')throw error;}
    }
    info??=await stat(full);
    if(!info.isFile())throw Error('NOT_A_FILE');
    let content;
    let cacheURL=req.url;
    const version=url.searchParams.get('v');
    if (/^[a-f0-9]{12}$/.test(version||'') && /\.(?:css|m?js|woff2|webp|svg|png|glb)$/.test(file)) {
      const etag=staticEtag(info.size,info.mtimeMs);
      let entry=assetVersions.get(full);
      if (entry?.etag!==etag) {
        content=await readFile(full);
        const hash=createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex').slice(0,12);
        entry={etag,hash};
        assetVersions.set(full,entry);
      }
      if(entry.hash!==version)cacheURL=url.pathname;
    }
    const cache=staticCacheControl(file,cacheURL);
    if(cache!=='no-store'){
      const etag=staticEtag(info.size,info.mtimeMs);
      res.setHeader('Cache-Control',cache);
      res.setHeader('ETag',etag);
      if((req.method==='GET'||req.method==='HEAD')&&staticNotModified(req.headers['if-none-match'],etag)){
        res.writeHead(304);res.end();return;
      }
    }
    content=req.method==='HEAD'?undefined:(content??await readFile(full));
    res.writeHead(200, { 'Content-Type': path.extname(file)==='.glb'?'model/gltf-binary':types[path.extname(file)] || 'application/octet-stream' });
    res.end(content);
  } catch { res.writeHead(404,{'Cache-Control':'no-store'}); res.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Hive motion study: http://127.0.0.1:${port} · SIMULATION ONLY`));
