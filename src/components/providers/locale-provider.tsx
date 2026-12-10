"use client";

import { useEffect, type ReactNode } from "react";
import { NextIntlClientProvider, IntlErrorCode, type IntlError } from "next-intl";
import { LOCALE_COOKIE, TIME_ZONE, type Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";

function onError(error: IntlError) {
  // Missing keys already fall back to English through merged messages; never crash the UI.
  if (error.code !== IntlErrorCode.MISSING_MESSAGE && process.env.NODE_ENV !== "production") console.warn(error.message);
}
function getMessageFallback({ namespace, key }: { namespace?: string; key: string }) {
  return namespace ? `${namespace}.${key}` : key;
}

export function LocaleProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = locale;
    document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }, [locale]);
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone={TIME_ZONE} onError={onError} getMessageFallback={getMessageFallback}>
      <div lang={locale} className="contents">{children}</div>
    </NextIntlClientProvider>
  );
}
