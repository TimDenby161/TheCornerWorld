// "About you", as the account page asks it (docs/assets/app.js: QUIZ, LIKES and Flying from). Only these answers can
// be kept, and nothing typed: the same lists are there and here, and a test holds them together.
import { isPlace } from "./merge.js";

export const ANSWERS = { places: ["new", "been"], budget: ["low", "mid", "high"], heat: ["hot", "warm", "cool"], pace: ["slow", "packed"], kids: ["yes"] };
export const LIKES = ["Food", "Beaches", "History", "Wildlife", "Hiking", "Relax", "Skiing", "Culture", "Nightlife"];

// Changed answers from a browser, checked; null if they aren't. An answer taken away becomes null, which removes it
export function cleanAbout(sent) {
  if (!sent || typeof sent !== "object" || Array.isArray(sent)) return null;
  const out = {};
  for (const [key, value] of Object.entries(sent)) {
    const none = value === null || value === "" || (Array.isArray(value) && !value.length);
    if (key === "home" ? none || isPlace(value)
      : key === "likes" ? none || (Array.isArray(value) && value.length <= LIKES.length && new Set(value).size === value.length && value.every((v) => LIKES.includes(v)))
      : key === "on" ? none || typeof value === "boolean"
      : Object.hasOwn(ANSWERS, key) && (none || ANSWERS[key].includes(value))) out[key] = none ? null : value;
    else return null;
  }
  return out;
}
