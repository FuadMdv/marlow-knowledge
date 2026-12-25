/** Questions from November 23 to this morning, one number for each day. Weekends and Thanksgiving are quiet. */
const QUESTIONS_PER_DAY = [
  4, 5, 4, 1, 2, 0, 1,
  5, 7, 6, 8, 5, 1, 0,
  6, 8, 7, 9, 5, 1, 1,
  4, 7, 5, 6, 6, 2, 0,
  6, 9, 4,
];

/** Who asks what. The list is walked again and again, so its order is the order of the questions. */
const ASKED: [personId: string, question: string][] = [
  ["dale", "How much do I get per mile if I use my own car?"],
  ["ruben", "What superheat should I see on a chiller after startup?"],
  ["marcus", "How long are the 10-ton scroll compressors delayed?"],
  ["dale", "How do I reset the passcode on my field tablet?"],
  ["lena", "Does the company pay for parental leave?"],
  ["priya", "How often do we check commercial refrigeration for leaks?"],
  ["dale", "What is the daily meal allowance?"],
  ["tessa", "How much can an account manager credit on an invoice?"],
  ["dale", "How full can I fill a recovery cylinder?"],
  ["ruben", "How much do I get per mile if I use my own car?"],
  ["marcus", "What do I do after an accident with the van?"],
  ["tessa", "Do we install solar panels?"],
  ["dale", "What is different about charging R-454B?"],
  ["gordon", "How many unused vacation days can I carry over?"],
  ["dale", "How much can a technician spend on parts without approval?"],
  ["marcus", "How much do I get per mile if I use my own car?"],
  ["ruben", "How often do we check commercial refrigeration for leaks?"],
  ["dale", "When may I not work on a roof?"],
  ["priya", "What is the warranty on a used compressor?"],
  ["tessa", "What is the after-hours fee for agreement customers?"],
  ["dale", "Can I take the van home?"],
  ["priya", "How much do I get per mile if I use my own car?"],
  ["marcus", "Do I need a receipt for a $20 lunch?"],
  ["dale", "How long before a chiller startup do the crankcase heaters go on?"],
  ["dale", "How many vacation days does a new employee get in the first year?"],
  ["gordon", "Can I bring my dog to the office?"],
  ["marcus", "Does a customer pay for a callback?"],
];

/** Spreads the questions of a day between 7:00 and the end of work. "Now" is 9:30, so today's fit before it. */
export function dailyQuestions(dateAfter: (days: number) => string) {
  let next = 0;
  return QUESTIONS_PER_DAY.flatMap((count, day) => {
    const isToday = day === QUESTIONS_PER_DAY.length - 1;
    const minutesApart = Math.floor((isToday ? 100 : 600) / Math.max(count, 1));
    return Array.from({ length: count }, (_, i) => {
      const [personId, question] = ASKED[next++ % ASKED.length];
      const time = new Date((7 * 60 + 4 + i * minutesApart) * 60_000).toISOString().slice(11, 19);
      return { at: `${dateAfter(day)}T${time}Z`, personId, question };
    });
  });
}
