import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  Banknote, 
  CheckCircle2, 
  XCircle,
  Clock,
  Smartphone
} from 'lucide-react';

const AdminPayouts = () => {
  const { token, API } = useAuth();
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(null);

  useEffect(() => {
    fetchWithdrawals();
  }, []);

  const fetchWithdrawals = async () => {
    try {
      const res = await fetch(`${API}/admin/withdrawals`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setWithdrawals(await res.json());
    } catch (err) {
      console.error('Failed to fetch withdrawals:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleProcess = async (withdrawalId, action) => {
    setProcessing(withdrawalId);
    try {
      const res = await fetch(`${API}/admin/withdrawals/${withdrawalId}/process`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action })
      });

      if (res.ok) {
        toast.success(action === 'paid' ? 'Withdrawal marked as paid!' : 'Withdrawal rejected');
        fetchWithdrawals();
      }
    } catch (err) {
      toast.error('Failed to process withdrawal');
    } finally {
      setProcessing(null);
    }
  };

  const pendingWithdrawals = withdrawals.filter(w => w.status === 'pending');
  const processedWithdrawals = withdrawals.filter(w => w.status !== 'pending');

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
      <div className="space-y-6" data-testid="admin-payouts">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Payout Management
          </h1>
          <p className="text-zinc-500 mt-1">Process withdrawal requests from influencers.</p>
        </div>

        {/* Pending Withdrawals */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-yellow-500" />
              Pending Withdrawals ({pendingWithdrawals.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pendingWithdrawals.length === 0 ? (
              <div className="text-center py-8 text-zinc-500">
                <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-green-500" />
                <p>No pending withdrawals</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingWithdrawals.map((w) => (
                  <div key={w.withdrawal_id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4 w-full overflow-hidden bg-yellow-50 rounded-xl border border-yellow-200">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-12 h-12 rounded-lg bg-yellow-100 flex items-center justify-center shrink-0">
                        <Banknote className="w-6 h-6 text-yellow-600" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-zinc-900 truncate">{w.user_name}</p>
                        <div className="flex items-center gap-2 text-sm text-zinc-500">
                          <Smartphone className="w-4 h-4 shrink-0" />
                          <span className="truncate">{w.payment_method.toUpperCase()} • {w.payment_number}</span>
                        </div>
                        <p className="text-xs text-zinc-400">
                          Requested: {new Date(w.requested_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-2xl font-bold text-zinc-900">৳{w.amount.toFixed(2)}</span>
                      <div className="flex gap-2 shrink-0">
                        <Button
                          size="sm"
                          className="bg-green-600 hover:bg-green-700"
                          onClick={() => handleProcess(w.withdrawal_id, 'paid')}
                          disabled={processing === w.withdrawal_id}
                          data-testid={`mark-paid-${w.withdrawal_id}`}
                        >
                          <CheckCircle2 className="w-4 h-4 mr-1" />
                          Mark Paid
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-500 text-red-600 hover:bg-red-50"
                          onClick={() => handleProcess(w.withdrawal_id, 'rejected')}
                          disabled={processing === w.withdrawal_id}
                        >
                          <XCircle className="w-4 h-4 mr-1" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Processed Withdrawals */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle>Withdrawal History</CardTitle>
          </CardHeader>
          <CardContent>
            {processedWithdrawals.length === 0 ? (
              <div className="text-center py-8 text-zinc-500">
                <Clock className="w-12 h-12 mx-auto mb-3 text-zinc-300" />
                <p>No processed withdrawals yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {processedWithdrawals.map((w) => (
                  <div key={w.withdrawal_id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-3 w-full overflow-hidden bg-zinc-50 rounded-xl">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                        w.status === 'paid' ? 'bg-green-100' : 'bg-red-100'
                      }`}>
                        {w.status === 'paid' ? (
                          <CheckCircle2 className="w-5 h-5 text-green-600" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-600" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-900 truncate">{w.user_name}</p>
                        <p className="text-sm text-zinc-500 truncate">
                          {w.payment_method.toUpperCase()} • {w.payment_number}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-right">
                        <span className="text-lg font-bold text-zinc-900">৳{w.amount.toFixed(2)}</span>
                        <p className="text-xs text-zinc-400">
                          {w.processed_at ? new Date(w.processed_at).toLocaleDateString() : ''}
                        </p>
                      </div>
                      <Badge className={
                        w.status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }>
                        {w.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default AdminPayouts;
