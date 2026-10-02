import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Sparkles, CheckCircle2, Calendar, Target, TrendingUp, BarChart3,
  Facebook, Instagram, Youtube, ExternalLink, Award, Briefcase, Loader2, Share2, Copy
} from 'lucide-react';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const socialConfig = {
  facebook: { icon: Facebook, color: 'bg-blue-600', label: 'Facebook' },
  instagram: { icon: Instagram, color: 'bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400', label: 'Instagram' },
  youtube: { icon: Youtube, color: 'bg-red-600', label: 'YouTube' },
  tiktok: { icon: () => <span className="text-xs font-bold">TT</span>, color: 'bg-black', label: 'TikTok' }
};

const PublicPortfolio = () => {
  const { username } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchPortfolio = async () => {
      try {
        const res = await fetch(`${API}/u/${username}`);
        if (res.ok) setProfile(await res.json());
        else setError('Profile not found');
      } catch (err) { setError('Failed to load'); }
      finally { setLoading(false); }
    };
    fetchPortfolio();
  }, [username]);

  const shareUrl = window.location.href;

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#6C63FF]" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center">
        <Card className="w-full max-w-md border-zinc-200">
          <CardContent className="p-12 text-center">
            <h2 className="text-xl font-semibold text-zinc-900">Profile not found</h2>
            <p className="text-zinc-500 mt-2">The username "{username}" doesn't exist.</p>
            <Link to="/"><Button className="mt-4 bg-[#6C63FF]">Go Home</Button></Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (profile.type === 'influencer') return <InfluencerPortfolio profile={profile} shareUrl={shareUrl} />;
  if (profile.type === 'brand') return <BrandPortfolio profile={profile} shareUrl={shareUrl} />;
  return null;
};

