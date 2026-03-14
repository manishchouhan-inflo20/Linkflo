import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { motion } from "framer-motion";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, Plus, X, Palette, Sparkles, Pencil, AlertTriangle, Hash, Calendar, ChevronDown, Trash2, RefreshCw, Ban, Upload, ImageIcon, Scissors, Grid3X3 } from "lucide-react";
import { isImageSymbol } from "@/lib/symbol-names";
import type { SymbolSet, GlyphRecord } from "@shared/schema";

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(50, "Name must be less than 50 characters"),
  codeword: z.string().min(3, "Codeword must be at least 3 characters").max(32, "Codeword must be less than 32 characters").regex(/^[a-z0-9_-]+$/, "Codeword can only contain lowercase letters, numbers, hyphens, and underscores"),
  description: z.string().max(200, "Description must be less than 200 characters").optional(),
  script: z.string().optional().default(""),
  symbolsText: z.string().optional().default(""),
});

type FormValues = z.infer<typeof formSchema>;

async function detectSpriteTiles(file: File): Promise<{ tiles: Blob[]; rows: number; cols: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const { width, height } = img;
      if (width <= 80 && height <= 80) { resolve(null); return; }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, width, height);

      function isSeparatorLine(start: number, count: number, stride: number): boolean {
        let bgCount = 0;
        for (let i = 0; i < count; i++) {
          const idx = (start + i * stride) * 4;
          const a = data[idx + 3];
          const r = data[idx], g = data[idx + 1], b = data[idx + 2];
          if (a < 15 || (r > 230 && g > 230 && b > 230)) bgCount++;
        }
        return bgCount / count > 0.92;
      }

      const sepRows = Array.from({ length: height }, (_, y) => isSeparatorLine(y * width, width, 1));
      const sepCols = Array.from({ length: width }, (_, x) => isSeparatorLine(x, height, width));

      function findRanges(seps: boolean[]): [number, number][] {
        const ranges: [number, number][] = [];
        let inTile = false, start = 0;
        for (let i = 0; i < seps.length; i++) {
          if (!seps[i] && !inTile) { start = i; inTile = true; }
          else if (seps[i] && inTile) { ranges.push([start, i - 1]); inTile = false; }
        }
        if (inTile) ranges.push([start, seps.length - 1]);
        return ranges;
      }

      const rowRanges = findRanges(sepRows);
      const colRanges = findRanges(sepCols);

      if (rowRanges.length < 2 && colRanges.length < 2) { resolve(null); return; }

      const tilePromises: Promise<Blob>[] = [];
      for (const [r0, r1] of rowRanges) {
        for (const [c0, c1] of colRanges) {
          const tileW = c1 - c0 + 1;
          const tileH = r1 - r0 + 1;
          const tc = document.createElement("canvas");
          tc.width = tileW; tc.height = tileH;
          tc.getContext("2d")!.drawImage(canvas, c0, r0, tileW, tileH, 0, 0, tileW, tileH);
          tilePromises.push(new Promise<Blob>(res => tc.toBlob(b => res(b!), "image/png")));
        }
      }

      Promise.all(tilePromises).then(tiles => {
        resolve(tiles.length > 1 ? { tiles, rows: rowRanges.length, cols: colRanges.length } : null);
      });
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}

const SCRIPT_OPTIONS = [
  { value: "arabic", label: "Arabic" },
  { value: "han", label: "Chinese Characters" },
  { value: "emoji", label: "Emoji" },
  { value: "hebrew", label: "Hebrew" },
  { value: "devanagari", label: "Hindi (Devanagari)" },
  { value: "hiragana", label: "Japanese Hiragana" },
  { value: "katakana", label: "Japanese Katakana" },
  { value: "hangul", label: "Korean Hangul" },
  { value: "latin", label: "Latin (English, Spanish, etc.)" },
  { value: "cyrillic", label: "Russian (Cyrillic)" },
  { value: "symbols", label: "Symbols (Shapes, Arrows, etc.)" },
  { value: "thai", label: "Thai" },
];

interface AffectedGlyphsResponse {
  count: number;
  glyphs: GlyphRecord[];
}

