import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/hooks/use-auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { LogOut, User, QrCode, ScanLine, LayoutGrid, Menu, Lock, Scale, Palette, BarChart3, Grid3X3, Activity } from "lucide-react";

export function Header() {
  const { user, isAuthenticated, logout, isLoading } = useAuth();
  const [location, navigate] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { data: adminCheck } = useQuery<{ isSuperAdmin: boolean }>({
    queryKey: ["/api/admin/check"],
    enabled: isAuthenticated,
  });

  const isSuperAdmin = adminCheck?.isSuperAdmin || false;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F10" && isSuperAdmin) {
        e.preventDefault();
        navigate("/admin");
      }
      if (e.key === "F6" && isSuperAdmin) {
        e.preventDefault();
        navigate("/admin/monitor");
      }
    };
    
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSuperAdmin, navigate]);

  const navItems = [
    { href: "/generate", label: "Generate", icon: QrCode },
    { href: "/my-glyphs", label: "My Glyphs", icon: LayoutGrid },
  ];

  const handleMobileNavClick = (href: string) => {
    setMobileMenuOpen(false);
    navigate(href);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-14 items-center gap-4 px-4">
        <div className="flex items-center gap-6 flex-1">
          {/* Mobile menu button */}
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" data-testid="button-mobile-menu">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Open menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <img src="/logo.svg" alt="LinkFlo" className="w-8 h-8 object-contain" />
                  LinkFlo
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-2 mt-6">
                <Button
                  className="w-full justify-start gap-3 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-bold"
                  data-testid="mobile-nav-scan"
                  onClick={() => handleMobileNavClick("/scan")}
                >
                  <ScanLine className="h-5 w-5" />
                  SCAN
                </Button>
                {navItems.map((item) => (
                  <Button
                    key={item.href}
                    variant={location === item.href ? "secondary" : "ghost"}
                    className="w-full justify-start gap-3"
                    data-testid={`mobile-nav-${item.label.toLowerCase().replace(" ", "-")}`}
                    onClick={() => handleMobileNavClick(item.href)}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </Button>
                ))}
                <Button
                  variant={location === "/viewer" ? "secondary" : "ghost"}
                  className="w-full justify-start gap-3"
                  data-testid="mobile-nav-glyph-viewer"
                  onClick={() => handleMobileNavClick("/viewer")}
                >
                  <Grid3X3 className="h-4 w-4" />
                  Glyph Viewer
                </Button>
                <Button
                  variant={location === "/secret" ? "secondary" : "ghost"}
                  className="w-full justify-start gap-3"
                  data-testid="mobile-nav-my-secrets"
                  onClick={() => handleMobileNavClick("/secret")}
                >
                  <Lock className="h-4 w-4" />
                  My Secrets
                </Button>
              </nav>
            </SheetContent>
          </Sheet>

          <Link href="/" data-testid="link-home" className="-ml-2">
            <div className="flex items-center gap-2 font-bold text-xl">
              <img src="/logo.svg" alt="LinkFlo" className="w-8 h-8 object-contain" />
              <span className="hidden sm:inline">LinkFlo</span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href}>
                <Button
                  variant={location === item.href ? "secondary" : "ghost"}
                  size="sm"
                  className="gap-2"
                  data-testid={`nav-${item.label.toLowerCase().replace(" ", "-")}`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Button>
              </Link>
            ))}
          </nav>
        </div>

        {/* Big Scan Button */}
        <Link href="/scan">
          <Button
            size="lg"
            className="gap-2 px-6 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-bold shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105"
            data-testid="nav-scan-big"
          >
            <ScanLine className="h-5 w-5" />
            <span className="hidden sm:inline">SCAN</span>
          </Button>
        </Link>

        <div className="flex items-center gap-2 flex-1 justify-end">
          <Link href="/viewer">
            <Button
              variant={location === "/viewer" ? "secondary" : "ghost"}
              size="sm"
              className="hidden md:flex gap-2"
              data-testid="nav-glyph-viewer"
            >
              <Grid3X3 className="h-4 w-4" />
              Glyph Viewer
            </Button>
          </Link>
          <Link href="/secret">
            <Button
              variant={location === "/secret" ? "secondary" : "ghost"}
              size="sm"
              className="hidden md:flex gap-2"
              data-testid="nav-my-secrets"
            >
              <Lock className="h-4 w-4" />
              My Secrets
            </Button>
          </Link>
          <ThemeToggle />

          {isLoading ? (
            <div className="w-8 h-8 rounded-full bg-muted animate-pulse" />
          ) : isAuthenticated && user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full" data-testid="button-user-menu">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={user.profileImageUrl || undefined} alt={user.firstName || "User"} />
                    <AvatarFallback>
                      {user.firstName?.[0] || user.email?.[0]?.toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <div className="px-2 py-1.5">
                  <p className="text-sm font-medium">{user.firstName} {user.lastName}</p>
                  <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/generate" className="cursor-pointer" data-testid="menu-generate">
                    <QrCode className="mr-2 h-4 w-4" />
                    Generate
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/my-glyphs" className="cursor-pointer" data-testid="menu-my-glyphs">
                    <LayoutGrid className="mr-2 h-4 w-4" />
                    My Glyphs
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/viewer" className="cursor-pointer" data-testid="menu-glyph-viewer">
                    <Grid3X3 className="mr-2 h-4 w-4" />
                    Glyph Viewer
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/secret" className="cursor-pointer" data-testid="menu-my-secrets">
                    <Lock className="mr-2 h-4 w-4" />
                    My Secrets
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/create-symbol-set" className="cursor-pointer" data-testid="menu-create-set">
                    <Palette className="mr-2 h-4 w-4" />
                    Create Set
                  </Link>
                </DropdownMenuItem>
                {isSuperAdmin && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/admin" className="cursor-pointer" data-testid="menu-admin">
                        <BarChart3 className="mr-2 h-4 w-4" />
                        Admin Dashboard
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/admin/monitor" className="cursor-pointer" data-testid="menu-monitor">
                        <Activity className="mr-2 h-4 w-4" />
                        Activity Monitor
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/legal" className="cursor-pointer" data-testid="menu-legal">
                    <Scale className="mr-2 h-4 w-4" />
                    Legal
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => logout()} className="text-destructive" data-testid="button-logout">
                  <LogOut className="mr-2 h-4 w-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild size="sm" data-testid="button-login">
              <a href="/api/login">Sign In</a>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
