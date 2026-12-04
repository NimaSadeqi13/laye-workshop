'use strict';
(function(){
  let deferred=null;
  const customer=()=>/^#(?:v|s)=/.test(location.hash);
  window.addEventListener('beforeinstallprompt',event=>{
    if(customer())return;
    event.preventDefault();
    deferred=event;
  });
  window.addEventListener('appinstalled',()=>{deferred=null;});
  window.LayeInstall=Object.freeze({
    standalone:()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,
    canPrompt:()=>!!deferred&&!customer(),
    prompt:async()=>{
      if(!deferred||customer())return null;
      const offer=deferred;deferred=null;
      await offer.prompt();return offer.userChoice;
    }
  });
  window.addEventListener('load',()=>{
    if(!customer()&&isSecureContext&&'serviceWorker'in navigator)
      navigator.serviceWorker.register('./sw.js').catch(()=>{/* Online app still works. */});
  });
})();
