import { useState, useRef, useEffect, useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { GlyphDisplay } from "@/components/glyph-display";
import { CameraCapture } from "@/components/camera-capture";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { ScanLine, ExternalLink, Loader2, X, Plus, ArrowRight, Upload, Camera, ChevronDown, ChevronUp, ArrowLeft, Sparkles } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { getSymbolName } from "@/lib/symbol-names";
import { Link } from "wouter";
import type { GlyphRecord, SymbolSet } from "@shared/schema";

export default function ScannerPage() {
  const { toast } = useToast();
  const [glyphInput, setGlyphInput] = useState<string[]>([]);
  const [currentGlyph, setCurrentGlyph] = useState("");
  const [codeword, setCodeword] = useState("");
  const [result, setResult] = useState<GlyphRecord | null>(null);
  const [droppedImage, setDroppedImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showSymbolPicker, setShowSymbolPicker] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [showPickerNames, setShowPickerNames] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [symbolFilter, setSymbolFilter] = useState("");
  const dropZoneRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: symbolSets = [] } = useQuery<SymbolSet[]>({
    queryKey: ["/api/symbol-sets"],
  });

  const symbolCategories = useMemo(() => {
    const categories: Record<string, string[]> = {};
    symbolSets.forEach((set) => {
      categories[set.name] = set.symbols;
    });
    return categories;
  }, [symbolSets]);

  const categoryNames = useMemo(() => Object.keys(symbolCategories), [symbolCategories]);

  const filteredSymbols = useMemo(() => {
    const symbols = symbolCategories[activeCategory] || [];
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

  const handleImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid File",
        description: "Please drop an image file",
        variant: "destructive",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      setDroppedImage(e.target?.result as string);
      toast({
        title: "Image Loaded",
        description: "Enter the glyphs you see in the image below",
      });
    };
    reader.readAsDataURL(file);
  };

  const handleCameraCapture = (imageData: string) => {
    setDroppedImage(imageData);
    toast({
      title: "Photo Captured",
      description: "Enter the glyphs you see in the image",
    });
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
        throw new Error("No matching URL found");
      }
      return response.json();
    },
    onSuccess: (data: GlyphRecord) => {
      setResult(data);
      toast({
        title: "URL Found!",
        description: "The glyph sequence has been decoded successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Not Found",
        description: error.message || "Could not find a matching URL for this glyph sequence",
        variant: "destructive",
      });
    },
  });

  const addGlyph = () => {
    if (currentGlyph.trim()) {
      setGlyphInput([...glyphInput, currentGlyph.trim()]);
      setCurrentGlyph("");
    }
  };

  const removeGlyph = (index: number) => {
    setGlyphInput(glyphInput.filter((_, i) => i !== index));
  };

  const addSymbolFromPicker = (symbol: string) => {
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
    decodeMutation.mutate(glyphInput);
  };

  const handleReset = () => {
    setGlyphInput([]);
    setResult(null);
    setDroppedImage(null);
    setCurrentGlyph("");
    setCodeword("");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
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
        data-testid="input-file-upload"
      />

      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-4 mb-8"
        >
          <Link href="/">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-4xl md:text-5xl font-bold flex items-center gap-3">
              <Sparkles className="w-10 h-10 text-primary" />
              Glyph Scanner
            </h1>
            <p className="text-lg text-muted-foreground mt-1">
              Decode visual glyph sequences into URLs
            </p>
          </div>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-8">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="space-y-6"
          >
            <div
              ref={dropZoneRef}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className={`relative rounded-2xl border-3 border-dashed p-8 transition-all duration-300 min-h-[200px] flex items-center justify-center ${
                isDragging 
                  ? "border-primary bg-primary/10 scale-[1.02]" 
                  : droppedImage 
                    ? "border-muted-foreground/30 bg-muted/20" 
                    : "border-muted-foreground/20 hover:border-primary/50 hover:bg-muted/10"
              }`}
              data-testid="drop-zone-fullscreen"
            >
              {droppedImage ? (
                <div className="relative w-full">
                  <img
                    src={droppedImage}
                    alt="Reference image"
                    className="max-h-60 mx-auto rounded-xl object-contain shadow-lg"
                    data-testid="image-preview-fullscreen"
                  />
                  <Button
                    onClick={clearImage}
                    variant="secondary"
                    size="icon"
                    className="absolute top-2 right-2"
                    data-testid="button-clear-image-fullscreen"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <div className="text-center space-y-4">
                  <div className="flex justify-center gap-4">
                    <Button
                      onClick={() => setShowCamera(true)}
                      size="lg"
                      className="gap-2 text-lg px-6"
                      data-testid="button-open-camera-fullscreen"
                    >
                      <Camera className="w-6 h-6" />
                      Take Photo
                    </Button>
                    <Button
                      onClick={() => fileInputRef.current?.click()}
                      variant="outline"
                      size="lg"
                      className="gap-2 text-lg px-6"
                      data-testid="button-upload-fullscreen"
                    >
                      <Upload className="w-6 h-6" />
                      Upload
                    </Button>
                  </div>
                  <p className="text-muted-foreground">
                    or drag & drop an image here
                  </p>
                  <p className="text-sm text-muted-foreground/70">
                    Paste with Ctrl/Cmd + V
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm text-muted-foreground">Codeword (Optional)</Label>
                <Input
                  value={codeword}
                  onChange={(e) => setCodeword(e.target.value)}
                  placeholder="Enter codeword for custom glyphs"
                  className="h-12"
                  data-testid="input-codeword-fullscreen"
                />
              </div>

              <div className="flex gap-3">
                <Input
                  value={currentGlyph}
                  onChange={(e) => setCurrentGlyph(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Type a symbol (e.g. 🎡 水 ★)"
                  className="text-xl h-14 text-center"
                  data-testid="input-glyph-fullscreen"
                />
                <Button
                  onClick={addGlyph}
                  size="lg"
                  disabled={!currentGlyph.trim()}
                  className="h-14 px-6"
                  data-testid="button-add-glyph-fullscreen"
                >
                  <Plus className="w-6 h-6" />
                </Button>
              </div>

              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowSymbolPicker(!showSymbolPicker)}
                className="w-full gap-2 text-muted-foreground"
                data-testid="button-toggle-picker-fullscreen"
              >
                {showSymbolPicker ? (
                  <>
                    <ChevronUp className="w-5 h-5" />
                    Hide Symbol Picker
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-5 h-5" />
                    Show Symbol Picker
                  </>
                )}
              </Button>

              <AnimatePresence>
                {showSymbolPicker && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="rounded-xl border bg-card/50 p-4 space-y-4">
                      <Input
                        type="text"
                        placeholder="Filter symbols by name or character..."
                        value={symbolFilter}
                        onChange={(e) => setSymbolFilter(e.target.value)}
                        data-testid="input-symbol-filter-fullscreen"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-2">
                          {Object.keys(symbolCategories).map((category) => (
                            <Button
                              key={category}
                              type="button"
                              variant={activeCategory === category ? "default" : "outline"}
                              size="sm"
                              onClick={() => setActiveCategory(category)}
                              data-testid={`button-category-${category.toLowerCase()}-fullscreen`}
                            >
                              {category}
                            </Button>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <Checkbox
                            id="show-picker-names-fullscreen"
                            checked={showPickerNames}
                            onCheckedChange={(checked) => setShowPickerNames(checked === true)}
                            data-testid="checkbox-show-picker-names-fullscreen"
                          />
                          <Label htmlFor="show-picker-names-fullscreen" className="cursor-pointer">
                            Show Names
                          </Label>
                        </div>
                      </div>
                      <div className={`grid gap-2 ${showPickerNames ? 'grid-cols-4 sm:grid-cols-5' : 'grid-cols-6 sm:grid-cols-8'} max-h-60 overflow-y-auto`}>
                        {filteredSymbols.length === 0 && symbolFilter.trim() && (
                          <p className="text-sm text-muted-foreground col-span-full text-center py-2">No symbols match "{symbolFilter}"</p>
                        )}
                        {filteredSymbols.map((symbol, idx) => (
                          <Button
                            key={`${symbol}-${idx}`}
                            type="button"
                            variant="outline"
                            onClick={() => addSymbolFromPicker(symbol)}
                            className={`hover-elevate flex flex-col items-center justify-center ${showPickerNames ? 'h-20 p-2' : 'h-14 p-0'}`}
                            data-testid={`button-symbol-${idx}-fullscreen`}
                          >
                            <span className={showPickerNames ? 'text-2xl' : 'text-3xl'}>{symbol}</span>
                            {showPickerNames && (
                              <span className="text-[10px] text-muted-foreground truncate max-w-full leading-tight mt-1">
                                {getSymbolName(symbol)}
                              </span>
                            )}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="space-y-3">
              <Label className="text-lg">Current Sequence ({glyphInput.length} glyphs)</Label>
              <div className="min-h-[120px] p-6 rounded-xl border-2 bg-gradient-to-br from-muted/30 to-muted/10 flex flex-wrap gap-3 justify-center items-center">
                <AnimatePresence>
                  {glyphInput.length === 0 ? (
                    <p className="text-muted-foreground text-lg">
                      Click symbols above or type to add glyphs
                    </p>
                  ) : (
                    glyphInput.map((glyph, index) => (
                      <motion.div
                        key={`${glyph}-${index}`}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                      >
                        <Badge
                          variant="secondary"
                          className="text-3xl px-4 py-2 gap-3 cursor-pointer hover:bg-destructive/20"
                          onClick={() => removeGlyph(index)}
                          data-testid={`badge-glyph-${index}-fullscreen`}
                        >
                          {glyph}
                          <X className="w-4 h-4 opacity-50 hover:opacity-100" />
                        </Badge>
                      </motion.div>
                    ))
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                onClick={handleDecode}
                size="lg"
                className="flex-1 h-14 text-lg gap-3"
                disabled={glyphInput.length < minGlyphs || decodeMutation.isPending}
                data-testid="button-decode-fullscreen"
              >
                {decodeMutation.isPending ? (
                  <>
                    <Loader2 className="w-6 h-6 animate-spin" />
                    Decoding...
                  </>
                ) : (
                  <>
                    <ScanLine className="w-6 h-6" />
                    Decode Sequence
                  </>
                )}
              </Button>
              <Button
                onClick={handleReset}
                variant="outline"
                size="lg"
                className="h-14 px-6"
                disabled={glyphInput.length === 0 && !droppedImage}
                data-testid="button-reset-fullscreen"
              >
                Reset
              </Button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="lg:sticky lg:top-8 h-fit"
          >
            <div className="rounded-2xl border-2 bg-card p-8 min-h-[500px] flex flex-col">
              <h2 className="text-2xl font-semibold flex items-center gap-3 mb-6">
                <ExternalLink className="w-7 h-7 text-primary" />
                Decoded Result
              </h2>

              <div className="flex-1 flex items-center justify-center">
                <AnimatePresence mode="wait">
                  {result ? (
                    <motion.div
                      key="result"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className="w-full text-center space-y-8"
                    >
                      <div className="py-6">
                        <GlyphDisplay
                          glyphs={result.glyphSequence}
                          script={result.script}
                          size="xl"
                          animated={false}
                        />
                      </div>

                      <div className="p-6 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20">
                        <p className="text-sm text-muted-foreground mb-2">Original URL</p>
                        <a
                          href={result.originalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xl text-primary hover:underline break-all flex items-center justify-center gap-2"
                          data-testid="link-decoded-url-fullscreen"
                        >
                          {result.originalUrl}
                          <ExternalLink className="w-5 h-5 flex-shrink-0" />
                        </a>
                      </div>

                      <Button
                        asChild
                        size="lg"
                        className="w-full h-14 text-lg gap-3"
                        data-testid="button-visit-fullscreen"
                      >
                        <a href={result.originalUrl} target="_blank" rel="noopener noreferrer">
                          Visit URL
                          <ArrowRight className="w-5 h-5" />
                        </a>
                      </Button>

                      <div className="text-muted-foreground space-y-1">
                        <p>Script: {result.script}</p>
                        <p>Total Views: {result.accessCount}</p>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-center text-muted-foreground"
                    >
                      <div className="w-32 h-32 mx-auto mb-6 rounded-full bg-gradient-to-br from-muted/50 to-muted/30 flex items-center justify-center">
                        <ScanLine className="w-14 h-14 text-muted-foreground/50" />
                      </div>
                      <p className="text-xl mb-2">No URL decoded yet</p>
                      <p className="text-sm">Enter glyphs and click Decode to find the URL</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
