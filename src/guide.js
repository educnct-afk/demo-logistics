/* ---------- the guide ----------
   One set of words for two places: the notes that appear while a job runs, and the tour of the screen. */

// route -> role that uses it most, what it is for, how to use it, parts to point at (a selector, or "card:" and the start of a card title)
const PAGES = {
  'admin/overview': ['admin', 'One view of the whole company: who is waiting on what, across every desk.', ['Read the desk list to see the next job for each person.', 'Select Open desk to work as that person.', 'Use the figures below to jump to quotes, trucks, invoices or employees.'], [['card:Who is waiting', 'Each row is a person, their next job and how many are waiting.'], ['card:Branches', 'Local time and open shipments for each branch.'], ['main .dm-stats', 'Totals from sales, operations, money and people. Each one opens its page.']]],
  'logistics/tower': ['dispatcher', 'The operations home page: every truck on the road and what needs attention next.', ['Look at the road to see where each truck is.', 'Work through the list beside it.', 'Check Next deliveries for loads that are close to their promised time.'], [['card:The road now', 'One road for each lane. A yellow truck sits at its last checkpoint.'], ['card:Next deliveries', 'Loads ordered by the time promised to the customer.'], ['main .dm-stats', 'Open shipments, on-time share and team present.']]],
  'crm/dashboard': ['crm', 'The sales home page: open quotes, the pipeline and the next job for sales.', ['Follow up the quotes on the table first.', 'Use the pipeline to see where deals are held up.', 'Work through the list for sales.'], [['card:Quotes on the table', 'Quotes the customer has not decided yet, with the days left.'], ['card:Pipeline', 'How many deals stand at each stage.'], ['card:Enquiry to delivery', 'How many enquiries became delivered loads.']]],
  'hrms/dashboard': ['hr', 'The HR home page: who is here today, who is joining and what needs a decision.', ['Read the roll call for today.', 'Work through the approvals in the list.', 'Check driver readiness before dispatch gets busy.'], [['card:Roll call', 'Everyone on the books today: here, away, off or missing.'], ['card:Hiring and onboarding', 'People on the way in, from applicant to first day.'], ['card:Driver readiness', 'Which drivers dispatch can use today, and why the others are blocked.']]],
  'crm/leads': ['crm', 'Companies that might become customers. Everything later in the flow starts from here.', ['Select New lead and fill in the company, contact and need.', 'Open a lead and mark it Contacted, then Qualified.', 'Select Convert to customer when they are ready to buy.'], [['main .dm-kanban', 'One column for each stage, from New to Converted or Lost.'], ['main .dm-toolbar', 'Search, or change the board to a table.']]],
  'crm/customers': ['crm', 'Accounts that trade with you, each with contacts, enquiries, quotes and shipments in one place.', ['Open a customer to see everything they have ordered.', 'Select New enquiry when they ask to move a load.', 'Select Customer link to see the page the customer sees.'], [['main table', 'Every account with its contact and branch.']]],
  'crm/enquiries': ['crm', 'Loads that customers want moved. Each one needs a quote.', ['Select New enquiry and enter the lane, cargo, weight and date.', 'Select Build quote on an open enquiry.', 'If a quote is declined or expires, select Quote again.'], [['main table', 'Every enquiry with its route, cargo and quote.']]],
  'crm/quotes': ['crm', 'Prices offered to customers. An accepted quote creates the shipment by itself.', ['Open a draft and check the price lines.', 'Select Send to customer. They get a private link.', 'The customer accepts on the link, or you record the answer here.'], [['main .dm-stats', 'Drafts, quotes waiting for an answer and quotes won.'], ['main table', 'Each quote with its value, expiry date and status.']]],
  'crm/tickets': ['crm', 'Questions and complaints from customers, linked to a shipment.', ['Select Raise ticket and choose the customer and shipment.', 'Answer the customer.', 'Select Resolve when it is settled.'], [['main table', 'Open tickets with the customer and the shipment they ask about.']]],
  'logistics/shipments': ['dispatcher', 'Every load from booking to closing, with its status, driver and documents.', ['Filter by status, or search for a reference.', 'Open a shipment and select Plan dispatch to set the time to leave.', 'When it is delivered and invoiced, select Close job.'], [['main .dm-toolbar', 'Filter by status, search, or change the table to a board.'], ['main table', 'Each load with its customer, route, driver and promised time.']]],
  'logistics/dispatch': ['dispatcher', 'Where a load gets its driver and truck. HR rules are checked for you.', ['Choose a load from the queue.', 'Choose a driver. Blocked drivers show the reason, such as an expired licence.', 'Choose a truck that can carry the weight, then assign.'], [['card:Queue', 'Loads waiting for a plan or a driver.'], ['card:Drivers', 'Free drivers first. A blocked driver shows the reason from HR.'], ['card:Trucks', 'Trucks at this branch that can carry the load.']]],
  'logistics/tracking': ['dispatcher', 'Trucks on the road now, with every checkpoint they have passed.', ['Find the shipment.', 'Read the checkpoints and the promised time.', 'Open the shipment for its full history.'], [['main .dm-card', 'The road shows how far the truck has travelled. Positions are simulated.']]],
  'logistics/exceptions': ['dispatcher', 'Delays and problems reported by drivers. The trip waits until one is cleared.', ['Read what happened and where.', 'Agree a plan with the driver.', 'Select Mark resolved so the trip continues.'], [['main table', 'Open problems, and those already settled.']]],
  'logistics/pod': ['logmgr', 'Proof that the load arrived: a signature, a photo and the name of the receiver.', ['Look at the signature, photo and notes.', 'Select Approve if they are clear. The load is then delivered.', 'Select Reject and give a reason to send it back to the driver.'], [['main .dm-card', 'The evidence sent from the driver\u2019s phone.'], ['card:Reviewed', 'Earlier decisions, with who made them.']]],
  'logistics/vehicles': ['dispatcher', 'Every truck, what it can carry and whether it is free.', ['Check the state of a truck.', 'Compare its capacity with the load.', 'Assign it from the dispatch board.'], [['main table', 'Capacity, branch and current state of each truck.']]],
  'logistics/rates': ['crm', 'Standard prices for each lane. Quotes start from these.', ['Find the lane.', 'Read the distance, driving time and base price.', 'Build a quote. These prices are filled in for you.'], [['main table', 'One row for each lane, in the currency of its branch.']]],
  'logistics/invoices': ['finance', 'Bills for delivered loads, and what is still owed. Rupees and dirhams stay separate.', ['Select Issue invoice on a delivered load. The amount comes from the quote.', 'The customer pays on their link, or you collect a test payment here.', 'Use the two books to see what is still to come in.'], [['card:The books', 'Paid and unpaid amounts, one book for each currency.'], ['card:Ready to invoice', 'Delivered loads that have no invoice yet.'], ['card:Issued invoices', 'Every invoice with its payment state.']]],
  'hrms/payroll': ['hr', 'Monthly pay, including the hours and allowances from each trip.', ['Choose India or the UAE.', 'Approve the trip time so it reaches the payslip.', 'Check the register, adjust if needed, then run the month.'], [['main .dm-stats', 'Gross pay, deductions and net pay for the month.'], ['card:Trip time to approve', 'Hours from finished trips. They count only after HR approves.'], ['card:Register', 'What each person will be paid.']]],
  'hrms/recruitment': ['hr', 'Open jobs and applicants, moving from applied to hired.', ['Select Post a job. It appears on the careers page at once.', 'Open a candidate, book the interview and score it.', 'Move them along to an offer, then select Hire.'], [['main .dm-kanban', 'One column for each stage. New applications arrive on the left.'], ['card:Hiring funnel', 'How many people reach each stage.']]],
  'hrms/onboarding': ['hr', 'The checklist between being hired and the first working day.', ['Choose the new hire.', 'Check their documents and complete each task.', 'Select Activate employee. A driver then appears on the dispatch board.'], [['card:New hires', 'Everyone who is joining, with their progress.'], ['main .dm-stats', 'How many are joining and what is still missing.']]],
  'hrms/employees': ['hr', 'The staff directory, with documents, leave and pay for each person.', ['Search, or filter by department.', 'Open a person to see their record.', 'Select Update expiry when a licence or medical is renewed.'], [['main .dm-stats', 'Head count, drivers and documents about to expire.'], ['main .dm-toolbar', 'Filter by department, search, or change to a table.']]],
  'hrms/departments': ['hr', 'How the company is organised and how large each team is.', ['Read the size of each team.', 'Open Employees to see the people in it.'], [['card:Team size', 'Active employees in each department.']]],
  'hrms/roster': ['hr', 'Shifts for each driver for the next days. Dispatch follows it.', ['Find the driver and the day.', 'Change the shift in that cell.', 'A driver on a rest day is blocked on the dispatch board.'], [['main table', 'One row for each driver and one column for each day.']]],
  'hrms/attendance': ['hr', 'Who started work, when and from where. Drivers start duty on their phone.', ['Read the register for today.', 'Open Requests to approve corrections.', 'Select Correct to fix an entry. The change is logged.'], [['main .dm-stats', 'Present, late and missing today.'], ['card:Register for today', 'Start and end time for each person, and where it came from.']]],
  'hrms/leave': ['hr', 'Requests for time off, balances and who is away.', ['Read the request and the days left.', 'Select Approve or Reject. The person is told.', 'Approved leave blocks a driver on the dispatch board for those days.'], [['card:Approvals', 'Requests waiting for a decision.'], ['card:Away in the next', 'Who will be missing over the next two weeks.'], ['card:Balances', 'Days left for each person.']]],
  'admin/audit': ['admin', 'A record of every change: who, what, when, and the value before and after.', ['Type a reference to follow one record.', 'Read down the list to see each step.'], [['main .dm-toolbar', 'Type a shipment, person or event to filter.'], ['main table', 'Newest change first. Entries cannot be edited.']]],
  'admin/events': ['admin', 'Messages passed between sales, logistics and HR when something happens.', ['Find an event, such as an accepted quote.', 'Read which module received it.', 'Select Replay to prove that a repeat creates no duplicate.'], [['main .dm-page > :last-child', 'Each event with the modules that acted on it.']]],
  'admin/roles': ['admin', 'What each role may see and do.', ['Read across a row to see what a role can do.', 'Switch role at the top of the page to try it.'], [['main table', 'One row for each role and one column for each permission.']]],
  'admin/branches': ['admin', 'Offices with their country, currency and time zone.', ['Read the currency and local time of each branch.', 'Use the branch list in the sidebar to show one branch only.'], [['main table', 'Kolkata and Delhi use rupees. Dubai uses dirhams.']]],
  'driver': ['driver', 'The driver\u2019s phone. Large buttons, one step at a time.', ['Start duty. This records attendance.', 'Accept the trip, complete the pickup checks and tap each town as you pass it.', 'At the end, capture the name, signature and photo.'], [['.phone', 'The phone shows only the next step. Each tap reaches the office at once.'], ['#who', 'Choose which driver is holding the phone.'], ['#off', 'Turn off the network to see steps being saved on the phone.']]],
  'me/home': ['driver', 'Your own attendance and leave.', ['Check your days and the leave you have left.', 'Select Request leave to ask for time off.', 'Select Fix a day if you forgot to start duty.'], [['card:Leave left', 'Days you can still take this year.'], ['card:My last 7 days', 'What was recorded for you each day.']]],
  'me/payslips': ['driver', 'Your payslip for each month.', ['Choose a month.', 'Read the earnings and deductions.', 'Select Print to keep a copy.'], [['card:Months', 'The newest month is first.']]],
  portal: ['customer', 'The private page a customer opens from their link. No sign-in is needed.', ['Accept or decline a quote.', 'Follow the truck on the road.', 'Pay the invoice in test mode.'], []],
  careers: ['applicant', 'The public page where people apply for a job.', ['Choose a job.', 'Fill in the form and send it.', 'HR sees the application on the recruitment board at once.'], []]
};
const pageName = r => r === 'portal' ? 'Customer link' : r === 'careers' ? 'Careers page' : itemOf(r)[1];

