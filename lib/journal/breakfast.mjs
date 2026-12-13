// Unconstrained concurrent seat demand. Arrivals are seated at the start of
// each interval and a table releases before the next arrivals at cycle end.
export const times=['7.30','7.45','8.00','8.15','8.30','8.45','9.00','9.15','9.30'];
export function breakfast(minutes=45,earlier=0,seats=96) {
  if(![30,45,60].includes(minutes)||!Number.isInteger(earlier)||earlier<0||earlier>40||!Number.isInteger(seats)||seats<1)throw new RangeError('Check breakfast assumptions');
  const arrivals=[8,12+earlier,22,34,40-earlier,30,18,10,6];
  const demand=arrivals.map((_,i)=>arrivals.slice(Math.max(0,i+1-minutes/15),i+1).reduce((a,b)=>a+b,0));
  const peak=Math.max(...demand);
  return {arrivals,demand,peak,time:times[demand.indexOf(peak)],balance:seats-peak};
}
