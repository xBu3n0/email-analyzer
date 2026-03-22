import { ReactNode } from "react";
import { Layers3 } from "lucide-react";
import { Link } from "react-router-dom";

import { LanguageToggle } from "@/components/app/language-toggle";
import { SiteFooter } from "@/components/app/site-footer";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { useI18n } from "@/i18n/use-i18n";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { messages } = useI18n();

  return (
    <main className="flex min-h-screen flex-col transition-colors">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/86 backdrop-blur-xl">
        <div className="container">
          <div className="flex flex-col gap-4 py-4 md:flex-row md:items-center md:justify-between">
            <Link className="flex min-w-0 items-center gap-3" to="/">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                <Layers3 className="h-5 w-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-md font-semibold uppercase tracking-[0.2em] text-primary">
                  {messages.shell.brand}
                </p>
                <p className="text-sm text-muted-foreground">
                  {messages.shell.tagline}
                </p>
              </div>
            </Link>

            <div className="flex flex-wrap items-center gap-2 md:justify-end">
              <div className="inline-flex shrink-0 items-center gap-3">
                <LanguageToggle />
                <ThemeToggle />
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col">
        <div className="container flex-1 pt-8 sm:pt-10">{children}</div>
        <div className="pt-14">
          <SiteFooter />
        </div>
      </div>
    </main>
  );
}
