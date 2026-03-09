import { useState, useRef, useEffect, useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlyphDisplay } from "@/components/glyph-display";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  ScanLine, ExternalLink, Loader2, X, Plus, ArrowRight,
  Upload, Camera, Search, RotateCcw, Link2, ChevronDown, ChevronUp
} from "lucide-react";
import { CameraCapture } from "@/components/camera-capture";
import { useSearch } from "wouter";
import { getSymbolName, getPlayStationColor, getXboxColor, getSymbolSetColor, isImageSymbol } from "@/lib/symbol-names";
import type { GlyphRecord, SymbolSet } from "@shared/schema";

export default function DecodePage() {
  const { toast } = useToast();
  const [glyphInput, setGlyphInput] = useState<string[]>([]);
  const [currentGlyph, setCurrentGlyph] = useState("");
  const [codeword, setCodeword] = useState("");
  const [result, setResult] = useState<GlyphRecord | null>(null);
  const [droppedImage, setDroppedImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [showCamera, setShowCamera] = useState(false);
  const [symbolFilter, setSymbolFilter] = useState("");
  const [codesetFilter, setCodesetFilter] = useState("");
  const [showCodeword, setShowCodeword] = useState(false);
  const [codesetExpanded, setCodesetExpanded] = useState(false);
  const [symbolsExpanded, setSymbolsExpanded] = useState(true);
  const [decodeError, setDecodeError] = useState<"no_match" | "server_error" | null>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const glyphInputRef = useRef<HTMLInputElement>(null);

  const { data: symbolSets = [] } = useQuery<SymbolSet[]>({
    queryKey: ["/api/symbol-sets"],
  });

  const { data: topUsage = [] } = useQuery<{ symbolSetId: string; usageCount: number }[]>({
    queryKey: ["/api/symbol-sets/top-usage"],
  });

  const symbolCategories = useMemo(() => {
    const categories: Record<string, { symbols: string[]; id: string }> = {};
    symbolSets.forEach((set) => {
      categories[set.name] = { symbols: set.symbols, id: set.id };
    });
    return categories;
  }, [symbolSets]);

  const categoryNames = useMemo(() => {
    const usageMap = new Map(topUsage.map((t) => [t.symbolSetId, t.usageCount]));
    return Object.keys(symbolCategories).sort((a, b) => {
      const aUsage = usageMap.get(symbolCategories[a].id) || 0;
      const bUsage = usageMap.get(symbolCategories[b].id) || 0;
      if (bUsage !== aUsage) return bUsage - aUsage;
      return a.localeCompare(b);
    });
  }, [symbolCategories, topUsage]);

  const filteredCategoryNames = useMemo(() => {
    if (!codesetFilter.trim()) return categoryNames;
    const filter = codesetFilter.trim().toLowerCase();
    return categoryNames.filter((name) => name.toLowerCase().includes(filter));
  }, [categoryNames, codesetFilter]);

  const filteredSymbols = useMemo((): string[] => {
    const cat = symbolCategories[activeCategory];
    const symbols = Array.isArray(cat?.symbols) ? cat.symbols : [];
    if (!symbolFilter.trim()) return symbols;
    const filter = symbolFilter.trim().toLowerCase();
    return symbols.filter((s) => {
      if (s.toLowerCase().includes(filter)) return true;
      const name = getSymbolName(s);
      if (name && name.toLowerCase().includes(filter)) return true;
      return false;
    });
  }, [symbolCategories, activeCategory, symbolFilter]);

  useEffect(() => {
    if (categoryNames.length > 0 && !activeCategory) {
      setActiveCategory(categoryNames[0]);
    }
  }, [categoryNames, activeCategory]);

  const searchString = useSearch();
  useEffect(() => {
    const params = new URLSearchParams(searchString);
    const glyphs = params.get("g");
    if (glyphs && glyphInput.length === 0) {
      setGlyphInput(glyphs.split(",").filter(Boolean));
    }
  }, [searchString]);

  const handleImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid File", description: "Please drop an image file", variant: "destructive" });
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      setDroppedImage(e.target?.result as string);
      toast({ title: "Image Loaded", description: "Enter the glyphs you see in the image below" });
    };
    reader.readAsDataURL(file);
  };

  const handleCameraCapture = (imageData: string) => {
    setDroppedImage(imageData);
    toast({ title: "Photo Captured", description: "Enter the glyphs you see in the image" });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleImageFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) handleImageFile(file);
          break;
        }
      }
    };
    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, []);

  const clearImage = () => setDroppedImage(null);

  const decodeMutation = useMutation({
    mutationFn: async (glyphs: string[]) => {
      const response = await apiRequest("POST", "/api/decode", {
        glyphs,
        codeword: codeword.trim() || undefined,
      });
      if (!response.ok) {
        const status = response.status;
        if (status === 404) {
          throw new Error("no_match");
        }
        if (status === 400) {
          throw new Error("no_match");
        }
        throw new Error("server_error");
      }
      return response.json();
    },
    onSuccess: (data: GlyphRecord) => {
      setResult(data);
      toast({ title: "URL Found!", description: "The glyph sequence has been decoded successfully." });
    },
    onError: (error: Error) => {
      if (error.message === "no_match") {
        setDecodeError("no_match");
      } else {
        setDecodeError("server_error");
      }
    },
  });

  const addGlyph = () => {
    const text = currentGlyph.trim();
    if (text) {
      setDecodeError(null);
      const symbols = [...text].filter((ch) => ch.trim());
      if (symbols.length > 0) {
        setGlyphInput([...glyphInput, ...symbols]);
      }
      setCurrentGlyph("");
      glyphInputRef.current?.focus();
    }
  };

  const removeGlyph = (index: number) => {
    setDecodeError(null);
    setGlyphInput(glyphInput.filter((_, i) => i !== index));
  };

  const addSymbolFromPicker = (symbol: string) => {
    setDecodeError(null);
    setGlyphInput([...glyphInput, symbol]);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addGlyph();
    }
  };

  const minGlyphs = droppedImage ? 1 : 3;

  const handleDecode = () => {
    if (glyphInput.length < minGlyphs) {
      toast({
        title: "Not Enough Glyphs",
        description: droppedImage
          ? "Please enter at least 1 glyph to decode"
          : "Please enter at least 3 glyphs to decode",
        variant: "destructive",
      });
      return;
    }
    setDecodeError(null);
    decodeMutation.mutate(glyphInput);
  };

  const handleReset = () => {
    setGlyphInput([]);
    setResult(null);
    setDecodeError(null);
    setDroppedImage(null);
    setCurrentGlyph("");
    setCodeword("");
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-3xl">
      <AnimatePresence>
        {showCamera && (
          <CameraCapture
            onCapture={handleCameraCapture}
            onClose={() => setShowCamera(false)}
          />
        )}
      </AnimatePresence>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImageFile(file);
        }}
        data-testid="input-file-upload-decode"
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="space-y-5"
      >
        <div className="text-center">
          <h1 className="text-2xl md:text-3xl font-bold mb-1" data-testid="heading-decode">Scan Glyph</h1>
          <p className="text-sm text-muted-foreground">
            Enter a glyph sequence to decode and retrieve the original URL
          </p>
        </div>

        <AnimatePresence mode="wait">
          {decodeError && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="rounded-xl border border-orange-200 dark:border-orange-900/50 bg-orange-50 dark:bg-orange-950/20 p-5"
              data-testid="decode-error-card"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Search className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                </div>
                <div className="space-y-1.5">
                  <p className="font-medium text-foreground">
                    {decodeError === "no_match"
                      ? "No matching link found"
                      : "Something went wrong"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {decodeError === "no_match"
                      ? "We couldn't find a URL for that glyph sequence. Double-check the symbols and their order, or try adding a codeword if the link was created with one."
                      : "We had trouble reaching the server. Please try again in a moment."}
                  </p>
                  <div className="flex gap-2 pt-1">
                    {decodeError === "no_match" && !showCodeword && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowCodeword(true)}
                        data-testid="button-error-add-codeword"
                      >
                        Try with codeword
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDecodeError(null)}
                      data-testid="button-error-dismiss"
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {result && (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="rounded-xl border bg-card p-6 space-y-4"
              data-testid="decode-result-card"
            >
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Link2 className="w-4 h-4" />
                Decoded Result
              </div>

              <div className="flex justify-center">
                <GlyphDisplay
                  glyphs={result.glyphSequence}
                  script={result.script}
                  size="md"
                  animated={false}
                  symbolSetName={symbolSets.find(s => s.id === result.symbolSetId)?.name}
                />
              </div>

              <div className="p-4 rounded-lg bg-muted/40 break-all text-center">
                <p className="text-xs text-muted-foreground mb-1.5">Original URL</p>
                <a
                  href={result.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline inline-flex items-center gap-2 font-medium"
                  data-testid="link-decoded-url-result"
                >
                  {result.originalUrl}
                  <ExternalLink className="w-4 h-4 shrink-0" />
                </a>
              </div>

              <div className="flex gap-2">
                <Button asChild className="flex-1 gap-2" data-testid="button-visit-url">
                  <a href={result.originalUrl} target="_blank" rel="noopener noreferrer">
                    Visit URL
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </Button>
                <Button variant="outline" onClick={handleReset} data-testid="button-decode-again">
                  Decode Another
                </Button>
              </div>

              <div className="flex justify-center gap-4 text-xs text-muted-foreground">
                <span>Script: {result.script}</span>
                <span>Views: {result.accessCount}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {droppedImage && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="relative rounded-lg border bg-muted/30 p-3"
          >
            <img
              src={droppedImage}
              alt="Uploaded glyph reference"
              className="max-h-32 mx-auto rounded object-contain"
              data-testid="image-preview-decode"
            />
            <Button
              onClick={clearImage}
              variant="secondary"
              size="icon"
              className="absolute top-2 right-2 h-6 w-6"
              data-testid="button-clear-image-decode"
            >
              <X className="w-3 h-3" />
            </Button>
            <p className="text-xs text-muted-foreground text-center mt-2">
              Reference image — enter the glyphs you see below
            </p>
          </motion.div>
        )}

        <div
          ref={dropZoneRef}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`rounded-xl border-2 p-4 transition-all ${
            isDragging
              ? "border-primary bg-primary/5 shadow-lg shadow-primary/10"
              : "border-border bg-card"
          }`}
          data-testid="glyph-entry-zone"
        >
          <div className="flex flex-wrap items-center justify-center gap-3 min-h-[76px] py-2">
            <AnimatePresence>
              {glyphInput.map((glyph, index) => {
                const isImg = isImageSymbol(glyph);
                const symbolColor = isImg ? null : (activeCategory ? getSymbolSetColor(glyph, activeCategory) : (getPlayStationColor(glyph) || getXboxColor(glyph)));
                return (
                <motion.div
                  key={`${glyph}-${index}`}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.15 }}
                >
                  <div
                    className="relative w-16 h-16 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center group"
                    style={symbolColor ? { borderColor: `${symbolColor}40`, backgroundColor: `${symbolColor}10` } : undefined}
                    data-testid={`badge-glyph-decode-${index}`}
                  >
                    {isImg ? (
                      <img src={glyph} alt="symbol" className="w-10 h-10 object-contain" />
                    ) : (
                      <span
                        className="text-3xl"
                        style={symbolColor ? { color: symbolColor, fontWeight: 700, textShadow: `0 0 1px ${symbolColor}40` } : undefined}
                      >
                        {glyph}
                      </span>
                    )}
                    <button
                      onClick={() => removeGlyph(index)}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-muted border border-border flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-destructive hover:text-destructive-foreground hover:border-destructive transition-all"
                      data-testid={`button-remove-glyph-decode-${index}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </motion.div>
                );
              })}
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center gap-2">
              <Input
                ref={glyphInputRef}
                value={currentGlyph}
                onChange={(e) => setCurrentGlyph(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Paste or type symbols (e.g. 🌸🎵⭐)"
                className="border border-input rounded-md shadow-sm px-3 text-lg bg-background"
                data-testid="input-glyph-decode"
              />
              {currentGlyph.trim() && (
                <Button
                  onClick={addGlyph}
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  data-testid="button-add-glyph-decode"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                onClick={() => setShowCamera(true)}
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-muted-foreground hover:text-foreground"
                title="Camera"
                data-testid="button-camera-decode"
              >
                <Camera className="w-4 h-4" />
              </Button>
              <Button
                onClick={() => fileInputRef.current?.click()}
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-muted-foreground hover:text-foreground"
                title="Upload image"
                data-testid="button-upload-decode"
              >
                <Upload className="w-4 h-4" />
              </Button>
              {glyphInput.length > 0 && (
                <Button
                  onClick={handleReset}
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 text-muted-foreground hover:text-foreground"
                  title="Clear all"
                  data-testid="button-reset-decode"
                >
                  <RotateCcw className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border/50">
            <div className="flex items-center gap-2 text-xs text-muted-foreground flex-1">
              <span>{glyphInput.length} glyph{glyphInput.length !== 1 ? "s" : ""}</span>
              {!droppedImage && glyphInput.length < 3 && (
                <span className="text-muted-foreground/60">· min 3 required</span>
              )}
              <button
                onClick={() => setShowCodeword(!showCodeword)}
                className="text-xs text-primary/70 hover:text-primary underline-offset-2 hover:underline transition-colors"
                data-testid="button-toggle-codeword"
              >
                {showCodeword ? "hide codeword" : "+ codeword"}
              </button>
            </div>
            <Button
              onClick={handleDecode}
              disabled={glyphInput.length < minGlyphs || decodeMutation.isPending}
              className="gap-2 px-6"
              data-testid="button-decode-main"
            >
              {decodeMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Decoding...
                </>
              ) : (
                <>
                  <ScanLine className="w-4 h-4" />
                  Decode
                </>
              )}
            </Button>
          </div>

          <AnimatePresence>
            {showCodeword && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="pt-3">
                  <Input
                    value={codeword}
                    onChange={(e) => setCodeword(e.target.value)}
                    placeholder="Enter codeword for custom glyphs"
                    className="text-sm"
                    data-testid="input-codeword-decode"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="rounded-xl border bg-card overflow-hidden">
          <div className="p-3 space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Filter code sets..."
                  value={codesetFilter}
                  onChange={(e) => setCodesetFilter(e.target.value)}
                  className="pl-9 text-sm h-9"
                  data-testid="input-codeset-filter-decode"
                />
              </div>
            </div>

            <div className="relative">
              <div className={`flex flex-wrap gap-1.5 ${!codesetExpanded ? "max-h-[72px] overflow-hidden" : ""}`}>
                {filteredCategoryNames.map((category) => (
                  <button
                    key={category}
                    onClick={() => { setActiveCategory(category); setSymbolFilter(""); }}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      activeCategory === category
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                    data-testid={`pill-category-${category.toLowerCase().replace(/\s+/g, "-")}`}
                  >
                    {category}
                  </button>
                ))}
                {filteredCategoryNames.length === 0 && codesetFilter.trim() && (
                  <p className="text-xs text-muted-foreground py-1">No code sets match "{codesetFilter}"</p>
                )}
              </div>
              {filteredCategoryNames.length > 6 && (
                <button
                  onClick={() => setCodesetExpanded(!codesetExpanded)}
                  className="flex items-center gap-1 text-xs text-primary/70 hover:text-primary mt-1.5 transition-colors"
                  data-testid="button-expand-codesets"
                >
                  {codesetExpanded ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      Show less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      Show all ({filteredCategoryNames.length})
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Filter symbols..."
                  value={symbolFilter}
                  onChange={(e) => setSymbolFilter(e.target.value)}
                  className="pl-9 text-sm h-9"
                  data-testid="input-symbol-filter-decode"
                />
              </div>
            </div>
          </div>

          <div className="border-t">
            {symbolsExpanded && (
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-px bg-border/30">
                {filteredSymbols.length === 0 && symbolFilter.trim() && (
                  <p className="col-span-full text-sm text-muted-foreground text-center py-8">
                    No symbols match "{symbolFilter}"
                  </p>
                )}
                {filteredSymbols.length === 0 && !symbolFilter.trim() && (
                  <p className="col-span-full text-sm text-muted-foreground text-center py-8">
                    Select a category above
                  </p>
                )}
                {(filteredSymbols || []).map((symbol, idx) => {
                  const pickerColor = activeCategory ? getSymbolSetColor(symbol, activeCategory) : null;
                  return (
                    <button
                      key={`${symbol}-${idx}`}
                      onClick={() => addSymbolFromPicker(symbol)}
                      className="flex flex-col items-center justify-center py-3 px-1 bg-card hover:bg-primary/5 active:bg-primary/10 transition-colors group"
                      data-testid={`symbol-pick-${idx}`}
                    >
                      {isImageSymbol(symbol) ? (
                        <img src={symbol} alt="symbol" className="w-8 h-8 object-contain group-hover:scale-110 transition-transform" />
                      ) : (
                        <span
                          className="text-2xl group-hover:scale-110 transition-transform"
                          style={pickerColor ? { color: pickerColor, fontWeight: 700, textShadow: `0 0 1px ${pickerColor}40` } : undefined}
                        >
                          {symbol}
                        </span>
                      )}
                      <span className="text-[9px] text-muted-foreground truncate max-w-full leading-tight mt-1">
                        {isImageSymbol(symbol) ? "image" : getSymbolName(symbol)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            <button
              onClick={() => setSymbolsExpanded(!symbolsExpanded)}
              className="w-full flex items-center justify-center gap-1.5 py-2 text-xs text-primary/70 hover:text-primary hover:bg-muted/30 transition-colors border-t"
              data-testid="button-toggle-symbols"
            >
              {symbolsExpanded ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  Collapse symbols
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  Show symbols ({filteredSymbols.length})
                </>
              )}
            </button>
          </div>
        </div>

      </motion.div>
    </div>
  );
}
