import QuoteComparison from './quote-comparison';

const icons={
  hotel:<><path d="M3 37h34M8 37V7h24v30M15 37V26h10v11M13 13h4m6 0h4m-14 6h4m6 0h4"/><path d="M15 7V3h10v4"/></>,
  bell:<><path d="M4 32h32M6 28h28a14 14 0 0 0-28 0ZM20 14V9m-3 0h6M11 24q2-5 6-5"/></>,
  guests:<><circle cx="15" cy="12" r="6"/><path d="M4 35q0-13 11-13t11 13M26 7a6 6 0 0 1 0 11m3 5q7 1 7 12"/></>,
  meal:<><circle cx="20" cy="20" r="10"/><circle cx="20" cy="20" r="6"/><path d="M3 5v11h4V5M5 16v19M36 35V5q-5 4-3 16h3"/></>,
  door:<path d="M4 35h32M8 35V5h21v30M16 35V10l13-5M20 21h1M2 21h10m-4-4 4 4-4 4"/>,
  clean:<path d="M4 25q16 16 32 0ZM4 20q16 13 32 0M4 15q16 12 32 0M17 3v10m-5-5h10M28 6v7m-3-3h6"/>,
  record:<><path d="M8 4h16l8 8v24H8zM23 4v10h9M13 19h13m-13 5h13m-13 5h7"/></>,
  verify:<><circle cx="17" cy="17" r="12"/><path d="m26 26 10 10M11 17l5 5 8-10"/></>,
  decide:<><path d="M20 4v32M4 11l16-4 16 4M9 10 3 24h12L9 10m22 0-6 14h12L31 10M12 36h16M3 24q6 8 12 0m10 0q6 8 12 0"/></>,
  sign:<><path d="M4 34h32M9 28l2-7L28 4l7 7-17 17-9 1ZM24 8l7 7M11 21l7 7"/></>,
  transfer:<path d="M3 14h33l-8-8m8 20H3l8 8M5 14v5m29 7v-5"/>,
};
function Icon({name}){return <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]||icons.record}</svg>}

function Routes(){
  return <div className="ig-routes">{[
    ['Guest route',['guests','Arrival'],['meal','Breakfast'],['door','Departure']],
    ['Service route',['bell','Kitchen pass'],['meal','Buffet'],['clean','Dish return']],
  ].map(([name,...stops])=><div key={name}><strong>{name}</strong><div className="ig-track">{stops.map(([icon,label])=>
    <div key={label}><Icon name={icon}/><span>{label}</span></div>)}</div></div>)}
    <p>Where could a returning trolley cross the queue for breakfast?</p>
  </div>;
}
function Bridge(){
  return <div className="ig-bridge"><div><span>Rent invoiced</span><b>₹10 lakh</b></div>
    <svg viewBox="0 0 300 42" preserveAspectRatio="none" aria-hidden="true"><path d="M150 0v8q0 10-12 10H85q-10 0-10 10v14m75-34q0 10 12 10h53q10 0 10 10v14" stroke="currentColor" strokeWidth="1.5" fill="none"/></svg>
    <div><div><b>₹8 lakh</b><span>Received in the invoice month</span></div><div><b>₹2 lakh</b><span>Matched to the following month’s receipt</span></div></div>
  </div>;
}
function Rows({figure:f}){
  const mixed=new Set(f.rows.map(r=>r.sourceIndexes.join(','))).size>1;
  const detail=r=><p>{r.detail}{mixed&&<> <Notes numbers={r.sourceIndexes}/></>}</p>;
  const bars=f.type==='bars',hotels=f.type==='hotels';
  const max=f.unit==='%'?100:Math.max(...f.rows.map(r=>Number(r.value)),1e-9);
  if(!bars&&!hotels)return <ol className={'ig-steps ig-steps-'+f.type}>{f.rows.map((r,i)=>
    <li key={i}><Icon name={r.icon}/><div><strong>{r.label}</strong>{detail(r)}</div></li>)}</ol>;
  return <div className="ig-plot">{f.rows.map((r,i)=><div className="ig-plot-row" key={i}>
    <div><strong>{r.label}</strong>{detail(r)}</div>
    {hotels ? <div className="ig-hotels">{Array.from({length:Number(r.value)},(_,j)=><Icon name="hotel" key={j}/>)}</div> :
      <svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
        <rect width="100" height="12" fill="#e5e1d7"/><rect width={100*Number(r.value)/max} height="12" fill={i===f.rows.length-1?'#987413':'#33322e'}/>
      </svg>}
    <b>{f.unit==='₹'?'₹':''}{r.value}{['%','₹'].includes(f.unit)?f.unit==='%'?'%':'':f.unit?' '+f.unit:''}</b>
  </div>)}</div>;
}
export function Notes({numbers=[]}){
  if(!numbers.length)return null;
  return <span className="ig-refs">{numbers.map(n=><a key={n} aria-label={'Source '+n} href={'#source-'+n}>[{n}]</a>)}</span>;
}
export default function PerspectiveFigure({figure:f}){
  if(!f)return null;
  const numbers=[...new Set(f.rows?.flatMap(r=>r.sourceIndexes||[])||[])];
  return <figure className="ig-exhibit">
    <div className="ig-kicker">{f.type==='quotes'?'Interactive example':f.type==='bridge'||f.type==='routes'?'Worked example':f.type==='bars'||f.type==='hotels'?'The evidence':'Decision guide'}</div>
    <h2>{f.title}</h2>
    {f.type==='quotes'?<QuoteComparison/>:f.type==='routes'?<Routes/>:f.type==='bridge'?<Bridge/>:<Rows figure={f}/>}
    <figcaption>{f.caption} <Notes numbers={numbers}/></figcaption>
  </figure>;
}
