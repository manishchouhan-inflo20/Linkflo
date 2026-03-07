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
  Shield,
  Eye,
} from "lucide-react";

const features = [
  {
    icon: Languages,
    title: "10+ Languages",
    description: "Support for English, Chinese, Arabic, Hindi, Hebrew, Japanese, Korean, Russian, Thai, Spanish and more",
    gradient: "from-violet-500 to-purple-600",
    bg: "bg-violet-500/10 dark:bg-violet-500/20",
    iconColor: "text-violet-500",
  },
  {
    icon: Palette,
    title: "Fully Customizable",
    description: "Choose from words, characters, or emojis. Design your own Inflotype layout templates",
    gradient: "from-pink-500 to-rose-600",
    bg: "bg-pink-500/10 dark:bg-pink-500/20",
    iconColor: "text-pink-500",
  },
  {
    icon: Lock,
    title: "Decentralized",
    description: "Optional IPFS storage and Base L2 blockchain anchoring for VIP users",
    gradient: "from-amber-500 to-orange-600",
    bg: "bg-amber-500/10 dark:bg-amber-500/20",
    iconColor: "text-amber-500",
  },
  {
    icon: Zap,
    title: "Instant Scanning",
    description: "Fast recognition with script-aware fuzzy matching for accurate decoding",
    gradient: "from-emerald-500 to-teal-600",
    bg: "bg-emerald-500/10 dark:bg-emerald-500/20",
    iconColor: "text-emerald-500",
  },
  {
    icon: Shield,
    title: "E2E Encrypted Secrets",
    description: "Send self-destructing secret messages with AES-256-GCM encryption and zero-knowledge architecture",
    gradient: "from-cyan-500 to-blue-600",
    bg: "bg-cyan-500/10 dark:bg-cyan-500/20",
    iconColor: "text-cyan-500",
  },
  {
    icon: Eye,
    title: "33 Symbol Sets",
    description: "From hieroglyphs to gaming controllers, chess pieces to chemistry symbols — express yourself uniquely",
    gradient: "from-fuchsia-500 to-purple-600",
    bg: "bg-fuchsia-500/10 dark:bg-fuchsia-500/20",
    iconColor: "text-fuchsia-500",
  },
];

const sampleGlyphs = [
  { glyphs: ["sun", "moon", "star", "wave"], script: "latin", setName: "English Words" },
  { glyphs: ["龙", "凤", "虎", "鹤"], script: "han", setName: "Chinese Characters" },
  { glyphs: ["🌟", "🌙", "☀️", "🌊"], script: "emoji", setName: "Emoji" },
];

const floatingSymbols = [
  { symbol: "龙", x: "10%", y: "15%", delay: 0, size: "text-4xl" },
  { symbol: "🌟", x: "85%", y: "20%", delay: 0.5, size: "text-3xl" },
  { symbol: "♛", x: "75%", y: "70%", delay: 1, size: "text-4xl" },
  { symbol: "🎮", x: "15%", y: "75%", delay: 1.5, size: "text-3xl" },
  { symbol: "♫", x: "90%", y: "50%", delay: 2, size: "text-3xl" },
  { symbol: "☀️", x: "5%", y: "45%", delay: 0.8, size: "text-2xl" },
  { symbol: "⬡", x: "50%", y: "85%", delay: 1.2, size: "text-3xl" },
  { symbol: "🔮", x: "40%", y: "10%", delay: 0.3, size: "text-2xl" },
];

