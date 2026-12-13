'use client';
import {useState} from 'react';
const initial=['100','250','3500','275','0'];
const names=['Quantity','A · Unit price (₹)','A · Freight (₹)','B · Unit price (₹)','B · Freight (₹)'];
const fmt=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0,maximumFractionDigits:2});
export function calculateOffers(values) {
  if (values.length!==5 || values.some((v,i)=>!(i===0?/^[1-9]\d{0,5}$/:/^\d{1,7}(?:\.\d{1,2})?$/).test(v)))return null;
  const [n,a,f,b,g]=values.map((v,i)=>i?Math.round(Number(v)*100):Number(v));
  if (!a||!b) return null;
  const totals=[a*n+f,b*n+g];
  const crossover=(g-f)/(a-b);
  let threshold='';
  if(Number.isFinite(crossover)&&crossover>=1&&crossover<999999) {
    const better=a<b?'A':'B';
    const unit=n=>n.toLocaleString('en-IN')+(n===1?' unit':' units');
    threshold=Number.isInteger(crossover)?'The quotes match at '+unit(crossover)+'. Above that quantity, supplier '+better+' costs less.':
      'Supplier '+better+' becomes cheaper at '+unit(Math.ceil(crossover))+'.';
  }
  return {threshold,totals,gap:Math.abs(totals[0]-totals[1]),winner:totals[0]<totals[1]?'A':'B'};
}
export default function QuoteComparison(){
  const [values,setValues]=useState(initial);
  const r=calculateOffers(values);
  return <div className="ig-quote">
    <div className="ig-quote-inputs">{names.map((label,i)=><label key={label}>{label}
      <input type="text" inputMode={i?'decimal':'numeric'} maxLength={i?10:6} autoComplete="off"
        value={values[i]} onChange={e=>setValues(values.map((v,j)=>i===j?e.target.value:v))}/>
    </label>)}</div>
    <div aria-live="polite" aria-atomic="true">
      {r?<>{r.totals.map((total,i)=><div key={i} className="ig-quote-row">
        <strong>Supplier {i?'B':'A'}</strong><svg aria-hidden="true" viewBox="0 0 100 10" preserveAspectRatio="none">
          <rect width="100" height="10" fill="#e2ded4"/><rect width={100*total/Math.max(...r.totals)} height="10" fill={i?'#a27d18':'#383532'}/></svg>
        <strong>{fmt.format(total/100)}</strong>
      </div>)}<p>{r.gap?'Supplier '+r.winner+' costs '+fmt.format(r.gap/100)+' less for this order.':'The delivered totals are equal.'}</p>{r.threshold&&<div className="ig-threshold">{r.threshold}</div>}</>
      :<p>Enter a whole quantity, positive unit prices and confirmed freight costs. Use up to two decimal places for rupees.</p>}
    </div>
    <div className="ig-quote-footer"><span>Quantity × unit price + freight</span><button type="button" onClick={()=>setValues(initial)}>Reset example</button></div>
  </div>;
}
