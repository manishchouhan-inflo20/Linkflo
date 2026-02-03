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
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, Plus, X, Palette, Sparkles, Pencil, AlertTriangle, Hash, Calendar, ChevronDown } from "lucide-react";
import type { SymbolSet } from "@shared/schema";

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(50, "Name must be less than 50 characters"),
  codeword: z.string().min(3, "Codeword must be at least 3 characters").max(32, "Codeword must be less than 32 characters").regex(/^[a-z0-9_-]+$/, "Codeword can only contain lowercase letters, numbers, hyphens, and underscores"),
  description: z.string().max(200, "Description must be less than 200 characters").optional(),
  script: z.string().min(1, "Please select a script type"),
  symbolsText: z.string().min(1, "Please enter at least one symbol"),
});

type FormValues = z.infer<typeof formSchema>;

const SCRIPT_OPTIONS = [
  { value: "latin", label: "Latin (English, Spanish, etc.)" },
  { value: "han", label: "Chinese Characters" },
  { value: "arabic", label: "Arabic" },
  { value: "devanagari", label: "Hindi (Devanagari)" },
  { value: "hebrew", label: "Hebrew" },
  { value: "hiragana", label: "Japanese Hiragana" },
  { value: "katakana", label: "Japanese Katakana" },
  { value: "hangul", label: "Korean Hangul" },
  { value: "cyrillic", label: "Russian (Cyrillic)" },
  { value: "thai", label: "Thai" },
  { value: "emoji", label: "Emoji" },
  { value: "symbols", label: "Symbols (Shapes, Arrows, etc.)" },
];

export default function CreateSymbolSetPage() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const { user, isLoading: authLoading } = useAuth();
  const [parsedSymbols, setParsedSymbols] = useState<string[]>([]);
  const [isEditingCodeword, setIsEditingCodeword] = useState(false);
  const [expandedSets, setExpandedSets] = useState<Set<string>>(new Set());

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

  const existingCodeword = mySets.length > 0 ? mySets[0].codeword : null;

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

  const createMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const symbols = parseSymbols(values.symbolsText);
      const response = await apiRequest("POST", "/api/symbol-sets", {
        name: values.name,
        codeword: values.codeword,
        description: values.description || "",
        script: values.script,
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

  const onSubmit = (values: FormValues) => {
    const symbols = parseSymbols(values.symbolsText);
    if (symbols.length < 8) {
      toast({
        title: "Not Enough Symbols",
        description: "Please add at least 8 unique symbols.",
        variant: "destructive",
      });
      return;
    }
    if (symbols.length > 256) {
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
              <a href="/api/login">Sign In with Replit</a>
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
                                      <Badge key={i} variant="outline" className="text-xs">
                                        {sym}
                                      </Badge>
                                    ))}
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
                      <FormLabel>Script Type</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-script">
                            <SelectValue placeholder="Select a script type" />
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
                        This determines how your symbols will be displayed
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
                      <FormLabel>Symbols</FormLabel>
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
                        Each symbol can be up to 8 characters. Add at least 8 unique symbols.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {parsedSymbols.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">
                        Preview ({parsedSymbols.length} symbols)
                      </span>
                      {parsedSymbols.length >= 8 && parsedSymbols.length <= 256 && (
                        <Badge variant="secondary" className="gap-1">
                          <Sparkles className="w-3 h-3" />
                          Valid
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 p-3 bg-muted/50 rounded-lg max-h-48 overflow-y-auto">
                      {parsedSymbols.map((symbol, index) => (
                        <Badge
                          key={index}
                          variant="outline"
                          className="gap-1 group cursor-pointer"
                          onClick={() => removeSymbol(index)}
                        >
                          {symbol}
                          <X className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full gap-2"
                  disabled={createMutation.isPending || parsedSymbols.length < 8}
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
      </motion.div>
    </div>
  );
}
