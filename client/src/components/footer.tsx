import { Link } from "wouter";
import { Separator } from "@/components/ui/separator";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t bg-muted/30">
      <div className="container mx-auto px-4 py-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span data-testid="text-copyright">
              © {currentYear} LinkFlo
            </span>
            <Separator orientation="vertical" className="h-4" />
            <span className="text-xs" data-testid="text-entertainment-disclaimer">
              For entertainment purposes only
            </span>
          </div>

          <nav className="flex items-center gap-4 text-sm">
            <Link 
              href="/legal/disclaimer" 
              className="text-muted-foreground hover:text-foreground transition-colors"
              data-testid="link-disclaimer"
            >
              Disclaimer
            </Link>
            <Link 
              href="/legal/privacy" 
              className="text-muted-foreground hover:text-foreground transition-colors"
              data-testid="link-privacy"
            >
              Privacy Policy
            </Link>
            <Link 
              href="/legal" 
              className="text-muted-foreground hover:text-foreground transition-colors"
              data-testid="link-legal"
            >
              Legal
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
