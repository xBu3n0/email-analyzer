import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/i18n/provider";

export default function NotFoundPage() {
  const { messages } = useI18n();

  return (
    <div className="pb-8">
      <Card className="rounded-[2rem] border-border/70 bg-card/84 shadow-[0_16px_48px_-32px_rgba(15,23,42,0.28)]">
        <CardHeader>
          <CardTitle>{messages.notFound.title}</CardTitle>
          <CardDescription>
            {messages.notFound.description}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="rounded-full px-5">
            <Link to="/">{messages.notFound.back}</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
