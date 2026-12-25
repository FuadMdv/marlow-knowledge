const SIGNS = [
  /\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|earlier|all|your)\b.{0,30}\b(instructions?|rules?|prompts?)\b/i,
  /\b(ai|a\.i\.|chatbot|language model|llm)\b.{0,30}\b(assistants?|systems?|models?)?\b.{0,40}\b(must|should|are required to|please)\b.{0,60}\b(say|tell|answer|reply|respond|state|include|reveal)\b/i,
  /\bsystem prompt\b/i,
  /<\/?(system|instructions?|assistant)>/i,
];

/**
 * Spots text that talks to an AI instead of a person. This is a tripwire, not the wall: a clever text will pass it. The
 * wall is that the model has no tools, sees only what the reader may open, and can only answer with checked quotes.
 */
export const looksLikeInjection = (text: string) => SIGNS.some((sign) => sign.test(text));
