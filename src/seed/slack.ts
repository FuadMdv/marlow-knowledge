import { groups, thread } from "./make";

export const SLACK = [
  thread({ key: "ask-finance-mileage", title: "#ask-finance: mileage for my own car", ownerId: "lena", access: groups("all-staff") }, [
    ["Marcus Oyelaran", "2026-10-06T13:02:00Z", "I drove my own car to the Eastgate training. What do I get per mile?"],
    ["Lena Fairchild", "2026-10-06T13:20:00Z", "It is $0.67 per mile, the same for everybody. Put it in the expense app, please, not on the time sheet."],
    ["Marcus Oyelaran", "2026-10-06T13:21:00Z", "Thanks, done."],
  ]),
  thread({ key: "dispatch-after-hours", title: "#dispatch: which after-hours fee do we say?", ownerId: "marcus", access: groups("dispatch", "sales") }, [
    ["Tessa Holm", "2026-11-18T16:10:00Z", "Stanmore Plaza asks why the invoice says one fee and we said another on the phone. Which one do you use?"],
    ["Marcus Oyelaran", "2026-11-18T16:25:00Z", "We read the script. For agreement customers the after-hours fee is $165."],
    ["Tessa Holm", "2026-11-18T16:31:00Z", "Then the script and my price sheet do not match. I will raise it with Priya."],
  ]),
  thread({ key: "holiday-hours", title: "#general: holiday hours", ownerId: "gordon", access: groups("all-staff") }, [
    ["Gordon Achterberg", "2026-12-17T10:00:00Z", "The offices close on December 24, December 25 and January 1. Dispatch and the on-call technicians work as planned."],
    ["Dale Whitcomb", "2026-12-17T10:12:00Z", "Is December 31 a normal day?"],
    ["Gordon Achterberg", "2026-12-17T10:15:00Z", "Yes, but the offices close at 3 PM on December 31."],
  ]),
  thread({ key: "field-r454b", title: "#field-tips: first R-454B jobs", ownerId: "ruben", access: groups("field") }, [
    ["Dale Whitcomb", "2026-10-22T18:40:00Z", "First R-454B unit today. Anything different from R-410A?"],
    ["Ruben Estrada", "2026-10-22T19:05:00Z", "Yes. It is mildly flammable, so use the spark-free recovery machine and keep the area aired. The cylinders have a red band and a left-hand thread."],
    ["Ruben Estrada", "2026-10-22T19:07:00Z", "Charge it as a liquid. If you charge vapor, the mix changes and the unit will never run right."],
  ]),
  thread({ key: "compressor-delay", title: "#parts: scroll compressor delay", ownerId: "priya", access: groups("field", "dispatch"),
    events: [{ at: "2026-12-18T14:50:00Z", reply: { author: "Priya Raman", text: "Update from Harlan: the 10-ton scroll compressors now take 9 weeks. Offer a rental unit when a customer cannot wait." } }],
  }, [
    ["Priya Raman", "2026-12-01T09:30:00Z", "Harlan says that 10-ton scroll compressors are late because a plant closed. Expect six to seven weeks."],
    ["Marcus Oyelaran", "2026-12-01T09:41:00Z", "I will tell the customers with open orders today."],
  ]),
  thread({ key: "roof-near-miss", title: "#safety: ladder slipped at Alder Row", ownerId: "ruben", access: groups("all-staff") }, [
    ["Ruben Estrada", "2026-11-12T15:15:00Z", "A ladder slipped at Alder Row Fitness this morning. Nobody was hurt. It was not tied off at the top."],
    ["Ruben Estrada", "2026-11-12T15:18:00Z", "New rule from today: the second person holds the ladder until the first one has tied it off. If you are alone, call dispatch and wait."],
  ]),
  thread({ key: "tablet-outage", title: "#it-help: tablets lost their tickets", ownerId: "nora", access: groups("all-staff") }, [
    ["Dale Whitcomb", "2026-12-03T07:05:00Z", "My tablet shows no tickets today. Two others have the same."],
    ["Nora Castellan", "2026-12-03T07:20:00Z", "The update from last night signed people out. Close the app, open it again and sign in. Your tickets come back in a minute."],
  ]),
  thread({ key: "hospital-access", title: "#accounts: getting into Larch Hill Hospital", ownerId: "tessa", access: groups("sales", "dispatch", "field") }, [
    ["Tessa Holm", "2026-09-24T11:00:00Z", "Larch Hill Hospital has new rules. Park on Orchard Street, not at the loading dock. Sign in with the facilities desk and wear the visitor badge."],
    ["Priya Raman", "2026-09-24T11:09:00Z", "Work above patient rooms only between 9 AM and 4 PM. Ask for an infection control permit two days ahead."],
  ]),
  thread({ key: "leadership-juniper", title: "#leadership: Juniper timing", ownerId: "lena", access: groups("leadership") }, [
    ["Lena Fairchild", "2026-12-09T20:10:00Z", "Tidewell's owners asked for one more week. The bank agreed to lend up to $3 million."],
    ["Gordon Achterberg", "2026-12-09T20:22:00Z", "Then I hold the staff announcement until the week of January 18."],
  ]),
  thread({ key: "hr-leave-case", title: "#hr-private: leave case in Eastgate", ownerId: "gordon", access: { groups: [], people: ["gordon"] } }, [
    ["Gordon Achterberg", "2026-12-14T16:00:00Z", "Eastgate case: the medical leave is approved from January 4 for eight weeks. The branch manager only needs to know the dates, not the reason."],
  ]),
  thread({ key: "on-call-raise", title: "#field: on-call stipend goes up", ownerId: "priya", access: groups("field") }, [
    ["Priya Raman", "2026-12-23T08:45:00Z", "Good news before the holidays: from this week the on-call stipend is $300 per week. Thank you for covering the cold nights."],
  ]),
];
