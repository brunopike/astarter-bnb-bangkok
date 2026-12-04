import {resolveSiteRoute} from './site-routes.mjs';

const url = new URL(location.href);
const lang = document.documentElement.lang.toLowerCase().split('-')[0];
if (resolveSiteRoute(url)?.id === 'brain' && !url.searchParams.has('localSim') && ['en','zh'].includes(lang)) {
  try {
    const {mountBrainView,getProductRoot} = await import('./brain-entry.mjs');
    if (resolveSiteRoute(new URL(location.href))?.id === 'brain') {
      document.body.dataset.page = 'brain';
      const root = getProductRoot();
      root.hidden = false;
      const view = mountBrainView(root,lang);
      const deadline = AbortSignal.timeout(3200);
      const reveal = await Promise.race([view.startupReady,new Promise(resolve => deadline.addEventListener('abort',() => resolve(false),{once:true}))]);
      if (reveal && view.isConnected && view.dataset.researchScope) document.body.dataset.brainVisible = '';
    }
  } catch (error) {
    console.warn('Brain preview unavailable',error);
  }
}
try {
  await import('./app.js');
} catch (error) {
  window.__appPreload?.fail();
  console.error(error);
}
