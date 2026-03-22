import { ExternalLink } from "lucide-react";

import { useI18n } from "@/i18n/use-i18n";
import { contactLinks, exploreLinks, publicWebsiteUrl } from "@/site-config";

export function SiteFooter() {
  const { messages } = useI18n();

  return (
    <footer className="mt-auto border-t border-border/70 bg-background/40">
      <div className="container py-6 sm:py-7">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
          <div className="space-y-3">
            <p className="text-lg font-semibold uppercase tracking-wider text-primary">
              {messages.shell.brand}
            </p>
            <div className="space-y-2">
              <p className="max-w-2xl text-sm leading-5 text-muted-foreground">
                {messages.shell.footerDescription}
              </p>
            </div>
            <a
              className="inline-flex items-center gap-2 text-sm font-medium text-foreground transition hover:text-primary"
              href={publicWebsiteUrl}
              rel="noreferrer"
              target="_blank"
            >
              {publicWebsiteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
              <ExternalLink className="h-4 w-4" />
            </a>

            <div className="space-y-3 pt-2">
              <p className="text-sm font-semibold uppercase tracking-wide text-foreground">
                {messages.shell.footerExploreTitle}
              </p>
              <div className="flex flex-wrap gap-2">
                {exploreLinks.map((item) => {
                  const Icon = item.icon;

                  return (
                    <a
                      key={item.label}
                      className="inline-flex min-w-0 items-center gap-2 px-1 py-0.5 text-sm text-muted-foreground transition hover:text-foreground"
                      href={item.href!}
                      rel={item.external ? "noreferrer" : undefined}
                      target={item.external ? "_blank" : undefined}
                      title={messages.explore[item.label]}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="truncate font-medium text-foreground">
                        {messages.explore[item.label]}
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-3 lg:justify-self-end">
            <p className="text-sm font-semibold uppercase tracking-wide text-foreground">
              {messages.shell.footerContactTitle}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {contactLinks.map((item) => {
                const Icon = item.icon;

                return (
                  <a
                    key={item.label}
                    className="inline-flex min-w-0 items-center gap-2.5 px-1 py-0.5 text-sm text-muted-foreground transition hover:text-foreground"
                    href={item.href!}
                    rel={item.external ? "noreferrer" : undefined}
                    target={item.external ? "_blank" : undefined}
                    title={messages.contact[item.label]}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="truncate font-medium text-foreground">
                      {messages.contact[item.label]}
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
