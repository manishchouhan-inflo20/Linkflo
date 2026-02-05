import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  BarChart3, 
  Download, 
  Eye, 
  Globe, 
  Monitor, 
  TrendingUp,
  Users,
  FileText,
  Lock,
  RefreshCw,
  ArrowLeft
} from "lucide-react";
import { GlyphVisit } from "@shared/schema";

interface VisitStats {
  totalVisits: number;
  uniqueVisitors: number;
  topCountries: { country: string; count: number }[];
  topBrowsers: { browser: string; count: number }[];
  recentVisits: GlyphVisit[];
}

interface AnalyticsData {
  visits: VisitStats;
  totalGlyphs: number;
  totalSymbolSets: number;
  languageStats: { script: string; encodeCount: number; successRate: number }[];
}

function countryCodeToFlag(code: string): string {
  if (!code || code.length !== 2) return code;
  const upper = code.toUpperCase();
  const codePoints = Array.from(upper).map(
    char => 0x1F1E6 + char.charCodeAt(0) - 65
  );
  return String.fromCodePoint(...codePoints);
}

function StatCard({ 
  title, 
  value, 
  description, 
  icon: Icon 
}: { 
  title: string; 
  value: string | number; 
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Card data-testid={`stat-card-${title.toLowerCase().replace(/\s+/g, '-')}`}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </CardContent>
    </Card>
  );
}

