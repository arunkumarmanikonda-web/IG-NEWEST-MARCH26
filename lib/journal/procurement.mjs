export const procurement={
  art:'porcelain',series:'The procurement desk',
  headline:'The second order of plates',
  deck:'A restaurant needs a hundred dinner plates for opening day. It will need seven more after the first breakages. Which quotation should the owner accept?',
  searchTitle:'Hotel procurement guide and supplier quote calculator',
  description:'Compare hotel supply quotes with a delivered-cost calculator, then test carton sizes, replacement orders, samples and split deliveries before you buy.',
  question:'What will it cost to replace seven plates?',
  answer:'Imagine a steward opening the last carton on the store shelf. The restaurant has enough plates for tonight. There is a wedding on Saturday. The supplier who won the opening order has offered a full carton of twenty-four, available next month.',
  intro:['That telephone call belongs in the buying process, while two sales representatives are still waiting for an answer. Ask each one to quote for the seven plates. Ask when they can arrive. Then put those replies beside the opening quotation.',
    'The figures below describe a fictional hotel order, before tax. The arithmetic is deliberately simple. Each successive change to the buying terms alters what the comparison can tell us.'],
  figure:{type:'quotes',title:'The first delivery',caption:'Illustrative prices in rupees. Assume the same item, approved quality, delivery address and one despatch. Enter zero freight only where delivery is included. The totals exclude tax, carton rounding and subsequent orders.'},
  chapters:[
    {heading:'The price of the journey',text:`Supplier A quotes ₹250 a plate and ₹3,500 for the journey. Supplier B quotes ₹275 delivered. At a hundred plates the opening order costs ₹28,500 from A and ₹27,500 from B. A purchase statement that ranks the unit rates alone would award the business to the more expensive bidder.

There is a useful question hidden in that ₹3,500 charge. How many plates, cartons or pallets can travel for the same money? Every plate bought from A saves ₹25 before freight. At 140 plates those savings exactly pay for the journey. At 200 plates A costs ₹53,500 and B costs ₹55,000. The advantage has crossed the table.

Try the comparison again with two journeys. A sends the first hundred plates for the soft opening and a second hundred when the banquet store is ready. At the same freight charge on each despatch, the cost rises to ₹57,000. If B confirms delivery at the quoted rate for both lots, B now saves the hotel ₹2,000. A few weeks’ slippage in the opening programme can therefore change the right supplier.

Before negotiating another rupee off the plate, ask the project manager whether both stores will be ready to receive goods on the same day. If there is nowhere suitable to put the second lot, a consolidated delivery solves a problem on the comparison sheet and creates one at the receiving bay.`,
      table:{title:'The order the hotel can actually receive',columns:['Confirmed requirement','A','B'],rows:[['100 pieces, one trip','₹28,500','₹27,500'],['140 pieces, one trip','₹38,500','₹38,500'],['200 pieces, one trip','₹53,500','₹55,000'],['200 pieces, two trips','₹57,000','₹55,000']],note:'Assumes orders in single pieces, fixed freight per trip for A and inclusive delivery on every trip for B. The next example changes those terms.'}},
    {heading:'The carton changes the winner again',text:`Return to the original hundred plates. The sales representative from B confirms that the factory packs twenty-four to a carton and the dealer will only invoice sealed cartons. A local stockist working with A will break a carton. Suddenly the two offers are for different quantities.

B needs five cartons to supply the hundred. The invoice is now ₹33,000 for 120 pieces. A still costs ₹28,500 for exactly a hundred. That leaves a ₹4,500 difference in cash and twenty extra plates in the store. Dividing B’s invoice by a hundred and calling ₹330 the unit rate would conceal useful inventory. Calling B cheaper at ₹275 delivered would conceal the cash needed on opening day.

Price the seven replacements as a separate event. Suppose A will send seven loose plates at ₹250 each but charges the same ₹3,500 freight. The second order costs ₹5,250. A has now cost ₹33,750. B can meet the requirement from the store, with thirteen spare plates left. The supposedly extravagant opening purchase has spent ₹750 less in total.

Change one assumption. A can send the seven replacements with an already confirmed glassware delivery at no extra freight. A’s total falls to ₹30,250. Put the consolidation commitment in the order acknowledgement, with the delivery date. Otherwise the calculation is resting on a favour that the next person handling the account may know nothing about.`,
      pull:'An unopened carton can be expensive insurance or precisely the stock that keeps Saturday’s dinner service intact.'},
    {heading:'Give the chef the sample at service',text:`For the trial, take the actual dish from the intended menu. Plate it once on each sample. The same nominal diameter can leave very different space for food when the width of the rim changes. Ask the chef to show where the sauce sits when a waiter lifts the plate and turns towards the table.

Take both samples through the rest of the journey. Set a place with the water glass, side plate, cutlery and condiments the restaurant will use. Stack the pieces in the proposed cupboard. Put them into the actual rack used by the wash-up team. Check whether the base of one piece marks the glaze of the one below it. Record the staff member who tried each arrangement and any qualification to acceptance.

A single attractive sample proves very little about variation across a consignment. Ask to see several pieces together in the light in which guests will dine. Agree how the hotel and supplier will treat differences in shade or profile between production batches. Keep an identified reference piece at the property. A photograph is useful when the original buyer has moved on, but it cannot tell a replacement buyer how the item stacks.`,
      image:'/images/dining.jpg',caption:'Test the full setting. The useful surface for the chef and the space taken up on the table are different measurements.'},
    {heading:'Write the comparison so another buyer can use it',text:`Give the plate a permanent line number. Attach the maker’s product code, finish, dimensions, accepted sample reference and the date of the trial. Keep the unit of purchase alongside the unit of use. A carton on an invoice and a piece in a steward’s count must reconcile without somebody remembering which supplier sold what.

Separate the opening requirement from the reserve. The restaurant manager owns the service count. The steward proposes the reserve based on anticipated replacement time and storage. Purchasing records the actual order multiple. The accounts team should be able to follow all three through to the invoice.

For a substitute, open a fresh comparison line. Give the chef and steward the same opportunity to test it. A different item at the original price is still a change to the order. Make the person accepting the difference visible to the team receiving the goods.`,
      table:{title:'Four lines to add to the request for quotation',columns:['Ask for','A reply the hotel can use'],rows:[['Order multiple','Number of pieces per carton, minimum invoice quantity and whether loose pieces can be supplied.'],['Delivery basis','Freight per despatch, destination, unloading responsibility and conditions for combining orders.'],['Continuity','Product code for a repeat order, current stock, lead time and notice of a discontinued range.'],['Replacement','Written process for transit damage, reporting period and who pays freight on an accepted replacement.']],note:'Copy the confirmed replies into the purchase order. Silence on a charge leaves the comparison open.'}},
    {heading:'An award the general manager can defend',text:`Under the sealed-carton terms, the right question for the hotel is how much it values having the twenty spares on hand. A restaurant with a small store and regular consolidated deliveries may prefer A. A resort that has to arrange a dedicated vehicle for each replenishment has a reason to hold the extra pieces. The assumptions behind those two decisions can be written on a single page.

Before signing, call the person who will inherit the account. Give them the product code and ask them to obtain a price and delivery date for seven pieces without help from the project team. If they cannot place that order, there is still work to do on the first one.`}
  ],
  actionsTitle:'At the purchase meeting',
  checks:['Record the approved sample and trial results against the same line on both offers.','Cost the quantities and number of deliveries each supplier will actually accept.','Ask the steward to place a hypothetical repeat order using only the written terms.'],
  reading:[{title:'Further reading · World Bank procurement guidance on evaluating acquisition and operating costs',url:'https://thedocs.worldbank.org/en/doc/9dcb7971706bf29b2732779c39922b77-0290012025/original/Evaluating-Bids-and-Proposals-with-Rated-Criteria-Feb-4-2025.pdf#page=49'}]
};
