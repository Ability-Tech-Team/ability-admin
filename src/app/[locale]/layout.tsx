import type { Metadata } from "next";
import { Open_Sans, Cairo } from "next/font/google";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { getLocaleDirection, routing } from "@/src/i18n/routing";
import { Toaster } from "sonner";
import "../globals.css";

// Castello Development's typeface; Arabic keeps Cairo, since Open Sans has no Arabic letters.
const openSans = Open_Sans({ subsets: ["latin"], display: "swap", variable: "--font-open-sans" });
const cairo = Cairo({ subsets: ["arabic"], display: "swap", variable: "--font-cairo" });

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");

  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  return (
    <html lang={locale} dir={getLocaleDirection(locale)}>
      <body className={`${openSans.variable} ${cairo.variable} ${locale === "ar" ? cairo.className : openSans.className}`}>
        <NextIntlClientProvider>
          {children}
          <Toaster position="bottom-center" richColors />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
