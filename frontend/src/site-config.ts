import { FileText, Github, Linkedin, Mail, Phone } from "lucide-react";

import { CONTACT_PROTOCOLS, STATIC_ASSETS } from "@/config/app";

export type ContactLinkLabel =
  | "github"
  | "linkedin"
  | "email"
  | "phone"
  | "curriculum";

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

const email = readValue(import.meta.env.VITE_CONTACT_EMAIL);
const phone = readValue(import.meta.env.VITE_CONTACT_PHONE);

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
