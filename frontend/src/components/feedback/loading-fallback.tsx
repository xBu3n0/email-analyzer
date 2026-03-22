import { motion } from "framer-motion";

import { cn } from "@/lib/utils";

interface LoadingFallbackProps {
  className?: string;
  description: string;
  lines?: number;
}

export function LoadingFallback({
  className,
  description,
  lines = 3,
}: LoadingFallbackProps) {
  const widths = ["w-full", "w-11/12", "w-8/12", "w-10/12", "w-7/12"] as const;

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "rounded-[1.5rem] border border-dashed border-border bg-secondary/20 p-6",
        className,
      )}
      initial={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="flex items-center gap-3">
        <motion.div
          animate={{ opacity: [0.35, 1, 0.35], scale: [0.94, 1, 0.94] }}
          className="h-2.5 w-2.5 rounded-full bg-primary"
          transition={{ duration: 1.2, ease: "easeInOut", repeat: Infinity }}
        />
        <p className="text-sm font-medium text-foreground">{description}</p>
      </div>

      <div className="mt-5 space-y-3">
        {Array.from({ length: lines }, (_, index) => (
          <motion.div
            key={`${description}-${index}`}
            animate={{ opacity: [0.28, 0.6, 0.28], x: [0, 2, 0] }}
            className={cn(
              "h-3 rounded-full bg-gradient-to-r from-primary/10 via-primary/25 to-primary/10",
              widths[index % widths.length],
            )}
            transition={{
              duration: 1.4,
              ease: "easeInOut",
              repeat: Infinity,
              delay: index * 0.08,
            }}
          />
        ))}
      </div>
    </motion.div>
  );
}
