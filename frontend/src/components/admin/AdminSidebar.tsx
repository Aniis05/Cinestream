import { LayoutDashboard, Users, Film, ShieldAlert, Settings, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidebarButton } from "./SidebarButton";
import { motion, AnimatePresence } from "motion/react";

interface AdminSidebarProps {
    activeTab: "overview" | "users" | "content" | "settings";
    setActiveTab: (tab: "overview" | "users" | "content" | "settings") => void;
    profileData: any;
    user: any;
    logout: () => void;
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
}

export function AdminSidebar({ activeTab, setActiveTab, profileData, user, logout, isOpen, setIsOpen }: AdminSidebarProps) {
    const handleTabChange = (tab: "overview" | "users" | "content" | "settings") => {
        setActiveTab(tab);
        setIsOpen(false); // Close sidebar on mobile after selecting tab
    };

    return (
        <>
            {/* Desktop Sidebar */}
            <aside className="hidden lg:flex w-72 backdrop-blur-xl bg-black/40 border-r border-cyan-500/20 p-6 flex-col gap-10 z-10">
                <div className="flex items-center gap-3 px-2">
                    <div className="relative group">
                        <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-violet-600 rounded-xl flex items-center justify-center shadow-lg shadow-cyan-500/20 group-hover:shadow-cyan-500/40 transition-all duration-300">
                            <LayoutDashboard size={24} className="text-white" />
                        </div>
                        <div className="absolute inset-0 blur-xl bg-cyan-500/40 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                    <span className="font-bold text-xl tracking-tight bg-gradient-to-r from-cyan-500 to-violet-500 bg-clip-text text-transparent">
                        Admin<span className="text-white">Panel</span>
                    </span>
                </div>

                <nav className="flex flex-col gap-2">
                    <SidebarButton
                        active={activeTab === "overview"}
                        onClick={() => setActiveTab("overview")}
                        icon={LayoutDashboard}
                        label="Overview"
                    />
                    <SidebarButton
                        active={activeTab === "users"}
                        onClick={() => setActiveTab("users")}
                        icon={Users}
                        label="User Management"
                    />
                    <SidebarButton
                        active={activeTab === "content"}
                        onClick={() => setActiveTab("content")}
                        icon={Film}
                        label="Content Control"
                    />
                    <SidebarButton
                        active={activeTab === "settings"}
                        onClick={() => setActiveTab("settings")}
                        icon={Settings}
                        label="Site Settings"
                    />
                </nav>

            </aside>

            {/* Mobile Sidebar */}
            <AnimatePresence>
                {isOpen && (
                    <motion.aside
                        initial={{ x: -320 }}
                        animate={{ x: 0 }}
                        exit={{ x: -320 }}
                        transition={{ type: "spring", damping: 30, stiffness: 300 }}
                        className="fixed lg:static top-0 left-0 h-full w-72 backdrop-blur-xl bg-black/40 border-r border-cyan-500/20 p-6 flex flex-col gap-10 z-50 lg:z-10"
                    >
                        <div className="flex items-center justify-between px-2">
                            <div className="flex items-center gap-3">
                                <div className="relative group">
                                    <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-violet-600 rounded-xl flex items-center justify-center shadow-lg shadow-cyan-500/20 group-hover:shadow-cyan-500/40 transition-all duration-300">
                                        <LayoutDashboard size={24} className="text-white" />
                                    </div>
                                    <div className="absolute inset-0 blur-xl bg-cyan-500/40 opacity-0 group-hover:opacity-100 transition-opacity" />
                                </div>
                                <span className="font-bold text-xl tracking-tight bg-gradient-to-r from-cyan-500 to-violet-500 bg-clip-text text-transparent">
                                    Admin<span className="text-white">Panel</span>
                                </span>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="lg:hidden text-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/10"
                                onClick={() => setIsOpen(false)}
                            >
                                <X size={20} />
                            </Button>
                        </div>

                        <nav className="flex flex-col gap-2">
                            <SidebarButton
                                active={activeTab === "overview"}
                                onClick={() => handleTabChange("overview")}
                                icon={LayoutDashboard}
                                label="Overview"
                            />
                            {(!user?.promotedAt) && (
                                <SidebarButton
                                    active={activeTab === "users"}
                                    onClick={() => handleTabChange("users")}
                                    icon={Users}
                                    label="User Management"
                                />
                            )}
                            <SidebarButton
                                active={activeTab === "content"}
                                onClick={() => handleTabChange("content")}
                                icon={Film}
                                label="Content Control"
                            />
                            <SidebarButton
                                active={activeTab === "settings"}
                                onClick={() => handleTabChange("settings")}
                                icon={Settings}
                                label="Site Settings"
                            />
                        </nav>

                    </motion.aside>
                )}
            </AnimatePresence>
        </>
    );
}
