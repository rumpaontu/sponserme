import React, { useEffect, useState, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { 
  Facebook, 
  Instagram, 
  Youtube, 
  Upload, 
  Clock, 
  CheckCircle2, 
  XCircle,
  DollarSign,
  Link2,
  Image,
  Loader2,
  Lock,
  ExternalLink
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

const InfluencerTasks = () => {
  const { token, API } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [tasksRes, submissionsRes, profileRes] = await Promise.all([
        fetch(`${API}/influencer/tasks`, { headers }),
        fetch(`${API}/influencer/submissions`, { headers }),
        fetch(`${API}/influencer/profile`, { headers })
      ]);

      if (tasksRes.ok) {
        const data = await tasksRes.json();
        setTasks(data.tasks || []);
      }
      if (submissionsRes.ok) setSubmissions(await submissionsRes.json());
      if (profileRes.ok) setProfile(await profileRes.json());
    } catch (err) {
      console.error('Failed to fetch tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !selectedTask) return;

    // Convert to base64
    const reader = new FileReader();
    reader.onload = async () => {
      // Upload file first
      const formData = new FormData();
      formData.append('file', file);
      try {
        const uploadRes = await fetch(`${API}/upload/image`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData
        });
        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          await submitTask(selectedTask.campaign_id, null, uploadData.url);
        } else {
          toast.error('Failed to upload screenshot');
        }
      } catch (err) {
        toast.error('Upload error');
      }
    };
    reader.readAsDataURL(file);
  };

  const submitTask = async (campaignId, screenshotBase64 = null, screenshotUrl = null) => {
    setSubmitting(campaignId);
    try {
      const res = await fetch(`${API}/influencer/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          campaign_id: campaignId,
          screenshot_base64: screenshotBase64,
          screenshot_url: screenshotUrl
        })
      });

      if (res.ok) {
        const data = await res.json();
        toast.success('Task submitted successfully!');
        if (data.tracking_link) {
          toast.info(`Your tracking link: ${data.tracking_link}`);
        }
        fetchData(); // Refresh data
        setSelectedTask(null);
      } else {
        const error = await res.json();
        throw new Error(error.detail || 'Submission failed');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(null);
    }
  };

  const isAlreadySubmitted = (campaignId) => {
    return submissions.some(s => s.campaign_id === campaignId);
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

  const isVerified = profile?.verification_status === 'verified';

  return (
    <DashboardLayout>
      <div className="space-y-6" data-testid="influencer-tasks">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Available Tasks
          </h1>
          <p className="text-zinc-500 mt-1">Browse and complete campaigns matching your profile.</p>
        </div>

        {/* Not Verified Warning */}
        {!isVerified && (
          <Card className="border-yellow-200 bg-yellow-50">
            <CardContent className="p-6 flex items-center gap-4">
              <Lock className="w-8 h-8 text-yellow-600" />
              <div>
                <h3 className="font-semibold text-yellow-800">Verification Required</h3>
                <p className="text-sm text-yellow-700">
                  Complete your profile verification to unlock available tasks.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tasks Grid */}
        {isVerified && tasks.length === 0 ? (
          <Card className="border-zinc-200">
            <CardContent className="p-12 text-center">
              <div className="w-16 h-16 rounded-full bg-zinc-100 flex items-center justify-center mx-auto mb-4">
                <Clock className="w-8 h-8 text-zinc-400" />
              </div>
              <h3 className="text-lg font-semibold text-zinc-900">No tasks available</h3>
              <p className="text-zinc-500 mt-1">Check back later for new campaigns matching your profile.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tasks.map((task) => {
              const submitted = isAlreadySubmitted(task.campaign_id);
              return (
                <Card key={task.campaign_id} className="border-zinc-200 card-hover">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">{task.title}</CardTitle>
                        <p className="text-sm text-zinc-500 mt-1">
                          <Link 
                            to={`/profile/brand/${task.brand_id}`} 
                            className="text-[#6C63FF] hover:underline inline-flex items-center gap-1"
                            data-testid={`brand-profile-link-${task.campaign_id}`}
                          >
                            {task.brand_name}
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </p>
                      </div>
                      <Badge className={task.payment_model === 'fixed' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}>
                        {task.payment_model === 'fixed' ? 'Fixed Pay' : 'Commission'}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-zinc-600 line-clamp-2 mb-4">{task.description}</p>
                    
                    {/* Platforms */}
                    <div className="flex items-center gap-2 mb-4">
                      {task.platforms?.map(p => (
                        <div key={p} className={`w-7 h-7 rounded-lg ${getPlatformColor(p)} flex items-center justify-center text-white`}>
                          {getPlatformIcon(p)}
                        </div>
                      ))}
                    </div>

                    {/* Payment Info */}
                    <div className="flex items-center justify-between py-3 border-t border-zinc-100">
                      <div className="flex items-center gap-2 text-zinc-700">
                        <DollarSign className="w-4 h-4" />
                        <span className="font-semibold">
                          {task.payment_model === 'fixed' 
                            ? `৳${task.fixed_pay_amount}` 
                            : `${task.commission_percentage}%`}
                        </span>
                        <span className="text-zinc-400 text-sm">
                          {task.payment_model === 'fixed' ? 'per post' : 'commission'}
                        </span>
                      </div>
                      <span className="text-xs text-zinc-500">
                        {task.slots_available - task.slots_filled} slots left
                      </span>
                    </div>

                    {/* Action Button */}
                    {submitted ? (
                      <Button disabled className="w-full mt-3 bg-zinc-100 text-zinc-500">
                        <CheckCircle2 className="w-4 h-4 mr-2" />
                        Already Submitted
                      </Button>
                    ) : task.payment_model === 'fixed' ? (
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button 
                            className="w-full mt-3 bg-[#6C63FF] hover:bg-[#5952D4]"
                            onClick={() => setSelectedTask(task)}
                            data-testid={`submit-task-${task.campaign_id}`}
                          >
                            <Image className="w-4 h-4 mr-2" />
                            Submit Screenshot
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Submit Screenshot for "{task.title}"</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 mt-4">
                            <p className="text-sm text-zinc-600">
                              Upload a screenshot of your post. Our AI will verify:
                            </p>
                            <ul className="text-sm text-zinc-600 space-y-1">
                              <li>• Brand logo/product visibility</li>
                              <li>• Public post status</li>
                              <li>• Engagement metrics</li>
                            </ul>
                            <input
                              type="file"
                              accept="image/*"
                              ref={fileInputRef}
                              onChange={handleFileUpload}
                              className="hidden"
                            />
                            <Button 
                              onClick={() => fileInputRef.current?.click()}
                              disabled={submitting === task.campaign_id}
                              className="w-full bg-[#6C63FF] hover:bg-[#5952D4]"
                            >
                              {submitting === task.campaign_id ? (
                                <>
                                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                  Submitting...
                                </>
                              ) : (
                                <>
                                  <Upload className="w-4 h-4 mr-2" />
                                  Upload Screenshot
                                </>
                              )}
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    ) : (
                      <Button 
                        className="w-full mt-3 bg-[#6C63FF] hover:bg-[#5952D4]"
                        onClick={() => submitTask(task.campaign_id)}
                        disabled={submitting === task.campaign_id}
                        data-testid={`get-link-${task.campaign_id}`}
                      >
                        {submitting === task.campaign_id ? (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        ) : (
                          <Link2 className="w-4 h-4 mr-2" />
                        )}
                        Get Tracking Link
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* My Submissions */}
        {submissions.length > 0 && (
          <Card className="border-zinc-200 mt-8">
            <CardHeader>
              <CardTitle>My Submissions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {submissions.map((sub) => (
                  <div key={sub.submission_id} className="flex items-center justify-between p-4 bg-zinc-50 rounded-xl">
                    <div>
                      <p className="font-medium text-zinc-900">{sub.campaign_id}</p>
                      <p className="text-sm text-zinc-500">
                        Submitted {new Date(sub.submitted_at).toLocaleDateString()}
                      </p>
                      {sub.tracking_link && (
                        <p className="text-xs text-zinc-400 mt-1">
                          Clicks: {sub.clicks} | Link: {sub.tracking_link}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      {sub.amount_earned > 0 && (
                        <span className="text-green-600 font-semibold">৳{sub.amount_earned.toFixed(2)}</span>
                      )}
                      <Badge className={
                        sub.status === 'approved' ? 'bg-green-100 text-green-800' :
                        sub.status === 'rejected' ? 'bg-red-100 text-red-800' :
                        'bg-yellow-100 text-yellow-800'
                      }>
                        {sub.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default InfluencerTasks;
