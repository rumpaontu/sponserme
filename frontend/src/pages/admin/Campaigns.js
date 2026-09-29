import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { 
  Megaphone, Star, StarOff, Clock, CheckCircle2, 
  Search, Banknote, Users, Flame
} from 'lucide-react';

const AdminCampaigns = () => {
  const { token, API } = useAuth();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => { fetchCampaigns(); }, []);

  const fetchCampaigns = async () => {
    try {
      const res = await fetch(`${API}/admin/campaigns`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setCampaigns(await res.json());
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const toggleFeatured = async (campaignId, currentlyFeatured) => {
    setProcessing(campaignId);
    try {
      const res = await fetch(`${API}/admin/campaigns/${campaignId}/feature`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ 
          action: currentlyFeatured ? 'remove' : 'activate',
          days: 7
        })
      });
      if (res.ok) {
        toast.success(currentlyFeatured ? 'Featured status removed' : 'Campaign featured for 7 days!');
        fetchCampaigns();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.detail || 'Failed to update featured status');
      }
    } catch (err) { toast.error('Network error'); }
    finally { setProcessing(null); }
  };

  const filtered = campaigns.filter(c => {
    const matchSearch = !search || c.title?.toLowerCase().includes(search.toLowerCase()) || c.brand_name?.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === 'all' || (filter === 'featured' && c.is_featured) || (filter === 'active' && c.status === 'active') || (filter === 'completed' && c.status !== 'active');
    return matchSearch && matchFilter;
  });

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-[#6C63FF] border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  const featuredCount = campaigns.filter(c => c.is_featured).length;

  return (
    <DashboardLayout>
      <div className="space-y-6" data-testid="admin-campaigns">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Campaign Management
          </h1>
          <p className="text-zinc-500 mt-1">
            {campaigns.length} total campaigns, {featuredCount} featured
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <Input
              placeholder="Search campaigns..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
              data-testid="campaign-search"
            />
          </div>
          <div className="flex gap-2">
            {['all', 'featured', 'active', 'completed'].map(f => (
              <Button
                key={f}
                variant={filter === f ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter(f)}
                className={filter === f ? 'bg-[#6C63FF] hover:bg-[#5952D4]' : ''}
                data-testid={`filter-${f}`}
              >
                {f === 'featured' && <Star className="w-3.5 h-3.5 mr-1" />}
                {f.charAt(0).toUpperCase() + f.slice(1)}
                {f === 'featured' && featuredCount > 0 && (
                  <Badge className="ml-1.5 bg-amber-500 text-white text-xs px-1.5">{featuredCount}</Badge>
                )}
              </Button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <Card className="border-zinc-200">
            <CardContent className="p-12 text-center">
              <Megaphone className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
              <p className="text-zinc-500">No campaigns found</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map(c => {
              const isFeatured = c.is_featured;
              const isExpired = isFeatured && c.featured_until && new Date(c.featured_until) < new Date();
              return (
                <Card 
                  key={c.campaign_id} 
                  className={`border-zinc-200 ${isFeatured && !isExpired ? 'ring-2 ring-amber-400 bg-amber-50/30' : ''}`}
                  data-testid={`campaign-card-${c.campaign_id}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                          isFeatured && !isExpired ? 'bg-amber-100' : 'bg-zinc-100'
                        }`}>
                          {isFeatured && !isExpired ? (
                            <Flame className="w-5 h-5 text-amber-600" />
                          ) : (
                            <Megaphone className="w-5 h-5 text-zinc-500" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-zinc-900 truncate">{c.title}</p>
                            {isFeatured && !isExpired && (
                              <Badge className="bg-amber-100 text-amber-800 text-xs shrink-0">
                                <Star className="w-3 h-3 mr-0.5 fill-amber-500" /> Featured
                              </Badge>
                            )}
                            {isExpired && (
                              <Badge className="bg-zinc-100 text-zinc-500 text-xs shrink-0">Expired</Badge>
                            )}
                            <Badge className={`text-xs shrink-0 ${
                              c.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-zinc-100 text-zinc-600'
                            }`}>{c.status}</Badge>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-zinc-500 mt-0.5">
                            <span>{c.brand_name}</span>
                            <span className="flex items-center gap-1"><Banknote className="w-3 h-3" /> ৳{c.total_budget?.toFixed(0)}</span>
                            <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {c.slots_filled}/{c.slots_available}</span>
                            {isFeatured && c.featured_until && (
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Until {new Date(c.featured_until).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <Button
                        size="sm"
                        variant={isFeatured && !isExpired ? 'outline' : 'default'}
                        className={isFeatured && !isExpired 
                          ? 'border-red-300 text-red-600 hover:bg-red-50' 
                          : 'bg-amber-500 hover:bg-amber-600 text-white'}
                        onClick={() => toggleFeatured(c.campaign_id, isFeatured && !isExpired)}
                        disabled={processing === c.campaign_id || c.status !== 'active'}
                        data-testid={`feature-toggle-${c.campaign_id}`}
                      >
                        {isFeatured && !isExpired ? (
                          <><StarOff className="w-4 h-4 mr-1" /> Remove</>
                        ) : (
                          <><Star className="w-4 h-4 mr-1" /> Feature</>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminCampaigns;
