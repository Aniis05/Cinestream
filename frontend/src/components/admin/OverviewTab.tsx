import { useState } from "react";
import { motion } from "motion/react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users, Film, Zap, TrendingUp, ShieldAlert, Clock, RefreshCw } from "lucide-react";
import { HealthItem } from "./HealthItem";
import { ActivityItem } from "./ActivityItem";
import { formatWatchTime } from "@/lib/utils";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface OverviewTabProps {
    overviewData: any;
    isLoading?: boolean;
    isCached?: boolean;
    isRefreshing?: boolean;
    loadingSections?: Set<string>;
    onRefresh?: () => void;
}

export function OverviewTab({ overviewData, isLoading = false, isCached = false, isRefreshing = false, loadingSections = new Set(), onRefresh }: OverviewTabProps) {
    const [activeTab, setActiveTab] = useState('commented');

    const contentStats = overviewData?.stats?.content;
    const totalContent = contentStats?.totalItems || 0;

    // Safe extraction of type breakdown
    const getCount = (type: string) =>
        contentStats?.typeBreakdown?.find((x: any) => x._id === type)?.count || 0;

    const moviesCount = getCount('movie');
    const tvCount = getCount('tv');

    const totalWatchTimeSeconds = overviewData?.stats?.user?.historyStats?.totalWatchTimeSeconds || 0;

    // TMDB metrics
    const tmdbMetrics = overviewData?.stats?.content?.tmdbMetrics;
    const totalRequests = tmdbMetrics?.totalRequests || 0;
    const remaining = tmdbMetrics?.remainingRequests || 0;
    const limit = tmdbMetrics?.rateLimit || 1;
    const percentage = (remaining / limit) * 100;

    let tmdbColor, tmdbBg, tmdbBorder;
    if (percentage > 50) {
        tmdbColor = "text-emerald-400";
        tmdbBg = "bg-emerald-400/10";
        tmdbBorder = "border-emerald-400/20";
    } else if (percentage > 20) {
        tmdbColor = "text-yellow-400";
        tmdbBg = "bg-yellow-400/10";
        tmdbBorder = "border-yellow-400/20";
    } else {
        tmdbColor = "text-red-400";
        tmdbBg = "bg-red-400/10";
        tmdbBorder = "border-red-400/20";
    }

    const isLoadingAuth = loadingSections.has('auth');
    const isLoadingContent = loadingSections.has('content');
    const isLoadingInteractions = loadingSections.has('interactions');
    const isLoadingUser = loadingSections.has('user');
    const isLoadingNotifications = loadingSections.has('notifications');

    const stats = [
        {
            label: "Total Users",
            value: isLoadingAuth ? "..." : (overviewData?.stats?.auth?.totalUsers?.toLocaleString() || "---"),
            icon: Users,
            color: "text-cyan-400",
            bg: "bg-cyan-400/10",
            border: "border-cyan-400/20",
            isLoading: isLoadingAuth
        },
        {
            label: "Content Items",
            value: isLoadingContent ? "..." : (totalContent > 0 ? totalContent.toLocaleString() : "---"),
            subValue: isLoadingContent ? null : (totalContent > 0 ? `${moviesCount} Movies • ${tvCount} TV Shows` : null),
            icon: Film,
            color: "text-violet-400",
            bg: "bg-violet-400/10",
            border: "border-violet-400/20",
            isLoading: isLoadingContent
        },
        {
            label: "Total Interactions",
            value: isLoadingInteractions ? "..." : ((overviewData?.stats?.interactions?.totalComments || 0) + (overviewData?.stats?.interactions?.totalRatings || 0)).toLocaleString(),
            icon: Zap,
            color: "text-amber-400",
            bg: "bg-amber-400/10",
            border: "border-amber-400/20",
            isLoading: isLoadingInteractions
        },
        {
            label: "Total Watch Time",
            value: isLoadingUser ? "..." : (totalWatchTimeSeconds > 0 ? formatWatchTime(totalWatchTimeSeconds) : "---"),
            icon: Clock,
            color: "text-orange-400",
            bg: "bg-orange-400/10",
            border: "border-orange-400/20",
            isLoading: isLoadingUser
        },
        {
            label: "Active Links",
            value: isLoadingNotifications ? "..." : (overviewData?.stats?.notifications?.totalActiveConnections?.toString() || "0"),
            icon: TrendingUp,
            color: "text-emerald-400",
            bg: "bg-emerald-400/10",
            border: "border-emerald-400/20",
            isLoading: isLoadingNotifications
        },
        {
            label: "TMDB API Usage",
            value: isLoadingContent ? "..." : (totalRequests > 0 ? totalRequests.toLocaleString() : "---"),
            subValue: isLoadingContent ? null : (totalRequests > 0 ? `${remaining} remaining` : null),
            icon: Film,
            color: tmdbColor,
            bg: tmdbBg,
            border: tmdbBorder,
            isLoading: isLoadingContent
        },
    ];

    // Show loading state if no data and loading
    if (isLoading && !overviewData) {
        return (
            <motion.div
                key="overview-loading"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-10"
            >
                <div className="flex flex-col items-center justify-center py-20">
                    <motion.div
                        animate={{
                            scale: [1, 1.2, 1],
                            rotate: [0, 180, 360],
                        }}
                        transition={{
                            duration: 2,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                        className="relative mb-4"
                    >
                        <div className="w-16 h-16 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full" />
                        <div className="absolute inset-0 blur-lg bg-cyan-500/20 rounded-full" />
                    </motion.div>
                    <p className="text-cyan-100/60 text-sm font-medium">Getting stats...</p>
                </div>
            </motion.div>
        );
    }

    return (
        <motion.div
            key="overview"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-10"
        >
            {/* Data Status Indicator */}
            {(isCached || isRefreshing) && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-between py-2"
                >
                    <div className={`border rounded-lg px-4 py-2 flex items-center gap-2 ${isRefreshing
                        ? "bg-cyan-500/10 border-cyan-500/20"
                        : "bg-amber-500/10 border-amber-500/20"
                        }`}>
                        <div className={`w-2 h-2 rounded-full animate-pulse ${isRefreshing ? "bg-cyan-500" : "bg-amber-500"
                            }`} />
                        <span className={`text-sm font-medium ${isRefreshing ? "text-cyan-400" : "text-amber-400"
                            }`}>
                            {isRefreshing ? "Refreshing data..." : "Showing cached data"}
                        </span>
                    </div>
                    {onRefresh && (
                        <Button
                            onClick={onRefresh}
                            variant="outline"
                            size="sm"
                            disabled={isRefreshing}
                            className="bg-black/40 border-cyan-500/20 hover:bg-cyan-500/10"
                        >
                            <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                            Refresh
                        </Button>
                    )}
                </motion.div>
            )}
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-6">
                {stats.map((stat, i) => (
                    <motion.div
                        key={i}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.1 }}
                    >
                        <Card className="bg-black/40 backdrop-blur-md border-white/5 hover:border-cyan-500/30 transition-all duration-500 group relative overflow-hidden h-full">
                            <div className={`absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-br ${stat.bg.replace('/10', '/5')}`} />
                            <CardContent className="p-6 flex items-center justify-between relative z-10 h-full">
                                <div className="flex flex-col justify-between h-full">
                                    <div>
                                        <p className="text-cyan-100/40 text-[10px] font-bold uppercase tracking-widest">{stat.label}</p>
                                        <h3 className={`text-3xl font-black mt-1 group-hover:scale-110 transition-transform origin-left duration-500 ${stat.isLoading ? 'animate-pulse' : ''}`}>
                                            {stat.isLoading ? (
                                                <div className="flex items-center space-x-1">
                                                    <div className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                                                    <div className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                                                    <div className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                                                </div>
                                            ) : (
                                                stat.value
                                            )}
                                        </h3>
                                        {stat.subValue && !stat.isLoading && (
                                            <p className="text-[10px] text-cyan-100/60 font-medium mt-1 tracking-wide">{stat.subValue}</p>
                                        )}
                                    </div>
                                </div>
                                <div className={`p-4 rounded-2xl ${stat.bg} ${stat.color} ${stat.border} border group-hover:scale-110 transition-transform duration-500 shadow-lg ${stat.isLoading ? 'animate-pulse' : ''}`}>
                                    <stat.icon size={28} />
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>
                ))}
            </div>

            {/* Quick Actions & Recent Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <Card className="bg-black/40 backdrop-blur-md border-white/5 shadow-2xl">
                    <CardHeader className="border-b border-white/5 pb-6">
                        <CardTitle className="text-xl font-bold">System Health Check</CardTitle>
                        <CardDescription className="text-cyan-100/40">View services health check</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-8 space-y-4">
                        <HealthItem label="Auth Service" status={overviewData?.health?.auth?.status === 'OK' ? 'up' : 'error'} />
                        <HealthItem label="Content Service" status={overviewData?.health?.content?.status === 'OK' ? 'up' : 'error'} />
                        <HealthItem label="User Service" status={overviewData?.health?.user?.status === 'OK' ? 'up' : 'error'} />
                        <HealthItem label="Interaction Service" status={overviewData?.health?.interactions?.status === 'OK' ? 'up' : 'error'} />
                        <HealthItem label="Notification Service" status={overviewData?.health?.notifications?.status === 'OK' ? 'up' : 'error'} />
                    </CardContent>
                </Card>

                <Card className="bg-black/40 backdrop-blur-md border-white/5 shadow-2xl">
                    <CardHeader className="border-b border-white/5 pb-6">
                        <CardTitle className="text-xl font-bold">Recent Activities</CardTitle>
                        <CardDescription className="text-violet-100/40">View recent activities (comments and ratings)</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-8 space-y-4">
                        {overviewData?.stats?.interactions?.recentActivity?.comments?.slice(0, 3).map((c: any, i: number) => (
                            <ActivityItem key={`c-${i}`} user={c.userName} action={`Commented on ${c.contentType} #${c.contentId}`} time={new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ago'} icon={TrendingUp} />
                        ))}
                        {overviewData?.stats?.interactions?.recentActivity?.ratings?.slice(0, 1).map((r: any, i: number) => (
                            <ActivityItem key={`r-${i}`} user="Anonymous" action={`Rated ${r.contentType} #${r.contentId}: ${r.score}/10`} time={new Date(r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ago'} icon={Zap} />
                        ))}
                        {!overviewData?.stats?.interactions?.recentActivity?.comments?.length && (
                            <p className="text-center text-cyan-100/20 py-10 text-xs font-bold uppercase tracking-widest">No recent protocols detected</p>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* KPI & Trends Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="bg-black/40 backdrop-blur-md border-white/5 shadow-2xl overflow-hidden group">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg">Recent Imports <span className="text-3xl font-black ml-2">{overviewData?.stats?.content?.growthTrend?.reduce((acc: number, curr: any) => acc + curr.count, 0) || 0}</span></CardTitle>
                    </CardHeader>
                    <CardContent className="pb-6">
                        <div className="flex justify-center">
                            <ResponsiveContainer width="100%" height={200}>
                                <AreaChart data={overviewData?.stats?.content?.growthTrend?.slice(-10)}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                                    <XAxis dataKey="_id" stroke="#9CA3AF" fontSize={10} tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} />
                                    <YAxis stroke="#9CA3AF" fontSize={10} />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
                                        labelFormatter={(value) => `Date: ${new Date(value).toLocaleDateString()}`}
                                        formatter={(value) => [value, 'Imports']}
                                    />
                                    <Area type="monotone" dataKey="count" stroke="#06B6D4" fill="#06B6D4" fillOpacity={0.3} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-black/40 backdrop-blur-md border-white/5 shadow-2xl overflow-hidden">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg">Popular Content</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-2">
                        <div className="flex gap-1 mb-4">
                            <Button
                                variant={activeTab === 'commented' ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setActiveTab('commented')}
                                className="text-xs px-3 py-1 h-6"
                            >
                                Most Commented
                            </Button>
                            <Button
                                variant={activeTab === 'rated' ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setActiveTab('rated')}
                                className="text-xs px-3 py-1 h-6"
                            >
                                Most Rated
                            </Button>
                        </div>
                        <div className="space-y-3">
                            {activeTab === 'commented' && overviewData?.stats?.interactions?.popularCommented?.slice(0, 6).map((item: any, i: number) => (
                                <div key={i} className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-2">
                                        <Badge variant="outline" className="text-[8px] h-4 px-1">{item._id.contentType.toUpperCase()}</Badge>
                                        <span className="font-bold">ID: {item._id.contentId}</span>
                                    </div>
                                    <span className="text-cyan-400 font-black">{item.count} <span className="text-[8px] opacity-40">COMMENTS</span></span>
                                </div>
                            ))}
                            {activeTab === 'rated' && overviewData?.stats?.interactions?.popularRated?.slice(0, 6).map((item: any, i: number) => (
                                <div key={i} className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-2">
                                        <Badge variant="outline" className="text-[8px] h-4 px-1">{item._id.contentType.toUpperCase()}</Badge>
                                        <span className="font-bold">ID: {item._id.contentId}</span>
                                    </div>
                                    <span className="text-amber-400 font-black">{item.count} <span className="text-[8px] opacity-40">RATES</span></span>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-black/40 backdrop-blur-md border-white/5 shadow-2xl overflow-hidden">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg">Most Saved to Watchlist</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-2">
                        <div className="space-y-3">
                            {overviewData?.stats?.user?.watchlistStats?.slice(0, 6).map((item: any, i: number) => (
                                <div key={i} className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-2">
                                        <Badge variant="outline" className="text-[8px] h-4 px-1">{item._id.contentType.toUpperCase()}</Badge>
                                        <span className="font-bold">ID: {item._id.contentId}</span>
                                    </div>
                                    <span className="text-amber-400 font-black">{item.count} <span className="text-[8px] opacity-40">SAVE</span></span>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </motion.div>
    );
}
