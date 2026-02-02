import { motion } from "motion/react";

interface SidebarButtonProps {
    active: boolean;
    onClick: () => void;
    icon: any;
    label: string;
}

export function SidebarButton({ active, onClick, icon: Icon, label }: SidebarButtonProps) {
    return (
        <button
            onClick={onClick}
            className={`
        relative flex items-center gap-4 px-5 py-4 rounded-2xl transition-all duration-500 group
        ${active
                    ? 'bg-gradient-to-r from-cyan-500/20 to-violet-500/20 border border-cyan-500/30 text-white shadow-lg shadow-cyan-500/10'
                    : 'text-cyan-100/40 hover:text-cyan-100 hover:bg-white/5'}
      `}
        >
            <Icon size={22} className={active ? "text-cyan-400" : "group-hover:text-cyan-400 transition-colors"} />
            <span className={`font-bold tracking-tight ${active ? 'text-sm' : 'text-xs uppercase tracking-widest'}`}>{label}</span>
            {active && (
                <motion.div
                    layoutId="sidebar-accent"
                    className="absolute right-3 w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.8)]"
                />
            )}
        </button>
    );
}
