import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { LogOut, UserCircle, LayoutDashboard, ListOrdered, Users, Package, Calendar, BarChart, Settings, Truck, Files, ReceiptText, Wallet, PiggyBank, Menu, Lock, Building2, DollarSign, Database, Bell, SquareUser, LibraryBig, FolderKey, MapPin, BarChart3, ShieldCheck, ChevronRight, Sparkles } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { enUS } from 'date-fns/locale';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Separator } from './ui/separator';
import { Badge } from './ui/badge';

const navItems = [
  { path: '/dashboard', name: 'Dashboard', icon: <LayoutDashboard className="h-5 w-5" />, roles: ['super_admin', 'super_admin-main', 'admin', 'user', 'dropship'] },
  { path: '/notifications', name: 'Alerts', icon: <Bell className="h-5 w-5" />, roles: ['super_admin', 'super_admin-main', 'admin', 'user'] },
  { path: '/courier-dashboard', name: 'Staff Hub', icon: <SquareUser className="h-5 w-5" />, roles: ['super_admin', 'admin'] }, 
  { path: '/orders', name: 'Orders', icon: <ListOrdered className="h-5 w-5" />, roles: ['super_admin', 'admin', 'user', 'dropship'] },
  { path: '/customers', name: 'Clients', icon: <Users className="h-5 w-5" />, roles: ['super_admin', 'admin', 'user', 'dropship'] },
  { path: '/maps', name: 'Radar', icon: <MapPin className="h-5 w-5" />, roles: ['super_admin', 'admin', 'user'] },
  { path: '/stock', name: 'Catalog', icon: <Package className="h-5 w-5" />, roles: ['super_admin', 'admin', 'user'] },
  { path: '/stock-reconciliation', name: 'Audit', icon: <Files className="h-5 w-5" />, roles: ['super_admin', 'admin', 'user'] },
  { path: '/central-orders', name: 'Logistics', icon: <Truck className="h-5 w-5" />, roles: ['super_admin', 'admin', 'user'] },
  { path: '/expenses', name: 'Claims', icon: <ReceiptText className="h-5 w-5" />, roles: ['super_admin', 'admin', 'user'] },
  { path: '/salaries', name: 'Payroll', icon: <DollarSign className="h-5 w-5" />, roles: ['admin'] },
  { path: '/financial-management', name: 'Ledger', icon: <PiggyBank className="h-5 w-5" />, roles: ['super_admin', 'admin', 'user'] },
  { path: '/financials', name: 'Treasury', icon: <Wallet className="h-5 w-5" />, roles: ['super_admin', 'admin', 'user'] },
  { path: '/reports', name: 'Insights', icon: <BarChart className="h-5 w-5" />, roles: ['super_admin', 'admin', 'user', 'dropship'] },
  { path: '/final-reports', name: 'Archived', icon: <LibraryBig className="h-5 w-5" />, roles: ['super_admin', 'admin'] }, 
  { path: '/data-export', name: 'Vault', icon: <Database className="h-5 w-5" />, roles: ['super_admin-main', 'admin'] },
  { path: '/calendar', name: 'Timeline', icon: <Calendar className="h-5 w-5" />, roles: ['super_admin', 'admin', 'user'] },
  { path: '/settings', name: 'Control', icon: <Settings className="h-5 w-5" />, roles: ['super_admin', 'admin'] },
  { path: '/users', name: 'Access', icon: <ShieldCheck className="h-5 w-5" />, roles: ['super_admin', 'super_admin-main'] },
  { path: '/billing-account', name: 'License', icon: <FolderKey className="h-5 w-5" />, roles: ['super_admin-main'] },
];

