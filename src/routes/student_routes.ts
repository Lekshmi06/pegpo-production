import { Router } from "express";
import {
  createStudentController,
  getStudentController,
  getStudentByEmailController,
  updateStudentController,
  searchStudentController,
  getStudentAnalyticsController,
  recordStudySessionController,
} from "../controllers/student_controller";
import { authenticateStudent } from "../middlewares/auth_middleware";

const router = Router();

// Student Analytics Dashboard & Study Session Endpoints (Authenticated)
router.get("/dashboard/analytics", authenticateStudent, getStudentAnalyticsController);
router.post("/dashboard/study-session", authenticateStudent, recordStudySessionController);

// Profile and Lookup Endpoints (Authenticated)
router.post("/", authenticateStudent, createStudentController);
router.get("/search", authenticateStudent, searchStudentController);
router.get("/by-email/:email", authenticateStudent, getStudentByEmailController);
router.get("/:id", authenticateStudent, getStudentController);
router.put("/:id", authenticateStudent, updateStudentController);

export default router;
