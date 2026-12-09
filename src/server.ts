import "dotenv/config";
import express from "express";
import cors from "cors";
import connectDB from "./config/db";
import studentRoutes from "./routes/student_routes";
import teacherRoutes from "./routes/teacher_routes";
import teachingContextRoutes from "./routes/teaching_context_routes";
import lessonPlanRoutes from "./routes/lesson_plan_routes";
import lessonPlanTemplateRoutes from "./routes/lesson_plan_template_routes";
import curriculumRoutes from "./routes/curriculum_routes";
import sourceRoutes from "./routes/source_routes";
import authRoutes from "./routes/auth_routes";
import testRoutes from "./routes/test_routes";
import aiRoutes from "./routes/ai_routes";
import workspaceRoutes from "./routes/workspace_routes";
import competitiveRoutes from "./routes/competitive_exam_routes";


import path from "path";
import assessmentRoutes from "./routes/assessment_routes";
import researcherRoutes from "./routes/researcher_routes";
import researchPaperRoutes from "./routes/research_paper_routes";


import classSectionRoutes from "./routes/class_section_routes";
import teacherTaskRoutes from "./routes/teacher_task_routes";
import teacherMaterialRoutes from "./routes/teacher_material_routes";
import studentRecognitionRoutes from "./routes/student_recognition_routes";
import courseRoutes from "./routes/course_routes";
import learnerCourseRoutes from "./routes/learner_course_routes";
import paymentRoutes from "./routes/payment_routes";
import reviewRoutes from "./routes/review_routes";
import institutionRoutes from "./routes/institution_routes";
import ssoRoutes from "./routes/sso_routes";
import assignmentRoutes from "./routes/assignment_routes";
import tuitionRoutes from "./routes/tuition_routes";
import liveClassRoutes from "./routes/live_class_routes";
import adminUserRoutes from "./routes/admin_user_routes";
import adminPlatformRoutes from "./routes/admin_platform_routes";
import adminTaskRoutes from "./routes/admin_task_routes";
import adminCrmRoutes from "./routes/admin_crm_routes";
import adminEdupyeRoutes from "./routes/admin_edupye_routes";
import contentRoutes from "./routes/content_routes";
import landingCmsRoutes from "./routes/landing_cms_routes";
import { siteCmsPublicRouter, siteCmsAdminRouter } from "./routes/site_cms_routes";
import http from "http";
import { setupClassroomSignallingServer } from "./websocket/classroom_signalling";

const app = express();
const PORT = process.env.PORT || 5000;

// Enable reverse proxy trust for Render, Vercel, and Cloudflare HTTPS/WSS reverse proxies
app.set("trust proxy", 1);

const corsOptions = {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    if (!origin) return callback(null, true);

    const defaultOrigins = [
      process.env.FRONTEND_URL,
      process.env.ADMIN_FRONTEND_URL,
      "http://localhost:5173",
      "http://localhost:5174",
      "http://localhost:3000",
      "http://localhost:3001",
      "http://localhost:8080",
    ].filter(Boolean) as string[];

    const envOrigins = process.env.ALLOWED_CORS_ORIGINS
      ? process.env.ALLOWED_CORS_ORIGINS.split(/[,\s]+/).filter(Boolean)
      : [];

    const allowed = [...defaultOrigins, ...envOrigins];

    if (allowed.includes(origin) || allowed.includes("*")) {
      return callback(null, true);
    }

    try {
      const url = new URL(origin);
      if (
        url.hostname.endsWith(".vercel.app") ||
        url.hostname === "vercel.app" ||
        url.hostname === "localhost" ||
        url.hostname === "127.0.0.1"
      ) {
        return callback(null, true);
      }
    } catch {}

    const isWildcardMatch = allowed.some((item) => {
      if (item.startsWith("*.")) {
        const suffix = item.slice(1);
        try {
          const url = new URL(origin);
          return url.hostname.endsWith(suffix) || url.hostname === item.slice(2);
        } catch {
          return false;
        }
      }
      return false;
    });

    if (isWildcardMatch) {
      return callback(null, true);
    }

    callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "Accept",
    "Origin",
    "x-researcher-id",
    "X-Researcher-Id",
    "x-researcher-profile-id",
    "X-Researcher-Profile-Id",
    "x-user-id",
    "X-User-Id",
    "x-user-email",
    "X-User-Email",
    "x-student-profile-id",
    "X-Student-Profile-Id",
    "x-teacher-profile-id",
    "X-Teacher-Profile-Id",
    "x-institution-id",
    "X-Institution-Id",
    "x-sso-token",
    "X-SSO-Token",
    "x-timezone-offset",
    "X-Timezone-Offset",
  ],
};

