import { Request, Response } from "express";
import mongoose from "mongoose";
import TuitionProviderProfile, {
  SectionVerificationStatus,
  IVerificationSections,
} from "../models/TuitionProviderProfile";
import User from "../models/User";

export interface VerificationMetrics {
  profileCompletionPercent: number;
  verificationPercent: number;
  sectionCounts: {
    verified: number;
    pending: number;
    rejected: number;
    notSubmitted: number;
    totalDocuments: number;
  };
  checklist: Array<{
    key: string;
    title: string;
    category: string;
    status: SectionVerificationStatus;
    isComplete: boolean;
    rejectionReason?: string;
    updatedAt?: Date;
    verifiedAt?: Date;
  }>;
}

export function calculateVerificationMetrics(
  profile: any,
  _teacherCode?: string
): VerificationMetrics {
  const sections = profile?.verificationSections || {};

  const pDetails = sections.personalDetails || {};
  const idKyc = sections.identityKyc || {};
  const edu = sections.education || {};
  const exp = sections.experience || {};
  const skl = sections.skills || {};
  const vid = sections.introVideo || {};

  const isPersonalComplete = Boolean(
    (pDetails.fullName || profile?.fullName) &&
      (pDetails.phone || pDetails.whatsapp || profile?.contactPhone)
  );

  const isKycComplete = Boolean(
    idKyc.idType &&
      idKyc.idNumber &&
      Array.isArray(idKyc.documentUrls) &&
      idKyc.documentUrls.length > 0
  );

  const isEducationComplete = Boolean(
    Array.isArray(edu.entries) &&
      edu.entries.length > 0 &&
      edu.entries.some((e: any) => e.degree && e.institution)
  );

  const isExperienceComplete = Boolean(
    (typeof exp.totalYears === "number" && exp.totalYears > 0) ||
      (Array.isArray(exp.entries) && exp.entries.length > 0)
  );

  const isSkillsComplete = Boolean(
    (Array.isArray(skl.tags) && skl.tags.length > 0) ||
      (Array.isArray(skl.certifications) && skl.certifications.length > 0)
  );

  const isVideoComplete = Boolean(vid.videoUrl && vid.videoUrl.trim().length > 0);

  const checklistItems = [
    {
      key: "personalDetails",
      title: "Personal & Contact Details",
      category: "Basic Info",
      status: (pDetails.status || "not_submitted") as SectionVerificationStatus,
      isComplete: isPersonalComplete,
      rejectionReason: pDetails.rejectionReason,
      updatedAt: pDetails.updatedAt,
      verifiedAt: pDetails.verifiedAt,
    },
    {
      key: "identityKyc",
      title: "Identity & Government KYC",
      category: "Legal & Trust",
      status: (idKyc.status || "not_submitted") as SectionVerificationStatus,
      isComplete: isKycComplete,
      rejectionReason: idKyc.rejectionReason,
      updatedAt: idKyc.updatedAt,
      verifiedAt: idKyc.verifiedAt,
    },
    {
      key: "education",
      title: "Education & Degree Certificates",
      category: "Academic Credentials",
      status: (edu.status || "not_submitted") as SectionVerificationStatus,
      isComplete: isEducationComplete,
      rejectionReason: edu.rejectionReason,
      updatedAt: edu.updatedAt,
      verifiedAt: edu.verifiedAt,
    },
    {
      key: "experience",
      title: "Teaching Experience & Proof",
      category: "Professional Background",
      status: (exp.status || "not_submitted") as SectionVerificationStatus,
      isComplete: isExperienceComplete,
      rejectionReason: exp.rejectionReason,
      updatedAt: exp.updatedAt,
      verifiedAt: exp.verifiedAt,
    },
    {
      key: "skills",
      title: "Subjects, Skills & Certifications",
      category: "Expertise",
      status: (skl.status || "not_submitted") as SectionVerificationStatus,
      isComplete: isSkillsComplete,
      rejectionReason: skl.rejectionReason,
      updatedAt: skl.updatedAt,
      verifiedAt: skl.verifiedAt,
    },
    {
      key: "introVideo",
      title: "Teacher Introduction Video",
      category: "Student Showcase",
      status: (vid.status || "not_submitted") as SectionVerificationStatus,
      isComplete: isVideoComplete,
      rejectionReason: vid.rejectionReason,
      updatedAt: vid.updatedAt,
      verifiedAt: vid.verifiedAt,
    },
  ];

  let verifiedCount = 0;
  let pendingCount = 0;
  let rejectedCount = 0;
  let notSubmittedCount = 0;
  let completedSectionsCount = 0;

  for (const item of checklistItems) {
    if (item.status === "verified") verifiedCount++;
    else if (item.status === "pending_review") pendingCount++;
    else if (item.status === "rejected") rejectedCount++;
    else notSubmittedCount++;

    if (item.isComplete) completedSectionsCount++;
  }

  // Count total uploaded proof documents
  let docCount = 0;
  if (Array.isArray(idKyc.documentUrls)) docCount += idKyc.documentUrls.length;
  if (Array.isArray(edu.entries)) {
    docCount += edu.entries.filter((e: any) => e.certificateUrl).length;
  }
  if (Array.isArray(exp.entries)) {
    docCount += exp.entries.filter((e: any) => e.proofUrl).length;
  }
  if (Array.isArray(skl.certifications)) {
    docCount += skl.certifications.filter((c: any) => c.certificateUrl).length;
  }
  if (vid.videoUrl) docCount += 1;

  const totalSections = checklistItems.length;
  const profileCompletionPercent = Math.round((completedSectionsCount / totalSections) * 100);
  const verificationPercent = Math.round((verifiedCount / totalSections) * 100);

  return {
    profileCompletionPercent,
    verificationPercent,
    sectionCounts: {
      verified: verifiedCount,
      pending: pendingCount,
      rejected: rejectedCount,
      notSubmitted: notSubmittedCount,
      totalDocuments: docCount,
    },
    checklist: checklistItems,
  };
}

