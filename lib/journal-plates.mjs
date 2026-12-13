// The numbers on each plate belong to a specific, dated edition. A revision
// from the CMS gets the standard layout and only the figures in its own reader.
export const plates={
  flight:{
    title:['Eight airport hotels.','Who buys the first room?'],
    opener:'arrival',
    caption:'An airport hotel and its approach. The scenes in this edition are illustrative.',
    metrics:[['8','Hotels in the agreement'],['4','Airport cities'],['Over 2,000','Rooms announced by IHCL [2]']],
    argument:'Which package can the buyer still change?',
    note:'A timetable for the sample room tells a joiner more than a construction photograph. Ask who owns the drawing and when the contractor will freeze it.',
    sequence:[['Company','Identify the entity that signed the agreement.'],['Property','Find the named hotel and the works still open.'],['Order','Establish who can authorise the package.']],
    comparison:{title:'Two suppliers, two different starting points',columns:['Package','First document to request','Decision still open'],rows:[
      ['Fixed joinery','Latest drawing and model-room inspection record.','Can the designer still change the panel, fixing or finish?'],
      ['Operating linen','Bed schedule and the operator’s laundering trial.','Who sets the opening stock and the replenishment quantity?']
    ],note:'India Gully assessment of the supplier enquiries. The project descriptions date from 26 November 2026. [2]'},
    bar:[['Standard rooms',90],['Twin rooms',40],['Accepted panel',-1]],
    release:[['Tender','Obtain the issue date and the basis for comparing bids.'],['Approved list','Record eligibility and ask when the next package opens.'],['Production','Obtain the order, release quantities and delivery dates.']],
    action:'Ask the buyer to put the next decision in writing before reserving the workshop.',
  },
  windows:{
    title:['Before you borrow','another hotel’s occupancy'],
    caption:'A city hotel at dusk. A room with its lights on tells us little about the rate paid or the length of stay.',
    metrics:[['72.3%','Juniper · July–September 2025'],['74.7%','Juniper · July–September 2026'],['+2.4 points','Year-on-year change [3]']],
    argument:'The calendar behind the percentage',
    note:'A rate borrowed from a neighbouring hotel needs a record of the nights, the available rooms and the demand the two properties actually share.',
    sequence:[['Inventory','List the rooms available for sale.'],['Demand','Count the nights sold in that inventory.'],['Occupancy','Divide total nights sold by total nights available.']],
    action:'Record the sample, period and exceptional dates beside every occupancy assumption.',
  },
  verandah:{
    title:['The hotel at','half past eight'],
    caption:'The breakfast terrace. The example tests the busiest quarter hour at a fictional resort.',
    metrics:[['120','Rooms in the design study'],['96','Proposed breakfast seats'],['180','Guests over the morning']],
    argument:'Where the plans meet',
    note:'Ask the host to trace the next arriving party while the waiter traces a tray of used cups back to the wash-up. Mark the point where either person has to stop.',
    sequence:[['Arrival','Place the coach, bags and host’s desk.'],['Breakfast','Seat each party together at an available table.'],['Clearance','Trace the used dishes back to the wash-up.']],
    action:'Walk the proposed routes during a group departure before approving the furniture plan.',
  },
  porcelain:{
    title:['The second order','of plates'],
    caption:'An opening order has a second life in the store. The example follows the cost of the next seven plates.',
    metrics:[['100','Plates needed on opening day'],['7','Replacement plates'],['140','Pieces at equal one-trip cost']],
    argument:'The cost of keeping the service complete',
    note:'Ask for a replenishment quotation beside the opening offer. A supplier who will send seven plates with the next consignment can change the outcome.',
    sequence:[['Order','Confirm the smallest carton the supplier will sell.'],['Delivery','Record the freight due for each separate trip.'],['Replacement','Ask for written terms for seven loose plates.']],
    action:'Obtain the carton size and freight terms for the first replacement order.',
  },
  facade:{
    title:['The rent that','arrived in April'],
    caption:'An office tenancy. Unit 4A, the invoice and the receipts in this study are illustrative.',
    metrics:[['₹10 lakh','March invoice'],['₹8 lakh','Cash matched in March'],['₹2 lakh','Open at 31 March']],
    argument:'Two dates belong in the file',
    note:'A rent ledger can be accurate today and still mislead a buyer about the month end. Retain the dated balance alongside the subsequent allocation.',
    sequence:[['31 March','Freeze the invoice and the balance still open.'],['3 April','Identify the credit on the bank statement.'],['Allocation','Match the remittance to the invoice it settles.']],
    action:'Keep the month-end position intact and give every later receipt its own date and reference.',
  }
};
