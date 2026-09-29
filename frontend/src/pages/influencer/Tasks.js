import React, { useEffect, useState, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Link } from 'react-router-dom';
import { getUploadUrl } from '@/utils/uploadUrl';
import { toast } from 'sonner';
import { 
  Facebook, Instagram, Youtube, Upload, Clock, CheckCircle2, XCircle,
  Banknote, Link2, Image as ImageIcon, Loader2, Lock, ExternalLink, Eye,
  Zap, AlertTriangle, Mail, ThumbsUp, ThumbsDown, CalendarClock, Target,
  Users, Sparkles, Info
} from 'lucide-react';

const TikTokIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

const getPlatformIcon = (p) => {
  switch (p) {
    case 'facebook': return <Facebook className="w-4 h-4" />;
    case 'instagram': return <Instagram className="w-4 h-4" />;
    case 'youtube': return <Youtube className="w-4 h-4" />;
    case 'tiktok': return <TikTokIcon />;
    default: return null;
  }
};

const getPlatformColor = (p) => {
  switch (p) {
    case 'facebook': return 'bg-blue-600';
    case 'instagram': return 'bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400';
    case 'youtube': return 'bg-red-600';
    case 'tiktok': return 'bg-black';
    default: return 'bg-zinc-400';
  }
};

const MatchBadge = ({ score }) => {
  let bg, text;
  if (score >= 80) { bg = 'bg-emerald-100'; text = 'text-emerald-700'; }
  else if (score >= 50) { bg = 'bg-amber-100'; text = 'text-amber-700'; }
  else { bg = 'bg-red-100'; text = 'text-red-700'; }
  return (
    <Badge className={`${bg} ${text} gap-1 font-semibold`} data-testid="match-badge">
      <Zap className="w-3 h-3" /> {score}% Match
    </Badge>
  );
};

