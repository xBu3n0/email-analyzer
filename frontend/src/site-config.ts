import {
  BookText,
  FileText,
  Github,
  Linkedin,
  Mail,
  Phone,
  Rabbit,
} from "lucide-react";

import { CONTACT_PROTOCOLS, STATIC_ASSETS } from "@/config/app";

export type ContactLinkLabel =
  | "github"
  | "linkedin"
  | "email"
  | "phone"
  | "curriculum";

export type ExploreLinkLabel = "repository" | "apiDocs" | "akhq";

function readValue(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function withProtocol(value: string | null, protocol: string) {
  return value
    ? value.startsWith(protocol)
      ? value
      : `${protocol}${value}`
    : null;
}

function toWhatsappLink(value: string | null) {
  if (!value) {
    return null;
  }

  const normalized = value.replace(/\D/g, "");
  return normalized
    ? withProtocol(normalized, CONTACT_PROTOCOLS.whatsapp)
    : null;
}

function getBrowserLocation() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.location;
}

function buildPrefixedUrl(prefix: string, path: string) {
  const location = getBrowserLocation();

  if (!location) {
    return null;
  }

  const hostname = location.hostname.startsWith("web.")
    ? location.hostname.slice("web.".length)
    : location.hostname;

  return `${location.protocol}//${prefix}.${hostname}${path}`;
}

const email = readValue(import.meta.env.VITE_CONTACT_EMAIL);
const phone = readValue(import.meta.env.VITE_CONTACT_PHONE);
const repositoryUrl = readValue(import.meta.env.VITE_REPOSITORY_URL);

export const publicWebsiteUrl = "https://mbueno.xyz/";

export const contactLinks = [
  {
    label: "github" as ContactLinkLabel,
    href: readValue(import.meta.env.VITE_GITHUB_URL),
    icon: Github,
    external: true,
  },
  {
    label: "linkedin" as ContactLinkLabel,
    href: readValue(import.meta.env.VITE_LINKEDIN_URL),
    icon: Linkedin,
    external: true,
  },
  {
    label: "email" as ContactLinkLabel,
    href: withProtocol(email, CONTACT_PROTOCOLS.email),
    icon: Mail,
    external: false,
  },
  {
    label: "phone" as ContactLinkLabel,
    href: toWhatsappLink(phone),
    icon: Phone,
    external: true,
  },
  {
    label: "curriculum" as ContactLinkLabel,
    href: STATIC_ASSETS.curriculum,
    icon: FileText,
    external: true,
  },
].filter((item) => item.href);

export const exploreLinks = [
  {
    label: "repository" as ExploreLinkLabel,
    href: repositoryUrl,
    icon: Github,
    external: true,
  },
  {
    label: "apiDocs" as ExploreLinkLabel,
    href: buildPrefixedUrl("api", "/api/docs"),
    icon: BookText,
    external: true,
  },
  {
    label: "akhq" as ExploreLinkLabel,
    href: buildPrefixedUrl("akhq", "/ui"),
    icon: Rabbit,
    external: true,
  },
].filter((item) => item.href);
