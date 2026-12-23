import { ShieldCheck } from "lucide-react";
import logo from "../../../assets/brand-logo.webp";
import banner from "../../../assets/brand-banner.webp";
import bannerLight from "../../../assets/brand-banner-light.webp";
import { useI18n } from "../../../i18n/use-i18n";
import DarkModeButton from "../darkmode";
import Credits from "./credits";
import LanguageSelect from "./language-select";

export function BrandBanner({ className = "" }) {
  return (
    <>
      <img
        src={banner}
        width="640"
        height="115"
        alt="GestionA"
        className={`h-auto object-contain dark:hidden ${className}`}
      />
      <img
        src={bannerLight}
        width="640"
        height="115"
        alt="GestionA"
        className={`hidden h-auto object-contain dark:block ${className}`}
      />
    </>
  );
}

export default function AuthLayout({ title, description, children }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-svh flex-col bg-muted/40">
      <header className="flex items-center justify-end gap-2 p-4">
        <LanguageSelect />
        <DarkModeButton />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-4">
        <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border bg-card lg:grid-cols-2">
          <section className="flex flex-col items-center justify-center gap-6 border-b p-6 text-center lg:gap-10 lg:border-r lg:border-b-0 lg:p-10">
            <div className="flex items-center justify-center gap-3">
              <img
                src={logo}
                width="256"
                height="260"
                alt=""
                className="size-10 object-contain lg:size-16 brand-mark"
              />
              <BrandBanner className="w-36 lg:w-52" />
            </div>
            <div className="hidden max-w-xs lg:block">
              <p className="font-heading text-2xl font-medium leading-snug tracking-tight text-balance">
                {t("auth.pitch")}
              </p>
              <p className="mt-4 flex items-start gap-2 text-left text-sm text-muted-foreground">
                <ShieldCheck
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                {t("auth.privacy")}
              </p>
            </div>
          </section>
          <section className="px-5 py-8 sm:px-10 lg:py-12">
            <div className="mx-auto grid w-full max-w-sm gap-6">
              <div className="text-center">
                <h1 className="font-heading text-2xl font-semibold tracking-tight">
                  {title}
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  {description}
                </p>
              </div>
              {children}
            </div>
          </section>
        </div>
      </main>
      <footer className="p-4">
        <Credits />
      </footer>
    </div>
  );
}
