'use client';
import {useState} from 'react';
import {breakfast,times} from '../../lib/journal/breakfast.mjs';
function Choice({label,options,current,select}){
  return <div className="ig-options" role="group" aria-label={label}>{options.map(([value,name])=>
    <button key={String(value)} type="button" aria-pressed={current===value} onClick={()=>select(value)}>{name}</button>)}</div>;
}
function Furniture({x,y,large}){
  return <g transform={'translate('+x+' '+y+')'} stroke="#827563" fill="#e3dac8" strokeWidth="1.5">
    {(large?[0,90,180,270]:[0,180]).map(angle=><g key={angle} transform={'rotate('+angle+')'}>
      <rect x="-9" y="-30" width="18" height="14" rx="4"/><path d="M-8-27H8"/></g>)}
    {large?<circle r="19" fill="#fffefa"/>:<rect x="-14" y="-17" width="28" height="34" rx="2" fill="#fffefa"/>}
    <circle r="3" fill="#988049"/><circle cy="-10" r="4" fill="none"/><circle cy="10" r="4" fill="none"/>
  </g>
}
function Drawing({revised}){
  const paths=revised?[
    'M6 360H92Q107 360 107 345V312H177V240H355V193',
    'M548 50H497Q483 50 483 64V135H426',
    'M380 320H536Q559 320 559 293V134L540 120V88',
    'M7 405H51V460'
  ]:[
    'M6 360H92Q107 360 107 345V312H177V240H355V193',
    'M495 42H122Q63 42 63 78V298Q63 320 112 320H163V136H242',
    'M380 306H122Q73 306 73 253V99Q73 63 101 63H565',
    'M7 405H100V295H51V460'
  ];
  const colours=['#8b5f09','#2b3944','#a3412a','#5b5877'];
  return <svg className="ig-floor" viewBox="0 0 646 464" role="img" aria-label={revised?'Luggage goes directly to departure. A separate kitchen pass and crockery return keep staff clear of the host.':'The guest queue, luggage, food and used dishes converge at one opening beside the host desk.'}>
    <path fill="#ede6d9" d="M0 0H646V464H0Z"/><path fill="#fffcf5" d="M136 84H626V444H136Z"/>
    <g fill="#dfd4bd" stroke="#9c8e76"><path d="M15 95H54V196H15zM581 106H624V204H581z"/>
      <path d="M207 103H447V161H207Z"/><path d="M212 108H442V156H212Z" fill="#fff"/>
      {Array.from({length:7},(_,i)=><rect key={i} x={217+i*32} y="112" width="23" height="12" rx="3"/>)}
      <path d="M267 7V23H380V7M267 7V23H380V7" fill="none"/>
      <rect x={revised?136:77} y={revised?185:248} width={revised?29:40} height="39" rx="4"/>
      <rect x={revised?12:66} y={revised?418:321} width="25" height="30" rx="3"/>
    </g>
    <g fill="none" stroke="#312e29" strokeWidth="7">
      <path d="M4 332V4H641V447H136V342M136 284V85H216M641 85H588"/>
      <path d={revised?'M216 85H460M502 85H520M561 85H588':'M216 85H588'}/>
      {revised&&<path d="M136 258H166V177H136M15 390H68V451"/>}
    </g>
    <g fill="none" stroke="#9d927d" strokeWidth="1.5">
      <path d="M136 341H191Q191 286 136 286M221 442H590M221 451H590"/>
      {Array.from({length:10},(_,i)=><path key={i} d={'M'+(224+40*i)+' 435v20'}/>)}
      {revised&&<path d="M460 85v42q42 0 42-42M560 85v42q-40 0-40-42"/>}
    </g>
    {[192,385].map((y,j)=>[215,295,414,504].map((x,i)=> <Furniture key={x+'-'+y} x={x} y={j===0?202:y} large={i===1||i===2}/>))}
    {[218,298,420,500].map((x,i)=><Furniture key={x} x={x} y={274} large={i%2===0}/>)}
    <g fontFamily="Arial,sans-serif" fontWeight="600" fontSize="17" fill="#37332e" textAnchor="middle">
      <text x="318" y="149">Breakfast buffet</text><text x="341" y="354">Dining room</text>
      <text x="480" y="31">Pass</text><text x="579" y="31">Wash-up</text>
      <text x="46" y="230" transform="rotate(-90 46 230)">Lobby</text>
      <text x={revised?164:96} y={revised?171:239}>Host</text>
      <text x="372" y="432" letterSpacing="3" fontSize="13">TERRACE</text>
    </g>
    {paths.map((d,i)=><g key={i}><path d={d} stroke="#fff" strokeWidth="8" fill="none"/><path d={d} stroke={colours[i]} strokeWidth="4.5" strokeDasharray={['none','12 6','3 7','18 5 3 5'][i]} strokeLinecap="round" strokeLinejoin="round" fill="none"/></g>)}
    <path d="M346 197l9-14 9 14z" fill={colours[0]}/><path d={revised?'M427 126l-14 9 14 9z':'M241 127l15 9-15 9z'} fill={colours[1]}/>
    <path d={revised?'M531 91l9-14 9 14z':'M565 54l15 9-15 9z'} fill={colours[2]}/>
    <path d="M42 451l9 13 9-13z" fill={colours[3]}/>
    {!revised&&<circle cx="106" cy="309" r="46" stroke="#a3412a" fill="#a3412a" fillOpacity=".11" strokeDasharray="3 3" strokeWidth="3"/>}
  </svg>
}
export function HotelPlans(){
  const [revised,set]=useState(false);
  return <div className="ig-plans">
    <Choice label="Compare the two circulation plans" current={revised} select={set} options={[[false,'A  ·  Shared entrance'],[true,'B  ·  Separate routes']]}/>
    <Drawing revised={revised}/>
    <div className="ig-key">{['Guests','Fresh food','Used dishes','Baggage'].map(label=><span key={label}>{label}</span>)}</div>
    <p aria-live="polite">{revised?'Two openings behind the buffet shorten the staff routes. Baggage can leave directly from the bay beside the lobby. The host can now see the waiting area without standing in the doorway.':'Watch the circled threshold. The waiter coming back from the tables has to cross the path of the next family. The luggage trolley needs the same space.'}</p>
  </div>;
}
export function Capacity(){
  const [cycle,setCycle]=useState(45),[early,setEarly]=useState(0),[seats,setSeats]=useState(96);
  const {demand,peak,time,balance,arrivals}=breakfast(cycle,early,seats);
  return <figure className="ig-exhibit ig-capacity">
    <div className="ig-kicker">Operating model · 180 breakfasts</div>
    <h2>What if the tables take longer to reset?</h2>
    <div className="ig-model-inputs">
      <div>Meal and reset time<Choice label="Minutes at table including reset" current={cycle} select={setCycle} options={[30,45,60].map(n=>[n,n+' min'])}/></div>
      <label>Guests moved from 8.30 to 7.45 <b>{early}</b><input type="range" min="0" max="40" value={early} onChange={e=>setEarly(+e.target.value)}/></label>
      <label>Dining room seats <b>{seats}</b><input type="range" min="64" max="152" step="2" value={seats} onChange={e=>setSeats(+e.target.value)}/></label>
    </div>
    <p className="ig-balance" aria-live="polite"><strong>{peak}</strong> places needed at {time} am<br/>{balance===0?'Every place required':Math.abs(balance)+(balance<0?' more than the room holds':' places to spare')}</p>
    <div className="ig-peak" aria-hidden="true">
      <div className="ig-cap-line" style={{bottom:(100*seats/165)+'%'}}/>
      {demand.map((n,i)=><div key={i} style={{height:n*100/165+'%',background:n>seats?'#994832':'#9b813f'}}><b>{n}</b></div>)}
    </div>
    <div className="ig-times" aria-hidden="true">{times.map(t=><span key={t}>{t}</span>)}</div>
    <div className="ig-times ig-entries" aria-hidden="true">{arrivals.map((n,i)=><span key={i}>+{n}</span>)}</div>
    <div className="ig-bar-foot">Bars show places needed. The dashed line marks capacity. The last row shows new arrivals.</div>
    <div className="ig-reset"><button type="button" onClick={()=>{setCycle(45);setEarly(16);setSeats(96)}}>Try the early departure</button>
      <button type="button" onClick={()=>{setCycle(45);setEarly(0);setSeats(96)}}>Reset</button></div>
    <details><summary>View the figures behind the chart</summary><table><thead><tr><th>Time</th><th>Arrivals</th><th>Places needed</th></tr></thead><tbody>{times.map((t,i)=><tr key={t}><td>{t} am</td><td>{arrivals[i]}</td><td>{demand[i]}</td></tr>)}</tbody></table></details>
    <figcaption>Illustrative arrivals in 15-minute groups. Places needed are the sum of arrivals whose meal and reset cycle is still running. The model assumes immediate seating. It does not predict queue length or account for party size.</figcaption>
  </figure>
}