const Sidebar = () => {
  const { session, userRole, companyName, companyLogo, setActiveCompany, companyId, signOut, notificationRefreshKey } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [loadingPasswordChange, setLoadingPasswordChange] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(userRole === 'super_admin');
  const [unreadNotifications, setUnreadNotifications] = useState([]);
  const [pendingExpensesCount, setPendingExpensesCount] = useState(0);

  const fetchUnread = async () => {
    const { data } = await supabase.from('notifications').select('*').eq('user_id', session.user.id).eq('is_read', false).order('created_at', { ascending: false });
    setUnreadNotifications(data || []);
  };

  const fetchPendingExp = async () => {
    let q = supabase.from('expense_reports').select('*', { count: 'exact', head: true }).eq('company_id', companyId).eq('status', 'pending');
    if (userRole === 'user') q = q.eq('user_id', session.user.id);
    const { count } = await q; setPendingExpensesCount(count || 0);
  };

  useEffect(() => {
    if (!session) return; fetchUnread();
    const c = supabase.channel('nav-notif').on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${session.user.id}` }, fetchUnread).subscribe();
    return () => supabase.removeChannel(c);
  }, [session, notificationRefreshKey]);

  useEffect(() => {
    if (!companyId) return; fetchPendingExp();
    const c = supabase.channel('nav-exp').on('postgres_changes', { event: '*', schema: 'public', table: 'expense_reports', filter: `company_id=eq.${companyId}` }, fetchPendingExp).subscribe();
    return () => supabase.removeChannel(c);
  }, [companyId]);

  useEffect(() => {
    if (userRole === 'super_admin') {
      supabase.from('companies').select('id, name').then(({ data }) => setCompanies(data || [])).finally(() => setLoadingCompanies(false));
    }
  }, [userRole]);

  const handleLogout = async () => {
    await signOut(); setActiveCompany?.(null);
    Object.keys(localStorage).forEach(k => { if (k.includes('supabase') || k.includes('sb-')) localStorage.removeItem(k); });
    navigate('/login', { replace: true }); toast.success('Securely logged out.');
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault(); setLoadingPasswordChange(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setLoadingPasswordChange(false);
    if (error) toast.error(error.message); else { toast.success('Credentials updated.'); setIsChangePasswordModalOpen(false); setNewPassword(''); }
  };

  if (!session) return null;
  const currentRole = userRole === 'super_admin' && !companyId ? 'super_admin-main' : userRole;
  const filteredItems = navItems.filter(item => item.roles.includes(currentRole));

  const NavContent = ({ onLinkClick, isMobile = false }) => (
    <nav className="flex flex-col gap-1 px-4 py-8 h-full overflow-y-auto custom-scrollbar">
      {!isMobile && (
        <div className="mb-12 px-2 flex items-center gap-3">
            <div className="h-10 w-10 bg-primary rounded-2xl flex items-center justify-center text-white font-black text-lg shadow-xl shadow-orange-100">K</div>
            <span className="text-xl font-black tracking-tighter text-slate-900 opacity-0 group-hover:opacity-100 transition-opacity duration-300">KARSA<span className="text-primary">.</span></span>
        </div>
      )}

      {userRole === 'super_admin' && (
        <div className="mb-8 px-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="w-full justify-start gap-3 h-12 bg-slate-50/50 hover:bg-slate-100 border border-slate-100 rounded-xl transition-all overflow-hidden" disabled={loadingCompanies}>
                  <Building2 className="h-5 w-5 text-slate-400 shrink-0" />
                  <span className={cn("truncate text-xs font-black uppercase tracking-widest text-slate-600 transition-opacity duration-300", !isMobile && "opacity-0 group-hover:opacity-100")}>{companyId ? companies.find(c => c.id === companyId)?.name : "Switch Entity"}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-64 rounded-[1.5rem] p-2 shadow-2xl border-slate-100 bg-white/95 backdrop-blur-xl" align="start">
                <DropdownMenuLabel className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 px-4 py-3">Organization Registry</DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-slate-50" />
                <DropdownMenuItem onClick={() => { setActiveCompany(null); navigate('/dashboard'); }} className={cn("rounded-xl px-4 py-3 text-sm font-bold mb-1", !companyId ? "bg-orange-50 text-primary" : "text-slate-600 hover:bg-slate-50")}>Root Terminal</DropdownMenuItem>
                {companies.map(c => <DropdownMenuItem key={c.id} onClick={() => { setActiveCompany(c.id); navigate('/dashboard'); }} className={cn("rounded-xl px-4 py-3 text-sm font-bold mb-1", c.id === companyId ? "bg-orange-50 text-primary" : "text-slate-600 hover:bg-slate-50")}>{c.name}</DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>
        </div>
      )}

      <div className="space-y-1">
        {filteredItems.map((item) => {
          const active = location.pathname === item.path;
          const count = item.path === '/notifications' ? unreadNotifications.length : (item.path === '/expenses' ? pendingExpensesCount : 0);
          return (
            <Link key={item.name} to={item.path} onClick={onLinkClick} className={cn("flex h-12 w-full items-center gap-4 rounded-xl px-4 transition-all duration-300 relative group/link", active ? "bg-slate-900 text-white shadow-xl shadow-slate-200" : "text-slate-400 hover:bg-slate-50 hover:text-slate-900")}>
              <div className={cn("shrink-0 transition-transform duration-300", active ? "text-primary scale-110" : "group-hover/link:scale-110")}>{item.icon}</div>
              <span className={cn("text-[10px] font-black uppercase tracking-[0.15em] whitespace-nowrap transition-opacity duration-300", !isMobile && "opacity-0 group-hover:opacity-100")}>{item.name}</span>
              {count > 0 && <span className={cn("ml-auto flex h-5 w-5 items-center justify-center rounded-lg bg-primary text-[10px] font-black text-white shadow-lg shadow-orange-100 animate-in zoom-in", !isMobile && "opacity-0 group-hover:opacity-100")}>{count}</span>}
              {active && <motion.div layoutId="active-pill" className="absolute left-0 w-1.5 h-6 bg-primary rounded-r-full" />}
            </Link>
          );
        })}
      </div>

      <div className="mt-auto pt-10 border-t border-slate-50">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="w-full justify-start gap-4 h-12 rounded-xl px-4 text-slate-400 hover:bg-slate-50 hover:text-slate-900 transition-all">
              <UserCircle className="h-6 w-6" />
              <span className={cn("text-[10px] font-black uppercase tracking-[0.2em] transition-opacity duration-300", !isMobile && "opacity-0 group-hover:opacity-100")}>Profile</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64 rounded-[2rem] p-3 shadow-2xl border-slate-100 bg-white/95 backdrop-blur-xl" align="start">
            <div className="px-4 py-4 space-y-1">
                <p className="text-sm font-black text-slate-900 truncate">{session.user.email}</p>
                <Badge className="bg-slate-100 text-slate-400 border-0 font-black text-[8px] uppercase tracking-widest">{userRole}</Badge>
            </div>
            <DropdownMenuSeparator className="bg-slate-50 mx-2" />
            <DropdownMenuItem onClick={() => setIsChangePasswordModalOpen(true)} className="rounded-xl px-4 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer flex items-center gap-3"><Lock className="h-4 w-4 opacity-30" /> Security Settings</DropdownMenuItem>
            <DropdownMenuItem onClick={handleLogout} className="rounded-xl px-4 py-3 text-xs font-bold text-rose-500 hover:bg-rose-50 cursor-pointer flex items-center gap-3"><LogOut className="h-4 w-4" /> Terminate Session</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  );

  return (
    <>
      <div className="hidden sm:block">
        <aside className="group fixed inset-y-0 left-0 z-50 flex w-20 hover:w-72 flex-col border-r border-slate-50 bg-white shadow-[20px_0_80px_-15px_rgba(0,0,0,0.03)] transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]">
          <NavContent />
        </aside>
      </div>

      <header className="sm:hidden sticky top-0 z-40 flex h-16 items-center gap-4 border-b border-slate-50 bg-white/80 backdrop-blur-xl px-6 shadow-sm">
        <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
          <SheetTrigger asChild><Button variant="ghost" size="icon" className="text-slate-500"><Menu className="h-6 w-6" /></Button></SheetTrigger>
          <SheetContent side="left" className="p-0 bg-white border-0 w-[280px]"><NavContent onLinkClick={() => setIsSheetOpen(false)} isMobile /></SheetContent>
        </Sheet>
        <div className="flex-1 text-center font-black text-slate-900 text-lg tracking-tighter">KARSA<span className="text-primary">.</span></div>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" className="relative h-10 w-10 rounded-xl text-slate-400"><Bell className="h-5 w-5" />{unreadNotifications.length > 0 && <span className="absolute top-2.5 right-2.5 flex h-2 w-2"><span className="animate-ping absolute h-full w-full rounded-full bg-orange-400 opacity-75"></span><span className="relative h-2 w-2 bg-primary rounded-full"></span></span>}</Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 rounded-[2rem] p-3 shadow-2xl border-slate-100 bg-white/95 backdrop-blur-xl">
              <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-4 py-3">Alert Stream</DropdownMenuLabel>
              <Separator className="bg-slate-50" />
              {!unreadNotifications.length ? (
                <div className="py-12 text-center text-slate-300 font-medium italic text-xs">No active alerts.</div>
              ) : (
                <div className="max-h-[400px] overflow-y-auto custom-scrollbar space-y-1 py-2">
                  {unreadNotifications.map(n => (
                    <DropdownMenuItem key={n.id} onClick={() => { if(n.link_to) navigate(n.link_to); supabase.from('notifications').update({ is_read: true }).eq('id', n.id).then(fetchUnread); }} className="flex flex-col items-start p-4 rounded-2xl hover:bg-orange-50/50 cursor-pointer">
                      <p className="text-xs font-bold text-slate-900 leading-relaxed mb-1">{n.message}</p>
                      <p className="text-[9px] font-black text-primary uppercase tracking-tighter">{formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: enUS })}</p>
                    </DropdownMenuItem>
                  ))}
                </div>
              )}
              <Separator className="bg-slate-50" />
              <Button variant="ghost" onClick={() => navigate('/notifications')} className="w-full h-10 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-900 rounded-xl mt-1">View All Activity</Button>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <Dialog open={isChangePasswordModalOpen} onOpenChange={setIsChangePasswordModalOpen}>
        <DialogContent className="max-w-md p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl">
          <DialogHeader className="mb-8">
            <DialogTitle className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-4"><div className="p-3 bg-slate-900 text-white rounded-2xl shadow-lg"><Lock className="h-6 w-6" /></div> Secure Access</DialogTitle>
            <DialogDescription className="text-sm font-medium text-slate-400 mt-2">Update your organizational credentials to maintain system integrity.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePasswordChange} className="space-y-8">
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">New Secure Hash</Label><Input type="password" required className="h-14 bg-slate-50 border-slate-100 rounded-2xl font-black text-xl px-6 focus:ring-primary/10" placeholder="••••••••" value={newPassword} onChange={e => setNewPassword(e.target.value)} /></div>
            <Button type="submit" disabled={loadingPasswordChange} className="w-full h-16 bg-slate-900 text-white font-black text-lg rounded-3xl shadow-xl shadow-slate-200 hover:bg-slate-800 transition-all active:scale-[0.99]">{loadingPasswordChange ? <Loader2 className="h-6 w-6 animate-spin" /> : 'Confirm Credential Shift'}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default Sidebar;