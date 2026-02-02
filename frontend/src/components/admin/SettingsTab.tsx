import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Settings, Globe, Mail, FileText, Save, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useSiteSettings } from "@/context/SiteSettingsContext";
import { IconComponent } from "@/components/IconComponent";

interface SiteSettings {
    siteTitle: string;
    logoIcon: string;
    footerContent: string;
    sampleVideoUrl: string;
    featuredMode: 'auto' | 'manual';
    featuredContentType: 'movies' | 'series';
    updatedAt: string;
    updatedBy: string;
}


export function SettingsTab() {
    const { getIdToken } = useAuth();
    const { refetch } = useSiteSettings();
    const [settings, setSettings] = useState<SiteSettings | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            const token = await getIdToken();
            const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/settings`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) throw new Error("Failed to fetch settings");
            const data = await response.json();
            setSettings(data);
        } catch (error) {
            console.error("Error fetching settings:", error);
            toast.error("Failed to load settings");
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        if (!settings) return;

        setSaving(true);
        try {
            const token = await getIdToken();
            const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/settings`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(settings),
            });

            if (!response.ok) throw new Error("Failed to save settings");

            toast.success("Settings saved successfully");
            fetchSettings(); // Refresh to get updated timestamp
            refetch(); // Update global context
        } catch (error) {
            console.error("Error saving settings:", error);
            toast.error("Failed to save settings");
        } finally {
            setSaving(false);
        }
    };

    const updateSetting = (field: string, value: any) => {
        if (!settings) return;
        setSettings({ ...settings, [field]: value });
    };


    if (loading) {
        return (
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center justify-center py-24"
            >
                <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
            </motion.div>
        );
    }

    if (!settings) return null;

    return (
        <motion.div
            key="settings"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
        >
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-white">Site Settings</h2>
                    <p className="text-cyan-100/60">Manage global site configuration and branding</p>
                </div>
                <Button
                    onClick={handleSave}
                    disabled={saving}
                    className="bg-gradient-to-r from-cyan-600 to-violet-600 hover:from-cyan-500 hover:to-violet-500 text-white"
                >
                    {saving ? (
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                        <Save className="w-4 h-4 mr-2" />
                    )}
                    {saving ? "Saving..." : "Save Changes"}
                </Button>
            </div>

            {/* Last Updated */}
            {settings.updatedAt && (
                <Badge variant="outline" className="text-xs text-cyan-400 border-cyan-400/30">
                    Last updated: {new Date(settings.updatedAt).toLocaleString()}
                </Badge>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* General Settings */}
                <Card className="bg-black/40 backdrop-blur-md border-white/5">
                    <CardHeader>
                        <div className="flex items-center gap-2 text-cyan-400 mb-1">
                            <Globe size={16} />
                            <span className="text-xs font-bold uppercase tracking-widest">General</span>
                        </div>
                        <CardTitle className="text-lg">Site Information</CardTitle>
                        <CardDescription className="text-cyan-100/40">Basic site configuration</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="space-y-2">
                            <label htmlFor="siteTitle" className="text-[10px] font-black text-cyan-300 uppercase tracking-widest">Site Title</label>
                            <Input
                                id="siteTitle"
                                value={settings.siteTitle}
                                onChange={(e) => updateSetting('siteTitle', e.target.value)}
                                className="bg-white/5 border-white/10 focus:border-cyan-500/50"
                                placeholder="CineStream"
                            />
                        </div>

                        <div className="space-y-2">
                            <label htmlFor="logoIcon" className="text-[10px] font-black text-cyan-300 uppercase tracking-widest">Logo Icon</label>
                            <div className="flex items-center gap-3">
                                <Input
                                    id="logoIcon"
                                    value={settings.logoIcon}
                                    onChange={(e) => updateSetting('logoIcon', e.target.value)}
                                    className="bg-white/5 border-white/10 focus:border-cyan-500/50 flex-1"
                                    placeholder="film"
                                />
                                <div className="flex items-center gap-2 p-2 rounded-lg bg-white/5 border border-white/10">
                                    <span className="text-xs text-cyan-300 uppercase tracking-widest font-black">Preview:</span>
                                    <div className="flex items-center gap-2">
                                        <IconComponent iconName={settings.logoIcon} className="w-5 h-5 text-cyan-400" />
                                        <span className="text-xs text-cyan-100/80">{settings.logoIcon || 'film'}</span>
                                    </div>
                                </div>
                            </div>
                            <p className="text-xs text-cyan-100/40">
                                Available icons: film, tv, play, video, camera-off, monitor-play, sparkles, camera, heart, music, image, aperture, crop, layers, palette, brush, pen-tool, wand-2, sparkle, zap, bolt, flame, sun, moon, cloud, cloud-rain, rainbow, circle-play
                            </p>
                        </div>

                        <div className="space-y-2">
                            <label htmlFor="sampleVideoUrl" className="text-[10px] font-black text-cyan-300 uppercase tracking-widest">Sample Video URL</label>
                            <Input
                                id="sampleVideoUrl"
                                value={settings.sampleVideoUrl}
                                onChange={(e) => updateSetting('sampleVideoUrl', e.target.value)}
                                className="bg-white/5 border-white/10 focus:border-cyan-500/50"
                                placeholder="https://example.com/sample.mp4"
                            />
                        </div>

                    </CardContent>
                </Card>


                {/* Footer Settings */}
                <Card className="bg-black/40 backdrop-blur-md border-white/5">
                    <CardHeader>
                        <div className="flex items-center gap-2 text-amber-400 mb-1">
                            <FileText size={16} />
                            <span className="text-xs font-bold uppercase tracking-widest">Footer</span>
                        </div>
                        <CardTitle className="text-lg">Footer Content</CardTitle>
                        <CardDescription className="text-amber-100/40">
                            Site footer text. Use {"{title}"} for site title and {"{year}"} for current year.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Textarea
                            value={settings.footerContent}
                            onChange={(e) => updateSetting('footerContent', e.target.value)}
                            className="bg-white/5 border-white/10 focus:border-cyan-500/50 min-h-[100px]"
                            placeholder="© {year} {title}. All rights reserved."
                        />
                    </CardContent>
                </Card>


            </div>
        </motion.div>
    );
}
