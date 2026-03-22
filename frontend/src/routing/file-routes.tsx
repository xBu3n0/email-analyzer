import { ComponentType } from "react";
import { RouteObject } from "react-router-dom";

import { PAGE_ROUTE_MARKERS, ROUTE_SEGMENT_PATTERNS } from "@/config/app";

type PageModule = {
  default: ComponentType;
};

const pageModules = import.meta.glob<PageModule>("@/pages/**/*.tsx", {
  eager: true,
});

function isGroupSegment(segment: string) {
  return ROUTE_SEGMENT_PATTERNS.group.test(segment);
}

function toRouteSegment(segment: string) {
  const dynamicMatch = ROUTE_SEGMENT_PATTERNS.dynamic.exec(segment);
  return dynamicMatch ? `:${dynamicMatch[1]}` : segment;
}

function normalizeModulePath(modulePath: string) {
  return modulePath
    .replace(ROUTE_SEGMENT_PATTERNS.pageModule, "")
    .replace(/\.tsx$/, "");
}

function toIndexAlias(canonicalPath: string) {
  return (
    {
      [PAGE_ROUTE_MARKERS.root]: PAGE_ROUTE_MARKERS.rootIndexAlias,
    }[canonicalPath] ?? `${canonicalPath}/${PAGE_ROUTE_MARKERS.index}`
  );
}

function createRoutePaths(modulePath: string) {
  const rawSegments = normalizeModulePath(modulePath).split("/");
  const segments = rawSegments.filter((segment) => !isGroupSegment(segment));
  const isIndexRoute =
    segments[segments.length - 1] === PAGE_ROUTE_MARKERS.index;

  const pathSegments = (isIndexRoute ? segments.slice(0, -1) : segments)
    .map(toRouteSegment)
    .filter(Boolean);

  const canonicalPath =
    `/${pathSegments.join("/")}`.replace(/\/+/g, "/") ||
    PAGE_ROUTE_MARKERS.root;
  const routeVariants = [
    [canonicalPath],
    [...new Set([canonicalPath, toIndexAlias(canonicalPath)])],
  ] as const;

  return routeVariants[Number(isIndexRoute)];
}

export function buildFileRoutes(): RouteObject[] {
  return Object.entries(pageModules)
    .flatMap(([modulePath, moduleValue]) => {
      const Component = moduleValue.default;

      return createRoutePaths(modulePath).map((path) => ({
        path,
        element: <Component />,
      }));
    })
    .sort((left, right) => left.path!.localeCompare(right.path!));
}
