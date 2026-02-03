import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { getSymbolName } from "@/lib/symbol-names";

interface GlyphDisplayProps {
  glyphs: string[];
  script?: string;
  size?: "sm" | "md" | "lg" | "xl";
  animated?: boolean;
  showNames?: boolean;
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
  sm: "text-sm gap-2",
  md: "text-lg gap-3",
  lg: "text-2xl gap-4",
  xl: "text-3xl gap-5",
};

const glyphSizeClasses = {
  sm: "min-w-10 h-10 px-2 text-lg",
  md: "min-w-14 h-14 px-3 text-2xl",
  lg: "min-w-20 h-20 px-4 text-4xl",
  xl: "min-w-24 h-24 px-5 text-5xl",
};

export function GlyphDisplay({
  glyphs,
  script = "latin",
  size = "md",
  animated = true,
  showNames = false,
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
          "flex flex-wrap items-start justify-center",
          sizeClasses[size],
          fontClass,
          className
        )}
        dir={direction}
        data-testid="glyph-display"
      >
        {glyphs.map((glyph, index) => (
          <div key={index} className="flex flex-col items-center gap-1">
            <div
              className={cn(
                "flex items-center justify-center rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20",
                glyphSizeClasses[size]
              )}
              data-testid={`glyph-item-${index}`}
            >
              <span className="text-foreground">{glyph}</span>
            </div>
            {showNames && (
              <span className="text-xs text-muted-foreground text-center max-w-20 leading-tight">
                {getSymbolName(glyph)}
              </span>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <motion.div
      className={cn(
        "flex flex-wrap items-start justify-center",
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
          className="flex flex-col items-center gap-1"
        >
          <div
            className={cn(
              "flex items-center justify-center rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 shadow-sm",
              glyphSizeClasses[size]
            )}
            data-testid={`glyph-item-${index}`}
          >
            <span className="text-foreground">{glyph}</span>
          </div>
          {showNames && (
            <motion.span 
              className="text-xs text-muted-foreground text-center max-w-20 leading-tight"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              {getSymbolName(glyph)}
            </motion.span>
          )}
        </motion.div>
      ))}
    </motion.div>
  );
}
