import {resolveSiteRoute} from './site-routes.mjs';

const stylesheetLoads = new WeakMap();

export function loadPageStyles(page, doc = document) {
  const pending = [];
  for (const link of doc.head.querySelectorAll('link[data-style-pages]')) {
    if (!link.dataset.stylePages.split(' ').includes(page) || link.sheet) continue;
    let load = stylesheetLoads.get(link);
    if (!load) {
      load = new Promise(resolve => {
        const events = new AbortController();
        const finish = ok => {
          events.abort();
          clearTimeout(timeout);
          stylesheetLoads.delete(link);
          if (!ok) link.removeAttribute('href');
          resolve(ok);
        };
        const timeout = setTimeout(() => finish(false), 3000);
        link.addEventListener('load', () => finish(true), {signal:events.signal});
        link.addEventListener('error', () => finish(false), {signal:events.signal});
        if (!link.hasAttribute('href')) link.href = link.dataset.styleHref;
      });
      stylesheetLoads.set(link, load);
    }
    pending.push(load);
  }
  return pending.length ? Promise.all(pending) : null;
}

export const initialPageStyles = typeof document !== 'undefined'
  ? loadPageStyles(resolveSiteRoute(new URL(location.href))?.id)
  : null;
