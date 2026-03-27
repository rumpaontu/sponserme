import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  Clock,
  User
} from 'lucide-react';

const TikTokIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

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

  const getSocialIcon = (url) => {
    if (!url) return null;
    if (url.includes('facebook')) return <Facebook className="w-4 h-4 text-blue-600" />;
    if (url.includes('instagram')) return <Instagram className="w-4 h-4 text-pink-600" />;
    if (url.includes('tiktok')) return <div className="w-4 h-4"><TikTokIcon /></div>;
    if (url.includes('youtube')) return <Youtube className="w-4 h-4 text-red-600" />;
    return null;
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
      <div className="space-y-6" data-testid="admin-verification">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Verification Queue
          </h1>
          <p className="text-zinc-500 mt-1">Review and verify influencer profiles.</p>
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
          <div className="space-y-4">
            {queue.map((influencer) => (
              <Card key={influencer.user_id} className="border-zinc-200">
                <CardContent className="p-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Profile Info */}
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-full bg-[#6C63FF]/10 flex items-center justify-center">
                        <User className="w-6 h-6 text-[#6C63FF]" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-zinc-900">{influencer.name}</h3>
                        <p className="text-sm text-zinc-500">{influencer.email}</p>
                        
                        {/* Social Links */}
                        <div className="flex flex-wrap gap-3 mt-3">
                          {influencer.facebook_url && (
                            <a 
                              href={influencer.facebook_url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-sm text-zinc-600 hover:text-[#6C63FF]"
                            >
                              <Facebook className="w-4 h-4 text-blue-600" />
                              Facebook
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {influencer.instagram_url && (
                            <a 
                              href={influencer.instagram_url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-sm text-zinc-600 hover:text-[#6C63FF]"
                            >
                              <Instagram className="w-4 h-4 text-pink-600" />
                              Instagram
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {influencer.tiktok_url && (
                            <a 
                              href={influencer.tiktok_url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-sm text-zinc-600 hover:text-[#6C63FF]"
                            >
                              <div className="w-4 h-4"><TikTokIcon /></div>
                              TikTok
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {influencer.youtube_url && (
                            <a 
                              href={influencer.youtube_url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-sm text-zinc-600 hover:text-[#6C63FF]"
                            >
                              <Youtube className="w-4 h-4 text-red-600" />
                              YouTube
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>

                        {influencer.bio && (
                          <p className="text-sm text-zinc-600 mt-2 max-w-md">{influencer.bio}</p>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-green-500 text-green-600 hover:bg-green-50"
                        onClick={() => handleVerify(influencer.user_id, 'approve_1k')}
                        disabled={processing?.startsWith(influencer.user_id)}
                        data-testid={`approve-1k-${influencer.user_id}`}
                      >
                        1K+
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-green-500 text-green-600 hover:bg-green-50"
                        onClick={() => handleVerify(influencer.user_id, 'approve_5k')}
                        disabled={processing?.startsWith(influencer.user_id)}
                        data-testid={`approve-5k-${influencer.user_id}`}
                      >
                        5K+
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-green-500 text-green-600 hover:bg-green-50"
                        onClick={() => handleVerify(influencer.user_id, 'approve_10k')}
                        disabled={processing?.startsWith(influencer.user_id)}
                        data-testid={`approve-10k-${influencer.user_id}`}
                      >
                        10K+
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-green-500 text-green-600 hover:bg-green-50"
                        onClick={() => handleVerify(influencer.user_id, 'approve_50k')}
                        disabled={processing?.startsWith(influencer.user_id)}
                        data-testid={`approve-50k-${influencer.user_id}`}
                      >
                        50K+
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-green-500 text-green-600 hover:bg-green-50"
                        onClick={() => handleVerify(influencer.user_id, 'approve_100k')}
                        disabled={processing?.startsWith(influencer.user_id)}
                      >
                        100K+
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-500 text-red-600 hover:bg-red-50"
                        onClick={() => handleVerify(influencer.user_id, 'reject')}
                        disabled={processing?.startsWith(influencer.user_id)}
                        data-testid={`reject-${influencer.user_id}`}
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

export default AdminVerification;
