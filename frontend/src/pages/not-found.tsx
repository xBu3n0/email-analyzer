import { Link } from "react-router-dom";
import { SearchX } from "lucide-react";

import { PageTemplate } from "@/components/templates/page-template";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/use-i18n";

export default function NotFoundPage() {
  const { messages } = useI18n();

  return (
    <PageTemplate
      contentClassName="space-y-6"
      description={messages.notFound.description}
      icon={SearchX}
      title={messages.notFound.title}
    >
      <Button asChild className="rounded-full px-5">
        <Link to="/">{messages.notFound.back}</Link>
      </Button>
    </PageTemplate>
  );
}
