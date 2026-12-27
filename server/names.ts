import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from "obscenity";

const filter = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });

/** A nickname that's fine to show everyone, or null. */
export function cleanName(text: unknown): string | null {
  if (typeof text !== "string") return null;
  const name = text.normalize("NFC").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 16 || !/^[\p{L}\p{N} _.'-]+$/u.test(name) || !/[\p{L}\p{N}]/u.test(name)) return null;
  // Check again without separators, so spacing a word out doesn't get it through
  return filter.hasMatch(name) || filter.hasMatch(name.replace(/[^\p{L}\p{N}]/gu, "")) ? null : name;
}
