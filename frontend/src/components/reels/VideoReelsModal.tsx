import { useState, useEffect, useRef } from "react";
import {
  X,
  Heart,
  Share2,
  Volume2,
  VolumeX,
  Play,
  Pause,
  ChevronUp,
  ChevronDown,
  Film,
  Eye,
} from "lucide-react";

interface VideoReelItem {
  _id: string;
  title: string;
  description?: string;
  videoUrl: string;
  category?: string;
  likes?: number;
  views?: number;
}

interface VideoReelsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const API_URL = import.meta.env.VITE_API_URL || "https://13.210.104.45.sslip.io";

export default function VideoReelsModal({ isOpen, onClose }: VideoReelsModalProps) {
  const [videos, setVideos] = useState<VideoReelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [pausedMap, setPausedMap] = useState<Record<string, boolean>>({});
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const viewedIdsRef = useRef<Set<string>>(new Set());
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    fetch(`${API_URL}/api/videos?active=true`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.success && Array.isArray(data.data)) {
          setVideos(data.data);
          setActiveIndex(0);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Lock body scroll while Reels modal is open
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  // Play only the currently active reel and record view
  useEffect(() => {
    if (!isOpen || videos.length === 0) return;

    videoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      if (idx === activeIndex) {
        vid.muted = isMuted;
        const playPromise = vid.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            // Fallback to muted autoplay if browser blocks unmuted playback
            vid.muted = true;
            setIsMuted(true);
            vid.play().catch(() => {});
          });
        }
        const current = videos[idx];
        if (current && !viewedIdsRef.current.has(current._id)) {
          viewedIdsRef.current.add(current._id);
          fetch(`${API_URL}/api/videos/${current._id}/view`, { method: "POST" }).catch(() => {});
        }
      } else {
        vid.pause();
        vid.currentTime = 0;
      }
    });
  }, [isOpen, activeIndex, videos, isMuted]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex && idx >= 0 && idx < videos.length) {
      setActiveIndex(idx);
    }
  };

  const scrollToReel = (idx: number) => {
    const el = containerRef.current;
    if (!el || idx < 0 || idx >= videos.length) return;
    el.scrollTo({ top: idx * el.clientHeight, behavior: "smooth" });
  };

  const togglePlayPause = (id: string, idx: number) => {
    const vid = videoRefs.current[idx];
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setPausedMap((prev) => ({ ...prev, [id]: false }));
    } else {
      vid.pause();
      setPausedMap((prev) => ({ ...prev, [id]: true }));
    }
  };

  const handleLike = async (video: VideoReelItem) => {
    if (likedIds[video._id]) return;
    setLikedIds((prev) => ({ ...prev, [video._id]: true }));
    setVideos((prev) =>
      prev.map((v) => (v._id === video._id ? { ...v, likes: (v.likes || 0) + 1 } : v))
    );
    try {
      await fetch(`${API_URL}/api/videos/${video._id}/like`, { method: "POST" });
    } catch {}
  };

  const handleShare = async (video: VideoReelItem) => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: video.title,
          text: video.description || "Watch this video from SK Technology",
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
      }
    } catch {}
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-md flex items-center justify-center">
      {/* Top Bar */}
      <div className="fixed top-4 left-4 right-4 z-20 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2 bg-black/50 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/15 pointer-events-auto">
          <Film className="h-4 w-4 text-red-500" />
          <span className="text-white text-xs font-extrabold tracking-wide uppercase">SK Reels</span>
        </div>

        <button
          onClick={onClose}
          aria-label="Close Reels"
          className="h-10 w-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer pointer-events-auto"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main 9:16 Reels Feed */}
      {loading ? (
        <div className="text-white/80 text-sm font-semibold animate-pulse">Loading Reels...</div>
      ) : videos.length === 0 ? (
        <div className="text-center px-6 max-w-sm">
          <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center mx-auto mb-4">
            <Film className="h-8 w-8 text-red-500" />
          </div>
          <h3 className="text-white text-lg font-bold">No Videos Available Yet</h3>
          <p className="text-gray-400 text-xs mt-1.5">
            Videos uploaded by Admin will appear here as Instagram-style Reels.
          </p>
          <button
            onClick={onClose}
            className="mt-5 px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
          >
            Back to Website
          </button>
        </div>
      ) : (
        <div className="relative w-full h-full sm:w-[410px] sm:h-[88vh] sm:rounded-3xl overflow-hidden bg-black sm:border sm:border-white/15 shadow-2xl">
          <div
            ref={containerRef}
            onScroll={handleScroll}
            className="w-full h-full overflow-y-scroll snap-y snap-mandatory scrollbar-none"
            style={{ scrollbarWidth: "none" }}
          >
            {videos.map((video, idx) => {
              const isPaused = pausedMap[video._id];
              const isLiked = likedIds[video._id];
              return (
                <div
                  key={video._id}
                  className="relative w-full h-full snap-start snap-always flex items-center justify-center bg-black"
                >
                  <video
                    ref={(el) => {
                      videoRefs.current[idx] = el;
                    }}
                    src={video.videoUrl}
                    loop
                    playsInline
                    muted={isMuted}
                    onClick={() => togglePlayPause(video._id, idx)}
                    className="w-full h-full object-cover cursor-pointer"
                  />

                  {/* Gradient Overlay for Legibility */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

                  {/* Play/Pause Center Indicator */}
                  {isPaused && (
                    <button
                      onClick={() => togglePlayPause(video._id, idx)}
                      className="absolute inset-0 flex items-center justify-center bg-black/20 cursor-pointer"
                    >
                      <div className="h-16 w-16 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center text-white">
                        <Play className="h-8 w-8 fill-white ml-1" />
                      </div>
                    </button>
                  )}

                  {/* Right Action Rail (Instagram Reels Style) */}
                  <div className="absolute right-3 bottom-24 z-10 flex flex-col items-center gap-4">
                    <button
                      onClick={() => handleLike(video)}
                      className="flex flex-col items-center gap-1 text-white cursor-pointer group"
                    >
                      <div className="h-11 w-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Heart
                          className={`h-6 w-6 ${
                            isLiked ? "text-red-500 fill-red-500" : "text-white"
                          }`}
                        />
                      </div>
                      <span className="text-[11px] font-bold">{video.likes || 0}</span>
                    </button>

                    <div className="flex flex-col items-center gap-1 text-white">
                      <div className="h-11 w-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center">
                        <Eye className="h-5 w-5" />
                      </div>
                      <span className="text-[11px] font-bold">{video.views || 0}</span>
                    </div>

                    <button
                      onClick={() => handleShare(video)}
                      className="flex flex-col items-center gap-1 text-white cursor-pointer group"
                    >
                      <div className="h-11 w-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Share2 className="h-5 w-5" />
                      </div>
                      <span className="text-[11px] font-bold">Share</span>
                    </button>

                    <button
                      onClick={() => setIsMuted((m) => !m)}
                      className="h-11 w-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                      aria-label={isMuted ? "Unmute" : "Mute"}
                    >
                      {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                    </button>

                    <button
                      onClick={() => togglePlayPause(video._id, idx)}
                      className="h-11 w-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                      aria-label={isPaused ? "Play" : "Pause"}
                    >
                      {isPaused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
                    </button>
                  </div>

                  {/* Bottom Caption & Branding */}
                  <div className="absolute left-4 right-16 bottom-6 z-10 text-white pointer-events-none">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-extrabold tracking-wide">@SKTechnology</span>
                      {video.category && (
                        <span className="px-2 py-0.5 rounded-full bg-red-600/90 text-[10px] font-bold">
                          {video.category}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold leading-snug">{video.title}</h3>
                    {video.description && (
                      <p className="text-xs text-gray-200/90 mt-1 line-clamp-2">{video.description}</p>
                    )}
                    <p className="text-[10px] text-white/60 mt-2">
                      Reel {idx + 1} of {videos.length} • Swipe up/down
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Up / Down Navigation Arrows */}
          {videos.length > 1 && (
            <div className="hidden sm:flex flex-col gap-2 absolute right-3 top-1/2 -translate-y-1/2 z-20">
              <button
                onClick={() => scrollToReel(activeIndex - 1)}
                disabled={activeIndex === 0}
                className="h-9 w-9 rounded-full bg-black/55 hover:bg-black/80 disabled:opacity-30 text-white flex items-center justify-center cursor-pointer"
                aria-label="Previous reel"
              >
                <ChevronUp className="h-5 w-5" />
              </button>
              <button
                onClick={() => scrollToReel(activeIndex + 1)}
                disabled={activeIndex === videos.length - 1}
                className="h-9 w-9 rounded-full bg-black/55 hover:bg-black/80 disabled:opacity-30 text-white flex items-center justify-center cursor-pointer"
                aria-label="Next reel"
              >
                <ChevronDown className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