const languageCards = [
  { name: "English", sample: "hello", dir: "ltr", color: "from-blue-500/20 to-indigo-500/20 dark:from-blue-500/30 dark:to-indigo-500/30", border: "border-blue-500/30" },
  { name: "Chinese", sample: "你好", dir: "ltr", color: "from-red-500/20 to-orange-500/20 dark:from-red-500/30 dark:to-orange-500/30", border: "border-red-500/30" },
  { name: "Japanese", sample: "こんにちは", dir: "ltr", color: "from-pink-500/20 to-rose-500/20 dark:from-pink-500/30 dark:to-rose-500/30", border: "border-pink-500/30" },
  { name: "Korean", sample: "안녕", dir: "ltr", color: "from-violet-500/20 to-purple-500/20 dark:from-violet-500/30 dark:to-purple-500/30", border: "border-violet-500/30" },
  { name: "Arabic", sample: "مرحبا", dir: "rtl", color: "from-emerald-500/20 to-teal-500/20 dark:from-emerald-500/30 dark:to-teal-500/30", border: "border-emerald-500/30" },
  { name: "Hebrew", sample: "שלום", dir: "rtl", color: "from-cyan-500/20 to-sky-500/20 dark:from-cyan-500/30 dark:to-sky-500/30", border: "border-cyan-500/30" },
  { name: "Hindi", sample: "नमस्ते", dir: "ltr", color: "from-amber-500/20 to-yellow-500/20 dark:from-amber-500/30 dark:to-yellow-500/30", border: "border-amber-500/30" },
  { name: "Russian", sample: "привет", dir: "ltr", color: "from-slate-500/20 to-zinc-500/20 dark:from-slate-400/30 dark:to-zinc-400/30", border: "border-slate-500/30" },
  { name: "Thai", sample: "สวัสดี", dir: "ltr", color: "from-fuchsia-500/20 to-pink-500/20 dark:from-fuchsia-500/30 dark:to-pink-500/30", border: "border-fuchsia-500/30" },
  { name: "Emoji", sample: "🌟🌙☀️", dir: "ltr", color: "from-yellow-500/20 to-orange-500/20 dark:from-yellow-500/30 dark:to-orange-500/30", border: "border-yellow-500/30" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <section className="relative overflow-hidden py-20 md:py-32">
        <div className="absolute inset-0 bg-gradient-to-br from-violet-500/10 via-background to-pink-500/10 dark:from-violet-600/15 dark:to-pink-600/15" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-cyan-500/15 via-transparent to-transparent opacity-60" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent opacity-40" />

        {floatingSymbols.map((item, i) => (
          <motion.div
            key={i}
            className={`absolute ${item.size} opacity-10 dark:opacity-15 select-none pointer-events-none`}
            style={{ left: item.x, top: item.y }}
            animate={{
              y: [0, -20, 0],
              rotate: [0, 10, -10, 0],
              opacity: [0.08, 0.15, 0.08],
            }}
            transition={{
              duration: 6,
              delay: item.delay,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            {item.symbol}
          </motion.div>
        ))}

        <div className="container mx-auto px-4 relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-4xl mx-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-violet-500/15 to-pink-500/15 border border-violet-500/25 text-sm mb-6 backdrop-blur-sm"
            >
              <Sparkles className="w-4 h-4 text-violet-500" />
              <span className="bg-gradient-to-r from-violet-600 to-pink-600 dark:from-violet-400 dark:to-pink-400 bg-clip-text text-transparent font-medium">
                Reimagine URL Shortening
              </span>
            </motion.div>

            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight mb-6">
              Transform Links into
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-500 via-pink-500 to-amber-500">
                Beautiful Glyphs
              </span>
            </h1>

            <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
              Unlike QR codes, LinkFlo offers complete visual customization with multilingual support.
              Create scannable, memorable links using characters from any language.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/generate">
                <Button size="lg" className="gap-2 bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 text-white shadow-lg shadow-violet-500/25 border-0" data-testid="button-get-started">
                  <QrCode className="w-5 h-5" />
                  Create Your First Glyph
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href="/scan">
                <Button size="lg" variant="outline" className="gap-2 border-2" data-testid="button-scan">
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
                transition={{ duration: 0.5, delay: 0.4 + index * 0.15 }}
              >
                <Card className={`backdrop-blur border-border/50 shadow-lg hover-elevate ${
                  index === 0 ? "bg-gradient-to-br from-blue-500/5 to-violet-500/10 dark:from-blue-500/10 dark:to-violet-500/15" :
                  index === 1 ? "bg-gradient-to-br from-red-500/5 to-amber-500/10 dark:from-red-500/10 dark:to-amber-500/15" :
                  "bg-gradient-to-br from-yellow-500/5 to-orange-500/10 dark:from-yellow-500/10 dark:to-orange-500/15"
                }`}>
                  <CardContent className="p-6">
                    <GlyphDisplay glyphs={sample.glyphs} script={sample.script} size="lg" symbolSetName={sample.setName} />
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="py-20 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-muted/50 to-background" />
        <div className="container mx-auto px-4 relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Why Choose{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-500 to-pink-500">
                LinkFlo
              </span>
              ?
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
              A next-generation URL shortening system that puts visual customization and multilingual support first.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
              >
                <Card className="h-full hover-elevate group relative">
                  <div className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-5 transition-opacity duration-500 rounded-[inherit]`} />
                  <CardContent className="p-6 relative">
                    <div className={`w-12 h-12 rounded-xl ${feature.bg} flex items-center justify-center mb-4`}>
                      <feature.icon className={`w-6 h-6 ${feature.iconColor}`} />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/5 via-transparent to-violet-500/5" />
        <div className="container mx-auto px-4 relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Supported{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-500 to-blue-500">
                Scripts
              </span>
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
              Create glyphs using characters from over 10 different writing systems with proper RTL/LTR rendering.
            </p>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {languageCards.map((lang, index) => (
              <motion.div
                key={lang.name}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.05 }}
              >
                <Card className={`hover-elevate border ${lang.border}`}>
                  <CardContent className={`p-4 text-center bg-gradient-to-br ${lang.color} rounded-[inherit]`}>
                    <div
                      className="text-2xl mb-2 font-medium"
                      dir={lang.dir as "ltr" | "rtl"}
                    >
                      {lang.sample}
                    </div>
                    <p className="text-sm text-muted-foreground font-medium">{lang.name}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 relative overflow-hidden">
        <div className="container mx-auto px-4 relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              How It{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 to-teal-500">
                Works
              </span>
            </h2>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              { step: "1", title: "Paste Your URL", desc: "Enter any URL you want to shorten and customize", color: "from-violet-500 to-purple-600", glow: "shadow-violet-500/20" },
              { step: "2", title: "Choose Your Style", desc: "Pick from 33 symbol sets — emoji, Chinese, Arabic, gaming icons, and more", color: "from-pink-500 to-rose-600", glow: "shadow-pink-500/20" },
              { step: "3", title: "Share Your Glyph", desc: "Get a unique visual code that decodes back to your original URL", color: "from-amber-500 to-orange-600", glow: "shadow-amber-500/20" },
            ].map((item, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.15 }}
                className="text-center"
              >
                <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${item.color} flex items-center justify-center mx-auto mb-5 text-white text-2xl font-bold shadow-lg ${item.glow}`}>
                  {item.step}
                </div>
                <h3 className="text-lg font-semibold mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-violet-600/10 via-pink-500/10 to-amber-500/10 dark:from-violet-600/20 dark:via-pink-500/15 dark:to-amber-500/15" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-white/50 dark:from-white/5 via-transparent to-transparent" />
        <div className="container mx-auto px-4 text-center relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <motion.div
              animate={{ rotate: [0, 5, -5, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              className="inline-block mb-6"
            >
              <Sparkles className="w-10 h-10 text-amber-500" />
            </motion.div>
            <h2 className="text-3xl md:text-5xl font-bold mb-5">
              Ready to Create{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-500 via-pink-500 to-amber-500">
                Beautiful Glyphs
              </span>
              ?
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto mb-10 text-lg">
              Start transforming your URLs into memorable, scannable visual codes today.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/generate">
                <Button size="lg" className="gap-2 bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 text-white shadow-lg shadow-violet-500/25 border-0" data-testid="button-cta">
                  Get Started Free
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href="/secret">
                <Button size="lg" variant="outline" className="gap-2 border-2" data-testid="button-cta-secrets">
                  <Lock className="w-5 h-5" />
                  Try Secret Messages
                </Button>
              </Link>
            </div>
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
