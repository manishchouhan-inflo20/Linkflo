import { useState, useRef, useEffect, useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { GlyphDisplay } from "@/components/glyph-display";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { ScanLine, ExternalLink, Loader2, X, Plus, ArrowRight, Upload, Camera, ChevronDown, ChevronUp, Maximize2 } from "lucide-react";
import { CameraCapture } from "@/components/camera-capture";
import { Link, useSearch } from "wouter";
import { Checkbox } from "@/components/ui/checkbox";
import { getSymbolName } from "@/lib/symbol-names";
import type { GlyphRecord, SymbolSet } from "@shared/schema";

export default function ScanPage() {
  const { toast } = useToast();
  const [glyphInput, setGlyphInput] = useState<string[]>([]);
  const [currentGlyph, setCurrentGlyph] = useState("");
  const [codeword, setCodeword] = useState("");
  const [result, setResult] = useState<GlyphRecord | null>(null);
  const [droppedImage, setDroppedImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showSymbolPicker, setShowSymbolPicker] = useState(false);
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

  const categoryNames = useMemo(() => Object.keys(symbolCategories).sort((a, b) => a.localeCompare(b)), [symbolCategories]);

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
    <div className="container mx-auto px-4 py-8 max-w-4xl">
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

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-bold mb-2">Scan Glyph</h1>
          <p className="text-muted-foreground">
            Enter a glyph sequence to decode and retrieve the original URL
          </p>
          <Link href="/scanner">
            <Button variant="ghost" size="sm" className="mt-2 gap-2" data-testid="button-fullscreen-mode">
              <Maximize2 className="w-4 h-4" />
              Open Scanner
            </Button>
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ScanLine className="w-5 h-5" />
                Glyph Input
              </CardTitle>
              <CardDescription>
                Enter the actual symbols (not their names)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div
                ref={dropZoneRef}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                className={`relative border-2 border-dashed rounded-lg p-4 transition-colors ${
                  isDragging 
                    ? "border-primary bg-primary/5" 
                    : droppedImage 
                      ? "border-muted-foreground/30" 
                      : "border-muted-foreground/20 hover:border-muted-foreground/40"
                }`}
                data-testid="drop-zone"
              >
                {droppedImage ? (
                  <div className="relative">
                    <img
                      src={droppedImage}
                      alt="Uploaded glyph reference"
                      className="max-h-40 mx-auto rounded object-contain"
                      data-testid="image-preview"
                    />
                    <Button
                      onClick={clearImage}
                      variant="secondary"
                      size="icon"
                      className="absolute top-0 right-0 h-6 w-6"
                      data-testid="button-clear-image"
                    >
                      <X className="w-3 h-3" />
                    </Button>
                    <p className="text-xs text-muted-foreground text-center mt-2">
                      Enter the glyphs you see above (minimum 1 to decode)
                    </p>
                  </div>
                ) : (
                  <div className="text-center py-4 space-y-3">
                    <div className="flex justify-center gap-2">
                      <Button
                        onClick={() => setShowCamera(true)}
                        size="sm"
                        className="gap-2"
                        data-testid="button-open-camera"
                      >
                        <Camera className="w-4 h-4" />
                        Camera
                      </Button>
                      <Button
                        onClick={() => fileInputRef.current?.click()}
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        data-testid="button-upload"
                      >
                        <Upload className="w-4 h-4" />
                        Upload
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      or drag & drop / paste (Ctrl+V)
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>Codeword (Optional)</Label>
                <Input
                  value={codeword}
                  onChange={(e) => setCodeword(e.target.value)}
                  placeholder="Enter codeword for custom glyphs"
                  className="text-sm"
                  data-testid="input-codeword"
                />
                <p className="text-xs text-muted-foreground">
                  If you have a codeword for this glyph, enter it to find the URL
                </p>
              </div>

              <div className="space-y-2">
                <Label>Add Glyph</Label>
                <div className="flex gap-2">
                  <Input
                    value={currentGlyph}
                    onChange={(e) => setCurrentGlyph(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Type the actual symbol (e.g. 🎡 水 ★)"
                    data-testid="input-glyph"
                  />
                  <Button
                    onClick={addGlyph}
                    variant="outline"
                    size="icon"
                    disabled={!currentGlyph.trim()}
                    data-testid="button-add-glyph"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowSymbolPicker(!showSymbolPicker)}
                  className="w-full mt-2 gap-2 text-muted-foreground"
                  data-testid="button-toggle-picker"
                >
                  {showSymbolPicker ? (
                    <>
                      <ChevronUp className="w-4 h-4" />
                      Hide Symbol Picker
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4" />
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
                      <div className="border rounded-lg p-3 bg-muted/20 space-y-3">
                        <Input
                          type="text"
                          placeholder="Filter symbols by name or character..."
                          value={symbolFilter}
                          onChange={(e) => setSymbolFilter(e.target.value)}
                          className="text-sm"
                          data-testid="input-symbol-filter"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1">
                            {categoryNames.map((category) => (
                              <Button
                                key={category}
                                type="button"
                                variant={activeCategory === category ? "default" : "outline"}
                                size="sm"
                                onClick={() => setActiveCategory(category)}
                                className="text-xs"
                                data-testid={`button-category-${category.toLowerCase()}`}
                              >
                                {category}
                              </Button>
                            ))}
                          </div>
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id="show-picker-names"
                              checked={showPickerNames}
                              onCheckedChange={(checked) => setShowPickerNames(checked === true)}
                              data-testid="checkbox-show-picker-names"
                            />
                            <Label htmlFor="show-picker-names" className="text-xs cursor-pointer">
                              Show Names
                            </Label>
                          </div>
                        </div>
                        <div className={`flex flex-wrap gap-1 ${showPickerNames ? 'max-h-48' : 'max-h-32'} overflow-y-auto`}>
                          {filteredSymbols.length === 0 && symbolFilter.trim() && (
                            <p className="text-sm text-muted-foreground w-full text-center py-2">No symbols match "{symbolFilter}"</p>
                          )}
                          {filteredSymbols.map((symbol, idx) => (
                            <Button
                              key={`${symbol}-${idx}`}
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => addSymbolFromPicker(symbol)}
                              className={`hover-elevate flex flex-col items-center justify-center ${showPickerNames ? 'w-24 h-20 p-1' : 'w-14 h-14 p-0'}`}
                              data-testid={`button-symbol-${idx}`}
                            >
                              <span className={showPickerNames ? 'text-2xl' : 'text-3xl'}>{symbol}</span>
                              {showPickerNames && (
                                <span className="text-[9px] text-muted-foreground truncate max-w-full leading-tight">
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

              <div className="space-y-2">
                <Label>Current Sequence ({glyphInput.length} glyphs)</Label>
                <div className="min-h-[100px] p-4 rounded-lg border bg-muted/30 flex flex-wrap gap-2 justify-center items-center">
                  <AnimatePresence>
                    {glyphInput.length === 0 ? (
                      <p className="text-sm text-muted-foreground w-full text-center py-4">
                        No glyphs entered yet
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
                            className="text-lg px-3 py-1 gap-2"
                            data-testid={`badge-glyph-${index}`}
                          >
                            {glyph}
                            <button
                              onClick={() => removeGlyph(index)}
                              className="hover:text-destructive"
                              data-testid={`button-remove-glyph-${index}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </Badge>
                        </motion.div>
                      ))
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <div className="flex justify-center gap-2">
                <Button
                  onClick={handleDecode}
                  className="flex-1 max-w-xs gap-2"
                  disabled={glyphInput.length < minGlyphs || decodeMutation.isPending}
                  data-testid="button-decode"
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
                <Button
                  onClick={handleReset}
                  variant="outline"
                  disabled={glyphInput.length === 0}
                  data-testid="button-reset"
                >
                  Reset
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ExternalLink className="w-5 h-5" />
                Decoded URL
              </CardTitle>
              <CardDescription>
                The original URL will appear here
              </CardDescription>
            </CardHeader>
            <CardContent className="min-h-[300px] flex flex-col items-center justify-center">
              <AnimatePresence mode="wait">
                {result ? (
                  <motion.div
                    key="result"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="w-full text-center space-y-6"
                  >
                    <GlyphDisplay
                      glyphs={result.glyphSequence}
                      script={result.script}
                      size="md"
                      animated={false}
                    />

                    <div className="space-y-4">
                      <div className="p-4 rounded-lg bg-muted/50 break-all">
                        <p className="text-sm text-muted-foreground mb-1">Original URL</p>
                        <a
                          href={result.originalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline flex items-center justify-center gap-2"
                          data-testid="link-decoded-url"
                        >
                          {result.originalUrl}
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>

                      <Button
                        asChild
                        className="w-full gap-2"
                        data-testid="button-visit"
                      >
                        <a href={result.originalUrl} target="_blank" rel="noopener noreferrer">
                          Visit URL
                          <ArrowRight className="w-4 h-4" />
                        </a>
                      </Button>
                    </div>

                    <div className="text-sm text-muted-foreground">
                      <p>Script: {result.script}</p>
                      <p>Views: {result.accessCount}</p>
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
                    <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-muted/50 flex items-center justify-center">
                      <ScanLine className="w-10 h-10 text-muted-foreground/50" />
                    </div>
                    <p>Enter a glyph sequence and click Decode to find the URL</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </CardContent>
          </Card>
        </div>
      </motion.div>
    </div>
  );
}
