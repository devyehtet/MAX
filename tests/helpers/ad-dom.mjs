export class Node {
 constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.listeners={};this.style={setProperty:(k,v)=>this.style[k]=v};this.className='';this.classList={add:c=>{this.className+=' '+c;},remove:c=>{this.className=this.className.split(' ').filter(x=>x!==c).join(' ');}};}
 appendChild(n){n.parent=this;this.children.push(n);return n;}
 setAttribute(k,v){this.attrs[k]=v;}
 remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}
 replaceChildren(){this.children=[];}
 addEventListener(k,fn){this.listeners[k]=fn;}
 setPointerCapture(){}
 focus(){this.focused=true;}
 querySelectorAll(selector){return this.children.flatMap(n=>[...(selector.startsWith('.')?n.className.split(' ').includes(selector.slice(1)):n.tagName===selector)?[n]:[],...n.querySelectorAll(selector)]);}
 querySelector(s){return this.querySelectorAll(s)[0];}
}
