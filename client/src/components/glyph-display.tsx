import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface GlyphDisplayProps {
  glyphs: string[];
  script?: string;
  size?: "sm" | "md" | "lg" | "xl";
  animated?: boolean;
  className?: string;
}

const scriptFonts: Record<string, string> = {
  latin: "font-sans",
  han: "font-sans",
  arabic: "font-sans",
  devanagari: "font-sans",
  hebrew: "font-sans",
  hiragana: "font-sans",
  katakana: "font-sans",
  hangul: "font-sans",
  cyrillic: "font-sans",
  thai: "font-sans",
  emoji: "font-sans",
};

const scriptDirections: Record<string, "ltr" | "rtl"> = {
  arabic: "rtl",
  hebrew: "rtl",
};

const sizeClasses = {
  sm: "text-sm gap-1",
  md: "text-base gap-2",
  lg: "text-xl gap-2",
  xl: "text-2xl gap-3",
};

const glyphSizeClasses = {
  sm: "min-w-8 h-8 px-2",
  md: "min-w-12 h-12 px-3",
  lg: "min-w-16 h-14 px-4",
  xl: "min-w-24 h-20 px-5",
};

export function GlyphDisplay({
  glyphs,
  script = "latin",
  size = "md",
  animated = true,
  className,
}: GlyphDisplayProps) {
  const direction = scriptDirections[script] || "ltr";
  const fontClass = scriptFonts[script] || "font-sans";

  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  const item = {
    hidden: { opacity: 0, y: 20, scale: 0.8 },
    show: { 
      opacity: 1, 
      y: 0, 
      scale: 1,
      transition: {
        type: "spring",
        stiffness: 300,
        damping: 20,
      }
    },
  };

  if (!animated) {
    return (
      <div
        className={cn(
          "flex flex-wrap items-center justify-center",
          sizeClasses[size],
          fontClass,
          className
        )}
        dir={direction}
        data-testid="glyph-display"
      >
        {glyphs.map((glyph, index) => (
          <div
            key={index}
            className={cn(
              "flex items-center justify-center rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20",
              glyphSizeClasses[size]
            )}
            data-testid={`glyph-item-${index}`}
          >
            <span className="text-foreground">{glyph}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <motion.div
      className={cn(
        "flex flex-wrap items-center justify-center",
        sizeClasses[size],
        fontClass,
        className
      )}
      dir={direction}
      variants={container}
      initial="hidden"
      animate="show"
      data-testid="glyph-display"
    >
      {glyphs.map((glyph, index) => (
        <motion.div
          key={index}
          variants={item}
          className={cn(
            "flex items-center justify-center rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 shadow-sm",
            glyphSizeClasses[size]
          )}
          whileHover={{ scale: 1.1, rotate: 5 }}
          whileTap={{ scale: 0.95 }}
          data-testid={`glyph-item-${index}`}
        >
          <span className="text-foreground">{glyph}</span>
        </motion.div>
      ))}
    </motion.div>
  );
}
