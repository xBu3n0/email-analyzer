import { AnimatePresence } from "framer-motion";
import { useLocation, useRoutes } from "react-router-dom";

import { AppShell } from "@/components/app-shell";
import { PageTransition } from "@/components/page-transition";
import NotFoundPage from "@/pages/not-found";
import { buildFileRoutes } from "@/routing/file-routes";

const routes = [
  ...buildFileRoutes(),
  {
    path: "*",
    element: <NotFoundPage />
  }
];

export default function App() {
  const location = useLocation();
  const routeElement = useRoutes(routes, location);
  const routeKey = `${location.pathname}${location.search}${location.hash}`;

  return (
    <AppShell>
      <div className="grid">
        <AnimatePresence initial={false} mode="sync">
          <PageTransition key={routeKey}>
            {routeElement}
          </PageTransition>
        </AnimatePresence>
      </div>
    </AppShell>
  );
}
