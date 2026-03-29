import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  ArrowLeft, BarChart3, Users, CheckCircle2, XCircle, Clock,
  TrendingUp, MousePointerClick, Wallet, Target, Loader2, ExternalLink, Eye
} from 'lucide-react';

const CampaignAnalytics = () => {
  const { campaignId } = useParams();
  const { token, API } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const res = await fetch(`${API}/brand/campaigns/${campaignId}/analytics`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) setData(await res.json());
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    };
    fetchAnalytics();
  }, [API, token, campaignId]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-[#6C63FF]" />
        </div>
      </DashboardLayout>
    );
  }

  if (!data) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold text-zinc-900">Campaign not found</h2>
          <Link to="/brand/campaigns"><Button variant="outline" className="mt-4">Back</Button></Link>
        </div>
      </DashboardLayout>
    );
  }

  const { campaign, summary, submissions } = data;

  const statusColor = {
    approved: 'bg-[#10B981] text-white',
    rejected: 'bg-red-500 text-white',
    pending: 'bg-[#F59E0B] text-white'
  };

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6" data-testid="campaign-analytics">
        <Link to="/brand/campaigns">
          <Button variant="ghost" className="mb-2">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Campaigns
          </Button>
        </Link>

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">{campaign.title}</h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge className={campaign.status === 'active' ? 'bg-[#10B981]' : 'bg-zinc-400'}>
                {campaign.status}
              </Badge>
              {campaign.deadline && (
                <span className="text-sm text-zinc-500">Deadline: {new Date(campaign.deadline).toLocaleDateString()}</span>
              )}
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm text-zinc-500">Budget Utilization</p>
            <p className="text-3xl font-bold text-[#6C63FF]">{summary.budget_utilization}%</p>
          </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="border-zinc-200">
            <CardContent className="p-4 text-center">
              <Users className="w-6 h-6 text-[#6C63FF] mx-auto mb-2" />
              <p className="text-2xl font-bold text-zinc-900">{campaign.slots_filled}/{campaign.slots_available}</p>
              <p className="text-xs text-zinc-500">Hired / Slots</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-4 text-center">
              <Target className="w-6 h-6 text-[#00D2FF] mx-auto mb-2" />
              <p className="text-2xl font-bold text-zinc-900">{summary.total_submissions}</p>
              <p className="text-xs text-zinc-500">Total Submissions</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-4 text-center">
              <Wallet className="w-6 h-6 text-[#10B981] mx-auto mb-2" />
              <p className="text-2xl font-bold text-[#10B981]">৳{summary.total_paid.toFixed(0)}</p>
              <p className="text-xs text-zinc-500">Total Paid</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-4 text-center">
              <MousePointerClick className="w-6 h-6 text-[#F59E0B] mx-auto mb-2" />
              <p className="text-2xl font-bold text-[#F59E0B]">{summary.total_clicks}</p>
              <p className="text-xs text-zinc-500">Total Clicks</p>
            </CardContent>
          </Card>
        </div>

        {/* Budget & Approval Stats */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* Budget Card */}
          <Card className="border-zinc-200">
            <CardHeader><CardTitle className="text-base">Budget Overview</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-zinc-500">Spent</span>
                  <span className="font-medium">৳{campaign.budget_spent.toFixed(0)} / ৳{campaign.total_budget.toFixed(0)}</span>
                </div>
                <Progress value={summary.budget_utilization} className="h-3" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-[#10B981]/10 rounded-lg text-center">
                  <p className="text-lg font-bold text-[#10B981]">৳{campaign.budget_spent.toFixed(0)}</p>
                  <p className="text-xs text-zinc-500">Spent</p>
                </div>
                <div className="p-3 bg-[#00D2FF]/10 rounded-lg text-center">
                  <p className="text-lg font-bold text-[#00D2FF]">৳{campaign.remaining_budget.toFixed(0)}</p>
                  <p className="text-xs text-zinc-500">Remaining</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* AI & Approval Stats */}
          <Card className="border-zinc-200">
            <CardHeader><CardTitle className="text-base">Verification Stats</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-zinc-600 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981]" /> Approved
                  </span>
                  <span className="font-bold text-[#10B981]">{summary.approved}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-zinc-600 flex items-center gap-2">
                    <XCircle className="w-4 h-4 text-red-500" /> Rejected
                  </span>
                  <span className="font-bold text-red-500">{summary.rejected}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-zinc-600 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#F59E0B]" /> Pending
                  </span>
                  <span className="font-bold text-[#F59E0B]">{summary.pending}</span>
                </div>
              </div>
              <hr className="border-zinc-100" />
              <p className="text-xs font-medium text-zinc-500 uppercase">AI Verification</p>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 bg-[#10B981]/10 rounded-lg">
                  <p className="text-lg font-bold text-[#10B981]">{summary.ai_approved}</p>
                  <p className="text-[10px] text-zinc-500">AI Pass</p>
                </div>
                <div className="p-2 bg-red-50 rounded-lg">
                  <p className="text-lg font-bold text-red-500">{summary.ai_rejected}</p>
                  <p className="text-[10px] text-zinc-500">AI Fail</p>
                </div>
                <div className="p-2 bg-[#F59E0B]/10 rounded-lg">
                  <p className="text-lg font-bold text-[#F59E0B]">{summary.ai_pending}</p>
                  <p className="text-[10px] text-zinc-500">Pending</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Submissions Table */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle className="text-base">Submissions ({submissions.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {submissions.length === 0 ? (
              <p className="text-sm text-zinc-500 text-center py-6">No submissions yet</p>
            ) : (
              <div className="space-y-3">
                {submissions.map(sub => (
                  <div key={sub.submission_id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-zinc-50 rounded-xl gap-3" data-testid={`sub-row-${sub.submission_id}`}>
                    <div className="flex items-center gap-3">
                      <Link to={`/profile/influencer/${sub.influencer_id}`} className="font-medium text-[#6C63FF] hover:underline text-sm flex items-center gap-1">
                        {sub.influencer_name} <ExternalLink className="w-3 h-3" />
                      </Link>
                      <Badge className={`text-xs ${statusColor[sub.status] || 'bg-zinc-400'}`}>
                        {sub.status}
                      </Badge>
                      {sub.ai_status && sub.ai_status !== 'pending' && (
                        <Badge variant="outline" className={`text-xs ${sub.ai_status === 'approved' ? 'border-[#10B981] text-[#10B981]' : 'border-red-400 text-red-500'}`}>
                          AI: {sub.ai_status} {sub.ai_result?.confidence ? `(${sub.ai_result.confidence}%)` : ''}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      {sub.screenshot_url && (
                        <a href={sub.screenshot_url} target="_blank" rel="noopener noreferrer" className="text-[#00D2FF] hover:underline flex items-center gap-1">
                          <Eye className="w-3 h-3" /> Screenshot
                        </a>
                      )}
                      {sub.clicks > 0 && (
                        <span className="text-zinc-500">{sub.clicks} clicks</span>
                      )}
                      {sub.amount_earned > 0 && (
                        <span className="font-medium text-[#10B981]">৳{sub.amount_earned.toFixed(0)}</span>
                      )}
                      <span className="text-xs text-zinc-400">{new Date(sub.submitted_at).toLocaleDateString()}</span>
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

export default CampaignAnalytics;
