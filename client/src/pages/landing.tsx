import { Link } from "wouter";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { GlyphDisplay } from "@/components/glyph-display";
import {
  Globe,
  Palette,
  Lock,
  Zap,
  Languages,
  QrCode,
  ArrowRight,
  Sparkles,
} from "lucide-react";

const features = [
  {
    icon: Languages,
    title: "10+ Languages",
    description: "Support for English, Chinese, Arabic, Hindi, Hebrew, Japanese, Korean, Russian, Thai, Spanish and more",
  },
  {
    icon: Palette,
    title: "Fully Customizable",
    description: "Choose from words, characters, or emojis. Design your own Inflotype layout templates",
  },
  {
    icon: Lock,
    title: "Decentralized",
    description: "Optional IPFS storage and Base L2 blockchain anchoring for VIP users",
  },
  {
    icon: Zap,
    title: "Instant Scanning",
    description: "Fast OCR recognition with script-aware fuzzy matching for accurate decoding",
  },
];

const sampleGlyphs = [
  { glyphs: ["sun", "moon", "star", "wave"], script: "latin" },
  { glyphs: ["龙", "凤", "虎", "鹤"], script: "han" },
  { glyphs: ["🌟", "🌙", "☀️", "🌊"], script: "emoji" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <section className="relative overflow-hidden py-20 md:py-32">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-primary/10" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary/20 via-transparent to-transparent opacity-50" />
        
        <div className="container mx-auto px-4 relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-4xl mx-auto"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-sm mb-6">
              <Sparkles className="w-4 h-4 text-primary" />
              <span>Reimagine URL Shortening</span>
            </div>
            
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight mb-6">
              Transform Links and Secrets into
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-primary/60">
                {" "}Beautiful Glyphs
              </span>
            </h1>
            
            <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              Unlike QR codes, LinkFlo offers complete visual customization with multilingual support.
              Create scannable, memorable links using characters from any language.
            </p>
            
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/generate">
                <Button size="lg" className="gap-2" data-testid="button-get-started">
                  <QrCode className="w-5 h-5" />
                  Create Your First Glyph
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href="/scan">
                <Button size="lg" variant="outline" className="gap-2" data-testid="button-scan">
                  <Globe className="w-5 h-5" />
                  Scan a Glyph
                </Button>
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="mt-16 flex flex-wrap items-center justify-center gap-8"
          >
            {sampleGlyphs.map((sample, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.4 + index * 0.1 }}
              >
                <Card className="bg-card/50 backdrop-blur border-border/50">
                  <CardContent className="p-6">
                    <GlyphDisplay glyphs={sample.glyphs} script={sample.script} size="lg" />
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="py-20 bg-muted/30">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Why Choose LinkFlo?
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              A next-generation URL shortening system that puts visual customization and multilingual support first.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
              >
                <Card className="h-full hover-elevate">
                  <CardContent className="p-6">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                      <feature.icon className="w-6 h-6 text-primary" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Supported Scripts
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Create glyphs using characters from over 10 different writing systems with proper RTL/LTR rendering.
            </p>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { name: "English", sample: "hello", dir: "ltr" },
              { name: "Chinese", sample: "你好", dir: "ltr" },
              { name: "Japanese", sample: "こんにちは", dir: "ltr" },
              { name: "Korean", sample: "안녕", dir: "ltr" },
              { name: "Arabic", sample: "مرحبا", dir: "rtl" },
              { name: "Hebrew", sample: "שלום", dir: "rtl" },
              { name: "Hindi", sample: "नमस्ते", dir: "ltr" },
              { name: "Russian", sample: "привет", dir: "ltr" },
              { name: "Thai", sample: "สวัสดี", dir: "ltr" },
              { name: "Emoji", sample: "🌟🌙☀️", dir: "ltr" },
            ].map((lang, index) => (
              <motion.div
                key={lang.name}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.05 }}
              >
                <Card className="hover-elevate">
                  <CardContent className="p-4 text-center">
                    <div 
                      className="text-2xl mb-2" 
                      dir={lang.dir as "ltr" | "rtl"}
                    >
                      {lang.sample}
                    </div>
                    <p className="text-sm text-muted-foreground">{lang.name}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-gradient-to-br from-primary/10 to-primary/5">
        <div className="container mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Ready to Create Beautiful Glyphs?
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto mb-8">
              Start transforming your URLs into memorable, scannable visual codes today.
            </p>
            <Link href="/generate">
              <Button size="lg" className="gap-2" data-testid="button-cta">
                Get Started Free
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      <footer className="py-8 border-t">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>LinkFlo - Multilingual Visual URL Shortening</p>
        </div>
      </footer>
    </div>
  );
}
