interface ActivityItemProps {
    user: string;
    action: string;
    time: string;
    icon: any;
}

export function ActivityItem({ user, action, time, icon: Icon }: ActivityItemProps) {
    return (
        <div className="flex items-start gap-5 p-4 hover:bg-white/[0.05] rounded-2xl transition-all duration-300 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/10 to-violet-500/10 border border-white/5 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition-transform">
                <Icon size={18} />
            </div>
            <div className="flex-1">
                <p className="text-sm">
                    <span className="font-black text-white uppercase text-xs tracking-tight">{user}</span>
                    <span className="text-cyan-100/80 text-xs font-bold italic">{' '}{action}</span>
                </p>
                <p className="text-[9px] text-cyan-400/30 font-black uppercase mt-1 tracking-widest">{time}</p>
            </div>
        </div>
    );
}

