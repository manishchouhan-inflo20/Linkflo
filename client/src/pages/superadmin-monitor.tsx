import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Filter,
  Globe,
  Hash,
  Lock,
  Monitor,
  MousePointer,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  Trash2,
  TrendingUp,
  User,
  Users,
  Clock,
  FileText,
  LogIn,
  Unlock,
} from "lucide-react";
import type { AuditLog, GlyphVisit } from "@shared/schema";

interface AuditLogsResponse {
  logs: AuditLog[];
  total: number;
}

interface AdminUser {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  isSuperAdmin: boolean | null;
  createdAt: string | null;
}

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

const ACTION_ICONS: Record<string, typeof Activity> = {
  create: Plus,
  encode: FileText,
  decode: Eye,
  resolve: MousePointer,
  delete: Trash2,
  login: LogIn,
  view: Eye,
  reveal: Unlock,
  renew: RefreshCw,
};

const ACTION_COLORS: Record<string, string> = {
  create: "bg-green-500/10 text-green-600 dark:text-green-400",
  encode: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  decode: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  resolve: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
  delete: "bg-red-500/10 text-red-600 dark:text-red-400",
  login: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
  view: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  reveal: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  renew: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
};

function countryCodeToFlag(code: string): string {
  if (!code || code.length !== 2) return code;
  const upper = code.toUpperCase();
  const codePoints = Array.from(upper).map(
    char => 0x1F1E6 + char.charCodeAt(0) - 65
  );
  return String.fromCodePoint(...codePoints);
}

function formatTimeAgo(date: string | Date): string {
  const now = new Date();
  const d = new Date(date);
  const diffMs = now.getTime() - d.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString();
}

function StatCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: string | number;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Card data-testid={`stat-card-${title.toLowerCase().replace(/\s+/g, "-")}`}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </CardContent>
    </Card>
  );
}

