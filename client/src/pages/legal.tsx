import { useParams, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { ArrowLeft, FileText, Shield, Printer } from "lucide-react";
import { disclaimerContent, privacyContent } from "@/lib/legal-content";
import { motion } from "framer-motion";

interface LegalSection {
  heading: string;
  content: string;
}

interface LegalContent {
  title: string;
  lastUpdated: string;
  sections: LegalSection[];
}

function LegalPageLayout({ content, icon: Icon }: { content: LegalContent; icon: typeof FileText }) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="container max-w-4xl mx-auto px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" asChild data-testid="button-back">
            <Link href="/">
              <ArrowLeft className="w-5 h-5" />
            </Link>
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-legal-title">
              <Icon className="w-6 h-6" />
              {content.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              Last updated: {content.lastUpdated}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={handlePrint} data-testid="button-print">
            <Printer className="w-4 h-4 mr-2" />
            Print
          </Button>
        </div>

        <Card>
          <CardContent className="pt-6">
            <ScrollArea className="h-[calc(100vh-250px)] pr-4">
              <div className="space-y-8">
                {content.sections.map((section, index) => (
                  <section key={index} className="space-y-3">
                    <h2 className="text-lg font-semibold text-foreground" data-testid={`heading-section-${index}`}>
                      {section.heading}
                    </h2>
                    <div className="text-muted-foreground whitespace-pre-line leading-relaxed">
                      {section.content}
                    </div>
                  </section>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        <div className="mt-6 text-center text-sm text-muted-foreground">
          <p>
            Questions about our policies?{" "}
            <a 
              href="https://replit.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="underline hover:text-foreground"
            >
              Contact us through Replit
            </a>
          </p>
        </div>
      </motion.div>
    </div>
  );
}

export function DisclaimerPage() {
  return <LegalPageLayout content={disclaimerContent} icon={FileText} />;
}

export function PrivacyPage() {
  return <LegalPageLayout content={privacyContent} icon={Shield} />;
}

export default function LegalIndex() {
  return (
    <div className="container max-w-2xl mx-auto px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <h1 className="text-2xl font-bold mb-6">Legal Information</h1>
        
        <div className="space-y-4">
          <Card className="hover-elevate">
            <Link href="/legal/disclaimer">
              <CardHeader className="cursor-pointer">
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Disclaimer
                </CardTitle>
                <CardDescription>
                  Terms of use and limitations of liability
                </CardDescription>
              </CardHeader>
            </Link>
          </Card>

          <Card className="hover-elevate">
            <Link href="/legal/privacy">
              <CardHeader className="cursor-pointer">
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Privacy Policy
                </CardTitle>
                <CardDescription>
                  How we collect, use, and protect your data
                </CardDescription>
              </CardHeader>
            </Link>
          </Card>
        </div>

        <div className="mt-8">
          <Button variant="outline" asChild data-testid="button-back-home">
            <Link href="/">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Link>
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
