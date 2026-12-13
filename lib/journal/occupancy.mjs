export const occupancy={
  art:'windows',series:'The hotel investment file',
  headline:'Before you borrow another hotel’s occupancy',
  deck:'What does a reported occupancy of 94% tell the buyer of a hotel down the road? Start with the rooms the company included, then look at the nights it sold.',
  question:'Who is staying on Tuesday?',
  answer:'Two hotels can finish the week with the same number of rooms sold. One is full on Tuesday and Wednesday. The other fills on Saturday when the wedding party arrives. A buyer examining a third hotel needs to know which of those guests could reasonably have stayed there.',
  intro:['That question is easy to lose in a quarterly presentation. The headline is usually the most convenient number to copy. It may describe a group of mature hotels, an entire operating portfolio or a set of properties from which a new opening has been excluded.',
    'The July to September 2026 releases from Apeejay Surrendra Park Hotels and Juniper Hotels give a buyer an opportunity to see the boundaries of two reported series. Start with the change that can be examined within one of them.'],
  references:[1,2,3],
  chapters:[
    {heading:'What the Juniper comparison preserves',text:`Juniper reported consolidated occupancy of 74.7% for the quarter, up from 72.3% a year earlier. Its reported average room rate rose from ₹10,599 to ₹11,514. The result that merits attention is the combination. The reporting hotels sold a larger proportion of their available rooms while achieving a higher average price for the rooms they sold.

The note beneath those measures excludes the Bengaluru asset. The company’s announcement also referred to the soft opening of the 238-room first phase of the Westin Bengaluru. A reader can easily carry the opening in mind while reading the earlier table. The exclusion matters precisely because both facts appear in the same release.

For a buyer evaluating a property near the new hotel, the opening belongs in a timeline of changing supply. The reported group occupancy belongs in a separate analysis of the hotels included in the series. The buyer still needs local booking evidence to establish how much demand the new rooms might attract and where those guests would otherwise have stayed.`,sourceIndexes:[3]},
    {heading:'Read the footnote under the 94%',text:`Apeejay reported 94% occupancy. The accompanying investor material identifies the eight owned hotels, comprising 1,115 keys, behind the measure. The broader network includes properties operated on other arrangements. A buyer applying the headline to the entire network would already have changed the population before beginning the local comparison.

A city chart in the investor presentation offers a second view. It shows a company figure of 100% for Kolkata against an industry figure of 84%. In Indore both series show 68%. The company series is labelled ASPHL. Read those observations as the city comparisons the chart actually presents. Using them to infer the range of occupancy within the owned portfolio would require a matching property list.

The distinction has a practical consequence. An acquisition team may want to know why a particular hotel can sustain a premium in its immediate market. A high company figure can give the team a reason to investigate its accounts, distribution or location. It cannot tell them which of those advantages would transfer to the property for sale.`,sourceIndexes:[1,2],
      pull:'Before putting an occupancy assumption into the model, write the names of the hotels and the months it represents beside it.'},
    {heading:'An average that adds ninety-three nights',text:`Take two imaginary hotels in the same period. The smaller has 100 available room nights and sells 90. Its neighbour has 900 available room nights and sells 600. Their occupancies are 90% and approximately 66.7%. Take the simple average of the unrounded percentages and the answer is about 78.3%.

Now ask a different question. Of all the rooms available to buy across the two hotels, how many were occupied? Guests took 690 out of 1,000 available room nights. The answer is 69%. Applying the simple average to that pool would imply roughly 783 occupied nights. Those additional 93 nights exist only in the calculation.

Both averages have a meaning. Give each hotel equal weight and the result describes the mean of two hotel percentages. Give each available room night equal weight and the result describes the share of total inventory sold. An owner estimating the number of rooms likely to be occupied needs to know which question the analyst has answered.

Suppose a floor at the larger hotel closes for refurbishment. Ask for its unavailable rooms and the dates separately. A high reported occupancy on reduced inventory may coexist with fewer rooms sold. Showing the sold and available columns side by side keeps the change visible.`,
      table:{title:'Reconstruct the denominator',columns:['Illustrative sample','Sold','Available','Occupancy'],rows:[['Small hotel','90','100','90.0%'],['Larger hotel','600','900','66.7%'],['Combined inventory','690','1,000','69.0%']],note:'Fictional room nights, independent of either company. The combined percentage is calculated from the totals before rounding.'}},
    {heading:'Take the calendar into the hotel',text:`Ask for a daily extract of rooms sold, rooms available and room revenue. Keep the extract free of guest identifiers. Put it alongside a diary of weddings, city events, group arrivals and periods in which individual floors were unavailable. Start with the dates on which the target behaved differently from the hotels the seller proposes as comparables.

Take a high Saturday in a modest month. Did one group account for the additional rooms? Did the hotel win the booking because it could accommodate a particular ceremony, provide a private lawn or release a large block of rooms together? A nearby business hotel without that space may have had little chance of winning the same guests.

Now take an unremarkable Tuesday. A recurring account may be placing a small group every week near an office or a hospital. Ask how long that pattern has lasted and what would cause the account to move. One repeat booking scarcely registers in a quarterly chart. Its disappearance over a full trading year may be much easier to see in the daily sheets.

Keep a record of every property the team considered and removed from the comparison. The explanation for excluding a hotel can be the most valuable line in the file, especially when its performance would otherwise have raised the forecast.`,
      table:{title:'Questions for the operating team',columns:['Observation','Next enquiry'],rows:[['Occupancy rises as inventory falls','How many rooms were out of service, and for which dates?'],['One weekday is consistently strong','Which account or event explains the pattern? Is it repeatable?'],['A wedding fills the property','Which part of the venue won the block and can the target offer it?'],['Rooms sold rise as room rate falls','Which segment contributed the extra rooms and what price did it pay?']],note:'Pair each explanation with a dated operating record and retain contrary observations.'}},
    {heading:'The assumption that deserves to survive',text:`Build the first view with the closest competing hotels and comparable trading periods. Then remove the strongest property and run the comparison again. If the conclusion changes materially, it is worth spending another day understanding what that one hotel does differently.

For a new opening, keep two questions separate. How much demand could the hotel capture after its key accounts and distribution are established? How quickly could it get there? A mature competitor can be informative about the first question. A dated opening history and the actual pace of bookings are more helpful for the second.

End the review by writing down one finding that would change the team’s view. It might be evidence that a corporate account is moving office, that a competing wing is returning to service or that the wedding venue cannot host more than one party on the dates that matter. Put a person and a date against that enquiry. The percentage in the model can then be challenged on the ground where the guests make their choice.`}
  ],
  actionsTitle:'The three schedules to request',
  checks:['Obtain a daily room inventory reconciliation showing unavailable rooms and dates.','Match room revenue to the same room nights, trading period and property set.','Separate recurring weekday accounts, group business and one-off events before selecting comparables.']
};
