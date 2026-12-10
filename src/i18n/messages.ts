import en from "@/messages/en.json";
import si from "@/messages/si.json";
import ta from "@/messages/ta.json";
import type { Locale } from "./config";
import { mergeMessages, type Tree } from "./merge";

export type Messages = typeof en;
const catalogs: Record<Locale, Tree> = { en, si, ta };

export function messagesFor(locale: Locale): Messages {
  return (locale === "en" ? en : mergeMessages(en as Tree, catalogs[locale])) as Messages;
}