// job kind (first two letters of its key) -> page, why it is done, what it changed
const KIND = {
  le: ['crm/leads', 'Sales writes down the enquiry once. Every later step reuses these details.', 'The lead is on the board under New.'],
  ls: ['crm/leads', 'Moving a lead along shows the team who has been called and who is ready to buy.', 'The lead moved to its next stage.'],
  cv: ['crm/leads', 'A ready lead becomes a customer account. The details carry over.', 'The account now exists, with its contact and history.'],
  en: ['crm/customers', 'The customer says what to move, from where, to where and by when.', 'The enquiry is saved and waiting for a price.'],
  qb: ['crm/enquiries', 'The quote starts from the rate card, so sales only checks the lines.', 'A draft quote is ready to send.'],
  qs: ['crm/quotes', 'Sending gives the customer a private link where they can decide.', 'The quote is with the customer. No real message was sent.'],
  qr: ['crm/quotes', 'Some customers answer by phone, so sales can record the answer.', 'The shipment was created from the quote. Operations can see it now.'],
  tk: ['crm/tickets', 'Closing a ticket keeps the list to questions that still need an answer.', 'The ticket is settled and stays in the history.'],
  qa: ['portal', 'This is the customer\u2019s own page. Accepting here is what books the load.', 'The shipment was created. Nobody had to type it again.'],
  cp: ['portal', 'The customer pays on the same link. This is a test payment and no money moves.', 'The invoice is paid, and finance sees it at once.'],
  pl: ['logistics/shipments', 'The load arrives with its customer and cargo filled in. Only the time to leave is missing.', 'The load is ready for a driver.'],
  as: ['logistics/dispatch', 'Licence, medical, leave, roster and branch are checked for each driver before you choose.', 'The driver has the trip on their phone.'],
  rs: ['logistics/exceptions', 'A reported problem holds the trip until dispatch clears it.', 'The trip continues, and the customer page is updated.'],
  pd: ['logistics/pod', 'A manager checks the signature and photo before the load counts as delivered.', 'The load is delivered. Finance can invoice it.'],
  cl: ['logistics/shipments', 'Closing confirms that the load is delivered and invoiced.', 'The job is closed. Its hours wait for HR to approve.'],
  iv: ['logistics/invoices', 'The amount comes from the accepted quote, so it always matches.', 'The invoice is on the customer\u2019s link.'],
  py: ['logistics/invoices', 'Finance can take a test payment here if the customer pays another way.', 'The invoice is marked paid. No real money moved.'],
  tm: ['hrms/payroll', 'Hours from the trip count towards pay only after HR approves them.', 'The trip allowance is now in the driver\u2019s payslip.'],
  pr: ['hrms/payroll', 'Running the month fixes the figures and publishes a payslip to each person.', 'Payslips are published and the month is locked.'],
  lv: ['hrms/leave', 'HR checks the balance and the dates, then decides.', 'The leave is approved. Dispatch cannot plan this person on those days.'],
  rg: ['hrms/attendance', 'Someone forgot to start duty and asks HR to correct the day.', 'The day is filled in and the change is logged.'],
  dc: ['hrms/employees', 'A driver with an expired licence or medical cannot be sent on a trip.', 'The document is valid again, so dispatch can use this driver.'],
  ob: ['hrms/onboarding', 'Documents and tasks must be complete before a new hire can start.', 'They are now an employee, in the directory and in payroll.'],
  sc: ['hrms/recruitment', 'The manager who joined the interview scores the candidate.', 'HR can see the scores and decide.'],
  cd: ['hrms/recruitment', 'A candidate moves one stage at a time, so everyone knows what is next.', 'The candidate is in the next column.'],
  jb: ['hrms/recruitment', 'Posting a job puts it on the public careers page.', 'The job is live and people can apply.'],
  ap: ['careers', 'This is what an applicant sees. The answers used here are made up.', 'HR sees the application on the recruitment board.'],
  rp: ['admin/events', 'Networks sometimes send the same message twice. A repeat must not create a second record.', 'The event was received again and nothing was duplicated.'],
  au: ['admin/audit', 'Every change is recorded. Searching one reference shows its whole history.', 'These are all the changes made to this record.'],
  tr: ['driver', '', ''], du: ['driver', '', ''],
  ml: ['driver', 'Drivers ask for leave on the phone. HR decides it in the Leave page.', 'The request is waiting for HR.']
};
// the driver's step -> why, what it changed
const TRIP = {
  off: ['One tap starts the working day. It also records attendance.', 'HR sees the start time, and dispatch sees that the driver is ready.'],
  Assigned: ['The trip arrives on the phone of the driver who was chosen.', 'Dispatch knows the driver has seen the trip.'],
  DriverAccepted: ['The driver taps once at the loading point.', 'The office can see the truck is at pickup.'],
  PickupInProgress: ['The count, packing and label are checked before the doors close.', 'The load is on the truck, and the customer is told.'],
  PickedUp: ['The driver starts the trip.', 'The truck now shows on the control tower road.'],
  InTransit: ['The driver taps each town as it is passed. The demo clock moves forward with the trip.', 'The office and the customer saw each town as it was passed.'],
  last: ['The truck has reached the destination town.', 'The customer knows the truck has arrived.'],
  Delayed: ['The driver is moving again after a delay.', 'Dispatch sees that the trip continues.'],
  OutForDelivery: ['The receiver signs on the phone, and the driver takes a photo.', 'The proof is with the Logistics Manager for review.']
};
// button -> what it does, shown before it is pressed. "modal:x" opens a form, "save:x" saves it, "drv:x" is a tap on the phone
const PRESS = {
  leadStatus: 'This moves the lead to the next stage.', convert: 'This turns the lead into a customer account.', sendQuote: 'This sends the quote to the customer\u2019s private link.', decide: 'This records the customer\u2019s yes and books the load.', closeTicket: 'This marks the question as answered.',
  cDecide: 'The customer accepts. This one press books the shipment.', cPay: 'The customer pays in test mode.', assign: 'This sends the trip to the driver\u2019s phone.', resolve: 'This clears the problem so the trip can continue.', podOk: 'The signature and photo are clear, so the proof is approved.',
  invoice: 'This issues the invoice for the quoted amount.', pay: 'This records a test payment.', close: 'This closes the job and passes the trip hours to HR.', time: 'This approves the hours and adds the allowance to pay.', leave: 'The balance covers the dates, so the leave is approved.', reg: 'The reason is clear, so the correction is approved.',
  onbDoc: 'Each document is marked as received, then checked.', onbTask: 'Each task on the checklist is ticked off.', activate: 'Everything is complete, so this makes them an employee.', score: 'Each skill gets a score out of five.', advance: 'This moves the candidate to the next stage.', replay: 'This sends the same event a second time.', openCand: 'The candidate\u2019s card opens with their details.',
  sigSample: 'The receiver signs on the glass. A sample signature is used here.', picSample: 'The driver takes a photo of the load. A sample photo is used here.', podSubmit: 'This sends the proof to the office for review.',
  'modal:lead': 'This opens the lead form.', 'modal:enquiry': 'This opens the enquiry form for this customer.', 'modal:quote': 'This opens the quote with prices from the rate card.', 'modal:plan': 'This opens the dispatch plan.', 'modal:doc': 'This opens the document so the new date can be entered.', 'modal:job': 'This opens the job form.', 'modal:runpay': 'This opens the final check before the month is run.', 'modal:leave': 'This opens the leave form.',
  'save:lead': 'Saving puts the lead on the board.', 'save:enquiry': 'Saving makes the enquiry ready for a quote.', 'save:quote': 'Saving creates a draft. The customer cannot see it yet.', 'save:plan': 'Saving moves the load to the dispatch board.', 'save:doc': 'Saving updates the record that dispatch checks.', 'save:job': 'Publishing shows the job on the careers page.', 'save:runpay': 'This approves the month and publishes the payslips.', 'save:leave': 'Sending passes the request to HR.', 'save:apply': 'Sending puts the application on the recruitment board.',
  'drv:startDuty': 'The driver taps Start duty.', 'drv:acceptTrip': 'The driver accepts the trip.', 'drv:arrivePickup': 'The driver has reached the loading point.', 'drv:confirmPickup': 'All three checks are ticked, so pickup is confirmed.', 'drv:depart': 'The truck leaves the loading point.', 'drv:checkpoint': 'The driver taps the name of the town just reached.', 'drv:outForDelivery': 'The driver has arrived at the delivery address.', 'drv:resolve': 'The driver reports that the truck is moving again.'
};
// fields worth explaining while a form is filled in
const FIELD = {
  company: 'The company that asked.', need: 'What they want, in their own words.', lane: 'The route. It sets the distance and the standard price.', kg: 'The weight decides which trucks can carry it.', due: 'The delivery time promised to the customer.', d0: 'Price lines come from the rate card and can be changed.', validDays: 'After this many days the quote expires.', dispatchAt: 'The time the truck should leave.', instructions: 'The driver sees this on the phone.', expires: 'The new expiry date on the document.',
  emp: 'The person taking leave.', from: 'The first day away.', openings: 'How many people to hire.', band: 'Applicants see this pay range.', exp: 'Years of experience, used to compare candidates.', licence: 'Drivers need a valid heavy goods licence.', recipient: 'The name of the person who received the load.', slot: 'The interview date and time.', offered: 'The monthly pay in the offer.', joining: 'The first working day.', count: 'The number of cartons matches the order.', cond: 'The packing is not damaged.', scan: 'The label is scanned, so the load is the right one.', notes: ''
};

