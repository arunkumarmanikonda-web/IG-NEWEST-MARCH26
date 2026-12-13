export const lease={
  art:'facade',series:'The transaction file',
  headline:'The rent that arrived in April',
  deck:'The March rent roll says ₹10 lakh. The bank shows ₹8 lakh. The most revealing document in a property sale may be the one that explains the difference.',
  searchTitle:'Leased property due diligence and rent reconciliation',
  description:'Follow a commercial rent invoice through a tenant ledger, two bank receipts and a buyer’s review. See how to distinguish timing differences from disputed rent.',
  question:'Which month does the payment belong to?',
  answer:'On the second working day of April, the owner’s accounts team sees a credit for ₹2 lakh. It is exactly the amount missing from March. The temptation is to mark the earlier invoice paid and send the revised rent roll to the buyer.',
  intro:['Open the remittance advice first. The tenant occupies two floors. The same amount would also settle a long-standing charge for the fit-out of the upper floor. A bank entry identifies the amount and the payer. The question still open is what the tenant intended to settle.',
    'The example is fictional. It isolates one rent invoice, assumes no tax deductions or adjustments and uses whole rupee amounts. In an actual review, keep taxes, withholding, deposits, incentives and recoveries on separate lines for reconciliation by the relevant advisers.'],
  figure:{type:'bridge',title:'One invoice across two bank statements',caption:'The illustrated outcome assumes the April remittance advice identifies the March rent invoice. At 31 March, ₹2 lakh was still outstanding. The later payment changes the subsequent position.'},
  chapters:[
    {heading:'Begin with the unit, then find the money',text:`Choose a tenant with an amendment, an expansion or a recent change of rent. Start at the plan. Identify the occupied premises by building, floor and unit. Carry that reference to the signed lease and each relevant amendment. Check the dates on which the tenant took over the space, the charge began and any change in amount took effect.

Imagine an occupier that has taken the adjoining suite. The presentation describes the combined floor. The area schedule shows the two suites separately. The accounts system still uses the original unit number for both. There may be an entirely good explanation. Give the buyer a cross-reference before they try to create one from a folder of documents.

For the month under examination, write down what the owner says was due and which provision supports it. Place the invoice beside it. If the two differ, first establish whether the change was agreed, when it applied and where that agreement sits. Matching an invoice perfectly to a bank receipt can still leave an error in the invoice itself undiscovered.`,
      table:{title:'A March file a buyer can retrace',columns:['Record','Illustrative entry','What it establishes'],rows:[['Rent schedule','Unit 4A · March · ₹10 lakh','The amount to check against the agreement.'],['Invoice','R-031 · ₹10 lakh','The amount billed for this unit and period.'],['Receipt','27 March · ₹8 lakh','Cash received by the reporting date.'],['Open item','31 March · ₹2 lakh','Balance outstanding at the cut-off.'],['Remittance','3 April · ₹2 lakh · R-031','The allocation stated by the tenant, to be matched with the bank credit.']],note:'Keep the original month-end position alongside the dated update. The illustration assumes no other balances on this invoice.'}},
    {heading:'Three explanations for the same credit',text:`The cleanest outcome is a matching remittance. The tenant identifies R-031, the bank confirms the credit and the ledger applies it to that invoice. Show ₹8 lakh received in March, ₹2 lakh outstanding on 31 March and the additional ₹2 lakh collected on 3 April. Someone checking the March bank statement can now reproduce the result without hunting through April.

A second outcome is a credit identified against another invoice. The account as a whole has received the money, yet R-031 remains partly open. Preserve the other allocation and check the unresolved balance with the person responsible for collections. A summary at the tenant level would have hidden the distinction.

The third outcome is more interesting. The tenant says it has retained ₹2 lakh because an agreed item of work remains unfinished. The April credit settles something else. Now the buyer needs the correspondence, the agreed work schedule, the owner’s response and any subsequent settlement record. An ageing report alone will not show whether the same deduction may recur.

An unanswered allocation enquiry belongs in a fourth category. Leave it open, identify who has been asked and record the date. A short list of precise unknowns is easier to investigate than an attractive rent roll whose totals occasionally change.`,
      pull:'A buyer should be able to reconstruct the March position using only evidence available at 31 March, then follow every change made since.'},
    {heading:'Find the item that repeats',text:`One late payment may be a calendar accident. Put the same tenant’s last several invoices side by side. Compare the date billed, the contractual due date, the payment date, the amount applied and any residual balance. Look separately at what happens immediately after a change of rent or a change of premises.

Suppose the tenant pays the old amount promptly in each of the first three months after an escalation. The cumulative balance looks like a collection problem. A review of the emails shows that the tenant has asked for the revised calculation and its accounts department is still processing the previous standing instruction. The next useful document is the agreed calculation and evidence of its acceptance. A further copy of the bank statement adds little.

Now reverse the pattern. The tenant consistently pays the new amount but disputes a separate recovery. A combined spreadsheet column headed “Rent and other receipts” could make the basic rent appear erratic. Separate the charge types. Keep the dispute visible in the schedule relevant to it, with its own supporting papers.`},
    {heading:'Make the exception legible in the data room',text:`Create a short index by unit and tenant, with one stable identifier for each lease and amendment. A buyer should be able to move from the rent schedule to the correct supporting record without guessing what “final revised” meant to the person who uploaded it.

For every material difference, give the reader a plain sentence explaining the position at the review date. Add the amount, the outstanding action, the named owner of that action and the next item of evidence expected. When that evidence arrives, date the update. Preserve the version the buyer originally received so that the change can be traced.

A reconciliation does not require every person in the process to see an entire bank statement. Agree the access arrangements with the transaction team. A suitably redacted extract can identify the relevant credit and its reference while keeping unrelated transactions out of the working file. Retain controlled access to the original for authorised verification.`,
      quote:'At 31 March, ₹2 lakh remained open on invoice R-031. On 3 April the tenant identified that invoice in its remittance advice. Accounts matched the credit to the bank statement and applied it to R-031. The March schedule is unchanged and the subsequent receipt is shown separately.'},
    {heading:'The last rehearsal before the buyer arrives',text:`Hand the file to a colleague who did not prepare it. Give them one unit and one reporting date. Ask them to find the amount billed, the amount received at that date, the reason for the difference and the later event that changed the position. Do not sit beside them explaining the filenames.

Watch where they stop. If they need the property manager to explain a unit number, add the plan reference. If they need the accountant to identify a receipt, add the allocation record. If the question turns on the interpretation of a disputed clause, flag it for the appointed adviser and keep the underlying documents together.

The most useful outcome of the rehearsal is sometimes a changed question. Instead of asking the owner why the accounts do not agree, the buyer can ask the much narrower question of when a specific tenant accepted the new rent. That is a conversation the owner can prepare for.`}
  ],
  actionsTitle:'Before opening the data room',
  checks:['Cross-reference the physical unit, lease schedule, billing code and tenant ledger.','Freeze the balance at the reporting date and show subsequent receipts in a dated column.','Separate unallocated credits, disputed items and agreed timing differences, each with a supporting record.'],
  reading:[{title:'Comparative reading · RICS, commercial service charge handover records, Appendix D. UK guidance on handover, outside the Indian lease example.',url:'https://www.rics.org/content/dam/ricsglobal/documents/standards/January_2022_Service_Charges_In_Commercial_Property_1st_Edition.pdf#page=122'}]
};
