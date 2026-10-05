import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Flag, Trash2, XCircle, CheckCircle2, MessageCircle, FileText } from 'lucide-react';

const AdminReports = () => {
  const { token, API } = useAuth();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(null);
  const [filter, setFilter] = useState('pending');

  useEffect(() => { fetchReports(); }, []);

  const fetchReports = async () => {
    try {
      const res = await fetch(`${API}/admin/reports`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setReports(await res.json());
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleResolve = async (reportId, action) => {
    setProcessing(reportId);
    try {
      const res = await fetch(`${API}/admin/reports/${reportId}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action })
      });
      if (res.ok) { toast.success(`Report resolved: ${action}`); fetchReports(); }
      else toast.error('Failed to resolve');
    } catch { toast.error('Network error'); }
    finally { setProcessing(null); }
  };

  const filtered = reports.filter(r => filter === 'all' || r.status === filter);
  const pendingCount = reports.filter(r => r.status === 'pending').length;

  if (loading) return (
    <DashboardLayout>
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-[#6C63FF] border-t-transparent rounded-full animate-spin" />
      </div>
    </DashboardLayout>
  );

  return (
    <DashboardLayout>
      <div className="space-y-6" data-testid="admin-reports">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Content Reports
          </h1>
          <p className="text-zinc-500 mt-1">{pendingCount} pending reports</p>
        </div>

        <div className="flex gap-2">
          {['pending', 'resolved', 'all'].map(f => (
            <Button key={f} variant={filter === f ? 'default' : 'outline'} size="sm"
              onClick={() => setFilter(f)}
              className={filter === f ? 'bg-[#6C63FF] hover:bg-[#5952D4]' : ''}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
              {f === 'pending' && pendingCount > 0 && <Badge className="ml-1.5 bg-red-500 text-white text-xs">{pendingCount}</Badge>}
            </Button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <Card className="border-zinc-200">
            <CardContent className="p-12 text-center">
              <Flag className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
              <p className="text-zinc-500">No {filter !== 'all' ? filter : ''} reports</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map(r => (
              <Card key={r.report_id} className="border-zinc-200" data-testid={`report-${r.report_id}`}>
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                        r.content_type === 'post' ? 'bg-red-100' : 'bg-orange-100'
                      }`}>
                        {r.content_type === 'post' ? <FileText className="w-5 h-5 text-red-600" /> : <MessageCircle className="w-5 h-5 text-orange-600" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-zinc-900 text-sm">
                            {r.content_type === 'post' ? 'Post' : 'Comment'} reported
                          </span>
                          <Badge className={r.status === 'pending' ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}>
                            {r.status}
                          </Badge>
                          <Badge variant="outline" className="text-red-600 border-red-200">{r.reason}</Badge>
                        </div>
                        <p className="text-sm text-zinc-600 mt-1 line-clamp-2">"{r.content_text}"</p>
                        <div className="flex items-center gap-3 text-xs text-zinc-400 mt-1.5">
                          <span>Author: {r.content_user_name}</span>
                          <span>Reporter: {r.reporter_name}</span>
                          <span>{new Date(r.created_at).toLocaleString()}</span>
                        </div>
                        {r.resolved_action && <p className="text-xs text-green-600 mt-1">Action: {r.resolved_action}</p>}
                      </div>
                    </div>
                    {r.status === 'pending' && (
                      <div className="flex gap-2 shrink-0">
                        <Button size="sm" variant="outline" className="border-red-300 text-red-600 hover:bg-red-50"
                          onClick={() => handleResolve(r.report_id, 'delete_content')}
                          disabled={processing === r.report_id} data-testid={`delete-content-${r.report_id}`}>
                          <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete Content
                        </Button>
                        <Button size="sm" variant="outline"
                          onClick={() => handleResolve(r.report_id, 'dismiss')}
                          disabled={processing === r.report_id} data-testid={`dismiss-${r.report_id}`}>
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Dismiss
                        </Button>
                      </div>
                    )}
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

export default AdminReports;
