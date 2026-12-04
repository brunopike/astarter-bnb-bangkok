export const brainPreloads=[
 ['/brain-observatory.css','style'],
 ['/brain-cortexa.css','style']
];

let brainModule=null,brainAttempts=0;

export function getProductRoot(){
 const existing=document.getElementById('product-page');
 if(existing)return existing;
 const root=document.createElement('main');
 root.id='product-page';
 root.className='product-page';
 root.hidden=true;
 document.querySelector('.workspace').after(root);
 return root;
}

export function mountBrainView(root,locale){
  const L=(zh,en)=>locale==='zh'?zh:en;
  if(!document.head.querySelector('link[data-brain-preload]')){
   for(const [href,as] of brainPreloads){
    const preload=document.createElement('link');
    preload.rel='preload';preload.as=as;preload.href=href;preload.dataset.brainPreload='';
    document.head.append(preload);
   }
  }
  const view=document.createElement('astarter-brain');
  view.dataset.locale=locale;
  view.dataset.view='cortexa';
  view.setAttribute('data-localized-ui','');
  root.replaceChildren(view);
  if(customElements.get('astarter-brain')){view.startupReady=view.heroReady;return view;}
  const panel=document.createElement('section'),message=document.createElement('span');
  panel.className='brain-page-status';
  message.setAttribute('role','status');
  message.textContent=L('正在加载链上深脑…','Loading Deep Brain…');
  panel.append(message);
  view.append(panel);
  if(!brainModule){
   const attempt=brainAttempts++;
   brainModule=(attempt?import('./brain-observatory.mjs?retry='+attempt):import('./brain-observatory.mjs')).catch(error=>{
    brainModule=null;
    throw error;
   });
  }
  view.startupReady=brainModule.then(()=>view.heroReady,()=>false);
  brainModule.catch(()=>{
   if(!view.isConnected)return;
   panel.classList.add('is-error');
   message.textContent=L('链上深脑加载失败。','Deep Brain could not load.');
   const retry=document.createElement('button');
   retry.type='button';
   retry.className='p-button';
   const reload=brainAttempts>1;
   retry.textContent=reload?L('重新加载页面','Reload page'):L('重试','Retry');
   retry.onclick=()=>{
    if(reload){location.reload();return;}
    root.tabIndex=-1;
    root.focus({preventScroll:true});
    mountBrainView(root,locale);
   };
   panel.append(retry);
  });
  return view;
 }
