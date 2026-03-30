import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  Building2, CheckCircle2, XCircle, Globe, ExternalLink,
  User, Clock
} from 'lucide-react';

const AdminBrandApproval = () => {
  const { token, API } = useAuth();
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(null);

  const fetchQueue = async () => {
    try {
      const res = await fetch(`${API}/admin/brand-approval-queue`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setQueue(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchQueue(); }, []);

  const handleAction = async (brandId, action) => {
    setProcessing(`${brandId}-${action}`);
    try {
      const res = await fetch(`${API}/admin/approve-brand`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ brand_id: brandId, action })
      });
      if (res.ok) {
        toast.success(action === 'approve' ? 'Brand approved!' : 'Brand rejected');
        fetchQueue();
      }
    } catch {
      toast.error('Action failed');
    } finally {
      setProcessing(null);
    }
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
      <div className="space-y-6" data-testid="admin-brand-approval">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Brand Approval
          </h1>
          <p className="text-zinc-500 mt-1">Review and approve new brand signups.</p>
        </div>

        {queue.length === 0 ? (
          <Card className="border-zinc-200">
            <CardContent className="p-12 text-center">
              <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-zinc-900">All caught up!</h3>
              <p className="text-zinc-500 mt-1">No pending brand applications.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {queue.map((brand) => (
              <Card key={brand.user_id} className="border-zinc-200 overflow-hidden" data-testid={`brand-card-${brand.user_id}`}>
                <CardContent className="p-0">
                  <div className="p-5">
                    <div className="flex items-start gap-4">
                      {brand.profile_picture || brand.logo_url ? (
                        <img
                          src={brand.profile_picture || brand.logo_url}
                          alt={brand.company_name}
                          className="w-14 h-14 rounded-xl object-cover border border-zinc-100"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-[#00D2FF]/10 flex items-center justify-center flex-shrink-0">
                          <Building2 className="w-7 h-7 text-[#00D2FF]" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-zinc-900 text-lg">{brand.company_name || brand.name}</h3>
                          <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 text-xs">Pending</Badge>
                        </div>
                        <p className="text-sm text-zinc-500">{brand.email}</p>
                        {brand.username && <p className="text-xs text-zinc-400">@{brand.username}</p>}
                        {brand.description && (
                          <p className="text-sm text-zinc-600 mt-2 line-clamp-2">{brand.description}</p>
                        )}
                        {brand.website && (
                          <a href={brand.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-[#6C63FF] hover:underline mt-1">
                            <Globe className="w-3.5 h-3.5" />
                            {brand.website}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      {brand.username && (
                        <a href={`/u/${brand.username}`} target="_blank" rel="noopener noreferrer">
                          <Button variant="outline" size="sm" className="gap-1.5 border-[#6C63FF] text-[#6C63FF] hover:bg-[#6C63FF]/5" data-testid={`view-brand-${brand.user_id}`}>
                            <User className="w-4 h-4" />
                            View Profile
                          </Button>
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="bg-zinc-50 border-t border-zinc-100 px-5 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <Clock className="w-3.5 h-3.5" />
                      Applied {brand.created_at ? new Date(brand.created_at).toLocaleDateString() : 'recently'}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="bg-green-600 hover:bg-green-700 text-white"
                        onClick={() => handleAction(brand.user_id, 'approve')}
                        disabled={processing?.startsWith(brand.user_id)}
                        data-testid={`approve-brand-${brand.user_id}`}
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600 border-red-300 hover:bg-red-50"
                        onClick={() => handleAction(brand.user_id, 'reject')}
                        disabled={processing?.startsWith(brand.user_id)}
                        data-testid={`reject-brand-${brand.user_id}`}
                      >
                        <XCircle className="w-4 h-4 mr-1" />
                        Reject
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminBrandApproval;
