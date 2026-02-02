import { motion } from "motion/react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Film, Trash2, Tv, Settings, Zap, Edit } from "lucide-react";
import { useState } from "react";
import { useSiteSettings } from "@/context/SiteSettingsContext";
import { toast } from "sonner";

interface FeaturedContent {
    id: number;
    type: 'movie' | 'tv';
    title?: string;
    poster?: string;
}

interface ContentTabProps {
    featuredMovies: FeaturedContent[];
    movieId: string;
    setMovieId: (id: string) => void;
    isLoading: boolean;
    isRefreshing: boolean;
    onAddFeaturedMovie: (contentType: 'movie' | 'tv') => void;
    onRemoveFeaturedMovie: (id: number) => void;
    onRefresh: () => void;
    onClearFeaturedMovies: () => void;
    getIdToken: () => Promise<string | null>;
}

export function ContentTab({
    featuredMovies,
    movieId,
    setMovieId,
    isLoading,
    isRefreshing,
    onAddFeaturedMovie,
    onRemoveFeaturedMovie,
    onRefresh,
    onClearFeaturedMovies,
    getIdToken
}: ContentTabProps) {
    const [contentType, setContentType] = useState<'movie' | 'tv'>('movie');
    const [contentFilter, setContentFilter] = useState<'all' | 'movie' | 'tv'>('all');
    const { settings, refetch } = useSiteSettings();

    const handleModeSwitch = async (newMode: 'auto' | 'manual') => {
        try {
            const token = await getIdToken();
            if (!token) {
                toast.error("Not authenticated");
                return;
            }

            const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/settings`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ ...settings, featuredMode: newMode }),
            });

            if (!response.ok) throw new Error("Failed to update settings");

            toast.success(`Switched to ${newMode} mode`);
            if (newMode === 'manual') {
                onClearFeaturedMovies(); // Clear immediately for manual mode
            }
            await refetch(); // Refresh settings
            onRefresh(); // Refresh featured content
        } catch (error) {
            toast.error("Failed to switch mode");
        }
    };
    return (
        <motion.div
            key="content"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-10"
        >
            {/* Left: Featured Management */}
            <div className="lg:col-span-1 space-y-8">
                <Card className="bg-black/40 backdrop-blur-md border-white/5 shadow-2xl">
                    <CardHeader>
                        <div className="flex items-center gap-2 text-cyan-400 mb-1">
                            <Plus size={14} />
                            <span className="text-[10px] font-bold uppercase tracking-widest">Content Service</span>
                        </div>
                        <CardTitle className="text-xl font-bold flex items-center gap-3">
                            Feature Synchronizer
                        </CardTitle>
                        <CardDescription className="text-cyan-100/40">
                            Map TMDB identifiers to the Global Feature Nexus.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {settings?.featuredMode === 'manual' ? (
                            <>
                                <div className="space-y-3">
                                    <label className="text-[10px] font-black text-cyan-300 uppercase tracking-widest">Target Content ID</label>
                                    <Input
                                        type="number"
                                        placeholder="e.g. 550"
                                        value={movieId}
                                        onChange={(e) => setMovieId(e.target.value)}
                                        className="bg-white/5 border-white/10 focus:border-cyan-500/50 h-12 font-mono text-cyan-300 rounded-xl"
                                    />
                                </div>
                                <div className="space-y-3">
                                    <label className="text-[10px] font-black text-cyan-300 uppercase tracking-widest">Content Type</label>
                                    <div className="flex gap-2">
                                        <Button
                                            type="button"
                                            variant={contentType === 'movie' ? 'default' : 'outline'}
                                            size="sm"
                                            onClick={() => setContentType('movie')}
                                            className={`flex-1 ${contentType === 'movie' ? 'bg-cyan-600 hover:bg-cyan-500' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                                        >
                                            <Film size={14} className="mr-2" />
                                            Movie
                                        </Button>
                                        <Button
                                            type="button"
                                            variant={contentType === 'tv' ? 'default' : 'outline'}
                                            size="sm"
                                            onClick={() => setContentType('tv')}
                                            className={`flex-1 ${contentType === 'tv' ? 'bg-cyan-600 hover:bg-cyan-500' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                                        >
                                            <Tv size={14} className="mr-2" />
                                            Series
                                        </Button>
                                    </div>
                                </div>
                                <Button
                                    onClick={() => onAddFeaturedMovie(contentType)}
                                    disabled={isLoading}
                                    className="w-full h-12 bg-gradient-to-r from-cyan-600 to-violet-600 hover:from-cyan-500 hover:to-violet-500 text-white font-bold rounded-xl shadow-[0_0_20px_rgba(6,182,212,0.3)] transition-all duration-300"
                                >
                                    {isLoading ? "Synchronizing..." : "Initialize Feature"}
                                </Button>
                            </>
                        ) : (
                            <div className="text-center py-8">
                                <Zap size={32} className="mx-auto text-yellow-400 mb-4" />
                                <p className="text-cyan-100/60 text-sm">Auto mode is active. Featured content is automatically populated from popular TMDB content.</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Right: Featured List */}
            <div className="lg:col-span-2">
                <Card className="bg-black/40 backdrop-blur-md border-white/5 h-full shadow-2xl">
                    <CardHeader className="border-b border-white/5 pb-8">
                        <div className="flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="text-xl font-extrabold tracking-tight">Active Feature Carousel</CardTitle>
                                <CardDescription className="text-cyan-100/40">Current high-priority content streams</CardDescription>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleModeSwitch(settings?.featuredMode === 'auto' ? 'manual' : 'auto')}
                                        className="flex items-center gap-2 px-3 py-1 border-white/10 bg-white/5 hover:bg-white/10 text-cyan-300 rounded-xl"
                                    >
                                        {settings?.featuredMode === 'auto' ? (
                                            <>
                                                <Zap size={14} className="text-yellow-400" />
                                                <span className="text-xs font-medium">Auto Mode</span>
                                            </>
                                        ) : (
                                            <>
                                                <Edit size={14} className="text-cyan-400" />
                                                <span className="text-xs font-medium">Manual Mode</span>
                                            </>
                                        )}
                                    </Button>
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={onRefresh}
                                    disabled={isRefreshing}
                                    className="border-white/10 bg-white/5 hover:bg-white/10 text-cyan-300 rounded-xl px-4"
                                >
                                    {isRefreshing ? "Refreshing..." : "Refresh Stream"}
                                </Button>
                            </div>
                        </div>
                        <div className="mt-4 text-xs text-cyan-100/60">
                            {settings?.featuredMode === 'auto'
                                ? "Featured content is automatically populated from popular TMDB content. Switch to Manual Mode to curate specific content."
                                : "Featured content is manually curated. Add content below to populate the carousel, or switch to Auto Mode for automatic population."
                            }
                        </div>
                        <div className="mt-6 flex gap-2">
                            {[
                                { id: 'all' as const, label: 'All', count: featuredMovies.length },
                                { id: 'movie' as const, label: 'Movies', count: featuredMovies.filter(m => m.type === 'movie').length },
                                { id: 'tv' as const, label: 'Series', count: featuredMovies.filter(m => m.type === 'tv').length }
                            ].map((tab) => (
                                <Button
                                    key={tab.id}
                                    variant={contentFilter === tab.id ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setContentFilter(tab.id)}
                                    className={`flex items-center gap-2 px-3 py-1 ${contentFilter === tab.id ? 'bg-cyan-600 hover:bg-cyan-500' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                                >
                                    <span className="text-xs font-medium">{tab.label}</span>
                                    <span className="text-[10px] bg-white/10 px-1.5 py-0.5 rounded-full">{tab.count}</span>
                                </Button>
                            ))}
                        </div>
                    </CardHeader>
                    <CardContent className="pt-8">
                        {featuredMovies.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-24 text-white/10">
                                <Film size={64} strokeWidth={1} className="mb-4" />
                                <p className="text-sm font-bold uppercase tracking-widest">Zero Nexus Streams Detected</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                {featuredMovies
                                    .filter(content => contentFilter === 'all' || content.type === contentFilter)
                                    .map((content) => (
                                        <motion.div
                                            layout
                                            initial={{ opacity: 0, scale: 0.95 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            key={content.id}
                                            className="group relative flex flex-col items-center text-center p-3 sm:p-5 bg-white/5 border border-white/5 rounded-2xl hover:bg-cyan-500/[0.05] hover:border-cyan-500/30 transition-all duration-500"
                                        >
                                            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-cyan-500/20 to-violet-500/20 rounded-xl flex items-center justify-center overflow-hidden border border-white/5 mb-3">
                                                {content.poster ? (
                                                    <img
                                                        src={content.poster}
                                                        alt={content.title || 'Content'}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    content.type === 'movie' ? <Film size={24} className="text-cyan-300" /> : <Tv size={24} className="text-cyan-300" />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0 w-full">
                                                <p
                                                    className="font-black text-white group-hover:text-cyan-300 transition-colors text-sm leading-tight"
                                                    title={content.title || `Content ${content.id}`}
                                                >
                                                    {content.title || `Content ${content.id}`}
                                                </p>
                                                <div className="flex items-center justify-center gap-2 mt-2">
                                                    <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                                                    <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest">
                                                        {content.type === 'movie' ? 'Movie' : 'Series'}
                                                    </p>
                                                </div>
                                            </div>
                                            {settings?.featuredMode === 'manual' && (
                                                <Button
                                                    variant="destructive"
                                                    size="icon"
                                                    onClick={() => onRemoveFeaturedMovie(content.id)}
                                                    disabled={isLoading}
                                                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-all duration-300 bg-red-500/20 text-red-500 hover:bg-red-500 hover:text-white rounded-xl w-8 h-8"
                                                >
                                                    <Trash2 size={14} />
                                                </Button>
                                            )}
                                        </motion.div>
                                    ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </motion.div>
    );
}
