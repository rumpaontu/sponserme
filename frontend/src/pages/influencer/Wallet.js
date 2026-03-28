import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { 
  Wallet as WalletIcon, 
  TrendingUp, 
  ArrowDownToLine, 
  Clock, 
  CheckCircle2,
  XCircle,
  Smartphone,
  Loader2,
  Gift,
  Copy,
  Share2,
  Users
} from 'lucide-react';

const InfluencerWallet = () => {
  const { token, API, user } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [withdrawals, setWithdrawals] = useState([]);
  const [referralStats, setReferralStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [withdrawing, setWithdrawing] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [withdrawData, setWithdrawData] = useState({
    amount: '',
    payment_method: '',
    payment_number: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [walletRes, withdrawalsRes, referralRes] = await Promise.all([
        fetch(`${API}/wallet`, { headers }),
        fetch(`${API}/wallet/withdrawals`, { headers }),
        fetch(`${API}/referral/stats`, { headers })
      ]);

      if (walletRes.ok) setWallet(await walletRes.json());
      if (withdrawalsRes.ok) setWithdrawals(await withdrawalsRes.json());
      if (referralRes.ok) setReferralStats(await referralRes.json());
    } catch (err) {
      console.error('Failed to fetch wallet:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async () => {
    if (!withdrawData.amount || !withdrawData.payment_method || !withdrawData.payment_number) {
      toast.error('Please fill all fields');
      return;
    }

    if (parseFloat(withdrawData.amount) > (wallet?.balance || 0)) {
      toast.error('Insufficient balance');
      return;
    }

    setWithdrawing(true);
    try {
      const res = await fetch(`${API}/wallet/withdraw`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          amount: parseFloat(withdrawData.amount),
          payment_method: withdrawData.payment_method,
          payment_number: withdrawData.payment_number
        })
      });

      if (res.ok) {
        toast.success('Withdrawal request submitted!');
        setDialogOpen(false);
        setWithdrawData({ amount: '', payment_method: '', payment_number: '' });
        fetchData();
      } else {
        const error = await res.json();
        throw new Error(error.detail || 'Withdrawal failed');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setWithdrawing(false);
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

  const stats = [
    { 
      label: 'Available Balance', 
      value: `$${wallet?.balance?.toFixed(2) || '0.00'}`, 
      icon: WalletIcon,
      color: 'text-[#10B981]',
      bg: 'bg-[#10B981]/10'
    },
    { 
      label: 'Total Earned', 
      value: `$${wallet?.total_earned?.toFixed(2) || '0.00'}`, 
      icon: TrendingUp,
      color: 'text-[#6C63FF]',
      bg: 'bg-[#6C63FF]/10'
    },
    { 
      label: 'Total Withdrawn', 
      value: `$${wallet?.total_withdrawn?.toFixed(2) || '0.00'}`, 
      icon: ArrowDownToLine,
      color: 'text-[#00D2FF]',
      bg: 'bg-[#00D2FF]/10'
    },
    { 
      label: 'Pending Withdrawal', 
      value: `$${wallet?.pending_withdrawal?.toFixed(2) || '0.00'}`, 
      icon: Clock,
      color: 'text-[#F59E0B]',
      bg: 'bg-[#F59E0B]/10'
    }
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6" data-testid="influencer-wallet">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
              My Wallet
            </h1>
            <p className="text-zinc-500 mt-1">Track your earnings and request withdrawals.</p>
          </div>

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button 
                className="bg-[#6C63FF] hover:bg-[#5952D4]"
                disabled={(wallet?.balance || 0) === 0}
                data-testid="withdraw-btn"
              >
                <ArrowDownToLine className="w-4 h-4 mr-2" />
                Withdraw
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Request Withdrawal</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <Label>Amount ($)</Label>
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={withdrawData.amount}
                    onChange={(e) => setWithdrawData({ ...withdrawData, amount: e.target.value })}
                    max={wallet?.balance}
                    className="mt-1"
                    data-testid="withdraw-amount-input"
                  />
                  <p className="text-xs text-zinc-500 mt-1">Available: ${wallet?.balance?.toFixed(2)}</p>
                </div>

                <div>
                  <Label>Payment Method</Label>
                  <Select
                    value={withdrawData.payment_method}
                    onValueChange={(value) => setWithdrawData({ ...withdrawData, payment_method: value })}
                  >
                    <SelectTrigger className="mt-1" data-testid="payment-method-select">
                      <SelectValue placeholder="Select method" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bkash">bKash</SelectItem>
                      <SelectItem value="nagad">Nagad</SelectItem>
                      <SelectItem value="rocket">Rocket</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Mobile Number</Label>
                  <div className="relative mt-1">
                    <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <Input
                      placeholder="01XXXXXXXXX"
                      value={withdrawData.payment_number}
                      onChange={(e) => setWithdrawData({ ...withdrawData, payment_number: e.target.value })}
                      className="pl-10"
                      data-testid="payment-number-input"
                    />
                  </div>
                </div>

                <Button 
                  onClick={handleWithdraw}
                  disabled={withdrawing}
                  className="w-full bg-[#6C63FF] hover:bg-[#5952D4]"
                  data-testid="confirm-withdraw-btn"
                >
                  {withdrawing ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    'Request Withdrawal'
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat, i) => (
            <Card key={i} className="border-zinc-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-zinc-500">{stat.label}</p>
                    <p className="text-2xl font-bold text-zinc-900 mt-1">{stat.value}</p>
                  </div>
                  <div className={`w-12 h-12 rounded-xl ${stat.bg} flex items-center justify-center`}>
                    <stat.icon className={`w-6 h-6 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Referral Section */}
        {referralStats && (
          <Card className="border-zinc-200" data-testid="referral-section">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#6C63FF]" />
                Referral Program
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Referral Code */}
              <div className="p-4 bg-[#6C63FF]/5 rounded-xl">
                <p className="text-sm text-zinc-600 mb-2">Your Referral Code</p>
                <div className="flex items-center gap-3">
                  <code className="text-xl font-bold text-[#6C63FF] tracking-wider" data-testid="referral-code">
                    {referralStats.referral_code}
                  </code>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(referralStats.referral_code);
                      toast.success('Referral code copied!');
                    }}
                    data-testid="copy-referral-code"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const url = `${window.location.origin}/register?ref=${referralStats.referral_code}`;
                      navigator.clipboard.writeText(url);
                      toast.success('Referral link copied!');
                    }}
                    data-testid="share-referral-link"
                  >
                    <Share2 className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-xs text-zinc-400 mt-2">
                  Refer brands (2% bonus) or influencers (1% bonus) from their earnings!
                </p>
              </div>

              {/* Referral Stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center p-3 bg-zinc-50 rounded-lg">
                  <p className="text-2xl font-bold text-zinc-900">{referralStats.total_referrals}</p>
                  <p className="text-xs text-zinc-500">Total Referrals</p>
                </div>
                <div className="text-center p-3 bg-zinc-50 rounded-lg">
                  <p className="text-2xl font-bold text-[#10B981]">${referralStats.total_bonus_earned.toFixed(2)}</p>
                  <p className="text-xs text-zinc-500">Total Bonus</p>
                </div>
                <div className="text-center p-3 bg-zinc-50 rounded-lg">
                  <p className="text-2xl font-bold text-[#6C63FF]">${referralStats.referral_earnings_balance.toFixed(2)}</p>
                  <p className="text-xs text-zinc-500">Balance</p>
                </div>
              </div>

              {/* Referred Users */}
              {referralStats.referred_users?.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-zinc-700 mb-2 flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    People you referred
                  </p>
                  <div className="space-y-2">
                    {referralStats.referred_users.map((u) => (
                      <div key={u.user_id} className="flex items-center justify-between p-2 bg-zinc-50 rounded-lg text-sm">
                        <span className="text-zinc-700">{u.name}</span>
                        <Badge variant="outline" className="capitalize text-xs">{u.role}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Withdrawal History */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle>Withdrawal History</CardTitle>
          </CardHeader>
          <CardContent>
            {withdrawals.length === 0 ? (
              <div className="text-center py-8 text-zinc-500">
                <Clock className="w-12 h-12 mx-auto mb-3 text-zinc-300" />
                <p>No withdrawals yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {withdrawals.map((w) => (
                  <div key={w.withdrawal_id} className="flex items-center justify-between p-4 bg-zinc-50 rounded-xl">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        w.status === 'paid' ? 'bg-green-100' :
                        w.status === 'rejected' ? 'bg-red-100' :
                        'bg-yellow-100'
                      }`}>
                        {w.status === 'paid' ? <CheckCircle2 className="w-5 h-5 text-green-600" /> :
                         w.status === 'rejected' ? <XCircle className="w-5 h-5 text-red-600" /> :
                         <Clock className="w-5 h-5 text-yellow-600" />}
                      </div>
                      <div>
                        <p className="font-medium text-zinc-900">${w.amount.toFixed(2)}</p>
                        <p className="text-sm text-zinc-500">
                          {w.payment_method.toUpperCase()} • {w.payment_number}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge className={
                        w.status === 'paid' ? 'bg-green-100 text-green-800' :
                        w.status === 'rejected' ? 'bg-red-100 text-red-800' :
                        'bg-yellow-100 text-yellow-800'
                      }>
                        {w.status}
                      </Badge>
                      <p className="text-xs text-zinc-400 mt-1">
                        {new Date(w.requested_at).toLocaleDateString()}
                      </p>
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

export default InfluencerWallet;
