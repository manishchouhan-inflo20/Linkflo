import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Search, Grid3X3, ChevronDown, ChevronUp, Copy, Check, Plus
} from "lucide-react";
import { getSymbolName, getSymbolSetColor, isImageSymbol } from "@/lib/symbol-names";
import { useToast } from "@/hooks/use-toast";
import type { SymbolSet } from "@shared/schema";

const categoryMap: Record<string, string[]> = {
  "Languages": ["English Words", "Chinese Characters", "Arabic Words", "Emoji"],
  "Games & Entertainment": ["Xbox Controller", "PlayStation Controller", "Chess Pieces", "Dice & Gaming", "Playing Cards", "Mahjong Tiles", "Dominoes"],
  "Cultural & Historical": ["Egyptian Hieroglyphs", "Norse Runes", "Greek Letters", "Alchemical Symbols"],
  "Nature & Science": ["Weather Symbols", "Chemistry Elements", "Biology Symbols"],
  "Modern & Tech": ["Programming Symbols", "Currency Symbols", "Math Operators", "Tech Icons"],
  "Music & Decorative": ["Musical Notes", "Astrological", "Shapes", "Arrows", "Flowers & Plants", "Hearts & Love", "Stars & Sparkles", "Food & Drinks", "Sports"],
};

export default function GlyphViewerPage() {
  const { toast } = useToast();
  const [searchFilter, setSearchFilter] = useState("");
  const [expandedSets, setExpandedSets] = useState<Set<string>>(new Set());
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [copiedSymbol, setCopiedSymbol] = useState<string | null>(null);

  const { data: symbolSets = [], isLoading } = useQuery<SymbolSet[]>({
    queryKey: ["/api/symbol-sets"],
  });

  const standardSets = useMemo(() => {
    return symbolSets.filter(s => s.isDefault);
  }, [symbolSets]);

  const filteredSets = useMemo(() => {
    let sets = standardSets;

    if (activeCategory !== "all") {
      const categoryNames = categoryMap[activeCategory] || [];
      sets = sets.filter(s => categoryNames.includes(s.name));
    }

    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      sets = sets.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.symbols.some(sym => sym.toLowerCase().includes(q) || getSymbolName(sym).toLowerCase().includes(q))
      );
    }

    return sets;
  }, [standardSets, activeCategory, searchFilter]);

  const toggleExpanded = (id: string) => {
    setExpandedSets(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedSets(new Set(filteredSets.map(s => s.id)));
  };

  const collapseAll = () => {
    setExpandedSets(new Set());
  };

  const handleCopySymbol = async (symbol: string) => {
    await navigator.clipboard.writeText(symbol);
    setCopiedSymbol(symbol);
    setTimeout(() => setCopiedSymbol(null), 1500);
    toast({ title: "Copied!", description: `"${symbol}" copied to clipboard` });
  };

  const totalSymbolCount = useMemo(() => {
    return standardSets.reduce((sum, s) => sum + s.symbols.length, 0);
  }, [standardSets]);

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-12 flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4">
          <Grid3X3 className="w-12 h-12 animate-pulse mx-auto text-muted-foreground" />
          <p className="text-muted-foreground">Loading symbol sets...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl" data-testid="glyph-viewer-page">
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2" data-testid="text-viewer-title">Code Sets</h1>
          <p className="text-muted-foreground">
            Browse all {standardSets.length} standard symbol sets — {totalSymbolCount.toLocaleString()} symbols across {Object.keys(categoryMap).length} categories
          </p>
        </div>
        <Link href="/create-symbol-set">
          <Button data-testid="button-create-symbol-set">
            <Plus className="w-4 h-4 mr-2" /> Create
          </Button>
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search symbol sets or symbols..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="pl-9"
            data-testid="input-search-viewer"
          />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={expandAll} data-testid="button-expand-all">
            <ChevronDown className="w-4 h-4 mr-1" /> Expand All
          </Button>
          <Button variant="outline" size="sm" onClick={collapseAll} data-testid="button-collapse-all">
            <ChevronUp className="w-4 h-4 mr-1" /> Collapse All
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-6" data-testid="category-filter">
        <Badge
          variant={activeCategory === "all" ? "default" : "outline"}
          className="cursor-pointer text-sm px-3 py-1"
          onClick={() => setActiveCategory("all")}
          data-testid="badge-category-all"
        >
          All ({standardSets.length})
        </Badge>
        {Object.entries(categoryMap).map(([cat, names]) => {
          const count = standardSets.filter(s => names.includes(s.name)).length;
          return (
            <Badge
              key={cat}
              variant={activeCategory === cat ? "default" : "outline"}
              className="cursor-pointer text-sm px-3 py-1"
              onClick={() => setActiveCategory(cat)}
              data-testid={`badge-category-${cat.toLowerCase().replace(/\s+/g, "-")}`}
            >
              {cat} ({count})
            </Badge>
          );
        })}
      </div>

      {filteredSets.length === 0 && (
        <div className="text-center py-16">
          <Grid3X3 className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No symbol sets match your search.</p>
        </div>
      )}

      <div className="space-y-4">
        <AnimatePresence mode="popLayout">
          {filteredSets.map((set) => {
            const isExpanded = expandedSets.has(set.id);
            const previewCount = 16;
            const previewSymbols = set.symbols.slice(0, previewCount);
            const remainingCount = set.symbols.length - previewCount;
            const themeColor = getSymbolSetColor(set.symbols[0], set.name);

            return (
              <motion.div
                key={set.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <Card
                  className="border-border/60"
                  style={themeColor ? { borderLeftWidth: 4, borderLeftColor: themeColor } : undefined}
                  data-testid={`card-set-${set.id}`}
                >
                  <CardHeader
                    className="cursor-pointer py-4"
                    onClick={() => toggleExpanded(set.id)}
                    data-testid={`header-set-${set.id}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <CardTitle className="text-lg" style={themeColor ? { color: themeColor } : undefined}>
                          {set.name}
                        </CardTitle>
                        <Badge variant="secondary" className="text-xs">
                          {set.symbols.length} symbols
                        </Badge>
                        <Badge variant="outline" className="text-xs hidden sm:inline-flex">
                          {set.script}
                        </Badge>
                      </div>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </Button>
                    </div>

                    {!isExpanded && (
                      <div className="flex flex-wrap gap-2 mt-3">
                        {previewSymbols.map((symbol, idx) => {
                          const symColor = getSymbolSetColor(symbol, set.name);
                          return isImageSymbol(symbol) ? (
                            <img key={idx} src={symbol} alt="symbol" className="w-6 h-6 object-contain" />
                          ) : (
                            <span
                              key={idx}
                              className="text-lg"
                              style={symColor ? { color: symColor, fontWeight: 700 } : undefined}
                            >
                              {symbol}
                            </span>
                          );
                        })}
                        {remainingCount > 0 && (
                          <span className="text-sm text-muted-foreground self-center">
                            +{remainingCount} more
                          </span>
                        )}
                      </div>
                    )}
                  </CardHeader>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden"
                      >
                        <CardContent className="pt-0 pb-4">
                          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-1">
                            {set.symbols.map((symbol, idx) => {
                              const symColor = getSymbolSetColor(symbol, set.name);
                              const isCopied = copiedSymbol === symbol;
                              return (
                                <button
                                  key={idx}
                                  onClick={() => handleCopySymbol(symbol)}
                                  className="flex flex-col items-center justify-center py-2.5 px-1 rounded-lg bg-muted/40 hover:bg-primary/10 active:bg-primary/15 transition-colors group relative"
                                  title={`${isImageSymbol(symbol) ? "image symbol" : symbol + " — " + getSymbolName(symbol)} (click to copy)`}
                                  data-testid={`symbol-viewer-${set.id}-${idx}`}
                                >
                                  {isImageSymbol(symbol) ? (
                                    <img src={symbol} alt="symbol" className="w-6 h-6 object-contain group-hover:scale-110 transition-transform" />
                                  ) : (
                                    <span
                                      className="text-xl group-hover:scale-110 transition-transform"
                                      style={symColor ? { color: symColor, fontWeight: 700 } : undefined}
                                    >
                                      {symbol}
                                    </span>
                                  )}
                                  <span className="text-[8px] text-muted-foreground truncate max-w-full leading-tight mt-0.5">
                                    {isImageSymbol(symbol) ? "image" : getSymbolName(symbol)}
                                  </span>
                                  {isCopied && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded-lg">
                                      <Check className="w-4 h-4 text-green-500" />
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </CardContent>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
