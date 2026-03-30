import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  Facebook, 
  Instagram, 
  Youtube, 
  ExternalLink,
  CheckCircle2,
  XCircle,
  User,
  Eye,
  ShieldCheck,
  Link2
} from 'lucide-react';

const TikTokIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

const SocialLinkButton = ({ url, icon, label, color }) => {
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      data-testid={`social-link-${label.toLowerCase()}`}
      className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-all hover:shadow-md ${color}`}
    >
      {icon}
      <span>{label}</span>
      <ExternalLink className="w-3.5 h-3.5 opacity-50" />
    </a>
  );
};

const AdminVerification = () => {
  const { token, API } = useAuth();
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(null);

  useEffect(() => {
    fetchQueue();
  }, []);

  const fetchQueue = async () => {
    try {
      const res = await fetch(`${API}/admin/verification-queue`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setQueue(await res.json());
    } catch (err) {
      console.error('Failed to fetch queue:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (influencerId, action) => {
    setProcessing(`${influencerId}-${action}`);
    try {
      const res = await fetch(`${API}/admin/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          influencer_id: influencerId,
          action
        })
      });

      if (res.ok) {
        toast.success(action === 'reject' ? 'Influencer rejected' : 'Influencer verified!');
        fetchQueue();
      }
    } catch (err) {
      toast.error('Failed to process verification');
    } finally {
      setProcessing(null);
    }
  };

  const hasSocialLinks = (inf) => inf.facebook_url || inf.instagram_url || inf.tiktok_url || inf.youtube_url;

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
      <div className="space-y-6" data-testid="admin-verification">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Verification Queue
          </h1>
          <p className="text-zinc-500 mt-1">Review social media profiles and assign tiers before approving.</p>
        </div>

        {queue.length === 0 ? (
          <Card className="border-zinc-200">
            <CardContent className="p-12 text-center">
              <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-zinc-900">All caught up!</h3>
              <p className="text-zinc-500 mt-1">No pending verifications at the moment.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-5">
            {queue.map((influencer) => (
              <Card key={influencer.user_id} className="border-zinc-200 overflow-hidden" data-testid={`verification-card-${influencer.user_id}`}>
                <CardContent className="p-0">
                  {/* Top section: Profile info */}
                  <div className="p-5 pb-4">
                    <div className="flex items-start gap-4">
                      {influencer.profile_picture ? (
                        <img 
                          src={influencer.profile_picture} 
                          alt={influencer.display_name || influencer.name}
                          className="w-14 h-14 rounded-full object-cover border-2 border-zinc-100"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-full bg-[#6C63FF]/10 flex items-center justify-center flex-shrink-0">
                          <User className="w-7 h-7 text-[#6C63FF]" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-zinc-900 text-lg">{influencer.display_name || influencer.name}</h3>
                          <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 text-xs">
                            Pending
                          </Badge>
                        </div>
                        <p className="text-sm text-zinc-500">{influencer.email}</p>
                        {influencer.username && (
                          <p className="text-xs text-zinc-400 mt-0.5">@{influencer.username}</p>
                        )}
                        {influencer.bio && (
                          <p className="text-sm text-zinc-600 mt-2 line-clamp-2">{influencer.bio}</p>
                        )}
                        {influencer.categories && influencer.categories.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {influencer.categories.map((cat) => (
                              <Badge key={cat} variant="secondary" className="text-xs bg-zinc-100 text-zinc-600">
                                {cat}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                      {/* View Profile Button */}
                      {influencer.username && (
                        <a
                          href={`/u/${influencer.username}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid={`view-profile-${influencer.user_id}`}
                        >
                          <Button variant="outline" size="sm" className="gap-1.5 border-[#6C63FF] text-[#6C63FF] hover:bg-[#6C63FF]/5">
                            <Eye className="w-4 h-4" />
                            View Profile
                          </Button>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Social Links Section */}
                  <div className="px-5 pb-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Link2 className="w-4 h-4 text-zinc-400" />
                      <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Social Media Links</span>
                    </div>
                    {hasSocialLinks(influencer) ? (
                      <div className="flex flex-wrap gap-2">
                        <SocialLinkButton
                          url={influencer.facebook_url}
                          icon={<Facebook className="w-4 h-4" />}
                          label="Facebook"
                          color="border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                        />
                        <SocialLinkButton
                          url={influencer.instagram_url}
                          icon={<Instagram className="w-4 h-4" />}
                          label="Instagram"
                          color="border-pink-200 bg-pink-50 text-pink-700 hover:bg-pink-100"
                        />
                        <SocialLinkButton
                          url={influencer.tiktok_url}
                          icon={<TikTokIcon />}
                          label="TikTok"
                          color="border-zinc-300 bg-zinc-50 text-zinc-800 hover:bg-zinc-100"
                        />
                        <SocialLinkButton
                          url={influencer.youtube_url}
                          icon={<Youtube className="w-4 h-4" />}
                          label="YouTube"
                          color="border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                        />
                      </div>
                    ) : (
                      <p className="text-sm text-zinc-400 italic">No social media links submitted.</p>
                    )}
                  </div>

                  {/* Tier Assignment Footer */}
                  <div className="bg-zinc-50 border-t border-zinc-100 px-5 py-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-zinc-400" />
                        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Assign Tier & Approve</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { action: 'approve_1k', label: '1K+' },
                          { action: 'approve_5k', label: '5K+' },
                          { action: 'approve_10k', label: '10K+' },
                          { action: 'approve_50k', label: '50K+' },
                          { action: 'approve_100k', label: '100K+' },
                        ].map(({ action, label }) => (
                          <Button
                            key={action}
                            size="sm"
                            variant="outline"
                            className="border-green-300 text-green-700 hover:bg-green-100 hover:border-green-400 font-semibold min-w-[56px]"
                            onClick={() => handleVerify(influencer.user_id, action)}
                            disabled={processing?.startsWith(influencer.user_id)}
                            data-testid={`${action.replace('_', '-')}-${influencer.user_id}`}
                          >
                            {label}
                          </Button>
                        ))}
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-300 text-red-600 hover:bg-red-100 hover:border-red-400"
                          onClick={() => handleVerify(influencer.user_id, 'reject')}
                          disabled={processing?.startsWith(influencer.user_id)}
                          data-testid={`reject-${influencer.user_id}`}
                        >
                          <XCircle className="w-4 h-4 mr-1" />
                          Reject
                        </Button>
                      </div>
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

export default AdminVerification;
