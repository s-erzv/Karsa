import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { toast } from 'react-hot-toast';
import AddUserForm from '@/components/AddUserForm';
import EditUserForm from '@/components/EditUserForm'; 
import { Loader2, Users, CalendarCheck, Pencil, Trash2, Phone, CreditCard, Banknote, ShieldCheck, UserCog, Lock, Unlock, Plus } from 'lucide-react';
import { Switch } from '@/components/ui/switch'; 
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'; 
import SubscriptionExtensionForm from './SubscriptionExtensionForm';
import { motion, AnimatePresence } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const UserManagementComponent = () => {
  const { session, userProfile } = useAuth(); 
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const isSuperAdmin = userProfile?.role === 'super_admin';

  const fetchUsers = async () => {
    setLoading(true);
    try {
        let q = supabase.from('profiles').select('*');
        if (!isSuperAdmin) q = q.eq('company_id', userProfile.company_id);
        const { data, error } = await q.order('role', { ascending: false });
        if (error) throw error;
        setUsers(data ?? []);
    } catch (e) { toast.error('Failed to load personnel data.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (session && userProfile) fetchUsers(); }, [session, userProfile]);

  const handleDeleteUser = async (uid) => {
    if (!confirm('Permanently remove this user? Access will be revoked immediately.')) return;
    try {
        const { error } = await supabase.functions.invoke('delete-user', { body: { userId: uid } });
        if (error) throw error;
        toast.success('User removed.'); fetchUsers();
    } catch (e) { toast.error('Delete failed.'); }
  };

  const handleToggleLock = async (u) => {
    if (!isSuperAdmin) return;
    const { error } = await supabase.from('profiles').update({ is_manually_locked: !u.is_manually_locked }).eq('id', u.id);
    if (error) toast.error('Status update failed.'); else fetchUsers();
  };

  if (loading) return <div className="flex justify-center py-24"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8 font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 px-2">
        <div className="space-y-1">
            <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3"><Users className="h-7 w-7 text-primary" /> Identity & Access</h2>
            <p className="text-sm font-medium text-slate-400">Manage organizational roles, payroll defaults, and security states.</p>
        </div>
        <Button onClick={() => setIsAddModalOpen(true)} className="h-12 bg-primary text-white font-black rounded-xl px-8 shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all"><Plus className="h-4 w-4 mr-2" /> Provision User</Button>
      </div>

      <Card className="border-0 shadow-2xl shadow-slate-100 bg-white/70 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
        <CardContent className="p-0">
            <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50/50 h-14">
                    <TableRow className="border-0">
                      <TableHead className="pl-10 text-[10px] font-bold uppercase tracking-widest text-slate-400">Personnel</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Communication & Finance</TableHead>
                      <TableHead className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-400">Base Salary</TableHead>
                      {isSuperAdmin && <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400">Security</TableHead>}
                      <TableHead className="pr-10 text-right text-[10px] font-bold uppercase tracking-widest text-slate-400">Manage</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.id} className="h-24 border-b border-slate-50 last:border-0 hover:bg-slate-50/30 transition-all">
                        <TableCell className="pl-10">
                          <div className="flex items-center gap-4">
                              <div className="h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 font-black text-xl uppercase">{u.full_name?.charAt(0)}</div>
                              <div className="space-y-1">
                                  <p className="font-black text-slate-900 text-sm tracking-tight">{u.full_name}</p>
                                  <Badge className={cn("border-0 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest shadow-sm", u.role === 'super_admin' ? "bg-slate-900 text-white" : u.role === 'admin' ? "bg-orange-50 text-primary" : "bg-slate-50 text-slate-400")}>{u.role}</Badge>
                              </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-500"><Phone className="h-3 w-3 text-primary" /> {u.phone || 'No Contact'}</div>
                            <div className="flex items-center gap-2 text-[10px] font-medium text-slate-300 italic"><CreditCard className="h-3 w-3" /> {u.rekening || 'No Settlement Account'}</div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-black text-slate-900 text-sm">
                           {u.base_salary ? `Rp${u.base_salary.toLocaleString('en-US')}` : <span className="text-slate-200">N/A</span>}
                        </TableCell>
                        {isSuperAdmin && (
                          <TableCell className="text-center">
                            <div className="flex flex-col items-center gap-2">
                                <Badge className={cn("border-0 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest", u.is_manually_locked ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600")}>{u.is_manually_locked ? 'Locked' : 'Active'}</Badge>
                                <Switch checked={!u.is_manually_locked} onCheckedChange={() => handleToggleLock(u)} disabled={u.role === 'super_admin'} className="data-[state=checked]:bg-emerald-500" />
                            </div>
                          </TableCell>
                        )}
                        <TableCell className="pr-10 text-right">
                          <div className="flex justify-end gap-2">
                              <Button variant="ghost" size="icon" onClick={() => { setSelectedUser(u); setIsEditModalOpen(true); }} className="h-10 w-10 text-slate-400 hover:text-primary hover:bg-orange-50 rounded-xl transition-all"><Pencil className="h-4 w-4" /></Button>
                              {isSuperAdmin && u.role !== 'super_admin' && <Button variant="ghost" size="icon" onClick={() => { setSelectedUser(u); setIsSubModalOpen(true); }} className="h-10 w-10 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-xl transition-all"><CalendarCheck className="h-4 w-4" /></Button>}
                              <Button variant="ghost" size="icon" onClick={() => handleDeleteUser(u.id)} disabled={u.id === session.user.id} className="h-10 w-10 text-slate-200 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
            </div>
        </CardContent>
      </Card>

      <AddUserForm open={isAddModalOpen} onOpenChange={setIsAddModalOpen} onUserAdded={fetchUsers} />
      {selectedUser && (
        <>
          <EditUserForm open={isEditModalOpen} onOpenChange={setIsEditModalOpen} user={selectedUser} onUserUpdated={fetchUsers} />
          <Dialog open={isSubModalOpen} onOpenChange={setIsSubModalOpen}>
            <DialogContent className="max-w-md p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl">
              <DialogHeader className="mb-6"><DialogTitle className="text-2xl font-black text-slate-900 flex items-center gap-3"><CalendarCheck className="h-7 w-7 text-primary" /> Lifecycle Management</DialogTitle><DialogDescription className="text-sm font-medium text-slate-400 mt-2">Extend or restrict access duration for <strong>{selectedUser.full_name}</strong>.</DialogDescription></DialogHeader>
              <SubscriptionExtensionForm user={selectedUser} onSuccess={() => { setIsSubModalOpen(false); fetchUsers(); }} />
            </DialogContent>
          </Dialog>
        </>
      )}
    </motion.div>
  );
};

export default UserManagementComponent;