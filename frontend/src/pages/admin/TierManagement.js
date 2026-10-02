import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle
} from '@/components/ui/alert-dialog';
import { Award, Plus, Pencil, Trash2, GripVertical, Save, X } from 'lucide-react';

const THEME_OPTIONS = [
  { value: 'indigo', color: '#6C63FF', label: 'Indigo' },
  { value: 'blue', color: '#3B82F6', label: 'Blue' },
  { value: 'purple', color: '#8B5CF6', label: 'Purple' },
  { value: 'emerald', color: '#10B981', label: 'Emerald' },
  { value: 'gold', color: '#F59E0B', label: 'Gold' },
  { value: 'rose', color: '#F43F5E', label: 'Rose' },
  { value: 'cyan', color: '#06B6D4', label: 'Cyan' },
  { value: 'slate', color: '#64748B', label: 'Slate' },
];

const TierBadgePreview = ({ name, color }) => (
  <span
    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold text-white"
    style={{ backgroundColor: color }}
  >
    <Award className="w-3 h-3" /> {name}
  </span>
);

const AdminTierManagement = () => {
  const { token, API } = useAuth();
  const [tiers, setTiers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [form, setForm] = useState({ name: '', label: '', min_followers: 0, color: '#6C63FF', theme: 'indigo', sort_order: 1 });

  useEffect(() => { fetchTiers(); }, []);

  const fetchTiers = async () => {
    try {
      const res = await fetch(`${API}/admin/tiers`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setTiers(await res.json());
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const startAdd = () => {
    setForm({ name: '', label: '', min_followers: 0, color: '#6C63FF', theme: 'indigo', sort_order: tiers.length + 1 });
    setAdding(true);
    setEditing(null);
  };

  const startEdit = (tier) => {
    setForm({ name: tier.name, label: tier.label, min_followers: tier.min_followers, color: tier.color, theme: tier.theme, sort_order: tier.sort_order });
    setEditing(tier.tier_id);
    setAdding(false);
  };

  const handleThemeSelect = (theme) => {
    setForm(f => ({ ...f, theme: theme.value, color: theme.color }));
  };

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error('Tier name is required'); return; }
    const label = form.label.trim() || `${form.name} Followers`;
    const payload = { ...form, label };

    try {
      const url = editing ? `${API}/admin/tiers/${editing}` : `${API}/admin/tiers`;
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        toast.success(editing ? 'Tier updated!' : 'Tier created!');
        setEditing(null); setAdding(false);
        fetchTiers();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.detail || 'Failed');
      }
    } catch (e) { toast.error('Network error'); }
  };

  const handleDelete = async () => {
    try {
      const res = await fetch(`${API}/admin/tiers/${deleting}`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) { toast.success('Tier deleted'); fetchTiers(); }
      else toast.error('Failed to delete');
    } catch (e) { toast.error('Network error'); }
    finally { setDeleting(null); }
  };

  const cancel = () => { setEditing(null); setAdding(false); };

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
      <div className="space-y-6" data-testid="tier-management">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
              Influencer Tiers
            </h1>
            <p className="text-zinc-500 mt-1">{tiers.length} tiers configured</p>
          </div>
          <Button onClick={startAdd} className="bg-[#6C63FF] hover:bg-[#5952D4]" data-testid="add-tier-btn">
            <Plus className="w-4 h-4 mr-1.5" /> Add Tier
          </Button>
        </div>

        {/* Live Preview Row */}
        <Card className="border-zinc-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-zinc-500 font-medium">Badge Preview (Homepage)</CardTitle>
          </CardHeader>
          <CardContent className="pb-4">
            <div className="flex flex-wrap gap-2">
              {tiers.filter(t => t.is_active).map(t => (
                <TierBadgePreview key={t.tier_id} name={t.label} color={t.color} />
              ))}
              {tiers.filter(t => t.is_active).length === 0 && (
                <p className="text-sm text-zinc-400">No active tiers</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Add/Edit Form */}
        {(adding || editing) && (
          <Card className="border-[#6C63FF]/30 bg-[#6C63FF]/5" data-testid="tier-form">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{editing ? 'Edit Tier' : 'New Tier'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-medium text-zinc-600 mb-1 block">Tier Name *</label>
                  <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. 500K+" data-testid="tier-name-input" />
                </div>
                <div>
                  <label className="text-xs font-medium text-zinc-600 mb-1 block">Display Label</label>
                  <Input value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))} placeholder="e.g. 500K+ Followers" data-testid="tier-label-input" />
                </div>
                <div>
                  <label className="text-xs font-medium text-zinc-600 mb-1 block">Min Followers</label>
                  <Input type="number" value={form.min_followers} onChange={e => setForm(f => ({ ...f, min_followers: parseInt(e.target.value) || 0 }))} data-testid="tier-followers-input" />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-zinc-600 mb-2 block">Badge Color Theme</label>
                <div className="flex flex-wrap gap-2">
                  {THEME_OPTIONS.map(t => (
                    <button
                      key={t.value}
                      onClick={() => handleThemeSelect(t)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border-2 text-sm transition-all ${
                        form.theme === t.value ? 'border-zinc-900 shadow-sm' : 'border-zinc-200 hover:border-zinc-300'
                      }`}
                      data-testid={`theme-${t.value}`}
                    >
                      <span className="w-4 h-4 rounded-full" style={{ backgroundColor: t.color }} />
                      <span className="text-zinc-700">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-zinc-500">Preview:</span>
                <TierBadgePreview name={form.label || form.name || 'Tier'} color={form.color} />
              </div>

              <div className="flex gap-2">
                <Button onClick={handleSave} className="bg-[#6C63FF] hover:bg-[#5952D4]" data-testid="save-tier-btn">
                  <Save className="w-4 h-4 mr-1.5" /> {editing ? 'Update' : 'Create'}
                </Button>
                <Button variant="outline" onClick={cancel}><X className="w-4 h-4 mr-1" /> Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tiers List */}
        <div className="space-y-2">
          {tiers.map((tier) => (
            <Card key={tier.tier_id} className={`border-zinc-200 ${!tier.is_active ? 'opacity-50' : ''}`} data-testid={`tier-card-${tier.tier_id}`}>
              <CardContent className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex items-center justify-center w-8 text-zinc-400">
                    <GripVertical className="w-4 h-4" />
                  </div>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: tier.color + '20' }}>
                    <Award className="w-4 h-4" style={{ color: tier.color }} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-zinc-900">{tier.name}</span>
                      <TierBadgePreview name={tier.label} color={tier.color} />
                      {!tier.is_active && <Badge variant="outline" className="text-zinc-400 text-xs">Inactive</Badge>}
                    </div>
                    <p className="text-xs text-zinc-500">Min: {tier.min_followers.toLocaleString()} followers | Order: {tier.sort_order}</p>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button size="sm" variant="outline" onClick={() => startEdit(tier)} data-testid={`edit-tier-${tier.tier_id}`}>
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button size="sm" variant="outline" className="text-red-500 border-red-200 hover:bg-red-50" onClick={() => setDeleting(tier.tier_id)} data-testid={`delete-tier-${tier.tier_id}`}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <AlertDialog open={!!deleting} onOpenChange={() => setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this tier?</AlertDialogTitle>
            <AlertDialogDescription>This will remove the tier and unassign it from all influencers who have it.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
};

export default AdminTierManagement;
