import {MaxAdController} from './max-ad-controller.mjs';
const root=document.getElementById('ad-root'),status=document.getElementById('status');
try{
 const values=new URLSearchParams(location.search);
 if(values.getAll('slot').length!==1)throw Error('Supply exactly one slot: home, servers or menu.');
 const controller=new MaxAdController(root,values.get('slot'),window.MAXMobileConfig,status);
 if(innerWidth<controller.config.spec.width)throw Error('Viewport narrower than the creative. Do not clip the placement.');
}catch(e){root.replaceChildren();status.textContent='Ad configuration required.';console.error('MAX mobile ad:',e.message);}
