import express, { Request, Response } from 'express';
import VideoReel from '../models/VideoReel';

const router = express.Router();

// GET /api/videos?active=true
router.get('/', async (req: Request, res: Response) => {
  try {
    const onlyActive = req.query.active === 'true';
    const filter = onlyActive ? { isActive: true } : {};
    const videos = await VideoReel.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: videos });
  } catch (error) {
    console.error('Error fetching videos:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch videos' });
  }
});

// POST /api/videos
router.post('/', async (req: Request, res: Response) => {
  try {
    const { title, description, videoUrl, category, isActive } = req.body;
    if (!title || !videoUrl) {
      return res.status(400).json({ success: false, message: 'Title and videoUrl are required' });
    }
    const video = new VideoReel({
      title: String(title).trim(),
      description: String(description || '').trim(),
      videoUrl: String(videoUrl).trim(),
      category: String(category || 'General').trim(),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });
    const saved = await video.save();
    res.status(201).json({ success: true, data: saved });
  } catch (error) {
    console.error('Error creating video:', error);
    res.status(500).json({ success: false, message: 'Failed to save video' });
  }
});

// PATCH /api/videos/:id
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const updates: Record<string, any> = {};
    if (req.body.title !== undefined) updates.title = String(req.body.title).trim();
    if (req.body.description !== undefined) updates.description = String(req.body.description).trim();
    if (req.body.category !== undefined) updates.category = String(req.body.category).trim();
    if (req.body.videoUrl !== undefined) updates.videoUrl = String(req.body.videoUrl).trim();
    if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);

    const updated = await VideoReel.findByIdAndUpdate(req.params.id, updates, { new: true }).lean();
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Video not found' });
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Error updating video:', error);
    res.status(500).json({ success: false, message: 'Failed to update video' });
  }
});

// POST /api/videos/:id/like
router.post('/:id/like', async (req: Request, res: Response) => {
  try {
    const updated = await VideoReel.findByIdAndUpdate(
      req.params.id,
      { $inc: { likes: 1 } },
      { new: true }
    ).lean();
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Video not found' });
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to like video' });
  }
});

// POST /api/videos/:id/view
router.post('/:id/view', async (req: Request, res: Response) => {
  try {
    const updated = await VideoReel.findByIdAndUpdate(
      req.params.id,
      { $inc: { views: 1 } },
      { new: true }
    ).lean();
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Video not found' });
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to record view' });
  }
});

// DELETE /api/videos/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const deleted = await VideoReel.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Video not found' });
    }
    res.json({ success: true, message: 'Video deleted' });
  } catch (error) {
    console.error('Error deleting video:', error);
    res.status(500).json({ success: false, message: 'Failed to delete video' });
  }
});

export default router;
