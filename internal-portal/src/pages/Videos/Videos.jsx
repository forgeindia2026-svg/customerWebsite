import React, { useState, useEffect } from 'react';
import {
  FiVideo, FiPlus, FiTrash2, FiUploadCloud, FiEye, FiHeart,
  FiCheckCircle, FiEyeOff, FiSearch, FiX, FiFilm
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { getApiUrl } from '../../utils/config';

const CATEGORIES = ['Installation', 'Product Demo', 'CCTV Tips', 'Customer Review', 'General'];

export default function Videos() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Installation',
    videoUrl: '',
    isActive: true,
  });

  const fetchVideos = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${getApiUrl()}/api/videos`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setVideos(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch videos:', err);
      toast.error('Failed to load videos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();
  }, []);

  const handleVideoFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      toast.error('Please select a valid video file (MP4, MOV, WebM)');
      return;
    }

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('folder', 'videos');
      formData.append('file', file);

      const res = await fetch(`${getApiUrl()}/api/upload/file`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.success && (data.fileUrl || data.url)) {
        setForm((prev) => ({ ...prev, videoUrl: data.fileUrl || data.url }));
        toast.success('Video uploaded to cloud!');
      } else {
        toast.error(data.message || 'Video upload failed');
      }
    } catch (err) {
      console.error('Video upload error:', err);
      toast.error('Failed to upload video');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.videoUrl.trim()) {
      toast.error('Please enter a title and upload/paste a video');
      return;
    }

    try {
      setSaving(true);
      const res = await fetch(`${getApiUrl()}/api/videos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Reel published to Customer Website!');
        setModalOpen(false);
        setForm({ title: '', description: '', category: 'Installation', videoUrl: '', isActive: true });
        fetchVideos();
      } else {
        toast.error(data.message || 'Failed to save video');
      }
    } catch (err) {
      toast.error('Error saving video');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (video) => {
    try {
      const res = await fetch(`${getApiUrl()}/api/videos/${video._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !video.isActive }),
      });
      const data = await res.json();
      if (data.success) {
        setVideos((prev) => prev.map((v) => (v._id === video._id ? data.data : v)));
        toast.success(data.data.isActive ? 'Reel is now Visible' : 'Reel Hidden');
      }
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this video reel permanently?')) return;
    try {
      const res = await fetch(`${getApiUrl()}/api/videos/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setVideos((prev) => prev.filter((v) => v._id !== id));
        toast.success('Video deleted');
      }
    } catch {
      toast.error('Failed to delete video');
    }
  };

  const filteredVideos = videos.filter((v) => {
    const q = searchTerm.toLowerCase();
    return (
      (v.title || '').toLowerCase().includes(q) ||
      (v.category || '').toLowerCase().includes(q) ||
      (v.description || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-red-50 dark:bg-red-900/30 text-red-600 flex items-center justify-center">
            <FiFilm size={22} />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 dark:text-white">Video Reels</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload short vertical videos — shown as Instagram-style Reels on the Customer Website
            </p>
          </div>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
        >
          <FiPlus size={18} />
          Upload Reel Video
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="Search reels by title or category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </div>
        <div className="text-xs font-bold text-slate-500">
          {filteredVideos.length} {filteredVideos.length === 1 ? 'Reel' : 'Reels'}
        </div>
      </div>

      {/* Videos Grid */}
      {loading ? (
        <div className="py-16 text-center text-slate-400 text-sm font-semibold">Loading videos...</div>
      ) : filteredVideos.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-12 text-center">
          <FiVideo className="mx-auto text-slate-300 mb-3" size={40} />
          <h3 className="text-base font-bold text-slate-800 dark:text-white">No Video Reels Yet</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Upload your first CCTV installation or demo reel to display on the customer website.
          </p>
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
          >
            <FiPlus size={14} /> Upload First Video
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredVideos.map((video) => (
            <div
              key={video._id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-xs flex flex-col"
            >
              {/* 9:16 Video Preview */}
              <div className="relative bg-black aspect-[9/14] w-full overflow-hidden">
                <video
                  src={video.videoUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/70 text-white backdrop-blur-sm">
                  {video.category || 'General'}
                </span>
                <span
                  className={`absolute top-2.5 right-2.5 px-2 py-1 rounded-full text-[10px] font-bold ${
                    video.isActive ? 'bg-emerald-500 text-white' : 'bg-slate-600 text-white'
                  }`}
                >
                  {video.isActive ? 'Live' : 'Hidden'}
                </span>
              </div>

              {/* Details & Actions */}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1">{video.title}</h3>
                  {video.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{video.description}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3 text-xs text-slate-500 font-semibold">
                    <span className="flex items-center gap-1"><FiEye size={13} /> {video.views || 0}</span>
                    <span className="flex items-center gap-1"><FiHeart size={13} className="text-red-500" /> {video.likes || 0}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleToggleActive(video)}
                      title={video.isActive ? 'Hide from website' : 'Show on website'}
                      className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      {video.isActive ? <FiEyeOff size={14} /> : <FiCheckCircle size={14} className="text-emerald-600" />}
                    </button>
                    <button
                      onClick={() => handleDelete(video._id)}
                      title="Delete video"
                      className="p-2 rounded-lg bg-red-50 dark:bg-red-900/20 hover:bg-red-100 text-red-600 cursor-pointer"
                    >
                      <FiTrash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <FiVideo className="text-red-600" /> Upload New Video Reel
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <FiX size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Reel Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., 4K Night Vision CCTV Demo"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                      className="rounded text-red-600 focus:ring-red-500"
                    />
                    Show immediately on Website
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Caption / Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Short caption shown over the reel..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Upload Video File (MP4 / WebM / MOV) *
                </label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-5 cursor-pointer hover:border-red-500 transition-colors bg-slate-50 dark:bg-slate-800/50">
                  <FiUploadCloud size={28} className="text-red-500 mb-1.5" />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {uploading ? 'Uploading video to cloud...' : 'Click to choose video file'}
                  </span>
                  <input
                    type="file"
                    accept="video/*"
                    onChange={handleVideoFileUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Or Video URL
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={form.videoUrl}
                  onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || saving}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  {saving ? 'Publishing...' : 'Publish Reel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
