import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
  Heart,
  MessageCircle,
  ImagePlus,
  Send,
  X,
  Trash2,
  Loader2,
  Filter,
  Building2,
  User,
  Hash,
  ChevronDown,
  Share2,
  Flag,
  Link2,
  Copy,
  MoreHorizontal
} from 'lucide-react';

const FILTER_TABS = [
  { key: 'all', label: 'All', icon: null },
  { key: 'influencer', label: 'Influencers', icon: User },
  { key: 'brand', label: 'Brands', icon: Building2 },
];

const Feed = () => {
  const { token, API, user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [niches, setNiches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [filter, setFilter] = useState('all');
  const [selectedNiche, setSelectedNiche] = useState(null);
  const [nicheDropdownOpen, setNicheDropdownOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Post creation state
  const [newPostText, setNewPostText] = useState('');
  const [newPostImage, setNewPostImage] = useState(null);
  const [newPostImagePreview, setNewPostImagePreview] = useState(null);
  const [selectedTags, setSelectedTags] = useState([]);
  const [showTagPicker, setShowTagPicker] = useState(false);
  const imageInputRef = useRef(null);

  // Comment state
  const [expandedComments, setExpandedComments] = useState({});
  const [comments, setComments] = useState({});
  const [commentTexts, setCommentTexts] = useState({});
  const [loadingComments, setLoadingComments] = useState({});

  // Report & Share state
  const [reportModal, setReportModal] = useState(null); // { content_type, content_id }
  const [reportReason, setReportReason] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [shareOpen, setShareOpen] = useState(null); // post_id

  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const fetchPosts = useCallback(async (pageNum = 1, append = false) => {
    try {
      if (pageNum === 1) setLoading(true);
      else setLoadingMore(true);

      let url = `${API}/feed/posts?filter_type=${filter}&page=${pageNum}&limit=20`;
      if (selectedNiche) url += `&niche=${encodeURIComponent(selectedNiche)}`;

      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setPosts(prev => append ? [...prev, ...data.posts] : data.posts);
        setHasMore(data.has_more);
        setPage(pageNum);
      }
    } catch (err) {
      console.error('Failed to fetch feed:', err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [API, token, filter, selectedNiche]);

  useEffect(() => {
    fetchPosts(1, false);
  }, [fetchPosts]);

  useEffect(() => {
    const fetchNiches = async () => {
      try {
        const res = await fetch(`${API}/feed/niches`, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) setNiches(await res.json());
      } catch (err) { console.error(err); }
    };
    fetchNiches();
  }, [API, token]);

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be under 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setNewPostImage(reader.result);
      setNewPostImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreatePost = async () => {
    if (!newPostText.trim() && !newPostImage) {
      toast.error('Write something or add an image');
      return;
    }
    setPosting(true);
    try {
      const res = await fetch(`${API}/feed/posts`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text: newPostText,
          image_base64: newPostImage,
          tags: selectedTags
        })
      });
      if (res.ok) {
        toast.success('Post published!');
        setNewPostText('');
        setNewPostImage(null);
        setNewPostImagePreview(null);
        setSelectedTags([]);
        setShowTagPicker(false);
        fetchPosts(1, false);
      } else {
        const err = await res.json();
        toast.error(err.detail || 'Failed to create post');
      }
    } catch (err) {
      toast.error('Something went wrong');
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (postId) => {
    try {
      const res = await fetch(`${API}/feed/posts/${postId}/like`, {
        method: 'POST',
        headers
      });
      if (res.ok) {
        const data = await res.json();
        setPosts(prev => prev.map(p =>
          p.post_id === postId
            ? { ...p, is_liked: data.liked, like_count: data.like_count }
            : p
        ));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const toggleComments = async (postId) => {
    const isExpanded = expandedComments[postId];
    setExpandedComments(prev => ({ ...prev, [postId]: !isExpanded }));

    if (!isExpanded && !comments[postId]) {
      setLoadingComments(prev => ({ ...prev, [postId]: true }));
      try {
        const res = await fetch(`${API}/feed/posts/${postId}/comments`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setComments(prev => ({ ...prev, [postId]: data }));
        }
      } catch (err) { console.error(err); }
      finally { setLoadingComments(prev => ({ ...prev, [postId]: false })); }
    }
  };

  const handleComment = async (postId) => {
    const text = commentTexts[postId]?.trim();
    if (!text) return;

    try {
      const res = await fetch(`${API}/feed/posts/${postId}/comments`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ text })
      });
      if (res.ok) {
        const newComment = await res.json();
        setComments(prev => ({
          ...prev,
          [postId]: [...(prev[postId] || []), newComment]
        }));
        setCommentTexts(prev => ({ ...prev, [postId]: '' }));
        setPosts(prev => prev.map(p =>
          p.post_id === postId ? { ...p, comment_count: (p.comment_count || 0) + 1 } : p
        ));
      }
    } catch (err) {
      toast.error('Failed to comment');
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Delete this post?')) return;
    try {
      const res = await fetch(`${API}/feed/posts/${postId}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        setPosts(prev => prev.filter(p => p.post_id !== postId));
        toast.success('Post deleted');
      }
    } catch (err) {
      toast.error('Failed to delete');
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    try {
      const res = await fetch(`${API}/feed/comments/${commentId}`, { method: 'DELETE', headers });
      if (res.ok) {
        setComments(prev => ({ ...prev, [postId]: (prev[postId] || []).filter(c => c.comment_id !== commentId) }));
        setPosts(prev => prev.map(p => p.post_id === postId ? { ...p, comment_count: Math.max(0, (p.comment_count || 1) - 1) } : p));
        toast.success('Comment deleted');
      }
    } catch { toast.error('Failed to delete comment'); }
  };

  const handleReport = async () => {
    if (!reportReason.trim() || !reportModal) return;
    setReportSubmitting(true);
    try {
      const res = await fetch(`${API}/feed/report`, {
        method: 'POST', headers,
        body: JSON.stringify({ content_type: reportModal.content_type, content_id: reportModal.content_id, reason: reportReason })
      });
      if (res.ok) { toast.success('Report submitted. Our team will review it.'); setReportModal(null); setReportReason(''); }
      else { const e = await res.json().catch(() => ({})); toast.error(e.detail || 'Failed to report'); }
    } catch { toast.error('Network error'); }
    finally { setReportSubmitting(false); }
  };

  const handleCopyLink = (postId) => {
    const url = `${window.location.origin}/feed#post-${postId}`;
    navigator.clipboard.writeText(url).then(() => toast.success('Link copied!')).catch(() => toast.error('Copy failed'));
    setShareOpen(null);
  };

  const handleShareSocial = (postId, platform) => {
    const url = encodeURIComponent(`${window.location.origin}/feed#post-${postId}`);
    const text = encodeURIComponent('Check out this post on SponsorMe!');
    const links = {
      twitter: `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      whatsapp: `https://wa.me/?text=${text}%20${url}`,
    };
    window.open(links[platform], '_blank', 'noopener,width=600,height=400');
    setShareOpen(null);
  };

  const toggleTag = (tag) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : prev.length < 5 ? [...prev, tag] : prev
    );
  };

  const timeAgo = (dateStr) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString();
  };

  const profileLink = (post) => {
    if (post.user_role === 'brand') return `/profile/brand/${post.user_id}`;
    return `/profile/influencer/${post.user_id}`;
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-6" data-testid="feed-page">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Feed</h1>
          <p className="text-zinc-500 text-sm mt-1">Discover influencers and brands in your niche</p>
        </div>

        {/* Create Post */}
        {user?.role !== 'admin' && (
          <Card className="border-zinc-200" data-testid="create-post-card">
            <CardContent className="p-4 space-y-3">
              <div className="flex gap-3">
                <Avatar className="w-10 h-10 shrink-0">
                  <AvatarImage src={user?.picture} />
                  <AvatarFallback className="bg-[#6C63FF] text-white text-sm">
                    {user?.name?.charAt(0)?.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <Textarea
                  placeholder="Share your skills, niche work, or promote your brand..."
                  value={newPostText}
                  onChange={(e) => setNewPostText(e.target.value)}
                  className="min-h-[80px] resize-none border-zinc-200 focus-visible:ring-[#6C63FF]"
                  data-testid="post-text-input"
                />
              </div>

              {/* Image Preview */}
              {newPostImagePreview && (
                <div className="relative inline-block">
                  <img
                    src={newPostImagePreview}
                    alt="Post"
                    className="max-h-48 rounded-xl object-cover"
                  />
                  <button
                    onClick={() => { setNewPostImage(null); setNewPostImagePreview(null); }}
                    className="absolute top-2 right-2 w-7 h-7 bg-black/60 text-white rounded-full flex items-center justify-center hover:bg-black/80"
                    data-testid="remove-post-image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Selected Tags */}
              {selectedTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedTags.map(tag => (
                    <Badge
                      key={tag}
                      className="bg-[#6C63FF]/10 text-[#6C63FF] cursor-pointer hover:bg-[#6C63FF]/20"
                      onClick={() => toggleTag(tag)}
                    >
                      #{tag} <X className="w-3 h-3 ml-1" />
                    </Badge>
                  ))}
                </div>
              )}

              {/* Tag Picker */}
              {showTagPicker && (
                <div className="flex flex-wrap gap-1.5 p-3 bg-zinc-50 rounded-xl" data-testid="tag-picker">
                  {niches.map(niche => (
                    <Badge
                      key={niche}
                      variant={selectedTags.includes(niche) ? 'default' : 'outline'}
                      className={`cursor-pointer text-xs ${
                        selectedTags.includes(niche)
                          ? 'bg-[#6C63FF] text-white'
                          : 'hover:bg-zinc-100'
                      }`}
                      onClick={() => toggleTag(niche)}
                      data-testid={`tag-${niche.toLowerCase()}`}
                    >
                      #{niche}
                    </Badge>
                  ))}
                </div>
              )}

              {/* Actions Row */}
              <div className="flex items-center justify-between pt-1">
                <div className="flex gap-1">
                  <input
                    type="file"
                    ref={imageInputRef}
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageSelect}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => imageInputRef.current?.click()}
                    className="text-zinc-500 hover:text-[#6C63FF]"
                    data-testid="add-image-btn"
                  >
                    <ImagePlus className="w-5 h-5 mr-1" />
                    Photo
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowTagPicker(!showTagPicker)}
                    className={`text-zinc-500 hover:text-[#6C63FF] ${showTagPicker ? 'text-[#6C63FF] bg-[#6C63FF]/10' : ''}`}
                    data-testid="add-tags-btn"
                  >
                    <Hash className="w-5 h-5 mr-1" />
                    Tags
                  </Button>
                </div>
                <Button
                  onClick={handleCreatePost}
                  disabled={posting || (!newPostText.trim() && !newPostImage)}
                  className="bg-[#6C63FF] hover:bg-[#5952D4] px-6"
                  data-testid="publish-post-btn"
                >
                  {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 mr-1" />}
                  Post
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 flex-wrap" data-testid="feed-filters">
          {FILTER_TABS.map(tab => {
            const Icon = tab.icon;
            return (
              <Button
                key={tab.key}
                variant={filter === tab.key ? 'default' : 'outline'}
                size="sm"
                className={filter === tab.key ? 'bg-[#6C63FF] hover:bg-[#5952D4]' : ''}
                onClick={() => { setFilter(tab.key); setPage(1); }}
                data-testid={`filter-${tab.key}`}
              >
                {Icon && <Icon className="w-4 h-4 mr-1" />}
                {tab.label}
              </Button>
            );
          })}

          {/* Niche Filter Dropdown */}
          <div className="relative">
            <Button
              variant={selectedNiche ? 'default' : 'outline'}
              size="sm"
              className={selectedNiche ? 'bg-[#00D2FF] hover:bg-[#00B8E0]' : ''}
              onClick={() => setNicheDropdownOpen(!nicheDropdownOpen)}
              data-testid="niche-filter-btn"
            >
              <Filter className="w-4 h-4 mr-1" />
              {selectedNiche || 'Niche'}
              <ChevronDown className="w-3 h-3 ml-1" />
            </Button>
            {nicheDropdownOpen && (
              <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-zinc-200 rounded-xl shadow-lg z-20 max-h-64 overflow-auto" data-testid="niche-dropdown">
                <button
                  className="w-full text-left px-3 py-2 text-sm hover:bg-zinc-50 text-zinc-500"
                  onClick={() => { setSelectedNiche(null); setNicheDropdownOpen(false); }}
                >
                  All Niches
                </button>
                {niches.map(n => (
                  <button
                    key={n}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-zinc-50 ${selectedNiche === n ? 'bg-[#6C63FF]/10 text-[#6C63FF] font-medium' : 'text-zinc-700'}`}
                    onClick={() => { setSelectedNiche(n); setNicheDropdownOpen(false); }}
                    data-testid={`niche-option-${n.toLowerCase()}`}
                  >
                    #{n}
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedNiche && (
            <Button
              variant="ghost"
              size="sm"
              className="text-zinc-500"
              onClick={() => setSelectedNiche(null)}
            >
              <X className="w-4 h-4 mr-1" />
              Clear
            </Button>
          )}
        </div>

        {/* Posts */}
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-[#6C63FF]" />
          </div>
        ) : posts.length === 0 ? (
          <Card className="border-zinc-200">
            <CardContent className="p-12 text-center">
              <Hash className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-zinc-700">No posts yet</h3>
              <p className="text-sm text-zinc-500 mt-1">Be the first to share something with the community!</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {posts.map(post => (
              <PostCard
                key={post.post_id}
                post={post}
                currentUser={user}
                onLike={handleLike}
                onDelete={handleDeletePost}
                onDeleteComment={handleDeleteComment}
                onReport={(type, id) => { setReportModal({ content_type: type, content_id: id }); setReportReason(''); }}
                onCopyLink={handleCopyLink}
                onShareSocial={handleShareSocial}
                shareOpen={shareOpen}
                setShareOpen={setShareOpen}
                onToggleComments={toggleComments}
                expandedComments={expandedComments}
                comments={comments}
                loadingComments={loadingComments}
                commentTexts={commentTexts}
                setCommentTexts={setCommentTexts}
                onComment={handleComment}
                timeAgo={timeAgo}
                profileLink={profileLink}
              />
            ))}

            {/* Load More */}
            {hasMore && (
              <div className="text-center py-4">
                <Button
                  variant="outline"
                  onClick={() => fetchPosts(page + 1, true)}
                  disabled={loadingMore}
                  data-testid="load-more-btn"
                >
                  {loadingMore ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Load More
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Report Modal */}
      {reportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" data-testid="report-modal">
          <Card className="w-full max-w-md border-zinc-200">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-zinc-900">Report {reportModal.content_type === 'post' ? 'Post' : 'Comment'}</h3>
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setReportModal(null)}><X className="w-4 h-4" /></Button>
              </div>
              <p className="text-sm text-zinc-500">Select a reason for reporting this content:</p>
              <div className="space-y-2">
                {['Spam', 'Inappropriate Content', 'Harassment', 'False Information', 'Other'].map(r => (
                  <button
                    key={r}
                    onClick={() => setReportReason(r)}
                    className={`w-full text-left px-4 py-2.5 rounded-xl text-sm transition-all border ${
                      reportReason === r ? 'border-[#6C63FF] bg-[#6C63FF]/5 text-[#6C63FF] font-medium' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                    }`}
                    data-testid={`report-reason-${r.toLowerCase().replace(/\s/g, '-')}`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <Button
                className="w-full bg-red-600 hover:bg-red-700"
                disabled={!reportReason || reportSubmitting}
                onClick={handleReport}
                data-testid="submit-report-btn"
              >
                {reportSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Flag className="w-4 h-4 mr-2" />}
                Submit Report
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
};

const PostCard = ({
  post, currentUser, onLike, onDelete, onDeleteComment, onReport,
  onCopyLink, onShareSocial, shareOpen, setShareOpen,
  onToggleComments, expandedComments, comments, loadingComments,
  commentTexts, setCommentTexts, onComment, timeAgo, profileLink
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const isOwner = post.user_id === currentUser?.user_id;
  const isAdmin = currentUser?.role === 'admin';

  return (
    <Card className="border-zinc-200 overflow-hidden" data-testid={`post-${post.post_id}`}>
      <CardContent className="p-0">
        {/* Post Header */}
        <div className="flex items-center justify-between p-4 pb-2">
          <Link to={profileLink(post)} className="flex items-center gap-3 group">
            <Avatar className="w-10 h-10">
              <AvatarImage src={post.user_picture} />
              <AvatarFallback className={`text-white text-sm ${post.user_role === 'brand' ? 'bg-[#00D2FF]' : 'bg-[#6C63FF]'}`}>
                {post.user_name?.charAt(0)?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-semibold text-zinc-900 text-sm group-hover:text-[#6C63FF] transition-colors">
                {post.user_name}
              </p>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className={`text-[10px] px-1.5 py-0 capitalize ${
                  post.user_role === 'brand' ? 'border-[#00D2FF] text-[#00D2FF]' : 'border-[#6C63FF] text-[#6C63FF]'
                }`}>
                  {post.user_role}
                </Badge>
                <span className="text-xs text-zinc-400">{timeAgo(post.created_at)}</span>
              </div>
            </div>
          </Link>
          {/* Post menu */}
          <div className="relative">
            <Button variant="ghost" size="icon" className="text-zinc-400 hover:text-zinc-600 h-8 w-8"
              onClick={() => setMenuOpen(!menuOpen)} data-testid={`post-menu-${post.post_id}`}>
              <MoreHorizontal className="w-4 h-4" />
            </Button>
            {menuOpen && (
              <div className="absolute right-0 top-full mt-1 w-44 bg-white border border-zinc-200 rounded-xl shadow-lg z-20 py-1"
                onMouseLeave={() => setMenuOpen(false)}>
                {!isOwner && (
                  <button className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                    onClick={() => { onReport('post', post.post_id); setMenuOpen(false); }}
                    data-testid={`report-post-${post.post_id}`}>
                    <Flag className="w-3.5 h-3.5" /> Report Post
                  </button>
                )}
                {(isOwner || isAdmin) && (
                  <button className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                    onClick={() => { onDelete(post.post_id); setMenuOpen(false); }}
                    data-testid={`delete-post-${post.post_id}`}>
                    <Trash2 className="w-3.5 h-3.5" /> Delete Post
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Post Text */}
        {post.text && (
          <p className="px-4 pb-2 text-sm text-zinc-800 whitespace-pre-wrap leading-relaxed">{post.text}</p>
        )}

        {/* Tags */}
        {post.tags?.length > 0 && (
          <div className="px-4 pb-2 flex flex-wrap gap-1">
            {post.tags.map(tag => (
              <span key={tag} className="text-xs text-[#6C63FF] font-medium">#{tag}</span>
            ))}
          </div>
        )}

        {/* Post Image */}
        {post.image_base64 && (
          <div className="px-4 pb-2">
            <img src={post.image_base64} alt="Post" className="w-full rounded-xl object-cover max-h-[500px]" data-testid={`post-image-${post.post_id}`} />
          </div>
        )}

        {/* Like, Comment, Share Bar */}
        <div className="px-4 py-2 border-t border-zinc-100 flex items-center gap-4">
          <button onClick={() => onLike(post.post_id)}
            className={`flex items-center gap-1.5 text-sm transition-colors ${post.is_liked ? 'text-red-500' : 'text-zinc-500 hover:text-red-500'}`}
            data-testid={`like-btn-${post.post_id}`}>
            <Heart className={`w-5 h-5 ${post.is_liked ? 'fill-red-500' : ''}`} />
            <span className="font-medium">{post.like_count || 0}</span>
          </button>
          <button onClick={() => onToggleComments(post.post_id)}
            className="flex items-center gap-1.5 text-sm text-zinc-500 hover:text-[#6C63FF] transition-colors"
            data-testid={`comment-toggle-${post.post_id}`}>
            <MessageCircle className="w-5 h-5" />
            <span className="font-medium">{post.comment_count || 0}</span>
          </button>
          {/* Share */}
          <div className="relative ml-auto">
            <button onClick={() => setShareOpen(shareOpen === post.post_id ? null : post.post_id)}
              className="flex items-center gap-1.5 text-sm text-zinc-500 hover:text-[#6C63FF] transition-colors"
              data-testid={`share-btn-${post.post_id}`}>
              <Share2 className="w-5 h-5" />
            </button>
            {shareOpen === post.post_id && (
              <div className="absolute right-0 bottom-full mb-2 w-48 bg-white border border-zinc-200 rounded-xl shadow-lg z-20 py-1"
                onMouseLeave={() => setShareOpen(null)}>
                <button className="w-full text-left px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50 flex items-center gap-2"
                  onClick={() => onCopyLink(post.post_id)} data-testid={`copy-link-${post.post_id}`}>
                  <Copy className="w-3.5 h-3.5" /> Copy Link
                </button>
                <button className="w-full text-left px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50 flex items-center gap-2"
                  onClick={() => onShareSocial(post.post_id, 'twitter')}>
                  <span className="w-3.5 h-3.5 text-center font-bold text-xs">X</span> Share on X
                </button>
                <button className="w-full text-left px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50 flex items-center gap-2"
                  onClick={() => onShareSocial(post.post_id, 'facebook')}>
                  <span className="w-3.5 h-3.5 text-center font-bold text-xs text-blue-600">f</span> Share on Facebook
                </button>
                <button className="w-full text-left px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50 flex items-center gap-2"
                  onClick={() => onShareSocial(post.post_id, 'whatsapp')}>
                  <span className="w-3.5 h-3.5 text-center font-bold text-xs text-green-600">W</span> Share on WhatsApp
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Comments Section */}
        {expandedComments[post.post_id] && (
          <div className="border-t border-zinc-100 bg-zinc-50/50" data-testid={`comments-section-${post.post_id}`}>
            {loadingComments[post.post_id] ? (
              <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-zinc-400" /></div>
            ) : (
              <>
                <div className="px-4 pt-3 space-y-3 max-h-64 overflow-auto">
                  {(comments[post.post_id] || []).length === 0 ? (
                    <p className="text-sm text-zinc-400 text-center py-2">No comments yet</p>
                  ) : (
                    (comments[post.post_id] || []).map(cmt => (
                      <div key={cmt.comment_id} className="flex gap-2 group">
                        <Avatar className="w-7 h-7 shrink-0">
                          <AvatarImage src={cmt.user_picture} />
                          <AvatarFallback className="bg-zinc-300 text-white text-xs">{cmt.user_name?.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <div className="bg-white rounded-xl px-3 py-2 flex-1">
                          <p className="text-xs font-semibold text-zinc-800">{cmt.user_name}
                            <span className={`ml-1 text-[10px] font-normal capitalize ${cmt.user_role === 'brand' ? 'text-[#00D2FF]' : 'text-[#6C63FF]'}`}>{cmt.user_role}</span>
                          </p>
                          <p className="text-sm text-zinc-700 mt-0.5">{cmt.text}</p>
                        </div>
                        {/* Comment actions: delete (owner/post-owner/admin) or report */}
                        <div className="flex items-start gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                          {(cmt.user_id === currentUser?.user_id || isOwner || isAdmin) && (
                            <button onClick={() => onDeleteComment(post.post_id, cmt.comment_id)}
                              className="p-1 text-zinc-400 hover:text-red-500" title="Delete comment"
                              data-testid={`delete-comment-${cmt.comment_id}`}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {cmt.user_id !== currentUser?.user_id && (
                            <button onClick={() => onReport('comment', cmt.comment_id)}
                              className="p-1 text-zinc-400 hover:text-red-500" title="Report comment"
                              data-testid={`report-comment-${cmt.comment_id}`}>
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="px-4 py-3 flex gap-2">
                  <Input placeholder="Write a comment..." value={commentTexts[post.post_id] || ''}
                    onChange={(e) => setCommentTexts(prev => ({ ...prev, [post.post_id]: e.target.value }))}
                    onKeyDown={(e) => e.key === 'Enter' && onComment(post.post_id)}
                    className="h-9 text-sm" data-testid={`comment-input-${post.post_id}`} />
                  <Button size="sm" className="bg-[#6C63FF] hover:bg-[#5952D4] h-9 px-3"
                    onClick={() => onComment(post.post_id)} disabled={!commentTexts[post.post_id]?.trim()}
                    data-testid={`comment-submit-${post.post_id}`}>
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default Feed;
