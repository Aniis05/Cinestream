"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useSiteSettings } from "@/context/SiteSettingsContext";
import { getAvatarUrl } from "@/lib/utils";
import { OverviewCache } from "@/lib/cacheUtils";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react"; // check import path, previously user had "motion/react"
import { StarfieldBackground } from "@/components/StarfieldBackground";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LogOut, ChevronDown, LayoutDashboard, Users, Film, Settings, Bell } from "lucide-react";

// Admin Components
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { OverviewTab } from "@/components/admin/OverviewTab";
import { UsersTab } from "@/components/admin/UsersTab";
import { ContentTab } from "@/components/admin/ContentTab";
import { SettingsTab } from "@/components/admin/SettingsTab";

interface FeaturedContentResponse {
  contentIds: { id: number; type: 'movie' | 'tv' }[];
}

export default function AdminDashboard() {
  const { user, userRole, profileData, loading, logout, getIdToken, notifications, markNotificationsRead } = useAuth();
  const { settings } = useSiteSettings();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"overview" | "users" | "content" | "settings">("overview");
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  // Content Tab State
  const [featuredMovies, setFeaturedMovies] = useState<{ id: number; type: 'movie' | 'tv'; title?: string; poster?: string }[]>([]);
  const [contentId, setContentId] = useState("");
  const [contentType, setContentType] = useState<'movie' | 'tv'>('movie');
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Overview Tab State
  const [overviewData, setOverviewData] = useState<any>(null);
  const [cachedOverviewData, setCachedOverviewData] = useState<any>(null);
  const [isOverviewLoading, setIsOverviewLoading] = useState(true);
  const [loadingSections, setLoadingSections] = useState<Set<string>>(new Set());
  const [usersList, setUsersList] = useState<any[]>([]);

  // System State
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const getSystemStatus = () => {
    if (!overviewData?.health) return { status: 'Unknown', color: 'text-gray-400', dot: 'bg-gray-500' };
    const statuses = Object.values(overviewData.health).map((s: any) => s.status);
    const allOk = statuses.every(s => s === 'OK');
    const anyDown = statuses.some(s => s !== 'OK');

    if (allOk) return { status: 'Operational', color: 'text-emerald-400', dot: 'bg-emerald-500' };
    if (anyDown && !statuses.every(s => s !== 'OK')) return { status: 'Degraded', color: 'text-amber-400', dot: 'bg-amber-500' };
    return { status: 'System Failure', color: 'text-red-400', dot: 'bg-red-500' };
  };

  const systemStatus = getSystemStatus();

  // Fetch Functions
  const fetchOverview = async (forceRefresh = false) => {

    setIsRefreshing(true);

    try {
      // Check for cached data first (unless force refresh)
      if (!forceRefresh) {
        const { data: cachedData, isExpired } = OverviewCache.get();
        if (cachedData) {
          setCachedOverviewData(cachedData);
          setOverviewData(cachedData);
          setIsOverviewLoading(false);

          // If cache is not expired, we're done
          if (!isExpired) {
            setIsRefreshing(false);
            return;
          }
        }
      }

      // Fetch sections in parallel
      const sections = ['auth', 'interactions', 'content', 'user', 'notifications', 'health'];
      const token = await getIdToken();

      // Start with cached data or empty object
      const { data: existingData } = OverviewCache.get();
      const currentData = existingData || { stats: {}, health: {} };
      setOverviewData(currentData);

      // Set all sections as loading
      setLoadingSections(new Set(sections));

      // Create fetch promises
      const promises = sections.map(section => {
        const url = `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/overview?section=${section}`;

        return fetch(url, {
          headers: {
            Authorization: `Bearer ${token}`,
            ...(forceRefresh && { 'Cache-Control': 'no-cache' })
          },
        })
          .then(response => {
            if (!response.ok) throw new Error(`Failed to fetch ${section}`);
            return response.json();
          })
          .then(data => ({ section, data }))
          .catch(error => ({ section, error }));
      });

      // Wait for all fetches to complete
      const results = await Promise.all(promises);

      // Process results
      for (const result of results) {
        if ('error' in result) {
          console.error(`Error fetching ${result.section}:`, result.error);
          // Continue with other sections even if one fails
        } else {
          const { section, data } = result;

          // Update current data with new section
          if (section === 'health') {
            currentData.health = data.health;
          } else {
            currentData.stats[section] = data.stats[section];
          }

          // Cache the section immediately
          OverviewCache.setSection(section, section === 'health' ? data.health : data.stats[section]);
        }
      }

      // Update state
      setOverviewData({ ...currentData });
      setCachedOverviewData(null); // Clear cached indicator since we now have fresh data
      setLoadingSections(new Set());

      // Cache the complete data
      OverviewCache.set(currentData);
      setIsOverviewLoading(false);

    } catch (error) {
      console.error("Error fetching overview:", error);
      toast.error("Failed to sync matrix data");

      // If we don't have any data at all, show error state
      if (!overviewData && !cachedOverviewData) {
        setIsOverviewLoading(false);
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const token = await getIdToken();
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/auth/admin/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Failed to fetch users");
      const data = await response.json();
      setUsersList(data);
    } catch (error) {
      console.error("Error fetching users:", error);
    }
  };

  const fetchFeaturedMovies = async () => {
    setIsRefreshing(true);
    try {
      // Fetch from both endpoints to get consistent data
      const [moviesResponse, seriesResponse] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/featured/movies`),
        fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/featured/series`)
      ]);

      if (!moviesResponse.ok || !seriesResponse.ok) throw new Error("Failed to fetch featured content");

      const moviesData = await moviesResponse.json();
      const seriesData = await seriesResponse.json();

      // Transform to expected format
      const fullContentData = [
        ...moviesData.map((movie: any) => ({
          id: movie.id,
          type: 'movie' as const,
          title: movie.title,
          poster: movie.poster
        })),
        ...seriesData.map((series: any) => ({
          id: series.id,
          type: 'tv' as const,
          title: series.title,
          poster: series.poster
        }))
      ];

      setFeaturedMovies(fullContentData);
    } catch (error) {
      console.error("Error fetching featured content:", error);
      toast.error("Failed to load featured content");
    } finally {
      setIsRefreshing(false);
    }
  };

  // Auth & Init Effect
  useEffect(() => {
    if (!loading && !user) {
      router.push("/");
      return;
    }

    if (user && userRole && userRole !== 'admin') {
      router.push("/");
      return;
    }

    if (userRole === 'admin') {
      fetchFeaturedMovies();
      fetchOverview();
      fetchUsers();
    }
  }, [user, userRole, loading, router]);

  // Refetch featured movies when settings change
  useEffect(() => {
    if (userRole === 'admin' && settings) {
      fetchFeaturedMovies();
    }
  }, [settings?.featuredMode]);


  // Handlers
  const handleAddFeaturedMovie = async (selectedContentType: 'movie' | 'tv') => {
    if (!contentId.trim()) {
      toast.error("Please enter a content ID");
      return;
    }

    const id = parseInt(contentId.trim(), 10);
    if (isNaN(id) || id <= 0) {
      toast.error("Invalid content ID");
      return;
    }

    setIsLoading(true);
    try {
      const token = await getIdToken();
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/featured`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ contentId: id, mediaType: selectedContentType }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to add featured content");
      }

      toast.success("Content featured successfully");
      setContentId("");
      fetchFeaturedMovies();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to add content");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveFeaturedMovie = async (id: number) => {
    setIsLoading(true);
    try {
      const token = await getIdToken();
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/featured/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) throw new Error("Failed to remove movie");

      toast.success("Movie removed from featured");
      fetchFeaturedMovies();
    } catch (error) {
      toast.error("Failed to remove movie");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearFeaturedMovies = () => {
    setFeaturedMovies([]);
  };

  const handlePromoteUser = async (userId: string) => {
    try {
      const token = await getIdToken();
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/auth/admin/users/${userId}/promote`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to promote user");
      }

      toast.success("User promoted to admin");
      fetchUsers();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to promote user");
    }
  };

  const handleDemoteUser = async (userId: string) => {
    try {
      const token = await getIdToken();
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/auth/admin/users/${userId}/demote`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to demote user");
      }

      toast.success("Admin demoted to user");
      fetchUsers();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to demote user");
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm("Are you sure you want to delete this user? This action cannot be undone.")) return;

    try {
      const token = await getIdToken();
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/auth/admin/users/${userId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to delete user");
      }

      toast.success("User deleted");
      fetchUsers();
      fetchOverview(true); // Refresh overview stats after user deletion
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete user");
    }
  };

  const handleBanUser = async (userId: string) => {
    try {
      const token = await getIdToken();
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/auth/admin/users/${userId}/ban`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to ban user");
      }

      toast.success("User banned");
      fetchUsers();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to ban user");
    }
  };

  const handleUnbanUser = async (userId: string) => {
    try {
      const token = await getIdToken();
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/auth/admin/users/${userId}/unban`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to unban user");
      }

      toast.success("User unbanned");
      fetchUsers();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to unban user");
    }
  };

  if (loading || (!user && !profileData)) {
    return (
      <div className="min-h-screen bg-[#050510] flex items-center justify-center">
        <StarfieldBackground />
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
          className="relative"
        >
          <div className="w-16 h-16 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full" />
          <div className="absolute inset-0 blur-lg bg-cyan-500/20 rounded-full" />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050510] text-white flex overflow-hidden">
      <StarfieldBackground />


      {/* Main Content */}
      <main className="flex-1 overflow-auto p-4 md:p-8 lg:p-12 z-10 custom-scrollbar">
        <div className="max-w-6xl mx-auto space-y-10">
          {/* Header */}
          <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <h1 className="text-4xl font-black tracking-tight text-white capitalize">
                {activeTab === 'settings' ? 'Settings' : activeTab === 'overview' ? 'Overview' : activeTab} <span className="bg-gradient-to-r from-cyan-500 to-violet-500 bg-clip-text text-transparent">{settings?.siteTitle || 'CineStream'}</span>
              </h1>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-4"
            >
              <Button onClick={() => router.push("/")} variant="ghost" size="sm">Home</Button>
              <div className="flex flex-col items-end">
                <span className="text-[10px] text-cyan-300/50 font-bold uppercase tracking-wider">System Status</span>
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-medium ${systemStatus.color}`}>{systemStatus.status}</span>
                  <div className={`w-2 h-2 rounded-full ${systemStatus.dot} animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]`} />
                </div>
              </div>
              <Separator orientation="vertical" className="h-10 bg-white/10" />
              <Badge className="bg-cyan-500/10 border-cyan-500/30 text-cyan-300 px-4 py-2 rounded-xl backdrop-blur-md font-mono">
                {time.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} <span className="mx-2 text-cyan-500/50">|</span> {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </Badge>
              <Separator orientation="vertical" className="h-10 bg-white/10" />

              {/* Notifications Bell */}
              <div className="relative">
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                  className="p-2 rounded-full bg-gradient-to-br from-yellow-500/20 to-orange-500/20 border border-yellow-500/30 hover:border-yellow-400/60 transition-all relative"
                  style={{ boxShadow: '0 0 20px rgba(245, 158, 11, 0.3)' }}
                >
                  <Bell className="w-5 h-5 text-yellow-300" />
                  {notifications.length > 0 && (
                    <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-500 border-2 border-black flex items-center justify-center">
                      <span className="text-xs text-white font-bold">{notifications.length > 9 ? '9+' : notifications.length}</span>
                    </div>
                  )}
                </motion.button>

                {/* Notifications Dropdown */}
                <AnimatePresence>
                  {isNotificationOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className="absolute right-0 top-12 w-80 backdrop-blur-xl bg-black/90 border border-cyan-500/30 rounded-2xl overflow-hidden z-50"
                      style={{ boxShadow: '0 0 40px rgba(6, 182, 212, 0.3)' }}
                    >
                      <div className="p-4 border-b border-cyan-500/20">
                        <h3 className="text-cyan-100 font-semibold">Notifications</h3>
                      </div>

                      <div className="max-h-96 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <div className="p-4 text-center text-cyan-100/60">
                            No notifications yet
                          </div>
                        ) : (
                          <div className="p-2 space-y-2">
                            {notifications.map((notification) => (
                              <div key={notification.id} className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/20">
                                <p className="text-cyan-100 text-sm">{notification.message}</p>
                                <p className="text-cyan-100/60 text-xs mt-1">{new Date(notification.timestamp).toLocaleString()}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {notifications.length > 0 && (
                        <div className="p-4 border-t border-cyan-500/20">
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              markNotificationsRead();
                              setIsNotificationOpen(false);
                            }}
                            className="w-full px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-violet-500 text-white text-sm font-medium"
                          >
                            Mark All as Read
                          </motion.button>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Separator orientation="vertical" className="h-10 bg-white/10" />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="p-1 hover:bg-cyan-500/10 transition-all duration-300">
                    <img
                      src={getAvatarUrl(profileData?.avatar || 0)}
                      alt="Admin Avatar"
                      className="w-12 h-12 rounded-full border border-violet-500/30"
                    />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-black/90 border-cyan-500/20 backdrop-blur-md w-48">
                  <div className="px-3 py-2 border-b border-cyan-500/20">
                    <p className="text-sm font-bold text-cyan-100">{profileData?.username || "Admin"}</p>
                    <p className="text-xs text-cyan-100/60">{profileData?.email}</p>
                  </div>
                  <DropdownMenuItem
                    onClick={logout}
                    className="text-red-400 hover:text-red-300 hover:bg-red-500/10 focus:bg-red-500/10 focus:text-red-300"
                  >
                    <LogOut className="mr-2" size={16} />
                    Logout
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </motion.div>
          </header>

          <nav className="flex gap-2 mb-6">
            <Button
              variant={activeTab === "overview" ? "default" : "ghost"}
              onClick={() => setActiveTab("overview")}
              className="flex items-center gap-2"
            >
              <LayoutDashboard size={18} /> Overview
            </Button>
            <Button
              variant={activeTab === "users" ? "default" : "ghost"}
              onClick={() => setActiveTab("users")}
              className="flex items-center gap-2"
            >
              <Users size={18} /> User Management
            </Button>
            <Button
              variant={activeTab === "content" ? "default" : "ghost"}
              onClick={() => setActiveTab("content")}
              className="flex items-center gap-2"
            >
              <Film size={18} /> Content Control
            </Button>
            <Button
              variant={activeTab === "settings" ? "default" : "ghost"}
              onClick={() => setActiveTab("settings")}
              className="flex items-center gap-2"
            >
              <Settings size={18} /> Site Settings
            </Button>
          </nav>

          <AnimatePresence mode="wait">
            {activeTab === "overview" && (
              <OverviewTab
                overviewData={overviewData}
                isLoading={isOverviewLoading}
                isCached={!!cachedOverviewData}
                isRefreshing={isRefreshing}
                loadingSections={loadingSections}
                onRefresh={() => fetchOverview(true)}
              />
            )}

            {activeTab === "users" && (
              <UsersTab
                usersList={usersList}
                onPromote={handlePromoteUser}
                onDemote={handleDemoteUser}
                onDelete={handleDeleteUser}
                onBan={handleBanUser}
                onUnban={handleUnbanUser}
              />
            )}

            {activeTab === "content" && (
              <ContentTab
                featuredMovies={featuredMovies}
                movieId={contentId}
                setMovieId={setContentId}
                isLoading={isLoading}
                isRefreshing={isRefreshing}
                onAddFeaturedMovie={handleAddFeaturedMovie}
                onRemoveFeaturedMovie={handleRemoveFeaturedMovie}
                onRefresh={fetchFeaturedMovies}
                onClearFeaturedMovies={handleClearFeaturedMovies}
                getIdToken={getIdToken}
              />
            )}

            {activeTab === "settings" && (
              <SettingsTab />
            )}
          </AnimatePresence>
        </div>
      </main>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(6, 182, 212, 0.2);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(6, 182, 212, 0.4);
        }
      `}</style>
    </div>
  );
}
