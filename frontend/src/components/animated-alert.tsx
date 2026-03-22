import { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface AnimatedAlertProps {
  description: string | null;
  title: string;
  visible?: boolean;
  children?: ReactNode;
}

export function AnimatedAlert({
  description,
  title,
  visible = Boolean(description),
  children,
}: AnimatedAlertProps) {
  return (
    <AnimatePresence initial={false}>
      {visible && description ? (
        <motion.div
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          initial={{ opacity: 0, y: -12, scale: 0.98 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <Alert variant="destructive">
            <AlertTitle>{title}</AlertTitle>
            <AlertDescription>{description}</AlertDescription>
            {children}
          </Alert>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
