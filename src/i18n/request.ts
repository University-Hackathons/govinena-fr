import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { getFarmerProfile } from "@/features/farmer-profile/server";
import { defaultLocale, isLocale, LOCALE_COOKIE, TIME_ZONE, type Locale } from "./config";
import { messagesFor } from "./messages";

/** The farmer profile is the source of truth; the cookie covers accounts without a profile yet. */
export async function resolveLocale(): Promise<Locale> {
  try {
    const language = (await getFarmerProfile())?.preferred_language;
    if (isLocale(language)) return language;
  } catch { /* Fall back to the cookie when the profile is unavailable. */ }
  const cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(cookie) ? cookie : defaultLocale;
}

export default getRequestConfig(async () => {
  const locale = await resolveLocale();
  return { locale, messages: messagesFor(locale), timeZone: TIME_ZONE };
});
