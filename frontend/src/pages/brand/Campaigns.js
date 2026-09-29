import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { 
  PlusCircle, 
  Users, 
  Banknote, 
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  Facebook,
  Instagram,
  Youtube,
  BarChart3,
  Star,
  Flame,
  Loader2
} from 'lucide-react';

const TikTokIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

const getPlatformIcon = (platform) => {
  switch (platform) {
    case 'facebook': return <Facebook className="w-4 h-4" />;
    case 'instagram': return <Instagram className="w-4 h-4" />;
    case 'youtube': return <Youtube className="w-4 h-4" />;
    case 'tiktok': return <TikTokIcon />;
    default: return null;
  }
};

const getPlatformColor = (platform) => {
  switch (platform) {
    case 'facebook': return 'bg-blue-600';
    case 'instagram': return 'bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400';
    case 'youtube': return 'bg-red-600';
    case 'tiktok': return 'bg-black';
    default: return 'bg-zinc-400';
  }
};

const BrandCampaigns = () => {
  const { token, API } = useAuth();
  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(null);
  const [boosting, setBoosting] = useState(null);
  const [featuredFee, setFeaturedFee] = useState(null);

  useEffect(() => {
    fetchCampaigns();
    fetchFeaturedFee();
  }, []);

  const fetchFeaturedFee = async () => {
    try {
      const res = await fetch(`${API}/brand/featured-fee`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFeaturedFee(data.featured_campaign_fee);
      }
    } catch (err) { console.error(err); }
  };

  const fetchCampaigns = async () => {
    try {
      const res = await fetch(`${API}/brand/campaigns`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setCampaigns(await res.json());
    } catch (err) {
      console.error('Failed to fetch campaigns:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubmissions = async (campaignId) => {
    try {
      const res = await fetch(`${API}/brand/campaigns/${campaignId}/submissions`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setSubmissions(await res.json());
    } catch (err) {
      console.error('Failed to fetch submissions:', err);
    }
  };

  const handleApprove = async (submissionId) => {
    setApproving(submissionId);
    try {
      const res = await fetch(`${API}/brand/submissions/${submissionId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        toast.success(`Submission approved! ৳${data.amount_paid?.toFixed(2)} paid to influencer.`);
        fetchSubmissions(selectedCampaign.campaign_id);
      }
    } catch (err) {
      toast.error('Failed to approve submission');
    } finally {
      setApproving(null);
    }
  };

  const handleBoostCampaign = async (campaignId) => {
    if (!window.confirm(`Boost this campaign for 7 days? Fee: ৳${featuredFee?.toFixed(0) || 500}`)) return;
    setBoosting(campaignId);
    try {
      const res = await fetch(`${API}/brand/campaigns/${campaignId}/feature`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ days: 7 })
      });
      if (res.ok) {
        toast.success('Campaign boosted! It will appear at the top of the feed.');
        fetchCampaigns();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.detail || 'Failed to boost campaign');
      }
    } catch (err) { toast.error('Network error'); }
    finally { setBoosting(null); }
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
      <div className="space-y-6" data-testid="brand-campaigns">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
              My Campaigns
            </h1>
            <p className="text-zinc-500 mt-1">Manage your influencer marketing campaigns.</p>
          </div>
          <Link to="/brand/campaigns/new">
            <Button className="bg-[#6C63FF] hover:bg-[#5952D4]" data-testid="new-campaign-btn">
              <PlusCircle className="w-4 h-4 mr-2" />
              New Campaign
            </Button>
          </Link>
        </div>

        {campaigns.length === 0 ? (
          <Card className="border-zinc-200">
            <CardContent className="p-12 text-center">
              <div className="w-16 h-16 rounded-full bg-zinc-100 flex items-center justify-center mx-auto mb-4">
                <Clock className="w-8 h-8 text-zinc-400" />
              </div>
              <h3 className="text-lg font-semibold text-zinc-900">No campaigns yet</h3>
              <p className="text-zinc-500 mt-1 mb-4">Create your first campaign to start reaching influencers</p>
              <Link to="/brand/campaigns/new">
                <Button className="bg-[#6C63FF] hover:bg-[#5952D4]">
                  Create Campaign
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {campaigns.map((campaign) => (
              <Card key={campaign.campaign_id} className={`border-zinc-200 card-hover ${campaign.is_featured ? 'ring-2 ring-amber-400' : ''}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">{campaign.title}</CardTitle>
                      {campaign.is_featured && (
                        <Badge className="bg-amber-100 text-amber-800 text-xs" data-testid={`featured-badge-${campaign.campaign_id}`}>
                          <Flame className="w-3 h-3 mr-0.5" /> Boosted
                        </Badge>
                      )}
                    </div>
                    <Badge className={
                      campaign.status === 'active' ? 'bg-green-100 text-green-800' :
                      campaign.status === 'completed' ? 'bg-blue-100 text-blue-800' :
                      'bg-yellow-100 text-yellow-800'
                    }>
                      {campaign.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-zinc-600 line-clamp-2 mb-4">{campaign.description}</p>
                  
                  {/* Platforms */}
                  <div className="flex items-center gap-2 mb-4">
                    {campaign.platforms?.map(p => (
                      <div key={p} className={`w-7 h-7 rounded-lg ${getPlatformColor(p)} flex items-center justify-center text-white`}>
                        {getPlatformIcon(p)}
                      </div>
                    ))}
                    <span className="text-xs text-zinc-500 ml-2">Min {campaign.min_follower_tier}</span>
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-3 py-3 border-t border-zinc-100">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-zinc-400" />
                      <span className="text-sm text-zinc-700">
                        {campaign.slots_filled}/{campaign.slots_available}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Banknote className="w-4 h-4 text-zinc-400" />
                      <span className="text-sm text-zinc-700">
                        {campaign.payment_model === 'fixed' 
                          ? `৳${campaign.fixed_pay_amount}` 
                          : `${campaign.commission_percentage}%`}
                      </span>
                    </div>
                  </div>

                  {/* Budget Progress */}
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-zinc-500 mb-1">
                      <span>Budget Used</span>
                      <span>৳{(campaign.total_budget - campaign.remaining_budget).toFixed(2)} / ৳{campaign.total_budget.toFixed(2)}</span>
                    </div>
                    <div className="h-2 bg-zinc-100 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-[#6C63FF] to-[#00D2FF]"
                        style={{ width: `${((campaign.total_budget - campaign.remaining_budget) / campaign.total_budget) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 mt-3">
                    <Link to={`/brand/campaigns/${campaign.campaign_id}/analytics`} className="flex-1">
                      <Button variant="outline" className="w-full" size="sm" data-testid={`analytics-btn-${campaign.campaign_id}`}>
                        <BarChart3 className="w-4 h-4 mr-1" />
                        Analytics
                      </Button>
                    </Link>

                    {campaign.status === 'active' && !campaign.is_featured && (
                      <Button
                        size="sm"
                        className="bg-amber-500 hover:bg-amber-600 text-white"
                        onClick={() => handleBoostCampaign(campaign.campaign_id)}
                        disabled={boosting === campaign.campaign_id}
                        data-testid={`boost-btn-${campaign.campaign_id}`}
                      >
                        {boosting === campaign.campaign_id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <><Star className="w-4 h-4 mr-1" /> Boost</>
                        )}
                      </Button>
                    )}

                  {/* View Submissions */}
                  <Dialog onOpenChange={(open) => {
                    if (open) {
                      setSelectedCampaign(campaign);
                      fetchSubmissions(campaign.campaign_id);
                    }
                  }}>
                    <DialogTrigger asChild>
                      <Button variant="outline" className="flex-1" size="sm" data-testid={`view-submissions-${campaign.campaign_id}`}>
                        <Eye className="w-4 h-4 mr-1" />
                        Submissions ({campaign.slots_filled})
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>Submissions for "{campaign.title}"</DialogTitle>
                      </DialogHeader>
                      <div className="mt-4 max-h-96 overflow-y-auto">
                        {submissions.length === 0 ? (
                          <p className="text-center text-zinc-500 py-8">No submissions yet</p>
                        ) : (
                          <div className="space-y-3">
                            {submissions.map((sub) => (
                              <div key={sub.submission_id} className="flex items-center justify-between p-4 bg-zinc-50 rounded-xl">
                                <div>
                                  <Link 
                                    to={`/profile/influencer/${sub.influencer_id}`}
                                    className="font-medium text-[#6C63FF] hover:underline inline-flex items-center gap-1"
                                    data-testid={`influencer-profile-link-${sub.submission_id}`}
                                  >
                                    {sub.influencer_name}
                                    <Eye className="w-3 h-3" />
                                  </Link>
                                  <p className="text-sm text-zinc-500">
                                    {new Date(sub.submitted_at).toLocaleDateString()}
                                  </p>
                                  {sub.ai_verification_result && (
                                    <p className="text-xs text-zinc-400 mt-1">
                                      AI: {sub.ai_verification_status} ({sub.ai_verification_result.confidence}% confidence)
                                    </p>
                                  )}
                                  {sub.screenshot_url && (
                                    <a href={sub.screenshot_url} target="_blank" rel="noopener noreferrer" className="text-xs text-[#00D2FF] hover:underline mt-1 block" data-testid={`screenshot-link-${sub.submission_id}`}>
                                      View Screenshot
                                    </a>
                                  )}
                                  {sub.tracking_link && (
                                    <p className="text-xs text-zinc-400 mt-1">
                                      Clicks: {sub.clicks || 0}
                                    </p>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  {sub.status === 'pending' ? (
                                    <Button 
                                      size="sm" 
                                      className="bg-[#10B981] hover:bg-[#059669]"
                                      onClick={() => handleApprove(sub.submission_id)}
                                      disabled={approving === sub.submission_id}
                                    >
                                      {approving === sub.submission_id ? (
                                        <Clock className="w-4 h-4 animate-spin" />
                                      ) : (
                                        <CheckCircle2 className="w-4 h-4 mr-1" />
                                      )}
                                      Approve
                                    </Button>
                                  ) : (
                                    <Badge className={
                                      sub.status === 'approved' ? 'bg-green-100 text-green-800' :
                                      'bg-red-100 text-red-800'
                                    }>
                                      {sub.status}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </DialogContent>
                  </Dialog>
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

export default BrandCampaigns;
