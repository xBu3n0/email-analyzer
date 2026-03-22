import { ReactNode } from "react";
import { Layers3 } from "lucide-react";
import { Link, NavLink } from "react-router-dom";

import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { contactLinks } from "@/site-config";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { messages } = useI18n();
  const navigationLinks = [
    { to: "/", label: messages.nav.analyzer },
    { to: "/history", label: messages.nav.history }
  ];

  return (
    <main className="min-h-screen pb-14 transition-colors">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/86 backdrop-blur-xl">
        <div className="container">
          <div className="grid gap-4 py-4 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center">
            <Link
              className="flex min-w-0 items-center gap-3"
              to="/"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                <Layers3 className="h-5 w-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                  {messages.shell.brand}
                </p>
                <p className="text-sm text-muted-foreground">{messages.shell.tagline}</p>
              </div>
            </Link>

            <div className="flex flex-col gap-3 xl:items-end">
              <nav className="flex flex-wrap items-center gap-y-2 [&>*+*]:ml-3 [&>*+*]:border-l [&>*+*]:border-border [&>*+*]:pl-3">
                {navigationLinks.map((item) => (
                  <NavLink
                    key={item.to}
                    className={({ isActive }) =>
                      cn(
                        "text-sm text-muted-foreground transition hover:text-foreground",
                        isActive && "text-foreground"
                      )
                    }
                    to={item.to}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>

              <div className="flex flex-wrap items-center gap-y-2 [&>*+*]:ml-3 [&>*+*]:border-l [&>*+*]:border-border [&>*+*]:pl-3">
                {contactLinks.map((item) => {
                  const Icon = item.icon;

                  return (
                    <a
                      key={item.label}
                      aria-label={messages.contact[item.label]}
                      className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
                      href={item.href!}
                      rel={item.external ? "noreferrer" : undefined}
                      target={item.external ? "_blank" : undefined}
                      title={messages.contact[item.label]}
                    >
                      <Icon className="h-4 w-4" />
                      {messages.contact[item.label]}
                    </a>
                  );
                })}
                <LanguageToggle />
                <ThemeToggle />
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="container pt-8 sm:pt-10">
        {children}
      </div>
    </main>
  );
}