const ORDER = ['crm', 'dispatcher', 'driver', 'logmgr', 'finance', 'hr', 'admin']; // the order the work changes hands

/* ---------- the tour ----------
   Starts by itself at sign-in and walks around the whole screen, one part at a time. Moving the pointer onto the note holds it. */
let TOUR = null; // { steps, i, t, left, hold }
const DIM = Object.assign(document.createElement('div'), { id: 'dim' }); DIM.innerHTML = '<i></i>';
// [what to point at, title, text, open the phone menu first]
function tourSteps(full) {
  const r = me.role, key = location.hash.slice(2).split('/').slice(0, 2).join('/').replace(/^driver.*/, 'driver'), p = PAGES[key], n = ITEMS.filter(i => sees(i)).length;
  const parts = p ? p[3].map(([q, text]) => [() => partOf(q), q.startsWith('card:') ? null : q === '.phone' ? 'The phone' : q === '#who' ? 'Signed in as' : q === '#off' ? 'No network' : q.includes('stats') ? 'Key figures' : q.includes('toolbar') ? 'Search and filter' : q.includes('kanban') ? 'The board' : q.includes('table') ? 'The records' : 'On this page', text]) : [];
  if (!full) return [[() => shown('#main h1'), pageName(key), p[1]], ...parts, [() => shown('#main .dm-page-actions') || shown('#main h1'), 'How to use it', p[2].join(' ')]];
  return [
    [null, E.ROLES[r].label, `${ABOUT[r]}. This short tour shows the whole screen and moves by itself.`],
    [() => shown('.erp-sidebar-nav'), 'Your pages', `${pl(n, 'page')} for this role, grouped by kind of work. A number means something is waiting there.`, 1],
    [() => shown('#br'), 'Branch', 'Show one branch only. Dubai changes money to dirhams and times to Gulf time.', 1],
    r !== 'driver' && [() => shown('.erp-sidebar-brand .dm-search'), 'Find a record', 'Type a shipment, customer or person to jump straight to it.', 1],
    ...parts,
    [() => { const x = shown('#main .sheet'); return x && x.closest('.dm-card'); }, 'Your list', 'The jobs waiting for you. Press the button on a row and it is done for you.'],
    [() => shown('.dm-demo-pill'), 'Viewing as', 'Change to another person at any time, without signing out.'],
    [() => shown('.erp-topbar [data-do=tourPage]'), 'Help', 'Explains whichever page is open.'],
    [() => shown('.dm-bell'), 'Notifications', 'News from other teams, such as an accepted quote or a delay.'],
    [() => shown('.erp-profile-trigger'), 'Your account', 'Sign out here, or reset the demo data.'],
    [() => shown('#dock .dm-seg'), 'My work or Full story', 'Your own jobs, or one shipment followed from first call to payslip.'],
    [() => shown('#dock [data-do=auto]'), 'Do it for me', 'Does the next job on the real page while you watch. Try it now.']
  ];
}
function tourStart(full) { if (RUN || !me) return; tourEnd(); UI.modal = null; UI.pop = ''; $('#toasts').innerHTML = ''; const steps = tourSteps(full).filter(s => s && (!s[0] || s[3] || s[0]())); if (steps.length) { TOUR = { steps, i: -1 }; document.body.append(DIM); tourGo(1); } }
function tourEnd() { if (!TOUR) return; clearInterval(TOUR.t); TOUR = null; DIM.remove(); uncoach(); if (UI.nav) { UI.nav = false; render(); } }
function tourGo(d) {
  const T_ = TOUR; clearInterval(T_.t); let i = T_.i + d; const phone = innerWidth <= 1024;
  for (; i >= 0 && i < T_.steps.length; i += d) { const s = T_.steps[i], nav = !!(s[3] && phone && shown('.erp-mobile-menu-btn, .erp-sidebar-backdrop.open')); if (UI.nav !== nav) { UI.nav = nav; render(); } if (!s[0] || s[0]()) break; }
  if (i < 0) i = 0; if (i >= T_.steps.length) return tourEnd(); T_.i = i;
  const [f, title_, text] = T_.steps[i], x = f && f(), last = i === T_.steps.length - 1;
  if (x) point(x, true); if (COACH.parentNode !== document.body) document.body.append(COACH);
  COACH.innerHTML = out(h`<small>${i + 1} of ${T_.steps.length}</small><strong>${title_ || x.querySelector('h2').innerText.split('\n')[0]}</strong><p>${text}</p><div class="cbar"><i></i></div><footer>${last ? btn(shown('#dock [data-do=auto]') ? 'Do it for me' : 'Close', shown('#dock [data-do=auto]') ? 'tourDo' : 'tourSkip', {}, 'sm pri') : btn('Next', 'tourNext', {}, 'sm pri')}${i > 0 && btn('Back', 'tourBack', {}, 'sm')}${btn(last ? 'Close' : 'Skip tour', 'tourSkip', {}, 'sm ghost')}</footer>`);
  if (COACH.matches(':popover-open')) COACH.hidePopover(); COACH.showPopover(); coachAt = x || null; placeCoach(); if (!x) { COACH.style.left = (innerWidth - COACH.offsetWidth) / 2 + 'px'; COACH.style.top = (innerHeight - COACH.offsetHeight) / 2 + 'px'; }
  const b = COACH.querySelector('.dm-btn-primary'); b.focus({ preventScroll: true }); T_.hold = false; placeDim();
  // the last note stays until it is answered
  const ms = (700 + (title_ + ' ' + text).split(/\s+/).length * 150) * PACE[UI.pace], bar = COACH.querySelector('.cbar'); let go_ = 0; if (last) { bar.remove(); return; }
  T_.t = setInterval(() => { if (T_.hold || document.hidden) return; go_ += 50; bar.firstChild.style.transform = `scaleX(${Math.min(1, go_ / ms)})`; if (go_ >= ms) tourGo(1); }, 50);
}
function placeDim() { if (!TOUR) return; const i = DIM.firstChild, s = TOUR.steps[TOUR.i], x = s && s[0] && s[0](); if (!x) { i.style.cssText = 'left:50%;top:50%;width:0;height:0'; return; } const r = x.getBoundingClientRect(), t = Math.max(0, r.top - 6), l = Math.max(0, r.left - 6); i.style.cssText = `left:${l}px;top:${t}px;width:${Math.min(innerWidth, r.right + 6) - l}px;height:${Math.min(innerHeight, r.bottom + 6) - t}px`; if (coachAt && !coachAt.isConnected) { coachAt = x; placeCoach(); } }
// waits for the first page after sign-in, then starts
function tourSoon() { const want = E.ROLES[me.role].home; let n = 0; const w = setInterval(() => { if (++n > 40 || RUN || !me) return clearInterval(w); if (lastRoute === want && (shown('#main h1') || shown('.phone'))) { clearInterval(w); setTimeout(() => { if (lastRoute === want) tourStart(true); }, 250); } }, 50); }
addEventListener('scroll', placeDim, { passive: true, capture: true }); addEventListener('resize', placeDim);