const InfluencerPortfolio = ({ profile, shareUrl }) => {
  const socials = Object.entries(profile.social_links || {}).filter(([, v]) => v);

  return (
    <div className="min-h-screen bg-zinc-50" data-testid="public-portfolio">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#6C63FF] to-[#00D2FF] py-4 px-6">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-white" />
            <span className="text-white font-bold text-lg" style={{ fontFamily: 'Outfit, sans-serif' }}>SponsorMe</span>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            className="text-white hover:bg-white/20"
            onClick={() => { navigator.clipboard.writeText(shareUrl); toast.success('Link copied!'); }}
            data-testid="share-portfolio-btn"
          >
            <Share2 className="w-4 h-4 mr-1" /> Share
          </Button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* Profile Card */}
        <Card className="border-zinc-200 overflow-hidden">
          <div className="h-20 bg-gradient-to-r from-[#6C63FF]/20 to-[#00D2FF]/20" />
          <CardContent className="pt-0 relative">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-10">
              <Avatar className="w-20 h-20 border-4 border-white shadow-lg">
                <AvatarImage src={profile.profile_picture} />
                <AvatarFallback className="bg-[#6C63FF] text-white text-2xl">
                  {profile.name?.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 pb-2">
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold text-zinc-900">{profile.name}</h1>
                  {profile.verification_status === 'verified' && (
                    <CheckCircle2 className="w-5 h-5 text-[#6C63FF]" />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  {profile.follower_tier && (
                    <Badge className="text-white border-0" style={{ backgroundColor: profile.tier_color || '#6C63FF' }}>
                      {profile.tier_label || `${profile.follower_tier} Followers`}
                    </Badge>
                  )}
                  {profile.categories?.map(c => (
                    <Badge key={c} variant="outline" className="text-xs">{c}</Badge>
                  ))}
                </div>
                {profile.bio && <p className="text-sm text-zinc-600 mt-2">{profile.bio}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Social Links */}
        {socials.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {socials.map(([platform, url]) => {
              const config = socialConfig[platform];
              if (!config) return null;
              const Icon = config.icon;
              return (
                <a key={platform} href={url} target="_blank" rel="noopener noreferrer"
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-medium ${config.color}`}>
                  <Icon className="w-4 h-4" /> {config.label} <ExternalLink className="w-3 h-3" />
                </a>
              );
            })}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="border-zinc-200">
            <CardContent className="p-4 text-center">
              <CheckCircle2 className="w-6 h-6 text-[#10B981] mx-auto mb-1" />
              <p className="text-2xl font-bold">{profile.stats.total_completed}</p>
              <p className="text-xs text-zinc-500">Completed</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-4 text-center">
              <BarChart3 className="w-6 h-6 text-[#00D2FF] mx-auto mb-1" />
              <p className="text-2xl font-bold">{profile.stats.success_rate}%</p>
              <p className="text-xs text-zinc-500">Success Rate</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-4 text-center">
              <TrendingUp className="w-6 h-6 text-[#F59E0B] mx-auto mb-1" />
              <p className="text-2xl font-bold">৳{profile.stats.total_earned.toFixed(0)}</p>
              <p className="text-xs text-zinc-500">Total Earned</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-4 text-center">
              <Briefcase className="w-6 h-6 text-[#6C63FF] mx-auto mb-1" />
              <p className="text-2xl font-bold">{profile.stats.campaigns_worked}</p>
              <p className="text-xs text-zinc-500">Campaigns</p>
            </CardContent>
          </Card>
        </div>

        {/* Completed Campaigns */}
        {profile.completed_campaigns?.length > 0 && (
          <Card className="border-zinc-200">
            <CardContent className="p-6">
              <h3 className="font-semibold text-zinc-900 mb-3 flex items-center gap-2">
                <Award className="w-5 h-5 text-[#6C63FF]" /> Campaign Portfolio
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {profile.completed_campaigns.map((c, i) => (
                  <div key={i} className="p-3 bg-zinc-50 rounded-xl">
                    <p className="font-medium text-zinc-900 text-sm">{c.title}</p>
                    <p className="text-xs text-zinc-500">by {c.brand_name}</p>
                    <div className="flex gap-1 mt-1">
                      {c.platform?.map(p => (
                        <Badge key={p} variant="outline" className="text-[10px] capitalize">{p}</Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Verified Platforms */}
        {profile.verified_platforms?.length > 0 && (
          <Card className="border-zinc-200 bg-[#6C63FF]/5">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#6C63FF]/20 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-[#6C63FF]" />
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-900">Verified Influencer</h3>
                  <p className="text-sm text-zinc-600">
                    Verified on {profile.verified_platforms.join(', ')} with {profile.stats.success_rate}% success rate
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* CTA */}
        <Card className="border-[#6C63FF] bg-gradient-to-r from-[#6C63FF] to-[#00D2FF]">
          <CardContent className="p-6 text-center text-white">
            <h3 className="text-lg font-bold">Want to work with {profile.name}?</h3>
            <p className="text-sm opacity-90 mt-1">Join SponsorMe and start your brand campaign today</p>
            <Link to="/register?role=brand">
              <Button className="mt-3 bg-white text-[#6C63FF] hover:bg-zinc-100">
                Sign Up as Brand
              </Button>
            </Link>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-zinc-400">
          Member since {new Date(profile.member_since).toLocaleDateString()} · Powered by SponsorMe
        </p>
      </div>
    </div>
  );
};

const BrandPortfolio = ({ profile, shareUrl }) => {
  return (
    <div className="min-h-screen bg-zinc-50" data-testid="public-portfolio">
      <div className="bg-gradient-to-r from-[#6C63FF] to-[#00D2FF] py-4 px-6">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-white" />
            <span className="text-white font-bold text-lg" style={{ fontFamily: 'Outfit, sans-serif' }}>SponsorMe</span>
          </Link>
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/20"
            onClick={() => { navigator.clipboard.writeText(shareUrl); toast.success('Link copied!'); }}>
            <Share2 className="w-4 h-4 mr-1" /> Share
          </Button>
        </div>
      </div>
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <Card className="border-zinc-200">
          <CardContent className="p-8 text-center">
            <Avatar className="w-20 h-20 mx-auto mb-4">
              <AvatarImage src={profile.profile_picture || profile.logo_url} />
              <AvatarFallback className="bg-[#00D2FF] text-white text-2xl">{profile.name?.charAt(0)}</AvatarFallback>
            </Avatar>
            <h1 className="text-2xl font-bold text-zinc-900">{profile.name}</h1>
            {profile.description && <p className="text-zinc-600 mt-2 max-w-md mx-auto">{profile.description}</p>}
            {profile.website && (
              <a href={profile.website} target="_blank" rel="noopener noreferrer" className="text-[#6C63FF] hover:underline text-sm mt-2 block">
                {profile.website}
              </a>
            )}
            <div className="flex justify-center gap-6 mt-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-zinc-900">{profile.stats.total_campaigns}</p>
                <p className="text-xs text-zinc-500">Total Campaigns</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-[#10B981]">{profile.stats.active_campaigns}</p>
                <p className="text-xs text-zinc-500">Active</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-[#6C63FF] bg-gradient-to-r from-[#6C63FF] to-[#00D2FF]">
          <CardContent className="p-6 text-center text-white">
            <h3 className="text-lg font-bold">Want to work with {profile.name}?</h3>
            <p className="text-sm opacity-90 mt-1">Join SponsorMe as an influencer today</p>
            <Link to="/register">
              <Button className="mt-3 bg-white text-[#6C63FF] hover:bg-zinc-100">Sign Up as Influencer</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default PublicPortfolio;
