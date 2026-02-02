import { motion } from "motion/react";
import { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Search, MoreVertical, Shield, ShieldOff, Trash2, Ban, UserCheck } from "lucide-react";

interface UsersTabProps {
    usersList: any[];
    onPromote: (userId: string) => void;
    onDemote: (userId: string) => void;
    onDelete: (userId: string) => void;
    onBan: (userId: string) => void;
    onUnban: (userId: string) => void;
}

export function UsersTab({ usersList, onPromote, onDemote, onDelete, onBan, onUnban }: UsersTabProps) {
    const [searchQuery, setSearchQuery] = useState("");

    const filteredUsers = useMemo(() => {
        if (!searchQuery.trim()) return usersList;
        const query = searchQuery.toLowerCase();
        return usersList.filter(user =>
            user.username?.toLowerCase().includes(query) ||
            user.email?.toLowerCase().includes(query)
        );
    }, [usersList, searchQuery]);

    return (
        <motion.div
            key="users"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
        >
            <Card className="bg-black/40 backdrop-blur-md border-white/5 shadow-2xl overflow-hidden">
                <CardHeader className="flex flex-col md:flex-row items-center justify-between gap-6 border-b border-white/5 pb-8">
                    <div>
                        <CardTitle className="text-2xl font-bold">User Management</CardTitle>
                        <CardDescription className="text-cyan-100/40">Manage registered users (promote, demote, ban, unban, delete)</CardDescription>
                    </div>
                    <div className="relative w-full md:w-80">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-cyan-400/40" size={18} />
                        <Input
                            placeholder="Search by username or email..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-12 bg-white/5 border-white/10 focus:border-cyan-500/50 transition-all rounded-xl h-12"
                        />
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-white/5 text-[10px] uppercase tracking-[0.2em] text-cyan-400/60 font-black">
                                <tr>
                                    <th className="px-8 py-6">Username</th>
                                    <th className="px-8 py-6">E-mail</th>
                                    <th className="px-8 py-6">Role</th>
                                    <th className="px-8 py-6">Status</th>
                                    <th className="px-8 py-6 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {filteredUsers.map((u) => (
                                    <tr key={u._id} className="hover:bg-cyan-500/[0.03] transition-colors group">
                                        <td className="px-8 py-6">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500/20 to-violet-500/20 border border-white/5 flex items-center justify-center font-bold text-xs uppercase">
                                                    {u.username ? u.username[0] : u.email[0]}
                                                </div>
                                                <span className="font-bold text-white group-hover:text-cyan-300 transition-colors">{u.username || 'Unset'}</span>
                                            </div>
                                        </td>
                                        <td className="px-8 py-6 text-sm text-white/50">{u.email}</td>
                                        <td className="px-8 py-6">
                                            <Badge variant="outline" className={u.role === 'admin' && !u.promotedAt ? "bg-red-500/5 border-red-500/30 text-red-500" : u.role === 'admin' ? "bg-yellow-500/5 border-yellow-500/30 text-yellow-500" : "bg-cyan-500/5 border-cyan-500/30 text-cyan-400"}>
                                                {u.role === 'admin' && !u.promotedAt ? 'SUPER ADMIN' : u.role.toUpperCase()}
                                            </Badge>
                                        </td>
                                        <td className="px-8 py-6">
                                            <div className="flex items-center gap-3 space-x-0.5">
                                                <div className={`w-2 h-2 rounded-full ${u.banned ? 'bg-red-500' : 'bg-emerald-500'} shadow-[0_0_8px_rgba(16,185,129,0.5)] animate-pulse`} />
                                                <span className={`text-[10px] font-black uppercase tracking-widest ${u.banned ? 'text-red-400' : 'text-emerald-400'}`}>
                                                    {u.banned ? 'BANNED' : 'ACTIVE'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-8 py-6 text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="text-white/20 hover:text-white hover:bg-white/5 rounded-lg">
                                                        <MoreVertical size={20} />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="bg-black/90 border-white/10">
                                                    {u.role === 'user' ? (
                                                        <DropdownMenuItem onClick={() => onPromote(u._id)} className="text-cyan-400 hover:bg-cyan-500/10">
                                                            <Shield className="mr-2 h-4 w-4" />
                                                            Promote to Admin
                                                        </DropdownMenuItem>
                                                    ) : (
                                                        (!u.promotedAt ? null : (
                                                            <DropdownMenuItem onClick={() => onDemote(u._id)} className="text-orange-400 hover:bg-orange-500/10">
                                                                <ShieldOff className="mr-2 h-4 w-4" />
                                                                Demote to User
                                                            </DropdownMenuItem>
                                                        ))
                                                    )}
                                                    {(!u.promotedAt && u.role === 'admin') ? null : (
                                                        u.banned ? (
                                                            <DropdownMenuItem onClick={() => onUnban(u._id)} className="text-green-400 hover:bg-green-500/10">
                                                                <UserCheck className="mr-2 h-4 w-4" />
                                                                Unban User
                                                            </DropdownMenuItem>
                                                        ) : (
                                                            <DropdownMenuItem onClick={() => onBan(u._id)} className="text-red-400 hover:bg-red-500/10">
                                                                <Ban className="mr-2 h-4 w-4" />
                                                                Ban User
                                                            </DropdownMenuItem>
                                                        )
                                                    )}
                                                    {(!u.promotedAt && u.role === 'admin') ? null : (
                                                        <DropdownMenuItem onClick={() => onDelete(u._id)} className="text-red-500 hover:bg-red-500/10">
                                                            <Trash2 className="mr-2 h-4 w-4" />
                                                            Delete User
                                                        </DropdownMenuItem>
                                                    )}
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>
        </motion.div>
    );
}
