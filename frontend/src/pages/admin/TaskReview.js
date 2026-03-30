import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  CheckCircle2, XCircle, ExternalLink, Image as ImageIcon,
  Clock, User, Eye, X, ChevronRight, Link2, FileText
} from 'lucide-react';

const AdminTaskReview = () => {
  const { token, API } = useAuth();
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(null);
  const [enlargedImage, setEnlargedImage] = useState(null);

  const fetchQueue = async () => {
    try {
      const res = await fetch(`${API}/admin/task-review`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setQueue(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchQueue(); }, []);

  const handleAction = async (submissionId, action) => {
    setProcessing(`${submissionId}-${action}`);
    try {
      const res = await fetch(`${API}/admin/task-review/${submissionId}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action })
      });
      if (res.ok) {
        const data = await res.json();
        toast.success(data.message);
        fetchQueue();
      } else {
        const err = await res.json();
        toast.error(err.detail || 'Failed');
      }
    } catch {
      toast.error('Action failed');
    } finally {
      setProcessing(null);
    }
  };

  const getImageSrc = (sub) => {
    if (sub.screenshot_url) {
      if (sub.screenshot_url.startsWith('http')) return sub.screenshot_url;
      return `${API.replace('/api', '')}${sub.screenshot_url}`;
    }
    if (sub.screenshot_base64) return `data:image/png;base64,${sub.screenshot_base64}`;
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
      <div className="space-y-6" data-testid="admin-task-review">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Task Review
          </h1>
          <p className="text-zinc-500 mt-1">Manually verify influencer task submissions.</p>
        </div>

        {queue.length === 0 ? (
          <Card className="border-zinc-200">
            <CardContent className="p-12 text-center">
              <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-zinc-900">All caught up!</h3>
              <p className="text-zinc-500 mt-1">No pending task submissions to review.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {queue.map((sub) => {
              const imgSrc = getImageSrc(sub);
              const campaignImgSrc = sub.campaign_image_url ? (
                sub.campaign_image_url.startsWith('http') ? sub.campaign_image_url : `${API.replace('/api', '')}${sub.campaign_image_url}`
              ) : null;

              return (
                <Card key={sub.submission_id} className="border-zinc-200 overflow-hidden" data-testid={`review-card-${sub.submission_id}`}>
                  <CardContent className="p-0">
                    {/* Header */}
                    <div className="bg-zinc-50 border-b border-zinc-100 px-5 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge className="bg-amber-100 text-amber-700 border-amber-200">Pending Review</Badge>
                        <span className="text-xs text-zinc-400">{sub.submission_id}</span>
                      </div>
                      <span className="text-xs text-zinc-400">
                        {sub.submitted_at && new Date(sub.submitted_at).toLocaleString()}
                      </span>
                    </div>

                    <div className="grid lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-zinc-100">
                      {/* Left: Campaign Requirement */}
                      <div className="p-5 space-y-4">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                          <FileText className="w-4 h-4" />
                          Campaign Requirement
                        </div>
                        <div>
                          <h3 className="font-semibold text-zinc-900 text-lg">{sub.campaign_title}</h3>
                          <p className="text-sm text-zinc-500 mt-0.5">by {sub.brand_name}</p>
                        </div>
                        <p className="text-sm text-zinc-600">{sub.campaign_description}</p>
                        
                        {sub.campaign_requirements && (
                          <div className="p-3 bg-[#6C63FF]/5 border border-[#6C63FF]/10 rounded-lg">
                            <p className="text-xs font-semibold text-[#6C63FF] mb-1">Requirements</p>
                            <p className="text-sm text-zinc-700">{sub.campaign_requirements}</p>
                          </div>
                        )}

                        {sub.campaign_target_link && (
                          <a href={sub.campaign_target_link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-[#6C63FF] hover:underline">
                            <Link2 className="w-4 h-4" />
                            Target Link
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}

                        {campaignImgSrc && (
                          <div>
                            <p className="text-xs font-semibold text-zinc-400 mb-1 uppercase">Campaign Asset</p>
                            <img
                              src={campaignImgSrc}
                              alt="Campaign asset"
                              className="max-h-32 rounded-lg border border-zinc-200 cursor-pointer hover:opacity-80 transition-opacity"
                              onClick={() => setEnlargedImage(campaignImgSrc)}
                              data-testid={`campaign-image-${sub.submission_id}`}
                            />
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          {sub.platforms?.map(p => (
                            <Badge key={p} variant="outline" className="capitalize text-xs">{p}</Badge>
                          ))}
                          <Badge className="bg-green-100 text-green-700">
                            {sub.payment_model === 'fixed' ? `৳${sub.fixed_pay_amount}` : `${sub.commission_percentage}%`}
                          </Badge>
                        </div>
                      </div>

                      {/* Right: Influencer Submission */}
                      <div className="p-5 space-y-4">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                          <User className="w-4 h-4" />
                          Influencer Submission
                        </div>
                        <p className="font-medium text-zinc-900">{sub.influencer_name}</p>

                        {imgSrc ? (
                          <div className="relative group">
                            <img
                              src={imgSrc}
                              alt="Submission screenshot"
                              className="w-full max-h-64 object-contain rounded-xl border-2 border-zinc-200 cursor-pointer hover:border-[#6C63FF] transition-colors"
                              onClick={() => setEnlargedImage(imgSrc)}
                              data-testid={`submission-image-${sub.submission_id}`}
                            />
                            <button
                              onClick={() => setEnlargedImage(imgSrc)}
                              className="absolute top-2 right-2 bg-black/50 text-white p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="w-full h-40 bg-zinc-100 rounded-xl flex items-center justify-center">
                            <p className="text-zinc-400 text-sm">No screenshot uploaded</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Footer */}
                    <div className="bg-zinc-50 border-t border-zinc-100 px-5 py-3 flex items-center justify-end gap-3">
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-600 border-red-300 hover:bg-red-50"
                        onClick={() => handleAction(sub.submission_id, 'reject')}
                        disabled={processing?.startsWith(sub.submission_id)}
                        data-testid={`reject-submission-${sub.submission_id}`}
                      >
                        <XCircle className="w-4 h-4 mr-1" />
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        className="bg-green-600 hover:bg-green-700 text-white"
                        onClick={() => handleAction(sub.submission_id, 'approve')}
                        disabled={processing?.startsWith(sub.submission_id)}
                        data-testid={`approve-submission-${sub.submission_id}`}
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                        Approve & Credit Wallet
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Image Enlarge Overlay */}
        {enlargedImage && (
          <div
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
            onClick={() => setEnlargedImage(null)}
            data-testid="image-overlay"
          >
            <button
              onClick={() => setEnlargedImage(null)}
              className="absolute top-4 right-4 text-white bg-white/20 rounded-full p-2 hover:bg-white/30"
            >
              <X className="w-6 h-6" />
            </button>
            <img
              src={enlargedImage}
              alt="Enlarged"
              className="max-w-full max-h-[90vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminTaskReview;