export default function CreateSymbolSetPage() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const { user, isLoading: authLoading } = useAuth();
  const [parsedSymbols, setParsedSymbols] = useState<string[]>([]);
  const [isEditingCodeword, setIsEditingCodeword] = useState(false);
  const [expandedSets, setExpandedSets] = useState<Set<string>>(new Set());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [setToDelete, setSetToDelete] = useState<SymbolSet | null>(null);
  const [affectedGlyphs, setAffectedGlyphs] = useState<AffectedGlyphsResponse | null>(null);
  const [deleteAction, setDeleteAction] = useState<'delete' | 'deactivate' | 'replace'>('deactivate');
  const [replacementSetId, setReplacementSetId] = useState<string>('');
  const [checkingAffected, setCheckingAffected] = useState(false);
  const [imageSymbols, setImageSymbols] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [spriteDialog, setSpriteDialog] = useState<{
    tiles: Blob[];
    rows: number;
    cols: number;
    originalFile: File;
    previewUrls: string[];
  } | null>(null);

  const toggleSetExpanded = (id: string) => {
    setExpandedSets(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const { data: mySets = [], isLoading: setsLoading } = useQuery<SymbolSet[]>({
    queryKey: ["/api/my-symbol-sets"],
    enabled: !!user,
  });

  const { data: allSets = [] } = useQuery<SymbolSet[]>({
    queryKey: ["/api/symbol-sets"],
  });

  const existingCodeword = mySets.length > 0 ? mySets[0].codeword : null;

  // Function to initiate delete - checks for affected glyphs first
  const initiateDelete = async (set: SymbolSet) => {
    setSetToDelete(set);
    setCheckingAffected(true);
    setDeleteDialogOpen(true);
    setDeleteAction('deactivate');
    setReplacementSetId('');
    
    try {
      const response = await apiRequest("GET", `/api/symbol-sets/${set.id}/affected-glyphs`);
      const data = await response.json();
      setAffectedGlyphs(data);
    } catch (error) {
      setAffectedGlyphs({ count: 0, glyphs: [] });
    } finally {
      setCheckingAffected(false);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!setToDelete) return;
      
      let url = `/api/symbol-sets/${setToDelete.id}`;
      const params = new URLSearchParams();
      
      if (affectedGlyphs && affectedGlyphs.count > 0) {
        params.set('action', deleteAction);
        if (deleteAction === 'replace' && replacementSetId) {
          params.set('replaceWithId', replacementSetId);
        }
      }
      
      if (params.toString()) {
        url += `?${params.toString()}`;
      }
      
      const response = await apiRequest("DELETE", url);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to delete symbol set");
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/symbol-sets"] });
      queryClient.invalidateQueries({ queryKey: ["/api/my-symbol-sets"] });
      queryClient.invalidateQueries({ queryKey: ["/api/my-glyphs"] });
      setDeleteDialogOpen(false);
      setSetToDelete(null);
      setAffectedGlyphs(null);
      toast({
        title: "Symbol Set Deleted",
        description: data.affectedGlyphs > 0 
          ? `Symbol set deleted. ${data.affectedGlyphs} glyph(s) were ${deleteAction === 'delete' ? 'deleted' : deleteAction === 'deactivate' ? 'deactivated' : 'updated'}.`
          : "Symbol set deleted successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues: {
      name: "",
      codeword: "",
      description: "",
      script: "",
      symbolsText: "",
    },
  });

  useEffect(() => {
    if (existingCodeword && !form.getValues("codeword")) {
      form.setValue("codeword", existingCodeword);
    }
  }, [existingCodeword, form]);

  const doUpload = async (files: Array<File | Blob>) => {
    setIsUploading(true);
    try {
      const formData = new FormData();
      files.forEach((f, i) => {
        if (f instanceof File) {
          formData.append("images", f);
        } else {
          formData.append("images", f, `tile-${i}.png`);
        }
      });
      const response = await fetch("/api/upload-symbol-image", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!response.ok) throw new Error("Upload failed");
      const data = await response.json();
      setImageSymbols(prev => [...prev, ...data.urls]);
      toast({ title: "Images uploaded", description: `${data.urls.length} image symbol(s) added.` });
    } catch {
      toast({ title: "Upload failed", description: "Could not upload images. Please try again.", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  const handleImageUpload = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter(f =>
      ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif", "image/svg+xml"].includes(f.type)
    );
    if (imageFiles.length === 0) {
      toast({ title: "Invalid files", description: "Please upload PNG, JPG, WebP, GIF, or SVG images.", variant: "destructive" });
      return;
    }

    if (imageFiles.length === 1 && imageFiles[0].type !== "image/svg+xml") {
      setIsAnalyzing(true);
      try {
        const detected = await detectSpriteTiles(imageFiles[0]);
        if (detected) {
          const previewUrls = await Promise.all(
            detected.tiles.map(blob => new Promise<string>(res => {
              const reader = new FileReader();
              reader.onload = () => res(reader.result as string);
              reader.readAsDataURL(blob);
            }))
          );
          setSpriteDialog({ ...detected, originalFile: imageFiles[0], previewUrls });
          setIsAnalyzing(false);
          return;
        }
      } catch {
        // fall through to normal upload
      }
      setIsAnalyzing(false);
    }

    await doUpload(imageFiles);
  };

  const removeImageSymbol = (index: number) => {
    setImageSymbols(prev => prev.filter((_, i) => i !== index));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) {
      handleImageUpload(e.dataTransfer.files);
    }
  };

  const createMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const textSymbols = parseSymbols(values.symbolsText);
      const symbols = [...textSymbols, ...imageSymbols];
      const response = await apiRequest("POST", "/api/symbol-sets", {
        name: values.name,
        codeword: values.codeword,
        description: values.description || "",
        script: values.script || "symbols",
        symbols: symbols,
        symbolCount: symbols.length,
        isPublic: true,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/symbol-sets"] });
      queryClient.invalidateQueries({ queryKey: ["/api/my-symbol-sets"] });
      toast({
        title: "Symbol Set Created!",
        description: "Your custom symbol set is now available for use.",
      });
      form.reset({
        name: "",
        codeword: existingCodeword || "",
        description: "",
        script: "",
        symbolsText: "",
      });
      setParsedSymbols([]);
      setImageSymbols([]);
      setIsEditingCodeword(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create symbol set",
        variant: "destructive",
      });
    },
  });

  const parseSymbols = (text: string): string[] => {
    const symbols = text
      .split(/[\s,;|\n]+/)
      .map(s => s.trim())
      .filter(s => s.length > 0 && s.length <= 8);
    return Array.from(new Set(symbols));
  };

  const handleSymbolsChange = (text: string) => {
    form.setValue("symbolsText", text);
    setParsedSymbols(parseSymbols(text));
  };

  const removeSymbol = (index: number) => {
    const newSymbols = [...parsedSymbols];
    newSymbols.splice(index, 1);
    form.setValue("symbolsText", newSymbols.join(" "));
    setParsedSymbols(newSymbols);
  };

  const totalSymbolCount = parsedSymbols.length + imageSymbols.length;

  const onSubmit = (values: FormValues) => {
    if (totalSymbolCount < 8) {
      toast({
        title: "Not Enough Symbols",
        description: "Please add at least 8 unique symbols (text + images combined).",
        variant: "destructive",
      });
      return;
    }
    if (totalSymbolCount > 256) {
      toast({
        title: "Too Many Symbols",
        description: "Please limit your set to 256 symbols maximum.",
        variant: "destructive",
      });
      return;
    }
    createMutation.mutate(values);
  };

  if (authLoading || setsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <Card>
          <CardContent className="py-12 text-center">
            <Palette className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-xl font-semibold mb-2">Sign In Required</h2>
            <p className="text-muted-foreground mb-4">
              Please sign in to create custom symbol sets.
            </p>
            <Button asChild>
              <a href="/api/login">Sign In</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentCodeword = form.watch("codeword");
  const isCodewordChanged = existingCodeword && currentCodeword !== existingCodeword;

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-bold mb-2">Create Custom Symbol Set</h1>
          <p className="text-muted-foreground">
            Design your own collection of symbols for unique glyph sequences
          </p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5" />
                  Your Codeword
                </CardTitle>
                <CardDescription>
                  This unique identifier is applied to all your custom symbol sets
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {existingCodeword && !isEditingCodeword ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div className="flex items-center gap-2">
                        <Hash className="w-4 h-4 text-muted-foreground" />
                        <code className="text-lg font-mono">{existingCodeword}</code>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setIsEditingCodeword(true)}
                        className="gap-1"
                        data-testid="button-edit-codeword"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {existingCodeword && isEditingCodeword && (
                      <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                          Changing your codeword will affect all your existing symbol sets ({mySets.length} sets). 
                          They will all use the new codeword going forward.
                        </AlertDescription>
                      </Alert>
                    )}
                    <FormField
                      control={form.control}
                      name="codeword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Codeword</FormLabel>
                          <FormControl>
                            <div className="flex gap-2">
                              <Input
                                placeholder="my-custom-set"
                                {...field}
                                data-testid="input-codeword"
                              />
                              {existingCodeword && isEditingCodeword && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  onClick={() => {
                                    form.setValue("codeword", existingCodeword);
                                    setIsEditingCodeword(false);
                                  }}
                                  data-testid="button-cancel-edit"
                                >
                                  Cancel
                                </Button>
                              )}
                            </div>
                          </FormControl>
                          <FormDescription>
                            Lowercase letters, numbers, hyphens, and underscores only (3-32 characters)
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {mySets.length > 0 && (
                  <div className="pt-4 border-t">
                    <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
                      <Palette className="w-4 h-4" />
                      My Symbol Sets ({mySets.length})
                    </h3>
                    <div className="grid gap-2">
                      {mySets.map((set) => {
                        const isExpanded = expandedSets.has(set.id);
                        return (
                          <div
                            key={set.id}
                            className="rounded-lg border bg-card overflow-hidden"
                            data-testid={`my-set-${set.id}`}
                          >
                            <button
                              type="button"
                              onClick={() => toggleSetExpanded(set.id)}
                              className="w-full p-3 flex items-center justify-between gap-2 hover-elevate text-left"
                              data-testid={`button-expand-${set.id}`}
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="min-w-0 flex-1">
                                  <h4 className="font-medium truncate">{set.name}</h4>
                                  <p className="text-sm text-muted-foreground">
                                    {set.symbolCount} symbols
                                  </p>
                                </div>
                                <Badge variant="secondary">{set.script}</Badge>
                              </div>
                              <ChevronDown 
                                className={`w-4 h-4 text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`} 
                              />
                            </button>
                            {isExpanded && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="border-t"
                              >
                                <div className="p-3 space-y-3">
                                  {set.description && (
                                    <p className="text-sm text-muted-foreground">{set.description}</p>
                                  )}
                                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                    <Calendar className="w-3 h-3" />
                                    <span>
                                      Created {set.createdAt
                                        ? new Date(set.createdAt).toLocaleDateString()
                                        : "Unknown"}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-1">
                                    {set.symbols.map((sym, i) => (
                                      <Badge key={i} variant="outline" className="text-base px-1.5 py-0.5">
                                        {isImageSymbol(sym) ? (
                                          <img src={sym} alt="symbol" className="w-5 h-5 object-contain" />
                                        ) : sym}
                                      </Badge>
                                    ))}
                                  </div>
                                  <div className="pt-2 border-t">
                                    <Button
                                      type="button"
                                      variant="destructive"
                                      size="sm"
                                      className="gap-2"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        initiateDelete(set);
                                      }}
                                      data-testid={`button-delete-${set.id}`}
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      Delete Symbol Set
                                    </Button>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Palette className="w-5 h-5" />
                  New Symbol Set
                </CardTitle>
                <CardDescription>
                  Create a personalized set of symbols (8-256 symbols, max 8 characters each)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="My Custom Symbols"
                          {...field}
                          data-testid="input-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description (Optional)</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="A brief description of your symbol set"
                          {...field}
                          data-testid="input-description"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="script"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-1">
                        Script Type
                        <span className="text-xs text-muted-foreground font-normal">(optional)</span>
                      </FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-script">
                            <SelectValue placeholder="Select a script type (optional)" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {SCRIPT_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        Helps with analytics and display — defaults to Symbols if not selected
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="symbolsText"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Text Symbols</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Enter symbols separated by spaces, commas, or new lines. Example: sun moon star fire water earth wind"
                          className="min-h-32"
                          {...field}
                          onChange={(e) => handleSymbolsChange(e.target.value)}
                          data-testid="textarea-symbols"
                        />
                      </FormControl>
                      <FormDescription>
                        Each symbol can be up to 8 characters. You can mix text symbols with uploaded images.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-3">
                  <Label className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4" />
                    Image Symbols
                  </Label>
                  <div
                    className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer ${
                      isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
                    }`}
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => document.getElementById("image-upload-input")?.click()}
                    data-testid="dropzone-images"
                  >
                    <input
                      id="image-upload-input"
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/jpg,image/webp,image/gif,image/svg+xml"
                      className="hidden"
                      onChange={(e) => e.target.files && handleImageUpload(e.target.files)}
                      data-testid="input-image-upload"
                    />
                    {isAnalyzing ? (
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="w-5 h-5 animate-spin text-primary" />
                        <span className="text-sm text-muted-foreground">Analyzing image...</span>
                      </div>
                    ) : isUploading ? (
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="w-5 h-5 animate-spin text-primary" />
                        <span className="text-sm text-muted-foreground">Uploading and converting...</span>
                      </div>
                    ) : (
                      <>
                        <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">
                          Drag & drop images here or click to browse
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          PNG, JPG, WebP, GIF, SVG — converted to 64×64 icons
                        </p>
                      </>
                    )}
                  </div>

                  {imageSymbols.length > 0 && (
                    <div className="flex flex-wrap gap-2 p-3 bg-muted/50 rounded-lg">
                      {imageSymbols.map((url, index) => (
                        <div
                          key={index}
                          className="relative group"
                          data-testid={`image-symbol-${index}`}
                        >
                          <div className="w-12 h-12 rounded-lg border border-primary/20 bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center">
                            <img src={url} alt={`symbol ${index + 1}`} className="w-8 h-8 object-contain" />
                          </div>
                          <button
                            type="button"
                            onClick={() => removeImageSymbol(index)}
                            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                            data-testid={`button-remove-image-${index}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {totalSymbolCount > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">
                        Preview ({totalSymbolCount} symbols: {parsedSymbols.length} text{imageSymbols.length > 0 ? ` + ${imageSymbols.length} image` : ""})
                      </span>
                      {totalSymbolCount >= 8 && totalSymbolCount <= 256 && (
                        <Badge variant="secondary" className="gap-1">
                          <Sparkles className="w-3 h-3" />
                          Valid
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 p-3 bg-muted/50 rounded-lg max-h-48 overflow-y-auto">
                      {parsedSymbols.map((symbol, index) => (
                        <Badge
                          key={`text-${index}`}
                          variant="outline"
                          className="gap-1 group cursor-pointer text-lg"
                          onClick={() => removeSymbol(index)}
                        >
                          {symbol}
                          <X className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </Badge>
                      ))}
                      {imageSymbols.map((url, index) => (
                        <Badge
                          key={`img-${index}`}
                          variant="outline"
                          className="gap-1 group cursor-pointer px-1.5 py-1"
                          onClick={() => removeImageSymbol(index)}
                        >
                          <img src={url} alt="symbol" className="w-6 h-6 object-contain" />
                          <X className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full gap-2"
                  disabled={createMutation.isPending || totalSymbolCount < 8}
                  data-testid="button-create"
                >
                  {createMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      Create Symbol Set
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </form>
        </Form>

        {/* Sprite Sheet Detection Dialog */}
        <Dialog open={!!spriteDialog} onOpenChange={(open) => { if (!open) setSpriteDialog(null); }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Grid3X3 className="w-5 h-5 text-primary" />
                Multiple Images Detected
              </DialogTitle>
              <DialogDescription>
                This image appears to contain a {spriteDialog?.rows}×{spriteDialog?.cols} grid of{" "}
                <strong>{spriteDialog?.tiles.length}</strong> individual symbols. Would you like to split them?
              </DialogDescription>
            </DialogHeader>

            {spriteDialog && (
              <div className="space-y-4 py-2">
                <div
                  className="grid gap-1 p-3 bg-muted/50 rounded-lg overflow-auto max-h-64"
                  style={{ gridTemplateColumns: `repeat(${spriteDialog.cols}, minmax(0, 1fr))` }}
                >
                  {spriteDialog.previewUrls.slice(0, 64).map((url, i) => (
                    <div
                      key={i}
                      className="aspect-square rounded border border-border bg-background flex items-center justify-center overflow-hidden"
                      data-testid={`sprite-preview-${i}`}
                    >
                      <img src={url} alt={`tile ${i + 1}`} className="w-full h-full object-contain" />
                    </div>
                  ))}
                </div>
                {spriteDialog.tiles.length > 64 && (
                  <p className="text-xs text-muted-foreground text-center">
                    Showing first 64 of {spriteDialog.tiles.length} tiles
                  </p>
                )}
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                onClick={async () => {
                  const file = spriteDialog!.originalFile;
                  setSpriteDialog(null);
                  await doUpload([file]);
                }}
                data-testid="button-keep-single"
              >
                <ImageIcon className="w-4 h-4 mr-2" />
                Keep as single image
              </Button>
              <Button
                onClick={async () => {
                  const tiles = spriteDialog!.tiles;
                  setSpriteDialog(null);
                  await doUpload(tiles);
                }}
                data-testid="button-split-tiles"
              >
                <Scissors className="w-4 h-4 mr-2" />
                Split into {spriteDialog?.tiles.length} symbols
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={(open) => {
          if (!open) {
            setDeleteDialogOpen(false);
            setSetToDelete(null);
            setAffectedGlyphs(null);
          }
        }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-destructive" />
                Delete Symbol Set
              </DialogTitle>
              <DialogDescription>
                {setToDelete && `Are you sure you want to delete "${setToDelete.name}"?`}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {checkingAffected ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  <span className="ml-2 text-muted-foreground">Checking affected glyphs...</span>
                </div>
              ) : affectedGlyphs && affectedGlyphs.count > 0 ? (
                <>
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      This symbol set is used by <strong>{affectedGlyphs.count}</strong> glyph(s). 
                      Choose how to handle them:
                    </AlertDescription>
                  </Alert>

                  <RadioGroup 
                    value={deleteAction} 
                    onValueChange={(v) => setDeleteAction(v as 'delete' | 'deactivate' | 'replace')}
                    className="space-y-3"
                  >
                    <div className="flex items-start space-x-3 p-3 rounded-lg border hover-elevate">
                      <RadioGroupItem value="deactivate" id="action-deactivate" className="mt-1" />
                      <Label htmlFor="action-deactivate" className="cursor-pointer flex-1">
                        <div className="flex items-center gap-2 font-medium">
                          <Ban className="w-4 h-4" />
                          Deactivate Glyphs
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          Keep the glyphs but mark them as inactive. They won't resolve until reactivated.
                        </p>
                      </Label>
                    </div>

                    <div className="flex items-start space-x-3 p-3 rounded-lg border hover-elevate">
                      <RadioGroupItem value="replace" id="action-replace" className="mt-1" />
                      <Label htmlFor="action-replace" className="cursor-pointer flex-1">
                        <div className="flex items-center gap-2 font-medium">
                          <RefreshCw className="w-4 h-4" />
                          Replace Symbol Set
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          Transfer affected glyphs to a different symbol set.
                        </p>
                      </Label>
                    </div>

                    {deleteAction === 'replace' && (
                      <div className="ml-7 space-y-2">
                        <Label>Select replacement symbol set:</Label>
                        <Select value={replacementSetId} onValueChange={setReplacementSetId}>
                          <SelectTrigger data-testid="select-replacement-set">
                            <SelectValue placeholder="Choose a symbol set" />
                          </SelectTrigger>
                          <SelectContent>
                            {allSets
                              .filter(s => s.id !== setToDelete?.id && (s.isPublic || s.isDefault))
                              .sort((a, b) => a.name.localeCompare(b.name))
                              .map((s) => (
                                <SelectItem key={s.id} value={s.id}>
                                  {s.name} ({s.symbolCount} symbols)
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    <div className="flex items-start space-x-3 p-3 rounded-lg border hover-elevate border-destructive/50">
                      <RadioGroupItem value="delete" id="action-delete" className="mt-1" />
                      <Label htmlFor="action-delete" className="cursor-pointer flex-1">
                        <div className="flex items-center gap-2 font-medium text-destructive">
                          <Trash2 className="w-4 h-4" />
                          Delete Glyphs
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          Permanently delete all {affectedGlyphs.count} affected glyph(s). This cannot be undone.
                        </p>
                      </Label>
                    </div>
                  </RadioGroup>
                </>
              ) : (
                <p className="text-muted-foreground">
                  No glyphs are using this symbol set. It can be safely deleted.
                </p>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                onClick={() => {
                  setDeleteDialogOpen(false);
                  setSetToDelete(null);
                  setAffectedGlyphs(null);
                }}
                disabled={deleteMutation.isPending}
                data-testid="button-cancel-delete"
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => deleteMutation.mutate()}
                disabled={
                  deleteMutation.isPending || 
                  checkingAffected || 
                  (deleteAction === 'replace' && !replacementSetId)
                }
                data-testid="button-confirm-delete"
              >
                {deleteMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Deleting...
                  </>
                ) : (
                  "Delete Symbol Set"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </motion.div>
    </div>
  );
}