export default function SuperAdminMonitor() {
  const { user, isLoading: authLoading } = useAuth();
  const [, navigate] = useLocation();

  const [page, setPage] = useState(0);
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [entityFilter, setEntityFilter] = useState<string>("all");
  const [userFilter, setUserFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const pageSize = 50;

  const { data: adminCheck, isLoading: checkLoading } = useQuery<{ isSuperAdmin: boolean }>({
    queryKey: ["/api/admin/check"],
    enabled: !!user,
  });

  const queryParams = useMemo(() => {
    const params = new URLSearchParams();
    params.set("limit", String(pageSize));
    params.set("offset", String(page * pageSize));
    if (actionFilter !== "all") params.set("action", actionFilter);
    if (entityFilter !== "all") params.set("entityType", entityFilter);
    if (userFilter !== "all") params.set("userId", userFilter);
    return params.toString();
  }, [page, actionFilter, entityFilter, userFilter]);

  const { data: auditData, isLoading: auditLoading, refetch } = useQuery<AuditLogsResponse>({
    queryKey: ["/api/admin/audit-logs", queryParams],
    queryFn: async () => {
      const res = await fetch(`/api/admin/audit-logs?${queryParams}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch audit logs");
      return res.json();
    },
    enabled: !!adminCheck?.isSuperAdmin,
    refetchInterval: 30000,
  });

  const { data: allUsers = [] } = useQuery<AdminUser[]>({
    queryKey: ["/api/admin/users"],
    enabled: !!adminCheck?.isSuperAdmin,
  });

  const { data: analytics, isLoading: analyticsLoading, refetch: refetchAnalytics } = useQuery<AnalyticsData>({
    queryKey: ["/api/admin/analytics"],
    enabled: !!adminCheck?.isSuperAdmin,
  });

  const { data: recentVisits } = useQuery<GlyphVisit[]>({
    queryKey: ["/api/admin/visits", 50, 0],
    enabled: !!adminCheck?.isSuperAdmin,
  });

  const userMap = useMemo(() => {
    const map: Record<string, string> = {};
    allUsers.forEach(u => {
      const name = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email || u.id.slice(0, 8);
      map[u.id] = name;
    });
    return map;
  }, [allUsers]);

  const filteredLogs = useMemo(() => {
    if (!auditData?.logs || !searchQuery.trim()) return auditData?.logs || [];
    const q = searchQuery.toLowerCase();
    return auditData.logs.filter(log =>
      log.action.toLowerCase().includes(q) ||
      log.entityType.toLowerCase().includes(q) ||
      (log.entityId && log.entityId.toLowerCase().includes(q)) ||
      (log.userId && userMap[log.userId]?.toLowerCase().includes(q)) ||
      (log.country && log.country.toLowerCase().includes(q)) ||
      (log.city && log.city?.toLowerCase().includes(q)) ||
      (log.browser && log.browser.toLowerCase().includes(q)) ||
      (log.ipHash && log.ipHash.toLowerCase().includes(q))
    );
  }, [auditData?.logs, searchQuery, userMap]);

  const actionBreakdown = useMemo(() => {
    if (!auditData?.logs) return {};
    const counts: Record<string, number> = {};
    auditData.logs.forEach(log => {
      counts[log.action] = (counts[log.action] || 0) + 1;
    });
    return counts;
  }, [auditData?.logs]);

  const totalPages = Math.ceil((auditData?.total || 0) / pageSize);

  useEffect(() => {
    setPage(0);
  }, [actionFilter, entityFilter, userFilter]);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/");
    }
  }, [user, authLoading, navigate]);

  const handleExportCSV = () => {
    window.open("/api/admin/visits/export", "_blank");
  };

  if (authLoading || checkLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen" data-testid="loading-monitor">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!adminCheck?.isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4" data-testid="access-denied-monitor">
        <Lock className="h-16 w-16 text-muted-foreground" />
        <h1 className="text-2xl font-bold">Access Denied</h1>
        <p className="text-muted-foreground">SuperAdmin privileges required</p>
        <Button onClick={() => navigate("/")} data-testid="button-back-home-monitor">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Home
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-7xl" data-testid="superadmin-monitor-page">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2" data-testid="text-monitor-title">
            <Shield className="h-7 w-7 text-primary" />
            Activity Monitor
          </h1>
          <p className="text-base text-muted-foreground mt-1">
            Real-time monitoring of all user activity — {auditData?.total || 0} total events
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()} data-testid="button-refresh-monitor">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Tabs defaultValue="timeline" className="space-y-4">
        <TabsList data-testid="monitor-tabs">
          <TabsTrigger value="timeline" className="text-sm" data-testid="tab-timeline">
            <Activity className="h-4 w-4 mr-1.5" /> Timeline
          </TabsTrigger>
          <TabsTrigger value="dashboard" className="text-sm" data-testid="tab-dashboard">
            <BarChart3 className="h-4 w-4 mr-1.5" /> Dashboard
          </TabsTrigger>
          <TabsTrigger value="users" className="text-sm" data-testid="tab-users">
            <Users className="h-4 w-4 mr-1.5" /> Users
          </TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.entries(actionBreakdown).slice(0, 8).map(([action, count]) => {
              const Icon = ACTION_ICONS[action] || Activity;
              const color = ACTION_COLORS[action] || "bg-muted text-foreground";
              return (
                <Card key={action} className="cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => setActionFilter(actionFilter === action ? "all" : action)}
                  data-testid={`stat-action-${action}`}
                >
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className={`p-2.5 rounded-lg ${color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold leading-none">{count}</p>
                      <p className="text-sm text-muted-foreground capitalize mt-0.5">{action}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader className="py-3 px-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search events, users, IPs..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                    data-testid="input-search-audit"
                  />
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Select value={actionFilter} onValueChange={setActionFilter}>
                    <SelectTrigger className="w-[140px]" data-testid="select-action-filter">
                      <Filter className="h-3.5 w-3.5 mr-1" />
                      <SelectValue placeholder="Action" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Actions</SelectItem>
                      <SelectItem value="create">Create</SelectItem>
                      <SelectItem value="encode">Encode</SelectItem>
                      <SelectItem value="decode">Decode</SelectItem>
                      <SelectItem value="resolve">Resolve</SelectItem>
                      <SelectItem value="delete">Delete</SelectItem>
                      <SelectItem value="login">Login</SelectItem>
                      <SelectItem value="view">View</SelectItem>
                      <SelectItem value="reveal">Reveal</SelectItem>
                      <SelectItem value="renew">Renew</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={entityFilter} onValueChange={setEntityFilter}>
                    <SelectTrigger className="w-[150px]" data-testid="select-entity-filter">
                      <SelectValue placeholder="Entity" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Entities</SelectItem>
                      <SelectItem value="glyph">Glyph</SelectItem>
                      <SelectItem value="secret">Secret</SelectItem>
                      <SelectItem value="symbol_set">Symbol Set</SelectItem>
                      <SelectItem value="session">Session</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={userFilter} onValueChange={setUserFilter}>
                    <SelectTrigger className="w-[170px]" data-testid="select-user-filter">
                      <User className="h-3.5 w-3.5 mr-1" />
                      <SelectValue placeholder="User" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Users</SelectItem>
                      {allUsers.map(u => (
                        <SelectItem key={u.id} value={u.id}>
                          {userMap[u.id] || u.id.slice(0, 8)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {auditLoading ? (
                <div className="flex items-center justify-center py-16">
                  <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredLogs.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground">
                  <Activity className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p className="text-base">No activity found</p>
                </div>
              ) : (
                <div className="divide-y" data-testid="audit-log-list">
                  {filteredLogs.map((log) => {
                    const Icon = ACTION_ICONS[log.action] || Activity;
                    const color = ACTION_COLORS[log.action] || "bg-muted text-foreground";
                    const userName = log.userId ? userMap[log.userId] || log.userId.slice(0, 8) : "Anonymous";
                    const metadata = log.metadata as Record<string, unknown> | null;

                    return (
                      <div key={log.id} className="flex items-start gap-4 px-4 py-4 hover:bg-muted/20 transition-colors" data-testid={`audit-row-${log.id}`}>
                        <div className={`p-2 rounded-md mt-0.5 shrink-0 ${color}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-base">{userName}</span>
                            <Badge variant="outline" className="text-xs px-2 py-0.5 capitalize">
                              {log.action}
                            </Badge>
                            <Badge variant="secondary" className="text-xs px-2 py-0.5">
                              {log.entityType}
                            </Badge>
                            {log.entityId && (
                              <code className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded font-mono">
                                {log.entityId.length > 24 ? log.entityId.slice(0, 24) + "..." : log.entityId}
                              </code>
                            )}
                          </div>

                          {metadata && Object.keys(metadata).length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-1.5">
                              {Object.entries(metadata).slice(0, 4).map(([key, val]) => (
                                <span key={key} className="text-xs text-muted-foreground">
                                  {key}: <span className="font-mono">{String(val).length > 40 ? String(val).slice(0, 40) + "..." : String(val)}</span>
                                </span>
                              ))}
                            </div>
                          )}

                          {metadata?.revealed === true && (
                            <div className="mt-1.5">
                              <Badge className="text-xs px-2 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                                Revealed
                              </Badge>
                            </div>
                          )}

                          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground flex-wrap">
                            {log.ipAddress ? (
                              <span className="flex items-center gap-1 font-mono">
                                <Hash className="h-3 w-3" />
                                {log.ipAddress}
                              </span>
                            ) : log.ipHash ? (
                              <span className="flex items-center gap-1 font-mono">
                                <Hash className="h-3 w-3" />
                                {log.ipHash.slice(0, 16)}...
                              </span>
                            ) : null}
                            {log.country && (
                              <span className="flex items-center gap-1">
                                <Globe className="h-3 w-3" />
                                {countryCodeToFlag(log.country)} {log.city || log.country}
                              </span>
                            )}
                            {log.deviceType && (
                              <span className="flex items-center gap-1">
                                {log.deviceType === "mobile" ? <Smartphone className="h-3 w-3" /> : <Monitor className="h-3 w-3" />}
                                {log.deviceType}
                              </span>
                            )}
                            {log.browser && (
                              <span>{log.browser}</span>
                            )}
                            {log.os && (
                              <span>{log.os}</span>
                            )}
                          </div>
                        </div>

                        <div className="text-sm text-muted-foreground shrink-0 text-right">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {log.createdAt ? formatTimeAgo(log.createdAt) : "—"}
                          </div>
                          {log.createdAt && (
                            <div className="text-xs mt-1">
                              {new Date(log.createdAt).toLocaleTimeString()}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {totalPages > 1 && (
                <div className="flex items-center justify-between gap-4 px-4 py-3 border-t">
                  <p className="text-sm text-muted-foreground">
                    Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, auditData?.total || 0)} of {auditData?.total || 0}
                  </p>
                  <div className="flex gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page === 0}
                      onClick={() => setPage(p => p - 1)}
                      data-testid="button-prev-page"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages - 1}
                      onClick={() => setPage(p => p + 1)}
                      data-testid="button-next-page"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dashboard" className="space-y-6">
          {analyticsLoading ? (
            <div className="flex items-center justify-center py-20">
              <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-xl font-semibold">Analytics Overview</h2>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => refetchAnalytics()} data-testid="button-refresh-analytics">
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Refresh
                  </Button>
                  <Button variant="default" size="sm" onClick={handleExportCSV} data-testid="button-export-csv">
                    <Download className="h-4 w-4 mr-2" />
                    Export CSV
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
                        {analytics?.visits.topCountries.map((item) => (
                          <div key={item.country} className="flex items-center justify-between gap-2">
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
                          <div key={item.browser} className="flex items-center justify-between gap-2">
                            <span className="font-medium">{item.browser}</span>
                            <Badge variant="secondary">{item.count}</Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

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
                            <tr key={visit.id} className="border-b hover:bg-muted/20 transition-colors">
                              <td className="py-2 px-2 whitespace-nowrap">
                                {visit.visitedAt ? new Date(visit.visitedAt).toLocaleString() : "-"}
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
                              <td className="py-2 px-2">{visit.browser || "-"}</td>
                              <td className="py-2 px-2 capitalize">{visit.deviceType || "-"}</td>
                              <td className="py-2 px-2 max-w-[150px] truncate">{visit.referrerDomain || "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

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
                        <div key={stat.script} className="flex items-center justify-between gap-2">
                          <div>
                            <span className="font-medium capitalize">{stat.script}</span>
                            <span className="text-muted-foreground ml-2 text-sm">({stat.successRate}% success)</span>
                          </div>
                          <Badge>{stat.encodeCount} encodings</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="users" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Users className="h-5 w-5" />
                Registered Users ({allUsers.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y" data-testid="user-list">
                {allUsers.map(u => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-4 px-4 py-4 hover:bg-muted/20 transition-colors cursor-pointer"
                    onClick={() => { setUserFilter(u.id); }}
                    data-testid={`user-row-${u.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <User className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-base">
                            {[u.firstName, u.lastName].filter(Boolean).join(" ") || "Unnamed"}
                          </span>
                          {u.isSuperAdmin && (
                            <Badge variant="default" className="text-xs px-2 py-0.5">
                              <Shield className="h-3 w-3 mr-1" />
                              SuperAdmin
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">{u.email || "No email"}</p>
                      </div>
                    </div>
                    <div className="text-sm text-muted-foreground text-right">
                      <p>Joined {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}</p>
                      <p className="font-mono text-xs mt-0.5">{u.id.slice(0, 16)}...</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