app.use(cors(corsOptions));

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Content-Security-Policy: restrict iframe embedding strictly to verified School and College ERP origins
app.use((req, res, next) => {
  const customOrigins = process.env.ALLOWED_IFRAME_ORIGINS
    ? process.env.ALLOWED_IFRAME_ORIGINS.split(/[,\s]+/).filter(Boolean).join(" ")
    : "http://localhost:3001 http://localhost:3002 http://localhost:5173 http://localhost:3000";
  res.setHeader(
    "Content-Security-Policy",
    `frame-ancestors 'self' ${customOrigins}`
  );
  next();
});

app.use("/uploads", express.static(path.resolve("uploads")));
app.use("/api/auth", authRoutes);
app.use("/api/cms/public", siteCmsPublicRouter);
app.use("/api/admin/cms", siteCmsAdminRouter);
app.use("/api/public", landingCmsRoutes);
app.use("/api/admin", landingCmsRoutes);
app.use("/api/admin", adminEdupyeRoutes);
app.use("/api/content", landingCmsRoutes);
app.use("/api/content", contentRoutes);
app.use("/api/cms", landingCmsRoutes);
app.use("/api/cms", contentRoutes);
app.use("/api/sso", ssoRoutes);
app.use("/api/institutions", institutionRoutes);
app.use("/api/courses", courseRoutes);
app.use("/api/tuition", tuitionRoutes);
app.use("/api/users", adminUserRoutes);
app.use("/api/platform", adminPlatformRoutes);
app.use("/api/tasks", adminTaskRoutes);
app.use("/api/taskmite", adminTaskRoutes);
app.use("/api/acmaso", adminCrmRoutes);
app.use("/api/learner", learnerCourseRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api", reviewRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/teachers", teacherRoutes);
app.use("/api/teacher", teacherRoutes);
app.use("/api/researchers", researcherRoutes);
app.use("/api/researcher", researcherRoutes);
app.use("/api/research", researchPaperRoutes);
app.use("/api/teaching-contexts", teachingContextRoutes);
app.use("/api/class-sections", classSectionRoutes);
app.use("/api/student-recognition", studentRecognitionRoutes);
app.use("/api/student-recognitions", studentRecognitionRoutes);
app.use("/api/teacher-tasks", teacherTaskRoutes);
app.use("/api/curriculums", curriculumRoutes);
app.use("/api/lesson-plans", lessonPlanRoutes);
app.use("/api/lesson-plan-templates", lessonPlanTemplateRoutes);
app.use("/api/tests", testRoutes);
app.use("/api/assessments", assessmentRoutes);
app.use("/api/teacher/materials", teacherMaterialRoutes);
app.use("/api/materials", teacherMaterialRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/live-classes", liveClassRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/workspace", workspaceRoutes);
app.use("/api/competitive", competitiveRoutes);
app.use("/api", sourceRoutes);

import mongoose from "mongoose";

app.get("/api/health", (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;
  res.json({
    success: true,
    server: "running",
    database: isDbConnected ? "connected" : "disconnected",
  });
});

app.get("/", (req, res) => {
  res.json({
    message: "EduPay backend is running!",
  });
});

import { validateSSOConfigurationOnStartup } from "./services/sso_service";
import { seedAdminAccounts } from "./config/seed_admin_accounts";

const httpServer = http.createServer(app);
setupClassroomSignallingServer(httpServer);

const startServer = async (): Promise<void> => {
  validateSSOConfigurationOnStartup();
  await connectDB();
  try {
    await seedAdminAccounts();
  } catch (seedErr) {
    console.warn("Notice: Admin account seeding on startup warning:", seedErr);
  }

  httpServer.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
};

export { app, httpServer, startServer };
export default app;

const isDirectRun =
  Boolean(process.argv.some((arg) => /server\.(ts|js)$/i.test(arg) || arg.includes("server")));

if (isDirectRun && process.env.NODE_ENV !== "test") {
  startServer();
}