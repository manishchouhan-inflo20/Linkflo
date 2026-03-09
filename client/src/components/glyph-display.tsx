import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { getSymbolName, getPlayStationColor, getXboxColor, getSymbolSetColor, isImageSymbol } from "@/lib/symbol-names";

interface GlyphDisplayProps {
  glyphs: string[];
  script?: string;
  size?: "sm" | "md" | "lg" | "xl";
  animated?: boolean;
  showNames?: boolean;
  className?: string;
  symbolSetName?: string;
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
  sm: "min-w-10 min-h-10 px-2",
  md: "min-w-14 min-h-14 px-3",
  lg: "min-w-20 min-h-20 px-4",
  xl: "min-w-24 min-h-24 px-5",
};

const imageSizes = {
  sm: 20,
  md: 32,
  lg: 40,
  xl: 48,
};

const getGlyphTextSize = (glyph: string, size: "sm" | "md" | "lg" | "xl") => {
  const len = glyph.length;
  if (size === "sm") {
    return len <= 2 ? "text-lg" : len <= 4 ? "text-base" : "text-sm";
  }
  if (size === "md") {
    return len <= 2 ? "text-2xl" : len <= 4 ? "text-xl" : len <= 8 ? "text-lg" : "text-base";
  }
  if (size === "lg") {
    return len <= 2 ? "text-4xl" : len <= 4 ? "text-2xl" : len <= 8 ? "text-xl" : "text-lg";
  }
  return len <= 2 ? "text-5xl" : len <= 4 ? "text-3xl" : len <= 8 ? "text-2xl" : "text-xl";
};

export function GlyphDisplay({
  glyphs,
  script = "latin",
  size = "md",
  animated = true,
  showNames = false,
  className,
  symbolSetName,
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
        {glyphs.map((glyph, index) => {
          const isImg = isImageSymbol(glyph);
          const glyphColor = isImg ? null : (symbolSetName ? getSymbolSetColor(glyph, symbolSetName) : (getPlayStationColor(glyph) || getXboxColor(glyph)));
          return (
          <div key={index} className="flex flex-col items-center gap-1">
            <div
              className={cn(
                "flex items-center justify-center rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20",
                glyphSizeClasses[size],
                !isImg && getGlyphTextSize(glyph, size)
              )}
              style={glyphColor ? { borderColor: `${glyphColor}40`, backgroundColor: `${glyphColor}10` } : undefined}
              data-testid={`glyph-item-${index}`}
            >
              {isImg ? (
                <img src={glyph} alt="symbol" className="object-contain" style={{ width: imageSizes[size], height: imageSizes[size] }} />
              ) : (
                <span className="text-foreground" style={glyphColor ? { color: glyphColor, fontWeight: 700 } : undefined}>{glyph}</span>
              )}
            </div>
            {showNames && (
              <span className="text-xs text-muted-foreground text-center max-w-32 leading-tight truncate">
                {isImg ? "image" : getSymbolName(glyph)}
              </span>
            )}
          </div>
          );
        })}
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
      {glyphs.map((glyph, index) => {
        const isImg = isImageSymbol(glyph);
        const glyphColor = isImg ? null : (symbolSetName ? getSymbolSetColor(glyph, symbolSetName) : (getPlayStationColor(glyph) || getXboxColor(glyph)));
        return (
        <motion.div
          key={index}
          variants={item}
          className="flex flex-col items-center gap-1"
        >
          <div
            className={cn(
              "flex items-center justify-center rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 shadow-sm",
              glyphSizeClasses[size],
              !isImg && getGlyphTextSize(glyph, size)
            )}
            style={glyphColor ? { borderColor: `${glyphColor}40`, backgroundColor: `${glyphColor}10` } : undefined}
            data-testid={`glyph-item-${index}`}
          >
            {isImg ? (
              <img src={glyph} alt="symbol" className="object-contain" style={{ width: imageSizes[size], height: imageSizes[size] }} />
            ) : (
              <span className="text-foreground" style={glyphColor ? { color: glyphColor, fontWeight: 700 } : undefined}>{glyph}</span>
            )}
          </div>
          {showNames && (
            <motion.span 
              className="text-xs text-muted-foreground text-center max-w-32 leading-tight truncate"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              {isImg ? "image" : getSymbolName(glyph)}
            </motion.span>
          )}
        </motion.div>
        );
      })}
    </motion.div>
  );
}
