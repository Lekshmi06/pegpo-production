import { Router } from "express";
import {
  createTeacherController,
  getTeacherController,
  getTeacherByEmailController,
  updateTeacherController,
  getTeacherMeController,
  updateTeacherPasswordController,
} from "../controllers/teacher_controller";
import { handleTeacherAIChatController } from "../controllers/teacher_ai_controller";
import { authenticateTeacher } from "../middlewares/auth_middleware";

const router = Router();

// AI Teaching Copilot chat endpoint
router.post("/ai-assistant/chat", authenticateTeacher, handleTeacherAIChatController);

router.post("/", authenticateTeacher, createTeacherController);
router.get("/me", authenticateTeacher, getTeacherMeController);
router.get("/by-email/:email", authenticateTeacher, getTeacherByEmailController);
router.get("/:id", authenticateTeacher, getTeacherController);
router.put("/:id", authenticateTeacher, updateTeacherController);
router.put("/:id/password", authenticateTeacher, updateTeacherPasswordController);

export default router;
