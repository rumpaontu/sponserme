import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
  Users, Search, Ban, Trash2, RotateCcw, ShieldAlert,
  ChevronDown, ExternalLink, Award
} from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle
} from '@/components/ui/alert-dialog';

const AdminUserManagement = () => {
  const { token, API } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [processing, setProcessing] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [tiers, setTiers] = useState([]);
  const [assigningTier, setAssigningTier] = useState(null);

  const fetchTiers = async () => {
    try {
      const res = await fetch(`${API}/admin/tiers`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setTiers(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchUsers = async () => {
    try {
      let url = `${API}/admin/users?`;
      if (roleFilter) url += `role=${roleFilter}&`;
      if (statusFilter) url += `status=${statusFilter}&`;
      if (search.length >= 2) url += `search=${encodeURIComponent(search)}&`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setUsers(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); fetchTiers(); }, [roleFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => { if (search.length >= 2 || search.length === 0) fetchUsers(); }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const handleAction = async (userId, action, reason = '') => {
    setProcessing(userId);
    try {
      const res = await fetch(`${API}/admin/users/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ user_id: userId, action, reason })
      });
      if (res.ok) {
        const data = await res.json();
        toast.success(data.message);
        fetchUsers();
      } else {
        const err = await res.json();
        toast.error(err.detail || 'Action failed');
      }
    } catch {
      toast.error('Failed to perform action');
    } finally {
      setProcessing(null);
      setConfirmAction(null);
    }
  };

  const assignTier = async (userId, tierId) => {
    setAssigningTier(userId);
    try {
      const res = await fetch(`${API}/admin/assign-tier`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ influencer_id: userId, tier_id: tierId || null })
      });
      if (res.ok) {
        toast.success(tierId ? 'Tier assigned!' : 'Tier removed');
        fetchUsers();
      } else toast.error('Failed to assign tier');
    } catch (e) { toast.error('Network error'); }
    finally { setAssigningTier(null); }
  };

  const statusBadge = (status) => {
    if (status === 'suspended') return <Badge className="bg-red-100 text-red-700 border-red-200">Suspended</Badge>;
    return <Badge className="bg-green-100 text-green-700 border-green-200">Active</Badge>;
  };

  const roleBadge = (role) => {
    if (role === 'influencer') return <Badge className="bg-[#6C63FF]/10 text-[#6C63FF] border-[#6C63FF]/20">Influencer</Badge>;
    return <Badge className="bg-[#00D2FF]/10 text-[#00D2FF] border-[#00D2FF]/20">Brand</Badge>;
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-[#6C63FF] border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6" data-testid="admin-user-management">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            User Management
          </h1>
          <p className="text-zinc-500 mt-1">Manage all platform accounts. Suspend or delete users.</p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <Input
              placeholder="Search by name, email, username..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
              data-testid="user-search-input"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 border border-zinc-200 rounded-lg text-sm bg-white"
            data-testid="role-filter"
          >
            <option value="">All Roles</option>
            <option value="influencer">Influencers</option>
            <option value="brand">Brands</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-zinc-200 rounded-lg text-sm bg-white"
            data-testid="status-filter"
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <div className="flex items-center text-sm text-zinc-500">
            {users.length} users
          </div>
        </div>

        {/* Users Table */}
        <Card className="border-zinc-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-zinc-50 border-b border-zinc-100">
                <tr>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">User</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Role</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Tier</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Status</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Details</th>
                  <th className="text-right px-5 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {users.map((u) => (
                  <tr key={u.user_id} className="hover:bg-zinc-50/50 transition-colors" data-testid={`user-row-${u.user_id}`}>
                    <td className="px-5 py-3">
                      <div>
                        <p className="font-medium text-zinc-900 text-sm">{u.name}</p>
                        <p className="text-xs text-zinc-500">{u.email}</p>
                        {u.username && <p className="text-xs text-zinc-400">@{u.username}</p>}
                      </div>
                    </td>
                    <td className="px-5 py-3">{roleBadge(u.role)}</td>
                    <td className="px-5 py-3">
                      {u.role === 'influencer' ? (
                        <select
                          value={u.tier_id || ''}
                          onChange={(e) => assignTier(u.user_id, e.target.value)}
                          disabled={assigningTier === u.user_id}
                          className="text-xs px-2 py-1.5 rounded-lg border border-zinc-200 bg-white min-w-[110px]"
                          style={u.tier_color ? { borderColor: u.tier_color + '60', color: u.tier_color } : {}}
                          data-testid={`tier-select-${u.user_id}`}
                        >
                          <option value="">No Tier</option>
                          {tiers.map(t => (
                            <option key={t.tier_id} value={t.tier_id}>{t.label}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-zinc-400">-</span>
                      )}
                    </td>
                    <td className="px-5 py-3">{statusBadge(u.account_status)}</td>
                    <td className="px-5 py-3">
                      <div className="text-xs text-zinc-500">
                        {u.role === 'influencer' && u.verification_status && (
                          <span>{u.verification_status === 'verified' ? `Verified ${u.follower_tier || ''}` : u.verification_status}</span>
                        )}
                        {u.role === 'brand' && u.company_name && (
                          <span>{u.company_name}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex gap-2 justify-end">
                        {u.username && (
                          <a href={`/u/${u.username}`} target="_blank" rel="noopener noreferrer">
                            <Button variant="ghost" size="sm" className="text-zinc-500 hover:text-[#6C63FF]" data-testid={`view-${u.user_id}`}>
                              <ExternalLink className="w-4 h-4" />
                            </Button>
                          </a>
                        )}
                        {u.account_status === 'suspended' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-green-600 border-green-300 hover:bg-green-50"
                            onClick={() => handleAction(u.user_id, 'unsuspend')}
                            disabled={processing === u.user_id}
                            data-testid={`unsuspend-${u.user_id}`}
                          >
                            <RotateCcw className="w-3.5 h-3.5 mr-1" />
                            Reactivate
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-amber-600 border-amber-300 hover:bg-amber-50"
                            onClick={() => setConfirmAction({ userId: u.user_id, action: 'suspend', name: u.name })}
                            disabled={processing === u.user_id}
                            data-testid={`suspend-${u.user_id}`}
                          >
                            <Ban className="w-3.5 h-3.5 mr-1" />
                            Suspend
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-red-600 border-red-300 hover:bg-red-50"
                          onClick={() => setConfirmAction({ userId: u.user_id, action: 'delete', name: u.name })}
                          disabled={processing === u.user_id}
                          data-testid={`delete-${u.user_id}`}
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-1" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {users.length === 0 && (
            <div className="p-12 text-center">
              <Users className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
              <p className="text-zinc-500">No users found</p>
            </div>
          )}
        </Card>

        {/* Confirmation Dialog */}
        <AlertDialog open={!!confirmAction} onOpenChange={() => setConfirmAction(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {confirmAction?.action === 'delete' ? 'Delete Account Permanently?' : 'Suspend Account?'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {confirmAction?.action === 'delete'
                  ? `This will permanently delete ${confirmAction?.name}'s account, profile, wallet, and all associated data. This cannot be undone.`
                  : `${confirmAction?.name} will be unable to log in until reactivated.`
                }
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className={confirmAction?.action === 'delete' ? 'bg-red-600 hover:bg-red-700' : 'bg-amber-600 hover:bg-amber-700'}
                onClick={() => handleAction(confirmAction.userId, confirmAction.action)}
                data-testid="confirm-action-btn"
              >
                {confirmAction?.action === 'delete' ? 'Delete Permanently' : 'Suspend'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
};

export default AdminUserManagement;
