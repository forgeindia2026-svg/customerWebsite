import express, { Request, Response } from 'express';
import TechnicianReport from '../models/TechnicianReport';
import Job from '../models/Job';
import { invalidateCache } from '../services/redisService';

const router = express.Router();

// GET all reports with flexible query filtering
router.get('/', async (req: Request, res: Response) => {
  try {
    const { technicianId, date, month } = req.query;
    
    let query: any = {};
    if (technicianId) {
      // Find all jobs where this technician is assigned as a subTechnician
      const subJobs: any[] = await Job.find({
        $or: [
          { subTechnicians: technicianId },
          { 'financials.subTechnicianEarnings': { $exists: true } }
        ]
      } as any).select('jobCode subTechnicians financials.subTechnicianEarnings').lean();

      const matchedJobCodes: string[] = [];
      for (const j of subJobs) {
        const isSub = (j.subTechnicians || []).some((st: string) => String(st).trim().toLowerCase() === String(technicianId).trim().toLowerCase());
        const subEarnings = (j.financials as any)?.subTechnicianEarnings || {};
        const isSubInEarn = Object.keys(subEarnings).some(k => k.trim().toLowerCase() === String(technicianId).trim().toLowerCase());
        if (isSub || isSubInEarn) {
          const clean = (j.jobCode || '').replace(/^#/, '');
          matchedJobCodes.push(clean, `#${clean}`);
        }
      }

      if (matchedJobCodes.length > 0) {
        query.$or = [
          { technicianId: technicianId },
          { jobCode: { $in: matchedJobCodes } }
        ];
      } else {
        query.technicianId = technicianId;
      }
    }
    if (date) query.date = date;
    if (month && typeof month === 'string') {
      query.date = { $regex: `^${month}` }; // Match YYYY-MM
    }

        const limit = req.query.limit ? Number(req.query.limit) : 100;
    const reports = await TechnicianReport.find(query)
      .sort({ _id: -1 })
      .limit(limit)
      .lean();

    // Return all submitted daily reports as distinct historical entries
    const uniqueReports: any[] = reports;

    // Resolve any MongoDB ObjectID photo references to actual URLs
    // The mobile app sometimes stores the photo's ObjectID instead of the URL
    const isMongoId = (v: string) => /^[0-9a-fA-F]{24}$/.test(v);

    // Collect all IDs that need resolving
    const allPhotoIds: Set<string> = new Set();
    for (const rep of uniqueReports) {
      if (rep.jobCode) {
        rep.jobCode = rep.jobCode.replace(/^#+/, '');
      }
      for (const p of [...(rep.beforePhotos || []), ...(rep.afterPhotos || [])]) {
        if (typeof p === 'string' && isMongoId(p)) allPhotoIds.add(p);
      }
    }

    // Build a map: photoId -> url by scanning all Jobs
    const photoIdToUrl: Record<string, string> = {};
    if (allPhotoIds.size > 0) {
      const jobs = await Job.find({
        $or: [
          { 'beforePhotos.id': { $in: Array.from(allPhotoIds) } },
          { 'afterPhotos.id': { $in: Array.from(allPhotoIds) } },
          { 'proofImages.id': { $in: Array.from(allPhotoIds) } },
        ]
      }).select('beforePhotos afterPhotos proofImages').lean();

      for (const job of jobs) {
        const allJobPhotos = [
          ...(job.beforePhotos || []),
          ...(job.afterPhotos || []),
          ...(job.proofImages || []),
        ];
        for (const photo of allJobPhotos as any[]) {
          if (photo?.id && photo?.url) {
            photoIdToUrl[photo.id] = photo.url;
          }
          if (photo?._id && photo?.url) {
            photoIdToUrl[String(photo._id)] = photo.url;
          }
        }
      }
    }

    // Replace any ObjectID strings with the real URL (skip if URL not found)
    const resolvePhotos = (photos: string[]) =>
      (photos || [])
        .map((p: string) => {
          if (typeof p === 'string' && isMongoId(p)) {
            return photoIdToUrl[p] || null; // null means not resolvable, will be filtered
          }
          return p;
        })
        .filter(Boolean);

    // Fetch job metadata lightly (selecting only customer.phone to avoid heavy 30s timeouts)
    const jobCodes = [...new Set(uniqueReports.filter(r => r.jobCode).map(r => r.jobCode.replace(/^#/, '')))];
    let jobMap: Record<string, any> = {};
    if (jobCodes.length > 0) {
      const allJobCodesToSearch = [...jobCodes, ...jobCodes.map(c => `#${c}`)];
      const jobs = await Job.find({
        jobCode: { $in: allJobCodesToSearch }
      }).select('jobCode customer.phone').lean();
      
      for (const job of jobs) {
        const cleanCode = (job.jobCode || '').replace(/^#/, '');
        jobMap[cleanCode] = job;
      }
    }

    for (const rep of uniqueReports) {
      rep.beforePhotos = resolvePhotos(rep.beforePhotos || []);
      rep.afterPhotos = resolvePhotos(rep.afterPhotos || []);

      if (rep.jobCode) {
        const cleanCode = rep.jobCode.replace(/^#/, '');
        const matchingJob = jobMap[cleanCode];
        
        if (matchingJob) {
          if (!rep.customerPhone && matchingJob.customer?.phone) {
            rep.customerPhone = matchingJob.customer.phone;
          }
          // Only replace if photo array actually contains invalid serialization corruption like '[object Object]'
          // Empty photo array ([]) is VALID (e.g. before-installation in-progress reports) and MUST NOT be overwritten!
          const hasObjectCorruption = (photos: any[]) => Array.isArray(photos) && photos.some(p => p === '[object Object]' || (typeof p === 'string' && p.includes('[object Object]')));
          if (hasObjectCorruption(rep.beforePhotos) && matchingJob.beforePhotos && matchingJob.beforePhotos.length > 0) {
            rep.beforePhotos = matchingJob.beforePhotos.map((p: any) => p.url || p);
          }
          if (hasObjectCorruption(rep.afterPhotos) && matchingJob.afterPhotos && matchingJob.afterPhotos.length > 0) {
            rep.afterPhotos = matchingJob.afterPhotos.map((p: any) => p.url || p);
          }
        }
      }
    }

    res.json(uniqueReports);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST a new report / punch log
router.post('/', async (req: Request, res: Response) => {
  try {
    const { 
      technicianId, technicianName, technicianRole: reqRole, isSubTechnician, date, activityType, 
      workDescription, hoursWorked, checkInTime, checkOutTime, 
      status, jobStatus, jobId, jobCode, customerName, customerPhone, location, 
      isMultiDay, dayNumber, beforePhotos, afterPhotos,
      voiceNoteUrl, hasVoiceNote, time: reqTime
    } = req.body;
    
    const finalTechId = technicianId || 'TECH-01';
    
    let parsedBefore = beforePhotos;
    let parsedAfter = afterPhotos;
    
    if (typeof beforePhotos === 'string') {
      try { parsedBefore = JSON.parse(beforePhotos); } catch (e) { parsedBefore = []; }
    }
    if (typeof afterPhotos === 'string') {
      try { parsedAfter = JSON.parse(afterPhotos); } catch (e) { parsedAfter = []; }
    }
    
    // Extract URLs if the array contains objects with 'url' property
    if (Array.isArray(parsedBefore)) {
      parsedBefore = parsedBefore.map(p => (typeof p === 'object' && p.url) ? p.url : String(p));
    }
    if (Array.isArray(parsedAfter)) {
      parsedAfter = parsedAfter.map(p => (typeof p === 'object' && p.url) ? p.url : String(p));
    }
    const finalTechName = technicianName || 'Field Technician';
    const cleanJobCode = (jobCode || '').trim();
    const currentSubmissionTime = reqTime || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    // Find linked job if jobCode is present to determine Main vs Sub Technician
    let isSubTech = Boolean(isSubTechnician) || (typeof reqRole === 'string' && reqRole.toUpperCase() === 'SUB');
    let matchingJob: any = null;

    if (cleanJobCode && cleanJobCode !== 'DAILY WORK LOG' && !req.body.isNewSession) {
      const strippedCode = cleanJobCode.replace(/^#/, '');
      matchingJob = await Job.findOne({
        $or: [
          { jobCode: cleanJobCode },
          { jobCode: strippedCode },
          { jobCode: `#${strippedCode}` }
        ]
      });

      if (matchingJob) {
        // Check if technician is listed in subTechnicians
        const isListedSubTech = (matchingJob.subTechnicians || []).some((st: string) => 
          st.toLowerCase().trim() === finalTechName.toLowerCase().trim() ||
          st.toLowerCase().trim() === finalTechId.toLowerCase().trim()
        );
        if (isListedSubTech) {
          isSubTech = true;
        }
      }
    }

    const determinedRole = isSubTech ? 'SUB' : (reqRole || 'MAIN');

    // Sub Technicians can submit daily progress reports (IN_PROGRESS), but cannot set jobStatus to COMPLETED.
    // Only Main Technicians can complete a job.
    let finalJobStatus = jobStatus || (
      (status && status.toUpperCase().includes('COMPLET')) ? 'COMPLETED' : 'IN_PROGRESS'
    );

    if (isSubTech && finalJobStatus === 'COMPLETED') {
      finalJobStatus = 'IN_PROGRESS'; // Restrict Sub-Technician completion override
    }

    const targetDate = date || new Date().toISOString().split('T')[0];

    // ─── Single Visit Upsert Logic ───
    // Within the same visit/day, update the existing report row (Before Photos + After Photos + Status in ONE row).
    // Visit number is already encoded in `date` (e.g. '2026-12-24 (Visit 2)') so matching jobCode + tech + date
    // prevents duplicate rows even if `reportId` was not persisted on the client.
    let existingReport: any = null;
    if (req.body.reportId) {
      existingReport = await TechnicianReport.findById(req.body.reportId);
    } else if (cleanJobCode && cleanJobCode !== 'DAILY WORK LOG') {
      const stripped = cleanJobCode.replace(/^#/, '');
      const techMatchOr = [
        { technicianId: finalTechId },
        ...(finalTechName ? [{ technicianName: new RegExp(`^${finalTechName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }] : []),
      ];

      // First try to find any existing report for this job+tech+date+activityType
      existingReport = await TechnicianReport.findOne({
        $or: [
          { jobCode: cleanJobCode },
          { jobCode: stripped },
          { jobCode: `#${stripped}` }
        ],
        $and: [{ $or: techMatchOr }],
        date: targetDate,
        activityType: activityType || 'General Work'
      }).sort({ _id: -1 });

      // Fallback: also check without activityType match (broader duplicate prevention)
      if (!existingReport) {
        existingReport = await TechnicianReport.findOne({
          $or: [
            { jobCode: cleanJobCode },
            { jobCode: stripped },
            { jobCode: `#${stripped}` }
          ],
          $and: [{ $or: techMatchOr }],
          date: targetDate
        }).sort({ _id: -1 });
      }
    }

    if (existingReport) {
      if (workDescription) existingReport.workDescription = workDescription;
      if (activityType) existingReport.activityType = activityType;
      if (finalJobStatus) existingReport.jobStatus = finalJobStatus;
      if (status) existingReport.status = status;
      if (hoursWorked != null) existingReport.hoursWorked = Number(hoursWorked);
      if (parsedBefore && parsedBefore.length > 0) {
        existingReport.beforePhotos = Array.from(new Set([...(existingReport.beforePhotos || []), ...parsedBefore]));
      }
      if (parsedAfter && parsedAfter.length > 0) {
        existingReport.afterPhotos = Array.from(new Set([...(existingReport.afterPhotos || []), ...parsedAfter]));
      }
      if (voiceNoteUrl) existingReport.voiceNoteUrl = voiceNoteUrl;
      existingReport.updatedAt = new Date();
      const saved = await existingReport.save();

      // Update linked Job status
      if (matchingJob && !isSubTech) {
        if (finalJobStatus === 'COMPLETED') {
          matchingJob.status = 'COMPLETED';
          matchingJob.completedAt = new Date();
        } else if (finalJobStatus === 'IN_PROGRESS') {
          matchingJob.status = 'IN_PROGRESS';
        }
        await matchingJob.save();
      }

      try {
        await invalidateCache('jobs:*');
        await invalidateCache('orders:*');
      } catch (_) {}

      return res.status(200).json({ success: true, data: saved, message: 'Report updated successfully' });
    }

    // Otherwise, create a clean new visit report row with deduplicated photos
    const report = new TechnicianReport({
      technicianId: finalTechId,
      technicianName: finalTechName,
      technicianRole: determinedRole,
      date: date || new Date().toISOString().split('T')[0],
      time: currentSubmissionTime,
      activityType: activityType || 'General Work',
      workDescription: workDescription || 'General daily log submitted',
      hoursWorked: hoursWorked != null ? Number(hoursWorked) : 8,
      checkInTime: checkInTime || '',
      checkOutTime: checkOutTime || '',
      status: status || 'PRESENT',
      jobId: jobId || '',
      jobCode: cleanJobCode || '',
      jobStatus: finalJobStatus,
      customerName: customerName || '',
      customerPhone: customerPhone || '',
      location: location || '',
      isMultiDay: Boolean(isMultiDay),
      dayNumber: dayNumber || 1,
      beforePhotos: Array.from(new Set(parsedBefore || [])),
      afterPhotos: Array.from(new Set(parsedAfter || [])),
      voiceNoteUrl: voiceNoteUrl || '',
      hasVoiceNote: Boolean(hasVoiceNote || (voiceNoteUrl && voiceNoteUrl.length > 0)),
      approvedByAdmin: false
    });

    const savedReport = await report.save();

    // Update linked Job status
    if (matchingJob && !isSubTech) {
      if (finalJobStatus === 'COMPLETED') {
        matchingJob.status = 'COMPLETED';
        matchingJob.completedAt = new Date();
      } else if (finalJobStatus === 'IN_PROGRESS') {
        matchingJob.status = 'IN_PROGRESS';
      }
      await matchingJob.save();
    }

    try {
      await invalidateCache('jobs:*');
      await invalidateCache('orders:*');
    } catch (_) {}

    res.status(201).json({ success: true, data: savedReport, message: 'Report submitted successfully' });
  } catch (error: any) {
    console.error('Error creating report:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to submit report' });
  }
});

// PUT approve report
router.put('/:id/approve', async (req: Request, res: Response) => {
  try {
    const rawId = String(req.params.id || '').trim();
    const isMongoId = /^[0-9a-fA-F]{24}$/.test(rawId);

    // Find report by Mongo ID or jobCode
    const report = await TechnicianReport.findOneAndUpdate(
      {
        $or: [
          ...(isMongoId ? [{ _id: rawId }] : []),
          { jobId: rawId },
          { jobCode: rawId },
        ]
      },
      { approvedByAdmin: true },
      { new: true }
    );

    if (!report) return res.status(404).json({ message: 'Report not found' });

    // Also update the linked Job/Order status to COMPLETED
    if (report.jobId || report.jobCode) {
      const cleanCode = String(report.jobCode || '').replace(/^#/, '');
      await Job.findOneAndUpdate(
        {
          $or: [
            ...(report.jobId ? [{ id: report.jobId }, { _id: report.jobId.length === 24 ? report.jobId : undefined }] : []),
            { jobCode: report.jobCode },
            { jobCode: `#${cleanCode}` },
            { jobCode: cleanCode },
          ].filter(Boolean)
        },
        { $set: { status: 'COMPLETED', completedAt: new Date() } }
      );
    }

    res.json(report);
  } catch (error) {
    console.error('Approve error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE single report by Mongo ID, jobId, or jobCode
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const rawId = String(req.params.id || '').trim();
    const isMongoId = /^[0-9a-fA-F]{24}$/.test(rawId);
    const cleanCode = rawId.replace(/^#/, '');

    const deleted = await TechnicianReport.findOneAndDelete({
      $or: [
        ...(isMongoId ? [{ _id: rawId }] : []),
        { jobId: rawId },
        { jobCode: rawId },
        { jobCode: `#${cleanCode}` },
        { jobCode: cleanCode }
      ]
    });

    // Also clear report attachments from any matching Job in MongoDB
    try {
      await Job.updateMany(
        { $or: [{ id: rawId }, { jobCode: rawId }, { jobCode: `#${cleanCode}` }, { jobCode: cleanCode }] },
        { $set: { beforePhotos: [], afterPhotos: [], fieldNotes: '', voiceNoteUrl: '', hasVoiceNote: false, dailyReports: [] } }
      );
    } catch (_) {}

    res.json({ success: true, message: 'Report deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting report:', error);
    res.status(500).json({ message: 'Server error deleting report' });
  }
});

// DELETE cleanup test/mock reports
router.delete('/cleanup/all-test', async (req: Request, res: Response) => {
  try {
    await TechnicianReport.deleteMany({
      $or: [
        { technicianName: { $regex: /unknown|mock|test/i } },
        { technicianId: { $regex: /unknown|mock|test/i } },
        { workDescription: { $regex: /test|mock/i } },
        { activityType: { $regex: /test|mock/i } }
      ]
    });
    res.json({ success: true, message: 'All test reports cleaned up' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
