import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Globe,
  Lock,
  Monitor,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  User,
  Users,
  Clock,
  FileText,
  Eye,
  Trash2,
  Plus,
  Key,
  LogIn,
  MousePointer,
} from "lucide-react";
import type { AuditLog } from "@shared/schema";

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

const ACTION_ICONS: Record<string, typeof Activity> = {
  create: Plus,
  encode: FileText,
  decode: Eye,
  resolve: MousePointer,
  delete: Trash2,
  login: LogIn,
  view: Eye,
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
      (log.browser && log.browser.toLowerCase().includes(q))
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
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate("/admin")} data-testid="button-back-admin">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-monitor-title">
              <Shield className="h-6 w-6 text-primary" />
              Activity Monitor
            </h1>
            <p className="text-sm text-muted-foreground">
              Real-time monitoring of all user activity — {auditData?.total || 0} total events
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} data-testid="button-refresh-monitor">
          <RefreshCw className="h-4 w-4 mr-1" />
          Refresh
        </Button>
      </div>

      <Tabs defaultValue="timeline" className="space-y-4">
        <TabsList data-testid="monitor-tabs">
          <TabsTrigger value="timeline" data-testid="tab-timeline">
            <Activity className="h-4 w-4 mr-1" /> Timeline
          </TabsTrigger>
          <TabsTrigger value="users" data-testid="tab-users">
            <Users className="h-4 w-4 mr-1" /> Users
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
                  <CardContent className="p-3 flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-lg font-bold leading-none">{count}</p>
                      <p className="text-xs text-muted-foreground capitalize">{action}</p>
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
                    placeholder="Search events..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 h-9"
                    data-testid="input-search-audit"
                  />
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Select value={actionFilter} onValueChange={setActionFilter}>
                    <SelectTrigger className="w-[130px] h-9" data-testid="select-action-filter">
                      <Filter className="h-3 w-3 mr-1" />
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
                      <SelectItem value="renew">Renew</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={entityFilter} onValueChange={setEntityFilter}>
                    <SelectTrigger className="w-[140px] h-9" data-testid="select-entity-filter">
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
                    <SelectTrigger className="w-[160px] h-9" data-testid="select-user-filter">
                      <User className="h-3 w-3 mr-1" />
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
                  <Activity className="h-10 w-10 mx-auto mb-3 opacity-50" />
                  <p>No activity found</p>
                </div>
              ) : (
                <div className="divide-y" data-testid="audit-log-list">
                  {filteredLogs.map((log) => {
                    const Icon = ACTION_ICONS[log.action] || Activity;
                    const color = ACTION_COLORS[log.action] || "bg-muted text-foreground";
                    const userName = log.userId ? userMap[log.userId] || log.userId.slice(0, 8) : "Anonymous";
                    const metadata = log.metadata as Record<string, unknown> | null;

                    return (
                      <div key={log.id} className="flex items-start gap-3 px-4 py-3 hover:bg-muted/20 transition-colors" data-testid={`audit-row-${log.id}`}>
                        <div className={`p-1.5 rounded-md mt-0.5 shrink-0 ${color}`}>
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm">{userName}</span>
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 capitalize">
                              {log.action}
                            </Badge>
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                              {log.entityType}
                            </Badge>
                            {log.entityId && (
                              <code className="text-[10px] text-muted-foreground bg-muted px-1 rounded font-mono">
                                {log.entityId.length > 20 ? log.entityId.slice(0, 20) + "…" : log.entityId}
                              </code>
                            )}
                          </div>

                          {metadata && Object.keys(metadata).length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {Object.entries(metadata).slice(0, 4).map(([key, val]) => (
                                <span key={key} className="text-[10px] text-muted-foreground">
                                  {key}: <span className="font-mono">{String(val).length > 30 ? String(val).slice(0, 30) + "…" : String(val)}</span>
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center gap-3 mt-1 text-[10px] text-muted-foreground">
                            {log.country && (
                              <span className="flex items-center gap-0.5">
                                <Globe className="h-2.5 w-2.5" />
                                {countryCodeToFlag(log.country)} {log.city || log.country}
                              </span>
                            )}
                            {log.deviceType && (
                              <span className="flex items-center gap-0.5">
                                {log.deviceType === "mobile" ? <Smartphone className="h-2.5 w-2.5" /> : <Monitor className="h-2.5 w-2.5" />}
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

                        <div className="text-xs text-muted-foreground shrink-0 text-right">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {log.createdAt ? formatTimeAgo(log.createdAt) : "—"}
                          </div>
                          {log.createdAt && (
                            <div className="text-[10px] mt-0.5">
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
                  <p className="text-xs text-muted-foreground">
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

        <TabsContent value="users" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="h-5 w-5" />
                Registered Users ({allUsers.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y" data-testid="user-list">
                {allUsers.map(u => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-muted/20 transition-colors cursor-pointer"
                    onClick={() => { setUserFilter(u.id); }}
                    data-testid={`user-row-${u.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <User className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">
                            {[u.firstName, u.lastName].filter(Boolean).join(" ") || "Unnamed"}
                          </span>
                          {u.isSuperAdmin && (
                            <Badge variant="default" className="text-[10px] px-1.5 py-0">
                              <Shield className="h-2.5 w-2.5 mr-0.5" />
                              SuperAdmin
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{u.email || "No email"}</p>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground text-right">
                      <p>Joined {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}</p>
                      <p className="font-mono text-[10px]">{u.id.slice(0, 12)}…</p>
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
