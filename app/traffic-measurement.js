'use client';
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';
import {contactAction,trafficChannel,trafficPage,visitSource} from '../lib/traffic.mjs';
import {isMobileShell} from '../lib/mobile-workspace.mjs';

const preference='ig-traffic-choice-v1', sessionKey='ig-traffic-visit-v1';
function storage(store,method,key,value) {
  try { return window[store][method](key,value); } catch { return null; }
}
function signalOff() {
  return navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
}

export default function TrafficMeasurement() {
  const path=usePathname(), last=useRef(null), visit=useRef(null);
  const [available,setAvailable]=useState(false),[choice,setChoice]=useState('loading');
  const page=trafficPage(path), settings=path==='/cookies';
  useEffect(()=>{
    const allowed=['indiagully.com','www.indiagully.com'].includes(location.hostname) && !isMobileShell(path,null,navigator.userAgent) && !signalOff();
    setAvailable(allowed);
    const sync=()=>setChoice(storage('localStorage','getItem',preference)||'ask');
    sync(); window.addEventListener('storage',sync);
    return ()=>window.removeEventListener('storage',sync);
  },[path]);
  function choose(value) {
    storage('localStorage','setItem',preference,value);
    if(value==='off'){storage('sessionStorage','removeItem',sessionKey);visit.current=null;last.current=null;}
    setChoice(value);
  }
  useEffect(()=>{
    if(!available || !page || choice!=='on' || signalOff()){last.current=null;return;}
    function send(event,channel,entry=false) {
      if(signalOff() || storage('localStorage','getItem',preference)!=='on') return;
      const test = document.querySelector('script[data-organic-page]')?.dataset.organicPage === path;
      const measured = test ? trafficPage(path,true) : page;
      fetch('/api/traffic',{method:'POST',credentials:'omit',referrerPolicy:'strict-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({page:measured,event,channel,entry,consent:true})}).catch(()=>{});
    }
    function view() {
      if(document.visibilityState!=='visible' || last.current===path) return;
      last.current=path;
      let previous=visit.current;
      try { previous=JSON.parse(storage('sessionStorage','getItem',sessionKey)) || previous; } catch {}
      visit.current=visitSource(previous,trafficChannel(location.search,document.referrer),Date.now());
      storage('sessionStorage','setItem',sessionKey,JSON.stringify(visit.current));
      send('view',visit.current.channel,visit.current.entry);
    }
    function clicked(e) {
      const anchor=e.target?.closest?.('a[href]');
      const event=anchor && contactAction(anchor.href,location.origin);
      if(event && visit.current) send(event,visit.current.channel);
    }
    view(); document.addEventListener('visibilitychange',view); document.addEventListener('click',clicked,true);
    return ()=>{document.removeEventListener('visibilitychange',view); document.removeEventListener('click',clicked,true);};
  },[available,choice,page,path]);
  if(!available || choice==='loading' || (!page && !settings) || (choice!=='ask' && !settings))return null;
  return <aside aria-label="Optional website measurement" className="traffic-choice">
    <div><strong>Website measurement</strong><p>May India Gully count your visits, public pages viewed and contact-link clicks? Your choice is saved on this device. <a href="/cookies#measurement">Measurement details</a></p>{settings && <small>Current choice · {choice==='on'?'Allowed':choice==='off'?'Declined':'Undecided'}</small>}</div>
    <button type="button" onClick={()=>choose('on')}>Allow</button><button type="button" onClick={()=>choose('off')}>Decline</button>
  </aside>;
}