export default function AdminDashboard() {
  const { user, isLoading: authLoading } = useAuth();
  const [, navigate] = useLocation();

  const { data: adminCheck, isLoading: checkLoading } = useQuery<{ isSuperAdmin: boolean }>({
    queryKey: ["/api/admin/check"],
    enabled: !!user,
  });

  const { data: analytics, isLoading: analyticsLoading, refetch } = useQuery<AnalyticsData>({
    queryKey: ["/api/admin/analytics"],
    enabled: !!adminCheck?.isSuperAdmin,
  });

  const { data: recentVisits } = useQuery<GlyphVisit[]>({
    queryKey: ["/api/admin/visits", 50, 0],
    enabled: !!adminCheck?.isSuperAdmin,
  });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/");
    }
  }, [user, authLoading, navigate]);

  if (authLoading || checkLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen" data-testid="loading-admin">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!adminCheck?.isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4" data-testid="access-denied">
        <Lock className="h-16 w-16 text-muted-foreground" />
        <h1 className="text-2xl font-bold">Access Denied</h1>
        <p className="text-muted-foreground">SuperAdmin privileges required</p>
        <Button onClick={() => navigate("/")} data-testid="button-back-home">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Home
        </Button>
      </div>
    );
  }

  const handleExportCSV = () => {
    window.open("/api/admin/visits/export", "_blank");
  };

  return (
    <div className="container mx-auto p-6 max-w-7xl" data-testid="admin-dashboard">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">Admin Dashboard</h1>
          <p className="text-muted-foreground">Analytics and system overview</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => refetch()}
            data-testid="button-refresh-stats"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button 
            variant="default" 
            size="sm"
            onClick={handleExportCSV}
            data-testid="button-export-csv"
          >
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {analyticsLoading ? (
        <div className="flex items-center justify-center py-20">
          <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
            <StatCard 
              title="Total Visits" 
              value={analytics?.visits.totalVisits || 0}
              description="All-time glyph and secret visits"
              icon={Eye}
            />
            <StatCard 
              title="Unique Visitors" 
              value={analytics?.visits.uniqueVisitors || 0}
              description="Based on visitor hash"
              icon={Users}
            />
            <StatCard 
              title="Symbol Sets" 
              value={analytics?.totalSymbolSets || 0}
              description="Public symbol sets available"
              icon={FileText}
            />
            <StatCard 
              title="Your Glyphs" 
              value={analytics?.totalGlyphs || 0}
              description="Glyphs you've created"
              icon={TrendingUp}
            />
          </div>

          <Tabs defaultValue="overview" className="space-y-4">
            <TabsList>
              <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
              <TabsTrigger value="visits" data-testid="tab-visits">Recent Visits</TabsTrigger>
              <TabsTrigger value="languages" data-testid="tab-languages">Languages</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Card data-testid="card-top-countries">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Globe className="h-5 w-5" />
                      Top Countries
                    </CardTitle>
                    <CardDescription>Visitor distribution by country</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {analytics?.visits.topCountries.length === 0 ? (
                      <p className="text-muted-foreground text-sm">No visit data yet</p>
                    ) : (
                      <div className="space-y-3">
                        {analytics?.visits.topCountries.map((item, i) => (
                          <div key={item.country} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-lg">{countryCodeToFlag(item.country)}</span>
                              <span className="font-medium">{item.country}</span>
                            </div>
                            <Badge variant="secondary">{item.count}</Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card data-testid="card-top-browsers">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Monitor className="h-5 w-5" />
                      Top Browsers
                    </CardTitle>
                    <CardDescription>Browser usage distribution</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {analytics?.visits.topBrowsers.length === 0 ? (
                      <p className="text-muted-foreground text-sm">No visit data yet</p>
                    ) : (
                      <div className="space-y-3">
                        {analytics?.visits.topBrowsers.map((item) => (
                          <div key={item.browser} className="flex items-center justify-between">
                            <span className="font-medium">{item.browser}</span>
                            <Badge variant="secondary">{item.count}</Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="visits">
              <Card data-testid="card-recent-visits">
                <CardHeader>
                  <CardTitle>Recent Visits</CardTitle>
                  <CardDescription>Latest 50 visitor records</CardDescription>
                </CardHeader>
                <CardContent>
                  {!recentVisits || recentVisits.length === 0 ? (
                    <p className="text-muted-foreground text-sm py-8 text-center">No visits recorded yet</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left py-2 px-2">Time</th>
                            <th className="text-left py-2 px-2">Type</th>
                            <th className="text-left py-2 px-2">Location</th>
                            <th className="text-left py-2 px-2">Browser</th>
                            <th className="text-left py-2 px-2">Device</th>
                            <th className="text-left py-2 px-2">Referrer</th>
                          </tr>
                        </thead>
                        <tbody>
                          {recentVisits.map((visit) => (
                            <tr key={visit.id} className="border-b hover-elevate">
                              <td className="py-2 px-2 whitespace-nowrap">
                                {visit.visitedAt ? new Date(visit.visitedAt).toLocaleString() : '-'}
                              </td>
                              <td className="py-2 px-2">
                                <Badge variant={visit.glyphRecordId ? "default" : "secondary"}>
                                  {visit.glyphRecordId ? "Glyph" : "Secret"}
                                </Badge>
                              </td>
                              <td className="py-2 px-2">
                                {visit.country ? (
                                  <span>{countryCodeToFlag(visit.country)} {visit.city || visit.region || visit.country}</span>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </td>
                              <td className="py-2 px-2">{visit.browser || '-'}</td>
                              <td className="py-2 px-2 capitalize">{visit.deviceType || '-'}</td>
                              <td className="py-2 px-2 max-w-[150px] truncate">
                                {visit.referrerDomain || '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="languages">
              <Card data-testid="card-language-stats">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    Language Statistics
                  </CardTitle>
                  <CardDescription>Encoding usage by script type</CardDescription>
                </CardHeader>
                <CardContent>
                  {!analytics?.languageStats || analytics.languageStats.length === 0 ? (
                    <p className="text-muted-foreground text-sm py-8 text-center">No language statistics yet</p>
                  ) : (
                    <div className="space-y-4">
                      {analytics.languageStats.map((stat) => (
                        <div key={stat.script} className="flex items-center justify-between">
                          <div>
                            <span className="font-medium capitalize">{stat.script}</span>
                            <span className="text-muted-foreground ml-2 text-sm">
                              ({stat.successRate}% success)
                            </span>
                          </div>
                          <Badge>{stat.encodeCount} encodings</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
