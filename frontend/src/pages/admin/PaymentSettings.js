import React, { useEffect, useState, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { getUploadUrl } from '@/utils/uploadUrl';
import { toast } from 'sonner';
import {
  Plus, Pencil, Trash2, Upload, Loader2, CreditCard, Image as ImageIcon,
  CheckCircle2, XCircle, X
} from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle
} from '@/components/ui/alert-dialog';

const AdminPaymentSettings = () => {
  const { token, API } = useAuth();
  const [methods, setMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMethod, setEditingMethod] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const logoRef = useRef(null);

  const emptyForm = { name: '', account_number: '', account_type: 'personal', logo_url: '', is_active: true };
  const [form, setForm] = useState(emptyForm);

  const fetchMethods = async () => {
    try {
      const res = await fetch(`${API}/admin/payment-methods`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setMethods(await res.json());
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchMethods(); }, []);

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${API}/upload/image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      if (res.ok) {
        const data = await res.json();
        setForm(prev => ({ ...prev, logo_url: data.url }));
        toast.success('Logo uploaded');
      }
    } catch { toast.error('Upload failed'); }
    finally { setUploading(false); }
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.account_number.trim()) {
      toast.error('Name and Account Number are required');
      return;
    }
    setSaving(true);
    try {
      if (editingMethod) {
        const res = await fetch(`${API}/admin/payment-methods/${editingMethod.method_id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(form)
        });
        if (res.ok) { toast.success('Method updated'); }
        else { throw new Error('Update failed'); }
      } else {
        const res = await fetch(`${API}/admin/payment-methods`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(form)
        });
        if (res.ok) { toast.success('Method created'); }
        else { throw new Error('Create failed'); }
      }
      setDialogOpen(false);
      setEditingMethod(null);
      setForm(emptyForm);
      fetchMethods();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const handleToggleActive = async (method) => {
    try {
      await fetch(`${API}/admin/payment-methods/${method.method_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ is_active: !method.is_active })
      });
      fetchMethods();
      toast.success(`${method.name} ${method.is_active ? 'disabled' : 'enabled'}`);
    } catch { toast.error('Failed to update'); }
  };

  const handleDelete = async (methodId) => {
    try {
      await fetch(`${API}/admin/payment-methods/${methodId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Method deleted');
      setDeleteConfirm(null);
      fetchMethods();
    } catch { toast.error('Delete failed'); }
  };

  const openEdit = (method) => {
    setEditingMethod(method);
    setForm({
      name: method.name,
      account_number: method.account_number,
      account_type: method.account_type || 'personal',
      logo_url: method.logo_url || '',
      is_active: method.is_active
    });
    setDialogOpen(true);
  };

  const openCreate = () => {
    setEditingMethod(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const getLogoSrc = (url) => {
    if (!url) return null;
    return getUploadUrl(url, API);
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
      <div className="space-y-6" data-testid="admin-payment-settings">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
              Payment Settings
            </h1>
            <p className="text-zinc-500 mt-1">Manage deposit payment methods, logos, and account numbers.</p>
          </div>
          <Button className="bg-[#6C63FF] hover:bg-[#5952D4]" onClick={openCreate} data-testid="add-payment-method-btn">
            <Plus className="w-4 h-4 mr-2" />
            Add Method
          </Button>
        </div>

        {methods.length === 0 ? (
          <Card className="border-zinc-200">
            <CardContent className="p-12 text-center">
              <CreditCard className="w-16 h-16 text-zinc-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-zinc-900">No payment methods</h3>
              <p className="text-zinc-500 mt-1">Add your first payment method to start accepting deposits.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {methods.map((method) => {
              const logoSrc = getLogoSrc(method.logo_url);
              return (
                <Card key={method.method_id} className={`border-2 transition-all ${method.is_active ? 'border-zinc-200' : 'border-zinc-100 opacity-60'}`} data-testid={`method-card-${method.method_id}`}>
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        {logoSrc ? (
                          <img src={logoSrc} alt={method.name} className="w-12 h-12 rounded-xl object-contain border border-zinc-100" />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-[#6C63FF]/10 flex items-center justify-center text-[#6C63FF] font-bold text-xl">
                            {method.name.charAt(0)}
                          </div>
                        )}
                        <div>
                          <h3 className="font-bold text-zinc-900 text-lg">{method.name}</h3>
                          <Badge variant="outline" className="capitalize text-xs">{method.account_type}</Badge>
                        </div>
                      </div>
                      <Switch
                        checked={method.is_active}
                        onCheckedChange={() => handleToggleActive(method)}
                        data-testid={`toggle-${method.method_id}`}
                      />
                    </div>

                    <div className="p-3 bg-zinc-50 rounded-lg mb-4">
                      <p className="text-xs text-zinc-400 mb-1">Account Number</p>
                      <p className="font-mono text-lg font-semibold text-zinc-900 tracking-wider">{method.account_number}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge className={method.is_active ? 'bg-green-100 text-green-700' : 'bg-zinc-100 text-zinc-500'}>
                        {method.is_active ? 'Active' : 'Disabled'}
                      </Badge>
                      <div className="flex-1" />
                      <Button variant="ghost" size="sm" className="text-zinc-500 hover:text-[#6C63FF]" onClick={() => openEdit(method)} data-testid={`edit-${method.method_id}`}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="sm" className="text-zinc-500 hover:text-red-600" onClick={() => setDeleteConfirm(method)} data-testid={`delete-${method.method_id}`}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Create/Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) { setEditingMethod(null); setForm(emptyForm); } }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editingMethod ? 'Edit Payment Method' : 'Add Payment Method'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div>
                <Label>Method Name *</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., bKash" className="mt-1" data-testid="method-name-input" />
              </div>
              <div>
                <Label>Account Number *</Label>
                <Input value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} placeholder="01XXXXXXXXX" className="mt-1 font-mono text-lg" data-testid="method-number-input" />
              </div>
              <div>
                <Label>Account Type</Label>
                <Select value={form.account_type} onValueChange={(v) => setForm({ ...form, account_type: v })}>
                  <SelectTrigger className="mt-1" data-testid="method-type-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="personal">Personal</SelectItem>
                    <SelectItem value="agent">Agent</SelectItem>
                    <SelectItem value="merchant">Merchant</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Logo</Label>
                <input type="file" accept="image/png,image/svg+xml,image/jpeg" ref={logoRef} onChange={handleLogoUpload} className="hidden" />
                {form.logo_url ? (
                  <div className="mt-2 flex items-center gap-3">
                    <img
                      src={getLogoSrc(form.logo_url)}
                      alt="Logo preview"
                      className="w-12 h-12 rounded-xl object-contain border border-zinc-200"
                    />
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => logoRef.current?.click()} disabled={uploading}>
                        Replace
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setForm({ ...form, logo_url: '' })}>
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => logoRef.current?.click()}
                    className="mt-2 w-full p-4 border-2 border-dashed border-zinc-300 rounded-xl hover:border-[#6C63FF] transition-colors text-center"
                    disabled={uploading}
                    data-testid="upload-logo-btn"
                  >
                    {uploading ? (
                      <Loader2 className="w-5 h-5 mx-auto animate-spin text-zinc-400" />
                    ) : (
                      <>
                        <ImageIcon className="w-6 h-6 mx-auto text-zinc-400 mb-1" />
                        <p className="text-sm text-zinc-500">Upload logo (PNG, SVG)</p>
                      </>
                    )}
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between">
                <Label>Status</Label>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-zinc-500">{form.is_active ? 'Active' : 'Disabled'}</span>
                  <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} data-testid="method-status-toggle" />
                </div>
              </div>
              <Button className="w-full bg-[#6C63FF] hover:bg-[#5952D4]" onClick={handleSave} disabled={saving} data-testid="save-method-btn">
                {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                {editingMethod ? 'Update Method' : 'Create Method'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation */}
        <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete "{deleteConfirm?.name}"?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently remove this payment method. Users won't be able to deposit via {deleteConfirm?.name} anymore.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={() => handleDelete(deleteConfirm?.method_id)} data-testid="confirm-delete-method">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
};

export default AdminPaymentSettings;