const InfluencerTasks = () => {
  const { token, user, API } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [enlargedImage, setEnlargedImage] = useState(null);
  const [selectedInvite, setSelectedInvite] = useState(null);
  const [inviteResponding, setInviteResponding] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [showDeclineInput, setShowDeclineInput] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}`, credentials: 'include' };
      const [tasksRes, submissionsRes, profileRes, invitesRes] = await Promise.all([
        fetch(`${API}/influencer/tasks`, { headers }),
        fetch(`${API}/influencer/submissions`, { headers }),
        fetch(`${API}/influencer/profile`, { headers }),
        fetch(`${API}/influencer/invitations`, { headers })
      ]);
      if (tasksRes.ok) { const data = await tasksRes.json(); setTasks(data.tasks || []); }
      if (submissionsRes.ok) setSubmissions(await submissionsRes.json());
      if (profileRes.ok) setProfile(await profileRes.json());
      if (invitesRes.ok) setInvitations(await invitesRes.json());
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !selectedTask) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      const uploadRes = await fetch(`${API}/upload/image`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: formData
      });
      if (uploadRes.ok) {
        const uploadData = await uploadRes.json();
        await submitTask(selectedTask.campaign_id, null, uploadData.url);
      } else { toast.error('Failed to upload screenshot'); }
    } catch { toast.error('Upload error'); }
  };

  const submitTask = async (campaignId, screenshotBase64 = null, screenshotUrl = null) => {
    setSubmitting(campaignId);
    try {
      const res = await fetch(`${API}/influencer/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ campaign_id: campaignId, screenshot_base64: screenshotBase64, screenshot_url: screenshotUrl })
      });
      if (res.ok) {
        const data = await res.json();
        toast.success('Task submitted! Admin will review your submission.');
        if (data.tracking_link) toast.info(`Your tracking link: ${data.tracking_link}`);
        fetchData();
        setSelectedTask(null);
      } else {
        const error = await res.json();
        throw new Error(error.detail || 'Submission failed');
      }
    } catch (err) { toast.error(err.message); }
    finally { setSubmitting(null); }
  };

  const respondToInvite = async (inviteId, action) => {
    setInviteResponding(true);
    try {
      const res = await fetch(`${API}/influencer/invitations/${inviteId}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action, decline_reason: action === 'decline' ? declineReason : '' })
      });
      if (res.ok) {
        toast.success(action === 'accept' ? 'Invitation accepted!' : 'Invitation declined');
        setSelectedInvite(null);
        setShowDeclineInput(false);
        setDeclineReason('');
        fetchData();
      } else {
        const err = await res.json();
        toast.error(err.detail || 'Action failed');
      }
    } catch { toast.error('Failed to respond'); }
    finally { setInviteResponding(false); }
  };

  const isAlreadySubmitted = (campaignId) => submissions.some(s => s.campaign_id === campaignId);
  const getImgUrl = (url) => url ? getUploadUrl(url, API) : null;

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-[#6C63FF] border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  const isVerified = profile?.verification_status === 'verified';
  const pendingInvites = invitations.filter(i => i.status === 'pending');

  return (
    <DashboardLayout>
      <div className="space-y-6" data-testid="influencer-tasks">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Available Tasks
          </h1>
          <p className="text-zinc-500 mt-1">Browse campaigns — your Smart Match score shows fit.</p>
        </div>

        {!isVerified && (
          <Card className="border-yellow-200 bg-yellow-50">
            <CardContent className="p-6 flex items-center gap-4">
              <Lock className="w-8 h-8 text-yellow-600" />
              <div>
                <h3 className="font-semibold text-yellow-800">Verification Required</h3>
                <p className="text-sm text-yellow-700">Complete your profile verification to unlock available tasks.</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Pending Invitations */}
        {pendingInvites.length > 0 && (
          <Card className="border-[#6C63FF]/30 bg-[#6C63FF]/[0.03]">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Mail className="w-5 h-5 text-[#6C63FF]" /> Campaign Invitations
                <Badge className="bg-[#6C63FF] text-white ml-1">{pendingInvites.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {pendingInvites.map(inv => (
                  <div
                    key={inv.invite_id}
                    className="flex items-center justify-between p-3 bg-white border border-zinc-200 rounded-xl cursor-pointer hover:border-[#6C63FF]/40 transition-colors"
                    onClick={() => setSelectedInvite(inv)}
                    data-testid={`invitation-${inv.invite_id}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {inv.campaign?.brand_logo ? (
                        <img src={getImgUrl(inv.campaign.brand_logo)} alt="" className="w-10 h-10 rounded-lg object-cover bg-zinc-100" />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-[#6C63FF]/10 flex items-center justify-center">
                          <Target className="w-5 h-5 text-[#6C63FF]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-900 truncate">{inv.campaign?.title || 'Campaign'}</p>
                        <p className="text-xs text-zinc-500">{inv.campaign?.brand_name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-[#6C63FF]/10 text-[#6C63FF]">
                        {inv.campaign?.payment_model === 'fixed' ? `৳${inv.campaign?.fixed_pay_amount}` : `${inv.campaign?.commission_percentage}%`}
                      </Badge>
                      <ExternalLink className="w-4 h-4 text-zinc-400" />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Campaign Grid */}
        {isVerified && tasks.length === 0 ? (
          <Card className="border-zinc-200">
            <CardContent className="p-12 text-center">
              <Clock className="w-16 h-16 text-zinc-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-zinc-900">No tasks available</h3>
              <p className="text-zinc-500 mt-1">Check back later for new campaigns.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tasks.map((task) => {
              const submitted = isAlreadySubmitted(task.campaign_id);
              const campaignImg = getImgUrl(task.campaign_image_url);
              const canApply = task.can_apply;
              const matchScore = task.match_score || 0;
              const matchDetails = task.match_details || [];

              return (
                <Card key={task.campaign_id} className={`border-zinc-200 card-hover overflow-hidden ${!canApply ? 'opacity-80' : ''} ${task.is_featured ? 'ring-2 ring-amber-400' : ''}`}>
                  {task.is_featured && (
                    <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-semibold px-3 py-1.5 flex items-center gap-1.5" data-testid={`featured-banner-${task.campaign_id}`}>
                      <Sparkles className="w-3.5 h-3.5" /> Featured Campaign
                    </div>
                  )}
                  {campaignImg && (
                    <div className="relative h-36 bg-zinc-100 overflow-hidden">
                      <img src={campaignImg} alt={task.title} className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform" onClick={() => setEnlargedImage(campaignImg)} />
                      <button onClick={(e) => { e.stopPropagation(); setEnlargedImage(campaignImg); }} className="absolute top-2 right-2 bg-black/50 text-white p-1.5 rounded-lg">
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <CardTitle className="text-lg">{task.title}</CardTitle>
                        <p className="text-sm text-zinc-500 mt-1">
                          <Link to={`/profile/brand/${task.brand_id}`} className="text-[#6C63FF] hover:underline inline-flex items-center gap-1" data-testid={`brand-profile-link-${task.campaign_id}`}>
                            {task.brand_name}<ExternalLink className="w-3 h-3" />
                          </Link>
                        </p>
                      </div>
                      <MatchBadge score={matchScore} />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-zinc-600 line-clamp-2 mb-3">{task.description}</p>

                    {task.target_link && (
                      <a href={task.target_link} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-2 p-2.5 mb-3 bg-[#6C63FF]/5 border border-[#6C63FF]/20 rounded-lg text-sm text-[#6C63FF] hover:bg-[#6C63FF]/10 transition-colors"
                        data-testid={`target-link-${task.campaign_id}`}>
                        <Link2 className="w-4 h-4 shrink-0" />
                        <span className="truncate">{task.target_link}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    )}

                    <div className="flex items-center gap-2 mb-4">
                      {task.platforms?.map(p => (
                        <div key={p} className={`w-7 h-7 rounded-lg ${getPlatformColor(p)} flex items-center justify-center text-white`}>
                          {getPlatformIcon(p)}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between py-3 border-t border-zinc-100">
                      <div className="flex items-center gap-2 text-zinc-700">
                        <Banknote className="w-4 h-4" />
                        <span className="font-semibold">
                          {task.payment_model === 'fixed' ? `৳${task.fixed_pay_amount}` : `${task.commission_percentage}%`}
                        </span>
                        <span className="text-zinc-400 text-sm">{task.payment_model === 'fixed' ? 'per post' : 'commission'}</span>
                      </div>
                      <span className="text-xs text-zinc-500">{task.slots_available - task.slots_filled} slots left</span>
                    </div>

                    {/* Action Button */}
                    {submitted ? (
                      <Button disabled className="w-full mt-3 bg-zinc-100 text-zinc-500">
                        <CheckCircle2 className="w-4 h-4 mr-2" /> Already Submitted
                      </Button>
                    ) : !canApply ? (
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button className="w-full mt-3 bg-zinc-200 text-zinc-500 hover:bg-zinc-300 cursor-not-allowed" data-testid={`locked-task-${task.campaign_id}`}>
                            <AlertTriangle className="w-4 h-4 mr-2" /> Requirements Not Met
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-72 p-3" side="top">
                          <p className="text-sm font-semibold text-zinc-800 mb-2 flex items-center gap-1"><Info className="w-4 h-4 text-amber-500" /> Missing Requirements</p>
                          <ul className="space-y-1.5">
                            {matchDetails.map((d, i) => (
                              <li key={i} className="text-xs text-zinc-600 flex items-start gap-1.5">
                                <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                                {d}
                              </li>
                            ))}
                          </ul>
                        </PopoverContent>
                      </Popover>
                    ) : task.payment_model === 'fixed' ? (
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button className="w-full mt-3 bg-[#6C63FF] hover:bg-[#5952D4]" onClick={() => setSelectedTask(task)} data-testid={`submit-task-${task.campaign_id}`}>
                            <ImageIcon className="w-4 h-4 mr-2" /> Submit Screenshot
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Submit for "{task.title}"</DialogTitle>
                            <DialogDescription>Upload a screenshot to verify your completed post.</DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4 mt-4">
                            {task.requirements && (
                              <div className="p-3 bg-[#6C63FF]/5 border border-[#6C63FF]/10 rounded-lg">
                                <p className="text-xs font-semibold text-[#6C63FF] mb-1">Requirements</p>
                                <p className="text-sm text-zinc-700">{task.requirements}</p>
                              </div>
                            )}
                            <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />
                            <Button onClick={() => fileInputRef.current?.click()} disabled={submitting === task.campaign_id} className="w-full bg-[#6C63FF] hover:bg-[#5952D4]">
                              {submitting === task.campaign_id ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Submitting...</> : <><Upload className="w-4 h-4 mr-2" /> Upload Screenshot</>}
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    ) : (
                      <Button className="w-full mt-3 bg-[#6C63FF] hover:bg-[#5952D4]" onClick={() => submitTask(task.campaign_id)} disabled={submitting === task.campaign_id} data-testid={`get-link-${task.campaign_id}`}>
                        {submitting === task.campaign_id ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Link2 className="w-4 h-4 mr-2" />}
                        Get Tracking Link
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Submissions */}
        {submissions.length > 0 && (
          <Card className="border-zinc-200 mt-8">
            <CardHeader><CardTitle>My Submissions</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-3">
                {submissions.map((sub) => (
                  <div key={sub.submission_id} className="flex items-center justify-between p-4 bg-zinc-50 rounded-xl">
                    <div>
                      <p className="font-medium text-zinc-900">{sub.campaign_id}</p>
                      <p className="text-sm text-zinc-500">Submitted {new Date(sub.submitted_at).toLocaleDateString()}</p>
                      {sub.tracking_link && <p className="text-xs text-zinc-400 mt-1">Clicks: {sub.clicks}</p>}
                    </div>
                    <div className="flex items-center gap-3">
                      {sub.amount_earned > 0 && <span className="text-green-600 font-semibold">৳{sub.amount_earned.toFixed(2)}</span>}
                      <Badge className={sub.status === 'approved' ? 'bg-green-100 text-green-800' : sub.status === 'rejected' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}>
                        {sub.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Invitation Detail Modal */}
        <Dialog open={!!selectedInvite} onOpenChange={(open) => { if (!open) { setSelectedInvite(null); setShowDeclineInput(false); setDeclineReason(''); }}}>
          <DialogContent className="max-w-md">
            {selectedInvite && (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Mail className="w-5 h-5 text-[#6C63FF]" /> Campaign Invitation
                  </DialogTitle>
                  <DialogDescription>Review the campaign details and respond.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 mt-2">
                  {/* Brand Info */}
                  <div className="flex items-center gap-3 p-3 bg-zinc-50 rounded-xl">
                    {selectedInvite.campaign?.brand_logo ? (
                      <img src={getImgUrl(selectedInvite.campaign.brand_logo)} alt="" className="w-12 h-12 rounded-lg object-cover bg-zinc-200" />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-[#6C63FF]/10 flex items-center justify-center">
                        <Target className="w-6 h-6 text-[#6C63FF]" />
                      </div>
                    )}
                    <div>
                      <p className="font-semibold text-zinc-900">{selectedInvite.campaign?.title}</p>
                      <p className="text-sm text-zinc-500">by {selectedInvite.campaign?.brand_name}</p>
                    </div>
                  </div>

                  {/* Campaign Details */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-green-50 border border-green-100 rounded-xl text-center">
                      <Banknote className="w-5 h-5 text-green-600 mx-auto mb-1" />
                      <p className="text-lg font-bold text-green-700">
                        {selectedInvite.campaign?.payment_model === 'fixed' ? `৳${selectedInvite.campaign?.fixed_pay_amount}` : `${selectedInvite.campaign?.commission_percentage}%`}
                      </p>
                      <p className="text-xs text-green-600">{selectedInvite.campaign?.payment_model === 'fixed' ? 'Fixed Pay' : 'Commission'}</p>
                    </div>
                    <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-center">
                      <Banknote className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                      <p className="text-lg font-bold text-blue-700">৳{selectedInvite.campaign?.total_budget}</p>
                      <p className="text-xs text-blue-600">Total Budget</p>
                    </div>
                  </div>

                  {selectedInvite.campaign?.deadline && (
                    <div className="flex items-center gap-2 text-sm text-zinc-600 p-2 bg-amber-50 border border-amber-100 rounded-lg">
                      <CalendarClock className="w-4 h-4 text-amber-600" />
                      <span>Deadline: {new Date(selectedInvite.campaign.deadline).toLocaleDateString()}</span>
                    </div>
                  )}

                  {selectedInvite.campaign?.description && (
                    <p className="text-sm text-zinc-600">{selectedInvite.campaign.description}</p>
                  )}

                  {selectedInvite.campaign?.requirements && (
                    <div className="p-3 bg-[#6C63FF]/5 border border-[#6C63FF]/10 rounded-lg">
                      <p className="text-xs font-semibold text-[#6C63FF] mb-1">Deliverables</p>
                      <p className="text-sm text-zinc-700">{selectedInvite.campaign.requirements}</p>
                    </div>
                  )}

                  {/* Platforms */}
                  <div className="flex items-center gap-2">
                    {selectedInvite.campaign?.platforms?.map(p => (
                      <div key={p} className={`w-8 h-8 rounded-lg ${getPlatformColor(p)} flex items-center justify-center text-white`}>
                        {getPlatformIcon(p)}
                      </div>
                    ))}
                  </div>

                  {/* Decline Reason Input */}
                  {showDeclineInput && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-zinc-700">Reason for declining (optional)</label>
                      <select
                        className="w-full p-2.5 border border-zinc-300 rounded-lg text-sm"
                        value={declineReason}
                        onChange={(e) => setDeclineReason(e.target.value)}
                        data-testid="decline-reason-select"
                      >
                        <option value="">Select a reason...</option>
                        <option value="Budget too low">Budget too low</option>
                        <option value="Not relevant to my audience">Not relevant to my audience</option>
                        <option value="Schedule conflict">Schedule conflict</option>
                        <option value="Already working on similar campaign">Already working on similar campaign</option>
                        <option value="Other">Other</option>
                      </select>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" className="flex-1" onClick={() => { setShowDeclineInput(false); setDeclineReason(''); }}>
                          Cancel
                        </Button>
                        <Button size="sm" className="flex-1 bg-red-500 hover:bg-red-600 text-white" disabled={inviteResponding}
                          onClick={() => respondToInvite(selectedInvite.invite_id, 'decline')} data-testid="confirm-decline-btn">
                          {inviteResponding ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirm Decline'}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  {!showDeclineInput && (
                    <div className="flex gap-3 pt-2">
                      <Button variant="outline" className="flex-1 border-red-200 text-red-600 hover:bg-red-50"
                        onClick={() => setShowDeclineInput(true)} disabled={inviteResponding} data-testid="decline-invite-btn">
                        <ThumbsDown className="w-4 h-4 mr-2" /> Decline
                      </Button>
                      <Button className="flex-1 bg-[#6C63FF] hover:bg-[#5952D4]"
                        onClick={() => respondToInvite(selectedInvite.invite_id, 'accept')} disabled={inviteResponding} data-testid="accept-invite-btn">
                        {inviteResponding ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ThumbsUp className="w-4 h-4 mr-2" />}
                        Accept Deal
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Enlarged Image Overlay */}
        {enlargedImage && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setEnlargedImage(null)} data-testid="image-overlay">
            <button onClick={() => setEnlargedImage(null)} className="absolute top-4 right-4 text-white bg-white/20 rounded-full p-2 hover:bg-white/30">
              <XCircle className="w-6 h-6" />
            </button>
            <img src={enlargedImage} alt="Enlarged" className="max-w-full max-h-[90vh] object-contain rounded-lg" onClick={(e) => e.stopPropagation()} />
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default InfluencerTasks;
