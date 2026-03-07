import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { ConsentBanner } from "@/components/consent-banner";
import LandingPage from "@/pages/landing";
import GeneratePage from "@/pages/generate";
import ScannerPage from "@/pages/scanner";
import MyGlyphsPage from "@/pages/my-glyphs";
import CreateSymbolSetPage from "@/pages/create-symbol-set";
import RedirectPage from "@/pages/redirect";
import SecretComposePage from "@/pages/secret-compose";
import SecretViewPage from "@/pages/secret-view";
import MySecretsPage from "@/pages/my-secrets";
import LegalIndex, { DisclaimerPage, PrivacyPage } from "@/pages/legal";
import DecodePage from "@/pages/decode";
import AdminDashboard from "@/pages/admin-dashboard";
import GlyphViewerPage from "@/pages/glyph-viewer";
import SuperAdminMonitor from "@/pages/superadmin-monitor";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={LandingPage} />
      <Route path="/generate" component={GeneratePage} />
      <Route path="/scan" component={DecodePage} />
      <Route path="/scanner" component={ScannerPage} />
      <Route path="/decode" component={DecodePage} />
      <Route path="/my-glyphs" component={MyGlyphsPage} />
      <Route path="/create-symbol-set" component={CreateSymbolSetPage} />
      <Route path="/secret" component={SecretComposePage} />
      <Route path="/secret/compose" component={SecretComposePage} />
      <Route path="/secret/:shortCode" component={SecretViewPage} />
      <Route path="/my-secrets" component={MySecretsPage} />
      <Route path="/legal" component={LegalIndex} />
      <Route path="/legal/disclaimer" component={DisclaimerPage} />
      <Route path="/legal/privacy" component={PrivacyPage} />
      <Route path="/admin" component={AdminDashboard} />
      <Route path="/admin/monitor" component={SuperAdminMonitor} />
      <Route path="/viewer" component={GlyphViewerPage} />
      <Route path="/r/:shortCode" component={RedirectPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider defaultTheme="system" storageKey="linkflo-theme">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <div className="min-h-screen bg-background flex flex-col">
            <Header />
            <main className="flex-1">
              <Router />
            </main>
            <Footer />
          </div>
          <ConsentBanner />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