function maskIdNumber(idNumber?: string): string {
  if (!idNumber) return "";
  const clean = idNumber.trim();
  if (clean.length <= 4) return clean;
  const last4 = clean.slice(-4);
  const maskedPrefix = clean.slice(0, -4).replace(/[a-zA-Z0-9]/g, "X");
  return `${maskedPrefix}${last4}`;
}

export const tuitionVerificationController = {
  /**
   * GET /api/tuition/teacher/profile-verification
   * Returns authenticated teacher's verification status, checklist, and section details
   */
  async getTeacherProfileVerification(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user?.id || (req as any).user?._id;
      if (!userId) {
        res.status(401).json({ success: false, message: "Authentication required." });
        return;
      }

      const user = await User.findById(userId).select("name email phone teacherCode isTuitionTeacher tuitionApprovalStatus avatarUrl");
      if (!user) {
        res.status(404).json({ success: false, message: "User account not found." });
        return;
      }

      let profile = await TuitionProviderProfile.findOne({ userId: user._id });
      if (!profile) {
        // Initialize default baseline profile
        profile = new TuitionProviderProfile({
          userId: user._id,
          fullName: user.name || "Tuition Teacher",
          contactPhone: user.phone || "",
          photoUrl: user.avatarUrl || "",
          subjects: ["General Tuition"],
          classesTaught: ["All Classes"],
          experienceYears: 1,
          verificationSections: {
            personalDetails: {
              fullName: user.name || "",
              phone: user.phone || "",
              status: "pending_review",
              updatedAt: new Date(),
            },
          },
        });
        await profile.save();
      }

      const profileObj = profile.toObject();

      // Mask ID number on tutor-facing read
      if (profileObj.verificationSections?.identityKyc?.idNumber) {
        profileObj.verificationSections.identityKyc.idNumber = maskIdNumber(
          profileObj.verificationSections.identityKyc.idNumber
        );
      }

      const metrics = calculateVerificationMetrics(profileObj, user.teacherCode);

      res.status(200).json({
        success: true,
        data: {
          teacherCode: user.teacherCode || null,
          user: {
            id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            isTuitionTeacher: user.isTuitionTeacher,
            tuitionApprovalStatus: user.tuitionApprovalStatus,
          },
          profile: profileObj,
          metrics,
        },
      });
    } catch (err: any) {
      console.error("Error in getTeacherProfileVerification:", err);
      res.status(500).json({ success: false, message: err.message || "Failed to load verification profile." });
    }
  },

  /**
   * PUT /api/tuition/teacher/profile-verification/:section
   * Updates a specific profile section and queues it for review
   */
  async updateTeacherVerificationSection(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user?.id || (req as any).user?._id;
      const section = String(req.params.section);

      const validSections = [
        "personalDetails",
        "identityKyc",
        "education",
        "experience",
        "skills",
        "introVideo",
      ];

      if (!validSections.includes(section)) {
        res.status(400).json({
          success: false,
          message: `Invalid section '${section}'. Must be one of: ${validSections.join(", ")}`,
        });
        return;
      }

      const user = await User.findById(userId);
      if (!user) {
        res.status(404).json({ success: false, message: "User account not found." });
        return;
      }

      let profile = await TuitionProviderProfile.findOne({ userId: user._id });
      if (!profile) {
        profile = new TuitionProviderProfile({
          userId: user._id,
          fullName: user.name || "Tuition Teacher",
          subjects: ["General Tuition"],
          classesTaught: ["All Classes"],
          experienceYears: 1,
        });
      }

      if (!profile.verificationSections) {
        profile.verificationSections = {};
      }

      const payload = req.body || {};
      const currentSection = (profile.verificationSections as any)[section] || {};

      // Merge payload and mark as pending_review
      const updatedSection = {
        ...currentSection,
        ...payload,
        status: "pending_review",
        rejectionReason: undefined,
        updatedAt: new Date(),
      };

      (profile.verificationSections as any)[section] = updatedSection;

      // Sync top-level fields for backwards-compatibility with existing marketplace & directory queries
      if (section === "personalDetails") {
        if (payload.fullName) profile.fullName = payload.fullName.trim();
        if (payload.phone) profile.contactPhone = payload.phone.trim();
        if (payload.bio) profile.bio = payload.bio.trim();
        if (payload.avatarUrl) profile.photoUrl = payload.avatarUrl.trim();
        if (payload.city || payload.state) {
          profile.location = {
            ...profile.location,
            city: payload.city || profile.location?.city,
            state: payload.state || profile.location?.state,
          };
        }
      } else if (section === "experience") {
        if (typeof payload.totalYears === "number") profile.experienceYears = payload.totalYears;
        if (Array.isArray(payload.subjects) && payload.subjects.length > 0) {
          profile.subjects = payload.subjects;
        }
        if (Array.isArray(payload.gradesTaught) && payload.gradesTaught.length > 0) {
          profile.classesTaught = payload.gradesTaught;
        }
      } else if (section === "education") {
        if (Array.isArray(payload.entries)) {
          profile.education = payload.entries.map((e: any) => ({
            degree: e.degree,
            institution: e.institution,
            yearOfPassing: e.graduationYear,
            isVerified: false,
          }));
        }
      } else if (section === "skills") {
        if (Array.isArray(payload.tags)) {
          profile.qualifications = payload.tags;
        }
      } else if (section === "introVideo") {
        if (payload.videoUrl) {
          profile.demoLink = payload.videoUrl;
        }
      }

      await profile.save();

      const profileObj = profile.toObject();
      const metrics = calculateVerificationMetrics(profileObj, user.teacherCode);

      res.status(200).json({
        success: true,
        message: `Section '${section}' submitted successfully for review.`,
        data: {
          section: updatedSection,
          metrics,
        },
      });
    } catch (err: any) {
      console.error("Error in updateTeacherVerificationSection:", err);
      res.status(500).json({ success: false, message: err.message || "Failed to update verification section." });
    }
  },

  /**
   * POST /api/tuition/teacher/profile-verification/upload
   * Handles certificate, ID card, experience letter, or video file uploads
   */
  async uploadVerificationFile(req: Request, res: Response): Promise<void> {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ success: false, message: "No file uploaded." });
        return;
      }

      const publicUrl = `/uploads/tuition_media/${file.filename}`;

      res.status(200).json({
        success: true,
        message: "File uploaded successfully.",
        data: {
          url: publicUrl,
          filename: file.filename,
          originalName: file.originalname,
          mimetype: file.mimetype,
          size: file.size,
        },
      });
    } catch (err: any) {
      console.error("Error in uploadVerificationFile:", err);
      res.status(500).json({ success: false, message: err.message || "File upload failed." });
    }
  },

  /**
   * GET /api/admin/tuition/teachers/:teacherId/profile-verification
   * Returns tutor's complete submitted profile & documents for admin inspection
   */
  async getAdminTeacherProfileVerification(req: Request, res: Response): Promise<void> {
    try {
      const teacherId = String(req.params.teacherId);

      let user: any = null;
      if (mongoose.Types.ObjectId.isValid(teacherId)) {
        user = await User.findById(teacherId);
      }
      if (!user) {
        user = await User.findOne({ teacherCode: teacherId });
      }

      if (!user) {
        res.status(404).json({ success: false, message: "Teacher account not found." });
        return;
      }

      let profile = await TuitionProviderProfile.findOne({ userId: user._id });
      if (!profile) {
        profile = new TuitionProviderProfile({
          userId: user._id,
          fullName: user.name || "Tuition Teacher",
          subjects: ["General Tuition"],
          classesTaught: ["All Classes"],
          experienceYears: 1,
        });
        await profile.save();
      }

      const profileObj = profile.toObject();
      const metrics = calculateVerificationMetrics(profileObj, user.teacherCode);

      res.status(200).json({
        success: true,
        data: {
          teacher: {
            id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            teacherCode: user.teacherCode || null,
            tuitionApprovalStatus: user.tuitionApprovalStatus,
            createdAt: user.createdAt,
          },
          profile: profileObj,
          metrics,
        },
      });
    } catch (err: any) {
      console.error("Error in getAdminTeacherProfileVerification:", err);
      res.status(500).json({ success: false, message: err.message || "Failed to load admin verification data." });
    }
  },

  /**
   * PATCH /api/admin/tuition/teachers/:teacherId/profile-verification/:section/review
   * Admin verifies or rejects a specific section with optional reason
   */
  async reviewTeacherVerificationSection(req: Request, res: Response): Promise<void> {
    try {
      const teacherId = String(req.params.teacherId);
      const section = String(req.params.section);
      const { status, rejectionReason } = req.body;

      if (!["verified", "rejected", "pending_review"].includes(status)) {
        res.status(400).json({
          success: false,
          message: "Status must be 'verified', 'rejected', or 'pending_review'.",
        });
        return;
      }

      if (status === "rejected" && (!rejectionReason || !rejectionReason.trim())) {
        res.status(400).json({
          success: false,
          message: "A rejection reason is required when rejecting a section.",
        });
        return;
      }

      let user: any = null;
      if (mongoose.Types.ObjectId.isValid(teacherId)) {
        user = await User.findById(teacherId);
      }
      if (!user) {
        user = await User.findOne({ teacherCode: teacherId });
      }

      if (!user) {
        res.status(404).json({ success: false, message: "Teacher account not found." });
        return;
      }

      let profile = await TuitionProviderProfile.findOne({ userId: user._id });
      if (!profile) {
        res.status(404).json({ success: false, message: "Tuition profile not found for this teacher." });
        return;
      }

      if (!profile.verificationSections) {
        profile.verificationSections = {};
      }

      const currentSection = (profile.verificationSections as any)[section] || {};
      const updatedSection = {
        ...currentSection,
        status: status as SectionVerificationStatus,
        rejectionReason: status === "rejected" ? rejectionReason.trim() : undefined,
        verifiedAt: status === "verified" ? new Date() : undefined,
        updatedAt: new Date(),
      };

      (profile.verificationSections as any)[section] = updatedSection;

      // Add audit entry
      profile.verificationAuditTrail.push({
        status: status === "verified" ? "verified" : status === "rejected" ? "rejected" : "pending",
        decisionBy: (req as any).user?.name || (req as any).user?.email || "Admin",
        notes: `Section '${section}' marked as ${status}${rejectionReason ? `: ${rejectionReason}` : ""}`,
        decidedAt: new Date(),
      });

      // Recalculate metrics
      const metrics = calculateVerificationMetrics(profile.toObject(), user.teacherCode);

      // If all 6 sections are verified, auto-upgrade overall verification status
      if (metrics.sectionCounts.verified >= 5 && metrics.sectionCounts.rejected === 0) {
        profile.verificationStatus = "verified";
        profile.verifiedAt = new Date();
        profile.isQualificationsVerified = true;
        profile.isExperienceVerified = true;
      }

      await profile.save();

      res.status(200).json({
        success: true,
        message: `Section '${section}' marked as ${status}.`,
        data: {
          section: updatedSection,
          metrics,
        },
      });
    } catch (err: any) {
      console.error("Error in reviewTeacherVerificationSection:", err);
      res.status(500).json({ success: false, message: err.message || "Failed to review verification section." });
    }
  },
};
