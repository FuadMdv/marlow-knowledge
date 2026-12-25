import { groups, page } from "./make";

const doc = (details: Parameters<typeof page>[1], markdown: string) => page("notion", details, markdown);

export const NOTION = [
  doc({
    key: "time-off", title: "Employee Handbook: Time Off", ownerId: "gordon", updatedAt: "2026-06-15T09:00:00Z", access: groups("all-staff"),
  }, `
# Vacation
Full-time staff earn 15 vacation days in the first year. After five years it is 20 days. Ask for vacation at least two weeks ahead in the HR app. From June 1 to August 31, field teams approve no more than five days in a row.

# Carrying days over
Up to five unused days move to the next year. They expire on March 31.

# Sick time
You have seven paid sick days a year. Tell your manager before your first job of the day. A doctor's note is needed from the third day in a row.

# Bereavement and jury duty
Three paid days for the loss of a close family member. Jury duty is paid for up to ten days.`),

  doc({
    key: "benefits", title: "Employee Handbook: Benefits", ownerId: "gordon", updatedAt: "2026-10-12T11:00:00Z", access: groups("all-staff"),
  }, `
# Health plan
Coverage starts on the first day of the month after 30 days of work. The company pays 80% of the employee's premium and 50% for family members. Open enrollment runs from November 2 to November 20.

# Retirement plan
You can join after 90 days. The company matches your savings up to 4% of pay.

# Tools and boots
Technicians get $400 a year for hand tools and $175 a year for safety boots. Send the receipt to HR.

# Certificates
We pay for the exam and the study day when your manager agrees beforehand. If you fail, the second try is paid too.`),

  doc({
    key: "field-handbook", title: "Field Handbook: Pay and Vehicles", ownerId: "priya", updatedAt: "2026-02-03T08:30:00Z", access: groups("field"),
  }, `
# On call
Each technician is on call about one week in six. The on-call stipend is $250 per week, plus time and a half for hours worked. Answer a page within 15 minutes.

# Driving your own car
Technicians who use a personal car for a job get 70 cents per mile. Enter the miles on the time sheet, not in the expense app.

# Time sheets
Close your time sheet by 6 PM every Friday. Travel between jobs is paid time. Lunch is 30 minutes and unpaid.

# Overtime
Hours above 40 in a week are paid at time and a half. Your service manager approves overtime before you work it, except on emergency calls.`),

  doc({
    key: "dispatch-guide", title: "Dispatch Guide: Emergency Calls", ownerId: "marcus", updatedAt: "2026-09-29T07:15:00Z", access: groups("dispatch", "service-managers"),
    events: [{ at: "2026-12-21T13:45:00Z", replace: ["call the next technician after 10 minutes", "call the next technician after 15 minutes"] }],
  }, `
# What counts as an emergency
No heat below 40 °F outside, no cooling in a server room or medical space, a walk-in cooler above 41 °F, or a refrigerant alarm. A noisy unit is not an emergency.

# Response time
Agreement customers with an emergency get a technician on site within 2 hours. Customers without an agreement are served next, usually the same day.

# If nobody answers
Page the on-call technician first. If there is no answer, call the next technician after 10 minutes. After two misses, call the service manager.

# What to write down
Unit number, what the customer sees, roof access and who will let us in. Read the note back to the caller.`),

  doc({
    key: "phone-script", title: "After-Hours Phone Script", ownerId: "marcus", updatedAt: "2025-12-02T10:00:00Z", access: groups("dispatch", "sales"),
  }, `
# Opening
"Pellworth Mechanical, this is [name]. Is anyone in danger, and do you smell gas?" If yes, tell the caller to leave the building and call the emergency services.

# Prices to say out loud
The after-hours call fee for agreement customers is $165. For customers without an agreement, the after-hours call fee is $245. Say the fee before you send anyone, and write down that the caller agreed.

# Closing
Give the technician's first name and the arrival window. Never promise a repair time.`),

  doc({
    key: "rtu-maintenance", title: "Rooftop Unit Quarterly Maintenance", ownerId: "priya", updatedAt: "2026-04-21T09:40:00Z", access: groups("field"),
  }, `
# Every visit
Change the filters, check belt tension, clean the condensate drain and test the safety switches. Write the filter size on the unit with a marker.

# Electrical
Tighten the terminals with the power locked out. Record compressor amps and compare them with the nameplate. Replace a contactor when the points are pitted.

# Refrigerant side
Measure superheat and subcooling only after the unit has run for 15 minutes. Do not connect gauges if there is no sign of a problem.

# Twice a year
Wash the condenser coil in April and October. Use water first. Use cleaner only on greasy coils.`),

  doc({
    key: "walkin-procedure", title: "Walk-in Cooler Service Procedure", ownerId: "priya", updatedAt: "2025-10-14T12:20:00Z", access: groups("field"),
  }, `
# Arrival
Write down the box temperature and the time. If the food is above 41 °F, tell the customer at once and note it on the ticket.

# Leak checks
On commercial refrigeration we do leak checks once a quarter, together with the planned visit. Use the electronic detector first, then soap bubbles.

# Defrost
Check the defrost timer, the heater amps and the drain line heater. Ice on one side of the coil usually means a failed fan motor.

# Door
Test the gasket with a strip of paper on all four sides. A torn gasket is the most common reason for a warm box.`),

  doc({
    key: "recovery", title: "Refrigerant Recovery Steps", ownerId: "ruben", updatedAt: "2026-08-24T10:30:00Z", access: groups("field"),
  }, `
# Before you start
Weigh the empty cylinder and check its test date. Never fill a cylinder above 80% of its capacity.

# Recovery
Recover liquid first, then vapor. Use a separate cylinder for each refrigerant type. Mixed refrigerant cannot be reused and costs $9 per pound to destroy.

# Labels
Mark the cylinder with the refrigerant, the weight, the date and your initials. Bring it back to the branch within two business days.`),

  doc({
    key: "lockout", title: "Lockout Steps for Electrical Work", ownerId: "ruben", updatedAt: "2026-03-30T08:00:00Z", access: groups("field"),
  }, `
# Steps
1. Tell the site contact which unit goes off.
2. Open the disconnect and put on your own lock and tag.
3. Test your meter on a live source, test the unit, then test the meter again.
4. Discharge the capacitors with a resistor, not a screwdriver.

# Locks
One person, one lock, one key. Nobody removes another person's lock. If a lock is left behind, call the safety manager.`),

  doc({
    key: "tablet-help", title: "Field Tablet Help", ownerId: "nora", updatedAt: "2026-11-05T14:15:00Z", access: groups("all-staff"),
  }, `
# Forgotten passcode
Open the staff portal on another device, choose "My tablet" and reset the passcode. It takes about five minutes. After ten wrong tries the tablet erases itself.

# Photos do not upload
Photos wait until the tablet is on Wi-Fi. To send them at once, open Settings, then Sync, and turn on "Use mobile data".

# Broken screen
Bring the tablet to your branch office. Spare tablets are in the parts room. Your data comes back when you sign in.`),

  doc({
    key: "tech-onboarding", title: "First 30 Days for New Technicians", ownerId: "priya", updatedAt: "2026-05-27T13:00:00Z", access: groups("field", "hr"),
  }, `
# Week 1
Safety training, van keys, tablet and uniform. You ride with a senior technician and do not work alone.

# Weeks 2 and 3
Planned maintenance on rooftop units with your mentor. Your mentor signs off on filters, belts, drains and electrical checks.

# Week 4
You run two simple calls on your own while the mentor is on the phone. Then you meet the service manager to agree on the next certificate.

# Not in the first 90 days
No on-call weeks, no chillers and no work near roof edges.`),

  doc({
    key: "parts-returns", title: "Returning Unused Parts", ownerId: "priya", updatedAt: "2026-06-04T09:10:00Z", access: groups("field"),
  }, `
# Rule
Unused parts go back to the branch within five business days. Put the job number on the box. Parts left in vans are the main reason our stock count is wrong.

# Special orders
Special-order parts can be returned only if the box is sealed. The supplier keeps 15% as a restocking fee.

# Cores
Old compressors go to Harlan for a core credit. Drain the oil and plug the ports first.`),

  doc({
    key: "invoice-disputes", title: "How We Handle Invoice Disputes", ownerId: "lena", updatedAt: "2026-08-06T16:00:00Z", access: groups("finance", "sales", "dispatch"),
  }, `
# First answer
Reply within one business day, even if you only say that we are looking into it. Do not promise a credit.

# Who decides
Account managers may credit up to $250. Service managers may credit up to $1,000. The controller decides on anything larger.

# Common causes
Two technicians on the ticket when the customer expected one, travel time, and refrigerant billed by the pound. Attach the signed ticket and the photos to your reply.`),

  doc({
    key: "callback-policy", title: "Callback Policy", ownerId: "priya", updatedAt: "2026-07-14T10:45:00Z", access: groups("field", "dispatch"),
  }, `
# What is a callback
A return visit for the same problem on the same unit within 30 days. The customer does not pay for it.

# Who goes
The first technician returns if possible, because that is how we learn. If the unit is down, send whoever is closest.

# Review
Service managers look at all callbacks every Monday. Three callbacks on one unit in a year start a talk about replacement.`),

  doc({
    key: "freeze-checklist", title: "Freeze Protection Checklist", ownerId: "priya", updatedAt: "2026-11-16T08:20:00Z", access: groups("field"),
    events: [{ at: "2026-12-23T08:30:00Z", replace: ["Set the glycol mix to 30%.", "Set the glycol mix to 35%. Below that, two coils froze at Quillby Foods last week."] }],
  }, `
# Hydronic coils
Set the glycol mix to 30%. Test it with the refractometer, not by eye. Open the freeze stat and make sure the fan stops.

# Drains
Pour hot water through every condensate drain that runs outside. Fit heat tape where the pipe hangs free.

# Empty buildings
Set the heat to at least 50 °F. Ask the customer for the name of someone who checks the building every two days.`),

  doc({
    key: "training-2027", title: "Training Calendar, First Quarter 2027", ownerId: "ruben", updatedAt: "2026-12-10T09:00:00Z", access: groups("field"),
  }, `
# January
January 12: mildly flammable refrigerants, Millrace branch. January 26: ladder and roof safety, all branches.

# February
February 9: variable speed drives with Bexley Controls. February 23: first aid, Eastgate branch.

# March
March 16: chiller startup with practice on the training unit. Eight places. Your service manager signs you up.`),

  doc({
    key: "warranty-claims", title: "Filing a Warranty Claim", ownerId: "priya", updatedAt: "2026-09-17T15:25:00Z", access: groups("field", "dispatch"),
  }, `
# On site
Photograph the nameplate, the failed part and the wiring. Without the serial number the claim is refused.

# Time limit
Send the claim within 10 days after the repair. The manufacturer usually answers in three weeks.

# Labor
Most manufacturers pay for the part and not for labor. Our own labor warranty is 90 days on repairs and one year on new installs.`),

  doc({
    key: "snow-routes", title: "Snow Routes 2024", ownerId: "marcus", updatedAt: "2024-11-20T10:00:00Z", access: groups("dispatch"),
    events: [{ at: "2026-12-20T11:30:00Z", removed: true }],
  }, `
# Routes
Send vans from Eastgate by way of Quarry Lane when the river bridge is closed. This plan covers the winter of 2024.`),
];
