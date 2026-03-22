import { Fragment, ReactNode } from "react";
import { ExternalLink, Layers3 } from "lucide-react";
import { Link } from "react-router-dom";

import { LanguageToggle } from "@/components/app/language-toggle";
import { PrimaryIconBadge } from "@/components/page/primary-icon-badge";
import { SiteFooter } from "@/components/app/site-footer";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { useI18n } from "@/i18n/use-i18n";
import { exploreLinks } from "@/site-config";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { messages } = useI18n();

  return (
    <main className="flex min-h-screen flex-col transition-colors">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-xl">
        <div className="container">
          <div className="flex flex-col gap-4 py-4 md:flex-row md:items-center md:justify-between">
            <Link className="flex min-w-0 items-center gap-3" to="/">
              <PrimaryIconBadge icon={Layers3} />
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold uppercase tracking-wider text-primary">
                  {messages.shell.brand}
                </p>
                <p className="text-sm text-muted-foreground">
                  {messages.shell.tagline}
                </p>
              </div>
            </Link>

            <div className="flex flex-wrap items-center gap-2 md:justify-end">
              <div className="flex flex-wrap items-center gap-2">
                {exploreLinks.map((item, index) => (
                  <Fragment key={item.label}>
                    {index > 0 ? (
                      <span
                        aria-hidden="true"
                        className="h-4 w-px bg-border/80"
                      />
                    ) : null}
                    <a
                      className="inline-flex items-center justify-center gap-2 px-1 py-0.5 text-sm font-medium text-muted-foreground transition hover:text-foreground"
                      href={item.href!}
                      rel={item.external ? "noreferrer" : undefined}
                      target={item.external ? "_blank" : undefined}
                      title={messages.explore[item.label]}
                    >
                      {messages.explore[item.label]}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </Fragment>
                ))}
              </div>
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
