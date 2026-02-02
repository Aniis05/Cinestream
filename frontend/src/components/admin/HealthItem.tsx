interface HealthItemProps {
    label: string;
    status: "up" | "warning" | "error";
}

export function HealthItem({ label, status }: HealthItemProps) {
    return (
        <div className="flex items-center justify-between p-4 bg-white/[0.03] rounded-2xl border border-white/5 group hover:border-cyan-500/20 transition-all duration-300">
            <span className="text-xs font-bold text-cyan-100/80 tracking-tight">{label}</span>
            <div className="flex items-center gap-3">
                <span className={`text-[9px] uppercase font-black tracking-widest ${status === 'up' ? 'text-emerald-400' : status === 'warning' ? 'text-amber-400' : 'text-red-400'
                    }`}>
                    {status}
                </span>
                <div className={`w-2 h-2 rounded-full ${status === 'up' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)] animate-pulse' :
                    status === 'warning' ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)] animate-pulse' :
                        'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]'
                    }`} />
            </div>
        </div>
    );
}
