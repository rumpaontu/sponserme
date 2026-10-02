import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import {
  Search, Filter, Users, CheckCircle2, TrendingUp, Target,
  Facebook, Instagram, Youtube, ExternalLink, Send, Loader2,
  ChevronDown, X, BarChart3
} from 'lucide-react';

const CATEGORIES = [
  "Fashion", "Beauty", "Tech", "Gaming", "Food", "Fitness",
  "Travel", "Lifestyle", "Education", "Music", "Comedy", "Business",
  "Health", "Photography", "Art", "Sports", "Finance", "Entertainment"
];
const TIERS = ["1k+", "5k+", "10k+", "50k+", "100k+"];

const InfluencerDirectory = () => {
  const { token, API } = useAuth();
  const [influencers, setInfluencers] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [tier, setTier] = useState('');
  const [sortBy, setSortBy] = useState('success_rate');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);

  const headers = { Authorization: `Bearer ${token}` };

  const fetchInfluencers = useCallback(async () => {
    setLoading(true);
    try {
      let url = `${API}/brand/directory?page=${page}&limit=20&sort_by=${sortBy}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (category) url += `&category=${encodeURIComponent(category)}`;
      if (tier) url += `&tier=${encodeURIComponent(tier)}`;

      const res = await fetch(url, { headers });
      if (res.ok) {
        const data = await res.json();
        setInfluencers(data.influencers);
        setTotal(data.total);
        setHasMore(data.has_more);
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, [API, token, page, search, category, tier, sortBy]);

  useEffect(() => { fetchInfluencers(); }, [fetchInfluencers]);

  useEffect(() => {
    const fetchCampaigns = async () => {
      try {
        const res = await fetch(`${API}/brand/campaigns`, { headers });
        if (res.ok) {
          const data = await res.json();
          setCampaigns(data.filter(c => c.status === 'active'));
        }
      } catch (err) { console.error(err); }
    };
    fetchCampaigns();
  }, [API, token]);

  const handleInvite = async (influencerId, campaignId) => {
    try {
      const res = await fetch(`${API}/brand/invite`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ influencer_id: influencerId, campaign_id: campaignId })
      });
      const data = await res.json();
      if (res.ok) toast.success('Invitation sent!');
      else toast.error(data.detail || 'Failed to invite');
    } catch (err) { toast.error('Something went wrong'); }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6" data-testid="influencer-directory">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Influencer Directory</h1>
          <p className="text-zinc-500 text-sm mt-1">Find and invite verified influencers to your campaigns</p>
        </div>

        {/* Search & Filters */}
        <Card className="border-zinc-200">
          <CardContent className="p-4">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <Input
                  placeholder="Search influencers..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  className="pl-10 h-10"
                  data-testid="directory-search"
                />
              </div>
              <select
                value={category}
                onChange={(e) => { setCategory(e.target.value); setPage(1); }}
                className="h-10 rounded-md border border-zinc-200 px-3 text-sm bg-white min-w-[140px]"
                data-testid="filter-category"
              >
                <option value="">All Categories</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select
                value={tier}
                onChange={(e) => { setTier(e.target.value); setPage(1); }}
                className="h-10 rounded-md border border-zinc-200 px-3 text-sm bg-white min-w-[120px]"
                data-testid="filter-tier"
              >
                <option value="">All Tiers</option>
                {TIERS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <select
                value={sortBy}
                onChange={(e) => { setSortBy(e.target.value); setPage(1); }}
                className="h-10 rounded-md border border-zinc-200 px-3 text-sm bg-white min-w-[150px]"
                data-testid="sort-by"
              >
                <option value="success_rate">Success Rate</option>
                <option value="completed">Most Completed</option>
                <option value="earned">Top Earners</option>
              </select>
            </div>
            <div className="flex items-center justify-between mt-3">
              <p className="text-sm text-zinc-500">{total} verified influencers found</p>
              {(search || category || tier) && (
                <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setCategory(''); setTier(''); setPage(1); }}>
                  <X className="w-4 h-4 mr-1" /> Clear filters
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-[#6C63FF]" />
          </div>
        ) : influencers.length === 0 ? (
          <Card className="border-zinc-200">
            <CardContent className="p-12 text-center">
              <Users className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-zinc-700">No influencers found</h3>
              <p className="text-sm text-zinc-500 mt-1">Try adjusting your filters</p>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {influencers.map(inf => (
                <InfluencerCard
                  key={inf.user_id}
                  influencer={inf}
                  campaigns={campaigns}
                  onInvite={handleInvite}
                />
              ))}
            </div>
            {hasMore && (
              <div className="text-center">
                <Button variant="outline" onClick={() => setPage(p => p + 1)} data-testid="load-more-directory">
                  Load More
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

const InfluencerCard = ({ influencer, campaigns, onInvite }) => {
  const inf = influencer;
  const socials = Object.entries(inf.social_links || {}).filter(([, v]) => v);

  return (
    <Card className="border-zinc-200 hover:shadow-md transition-shadow" data-testid={`inf-card-${inf.user_id}`}>
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          <Link to={`/profile/influencer/${inf.user_id}`}>
            <Avatar className="w-14 h-14">
              <AvatarImage src={inf.profile_picture} />
              <AvatarFallback className="bg-[#6C63FF] text-white text-lg">
                {inf.display_name?.charAt(0)?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </Link>
          <div className="flex-1 min-w-0">
            <Link to={`/profile/influencer/${inf.user_id}`} className="hover:text-[#6C63FF] transition-colors">
              <h3 className="font-semibold text-zinc-900 truncate">{inf.display_name}</h3>
            </Link>
            <div className="flex items-center gap-2 mt-1">
              <Badge
                className="text-xs text-white border-0"
                style={{ backgroundColor: inf.tier_color || '#6C63FF' }}
              >
                {inf.tier_label || inf.follower_tier}
              </Badge>
              <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
            </div>
          </div>
        </div>

        {inf.bio && <p className="text-sm text-zinc-500 mt-3 line-clamp-2">{inf.bio}</p>}

        {/* Categories */}
        {inf.categories?.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {inf.categories.slice(0, 3).map(c => (
              <Badge key={c} className="bg-[#00D2FF]/10 text-[#00D2FF] text-[10px]">{c}</Badge>
            ))}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 mt-3 text-center">
          <div className="p-2 bg-zinc-50 rounded-lg">
            <p className="text-lg font-bold text-zinc-900">{inf.stats.total_completed}</p>
            <p className="text-[10px] text-zinc-500">Completed</p>
          </div>
          <div className="p-2 bg-zinc-50 rounded-lg">
            <p className="text-lg font-bold text-[#10B981]">{inf.stats.success_rate}%</p>
            <p className="text-[10px] text-zinc-500">Success</p>
          </div>
          <div className="p-2 bg-zinc-50 rounded-lg">
            <p className="text-lg font-bold text-[#6C63FF]">৳{inf.stats.total_earned.toFixed(0)}</p>
            <p className="text-[10px] text-zinc-500">Earned</p>
          </div>
        </div>

        {/* Social Links */}
        {socials.length > 0 && (
          <div className="flex gap-2 mt-3">
            {socials.map(([platform, url]) => (
              <a key={platform} href={url} target="_blank" rel="noopener noreferrer"
                className="w-8 h-8 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-500 hover:text-[#6C63FF] hover:bg-[#6C63FF]/10 transition-colors">
                {platform === 'facebook' && <Facebook className="w-4 h-4" />}
                {platform === 'instagram' && <Instagram className="w-4 h-4" />}
                {platform === 'youtube' && <Youtube className="w-4 h-4" />}
                {platform === 'tiktok' && <span className="text-xs font-bold">TT</span>}
              </a>
            ))}
          </div>
        )}

        {/* Invite Button */}
        <Dialog>
          <DialogTrigger asChild>
            <Button className="w-full mt-3 bg-[#6C63FF] hover:bg-[#5952D4]" size="sm" data-testid={`invite-btn-${inf.user_id}`}>
              <Send className="w-4 h-4 mr-1" />
              Invite to Campaign
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite {inf.display_name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 mt-2">
              {campaigns.length === 0 ? (
                <p className="text-sm text-zinc-500">No active campaigns. Create a campaign first.</p>
              ) : (
                campaigns.map(c => (
                  <button
                    key={c.campaign_id}
                    onClick={() => onInvite(inf.user_id, c.campaign_id)}
                    className="w-full text-left p-3 bg-zinc-50 hover:bg-[#6C63FF]/5 rounded-xl transition-colors flex items-center justify-between"
                    data-testid={`invite-campaign-${c.campaign_id}`}
                  >
                    <div>
                      <p className="font-medium text-zinc-900 text-sm">{c.title}</p>
                      <p className="text-xs text-zinc-500">{c.payment_model === 'fixed' ? `৳${c.fixed_pay_amount}` : `${c.commission_percentage}%`} per task</p>
                    </div>
                    <Send className="w-4 h-4 text-[#6C63FF]" />
                  </button>
                ))
              )}
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default InfluencerDirectory;
