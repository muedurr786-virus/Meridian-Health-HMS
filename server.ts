import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { and, desc, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  attendanceRecords,
  gradeRecords,
  medicalRecords,
  prescriptions,
  users,
} from './src/db/schema.ts';
import {
  generateHospitalId,
  requireAuth,
  requireDbUser,
  requireRole,
  resolveOrLinkDbUser,
  type AuthRequest,
  type UserRole,
} from './src/middleware/auth.ts';
import { computeLetterGrade } from './src/lib/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Disable client caching on API routes so role changes reflect immediately
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

const roleSchema = z.enum(['admin', 'staff', 'nurse', 'doctor', 'teacher', 'patient']);
const attendanceStatusSchema = z.enum(['present', 'absent', 'late', 'excused']);
const prescriptionStatusSchema = z.enum(['active', 'completed', 'discontinued']);

const createAdminUserSchema = z.object({
  email: z.string().trim().email().max(180),
  fullName: z.string().trim().min(2).max(120),
  role: roleSchema,
  department: z.string().trim().max(120).optional().default(''),
  specialization: z.string().trim().max(120).optional().default(''),
  licenseNumber: z.string().trim().max(80).optional().default(''),
  phone: z.string().trim().max(40).optional().default(''),
  shift: z.string().trim().max(80).optional().default(''),
  bio: z.string().trim().max(600).optional().default(''),
  hospitalId: z.string().trim().max(40).optional(),
});

const updateAdminUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  role: roleSchema.optional(),
  department: z.string().trim().max(120).optional(),
  specialization: z.string().trim().max(120).optional(),
  licenseNumber: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(40).optional(),
  shift: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(600).optional(),
  dateOfBirth: z.string().trim().max(20).optional(),
  gender: z.string().trim().max(30).optional(),
  bloodGroup: z.string().trim().max(10).optional(),
  address: z.string().trim().max(250).optional(),
  emergencyContact: z.string().trim().max(160).optional(),
  allergies: z.string().trim().max(250).optional(),
  isActive: z.boolean().optional(),
});

const selfProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  department: z.string().trim().max(120).optional(),
  specialization: z.string().trim().max(120).optional(),
  licenseNumber: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(40).optional(),
  shift: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(600).optional(),
  dateOfBirth: z.string().trim().max(20).optional(),
  gender: z.string().trim().max(30).optional(),
  bloodGroup: z.string().trim().max(10).optional(),
  address: z.string().trim().max(250).optional(),
  emergencyContact: z.string().trim().max(160).optional(),
  allergies: z.string().trim().max(250).optional(),
});

const registerPatientSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional().default(''),
  dateOfBirth: z.string().trim().max(20).optional().default(''),
  gender: z.string().trim().max(30).optional().default(''),
  bloodGroup: z.string().trim().max(10).optional().default(''),
  address: z.string().trim().max(250).optional().default(''),
  emergencyContact: z.string().trim().max(160).optional().default(''),
  allergies: z.string().trim().max(250).optional().default(''),
});

const medicalRecordCreateSchema = z.object({
  patientId: z.number().int().positive().optional(),
  recordType: z.string().trim().min(2).max(60),
  title: z.string().trim().min(2).max(160),
  diagnosis: z.string().trim().max(240).optional().default(''),
  findings: z.string().trim().min(2).max(2000),
  recordDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  doctorName: z.string().trim().max(120).optional().default(''),
  fileReference: z.string().trim().max(60).optional().default(''),
  status: z.enum(['Pending Review', 'Finalized', 'Follow-up Required']).optional().default('Finalized'),
});

const medicalRecordUpdateSchema = z.object({
  recordType: z.string().trim().min(2).max(60).optional(),
  title: z.string().trim().min(2).max(160).optional(),
  diagnosis: z.string().trim().max(240).optional(),
  findings: z.string().trim().min(2).max(2000).optional(),
  recordDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').optional(),
  doctorName: z.string().trim().max(120).optional(),
  fileReference: z.string().trim().max(60).optional(),
  status: z.enum(['Pending Review', 'Finalized', 'Follow-up Required']).optional(),
});

const prescriptionCreateSchema = z.object({
  patientId: z.number().int().positive(),
  medicalRecordId: z.number().int().positive().nullable().optional(),
  medication: z.string().trim().min(2).max(160),
  dosage: z.string().trim().min(1).max(80),
  frequency: z.string().trim().min(1).max(80),
  duration: z.string().trim().min(1).max(80),
  instructions: z.string().trim().max(800).optional().default(''),
  status: prescriptionStatusSchema.optional().default('active'),
  prescribedDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
});

const prescriptionUpdateSchema = z.object({
  medication: z.string().trim().min(2).max(160).optional(),
  dosage: z.string().trim().min(1).max(80).optional(),
  frequency: z.string().trim().min(1).max(80).optional(),
  duration: z.string().trim().min(1).max(80).optional(),
  instructions: z.string().trim().max(800).optional(),
  status: prescriptionStatusSchema.optional(),
  prescribedDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').optional(),
});

const attendanceCreateSchema = z.object({
  studentName: z.string().trim().min(2).max(120),
  studentCode: z.string().trim().min(2).max(40),
  courseName: z.string().trim().min(2).max(120),
  sessionDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  status: attendanceStatusSchema,
  notes: z.string().trim().max(300).optional().default(''),
});

const attendanceUpdateSchema = z.object({
  studentName: z.string().trim().min(2).max(120).optional(),
  studentCode: z.string().trim().min(2).max(40).optional(),
  courseName: z.string().trim().min(2).max(120).optional(),
  sessionDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').optional(),
  status: attendanceStatusSchema.optional(),
  notes: z.string().trim().max(300).optional(),
});

const gradeCreateSchema = z.object({
  studentName: z.string().trim().min(2).max(120),
  studentCode: z.string().trim().min(2).max(40),
  courseName: z.string().trim().min(2).max(120),
  assessmentTitle: z.string().trim().min(2).max(140),
  term: z.string().trim().min(2).max(40),
  score: z.number().min(0).max(1000),
  maxScore: z.number().min(1).max(1000).optional().default(100),
  remarks: z.string().trim().max(400).optional().default(''),
});

const gradeBulkSchema = z.object({
  entries: z.array(gradeCreateSchema).min(1).max(100),
});

const gradeUpdateSchema = z.object({
  studentName: z.string().trim().min(2).max(120).optional(),
  studentCode: z.string().trim().min(2).max(40).optional(),
  courseName: z.string().trim().min(2).max(120).optional(),
  assessmentTitle: z.string().trim().min(2).max(140).optional(),
  term: z.string().trim().min(2).max(40).optional(),
  score: z.number().min(0).max(1000).optional(),
  maxScore: z.number().min(1).max(1000).optional(),
  remarks: z.string().trim().max(400).optional(),
});

function parsePositiveId(value: string): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Health & Auth Session Routes
// ---------------------------------------------------------------------------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveOrLinkDbUser(req.firebaseUser!);
    if (!dbUser) {
      res.json({
        registered: false,
        email: req.firebaseUser?.email ?? '',
        suggestedName: req.firebaseUser?.name ?? '',
      });
      return;
    }
    res.json({
      registered: true,
      user: dbUser,
    });
  } catch (error) {
    console.error('Error in /api/auth/me:', error);
    res.status(500).json({ error: 'Unable to load your profile.' });
  }
});

// Patient-only self-registration. Role is strictly hardcoded to 'patient'.
app.post('/api/auth/register-patient', requireAuth, async (req: AuthRequest, res) => {
  const parsed = registerPatientSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please check the registration details and try again.' });
    return;
  }

  const uid = req.firebaseUser!.uid;
  const email = (req.firebaseUser!.email ?? '').trim().toLowerCase();
  if (!email) {
    res.status(400).json({ error: 'Verified email address is required for registration.' });
    return;
  }

  try {
    const existing = await resolveOrLinkDbUser(req.firebaseUser!);
    if (existing) {
      res.json({ user: existing });
      return;
    }

    const hospitalId = await generateHospitalId('patient');
    const [created] = await db
      .insert(users)
      .values({
        uid,
        hospitalId,
        email,
        fullName: parsed.data.fullName,
        role: 'patient',
        department: 'Outpatient Care',
        phone: parsed.data.phone,
        dateOfBirth: parsed.data.dateOfBirth,
        gender: parsed.data.gender,
        bloodGroup: parsed.data.bloodGroup,
        address: parsed.data.address,
        emergencyContact: parsed.data.emergencyContact,
        allergies: parsed.data.allergies,
        isActive: true,
      })
      .returning();

    res.status(201).json({ user: created });
  } catch (error) {
    console.error('Patient self-registration failed:', error);
    res.status(500).json({ error: 'Unable to create patient profile. Please try again.' });
  }
});

// ---------------------------------------------------------------------------
// Self Profile Management (All Authenticated Roles)
// ---------------------------------------------------------------------------

app.patch('/api/profile/me', requireAuth, requireDbUser, async (req: AuthRequest, res) => {
  const parsed = selfProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile update values.' });
    return;
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  for (const [key, val] of Object.entries(parsed.data)) {
    if (val !== undefined) {
      updates[key] = val;
    }
  }

  try {
    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, req.dbUser!.id))
      .returning();
    res.json({ user: updated });
  } catch (error) {
    console.error('Self profile update failed:', error);
    res.status(500).json({ error: 'Unable to update your profile.' });
  }
});

app.delete('/api/profile/me', requireAuth, requireDbUser, async (req: AuthRequest, res) => {
  const caller = req.dbUser!;
  try {
    if (caller.role === 'admin') {
      const otherAdmins = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.role, 'admin'), ne(users.id, caller.id)));
      if (otherAdmins.length === 0) {
        res.status(400).json({
          error: 'Cannot delete the only administrator account. Create another admin ID first.',
        });
        return;
      }
    }

    await db.delete(users).where(eq(users.id, caller.id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Self profile delete failed:', error);
    res.status(500).json({ error: 'Unable to delete your profile.' });
  }
});

// ---------------------------------------------------------------------------
// Dashboard Overview (Role-Scoped Data)
// ---------------------------------------------------------------------------

app.get('/api/dashboard', requireAuth, requireDbUser, async (req: AuthRequest, res) => {
  const caller = req.dbUser!;
  try {
    const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));

    const stats = {
      totalUsers: allUsers.length,
      doctors: allUsers.filter((u) => u.role === 'doctor').length,
      nurses: allUsers.filter((u) => u.role === 'nurse').length,
      staff: allUsers.filter((u) => u.role === 'staff').length,
      teachers: allUsers.filter((u) => u.role === 'teacher').length,
      patients: allUsers.filter((u) => u.role === 'patient').length,
      medicalRecords: 0,
      activePrescriptions: 0,
      attendanceSessions: 0,
      attendanceRate: 0,
      gradeEntries: 0,
      averageScore: 0,
    };

    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    let recentRecords: Array<Record<string, unknown>> = [];
    let recentPrescriptions: Array<Record<string, unknown>> = [];
    let recentAttendance: Array<Record<string, unknown>> = [];
    let recentGrades: Array<Record<string, unknown>> = [];

    if (caller.role === 'patient') {
      const myRecords = await db
        .select()
        .from(medicalRecords)
        .where(eq(medicalRecords.patientId, caller.id))
        .orderBy(desc(medicalRecords.recordDate), desc(medicalRecords.id));

      const myRx = await db
        .select()
        .from(prescriptions)
        .where(eq(prescriptions.patientId, caller.id))
        .orderBy(desc(prescriptions.prescribedDate), desc(prescriptions.id));

      stats.medicalRecords = myRecords.length;
      stats.activePrescriptions = myRx.filter((r) => r.status === 'active').length;
      recentRecords = myRecords.slice(0, 5).map((r) => ({
        ...r,
        patientName: caller.fullName,
        patientHospitalId: caller.hospitalId,
      }));
      recentPrescriptions = myRx.slice(0, 5).map((r) => ({
        ...r,
        patientName: caller.fullName,
        patientHospitalId: caller.hospitalId,
        doctorName: userMap.get(r.doctorId)?.fullName ?? 'Attending Physician',
      }));
    } else if (caller.role === 'admin' || caller.role === 'doctor') {
      const allRecords = await db
        .select()
        .from(medicalRecords)
        .orderBy(desc(medicalRecords.recordDate), desc(medicalRecords.id));
      const allRx = await db
        .select()
        .from(prescriptions)
        .orderBy(desc(prescriptions.prescribedDate), desc(prescriptions.id));

      stats.medicalRecords = allRecords.length;
      stats.activePrescriptions = allRx.filter((r) => r.status === 'active').length;
      recentRecords = allRecords.slice(0, 6).map((r) => ({
        ...r,
        patientName: userMap.get(r.patientId)?.fullName ?? 'Unknown Patient',
        patientHospitalId: userMap.get(r.patientId)?.hospitalId ?? '',
      }));
      recentPrescriptions = allRx.slice(0, 6).map((r) => ({
        ...r,
        patientName: userMap.get(r.patientId)?.fullName ?? 'Unknown Patient',
        patientHospitalId: userMap.get(r.patientId)?.hospitalId ?? '',
        doctorName: userMap.get(r.doctorId)?.fullName ?? 'Physician',
      }));
    }

    if (caller.role === 'admin' || caller.role === 'teacher') {
      const allAtt = await db
        .select()
        .from(attendanceRecords)
        .orderBy(desc(attendanceRecords.sessionDate), desc(attendanceRecords.id));
      const allGr = await db
        .select()
        .from(gradeRecords)
        .orderBy(desc(gradeRecords.createdAt), desc(gradeRecords.id));

      stats.attendanceSessions = allAtt.length;
      const presentCount = allAtt.filter((a) => a.status === 'present' || a.status === 'late').length;
      stats.attendanceRate =
        allAtt.length > 0 ? Math.round((presentCount / allAtt.length) * 100) : 0;
      stats.gradeEntries = allGr.length;
      const totalPct = allGr.reduce(
        (sum, g) => sum + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0),
        0,
      );
      stats.averageScore = allGr.length > 0 ? Math.round(totalPct / allGr.length) : 0;

      recentAttendance = allAtt.slice(0, 6).map((a) => ({
        ...a,
        teacherName: userMap.get(a.teacherId)?.fullName ?? 'Faculty',
      }));
      recentGrades = allGr.slice(0, 6).map((g) => ({
        ...g,
        teacherName: userMap.get(g.teacherId)?.fullName ?? 'Faculty',
      }));
    }

    const directoryPreview =
      caller.role === 'patient'
        ? allUsers
            .filter((u) => u.role === 'doctor')
            .slice(0, 5)
            .map((u) => ({
              id: u.id,
              hospitalId: u.hospitalId,
              fullName: u.fullName,
              role: u.role as UserRole,
              department: u.department,
              shift: u.shift,
            }))
        : allUsers.slice(0, 8).map((u) => ({
            id: u.id,
            hospitalId: u.hospitalId,
            fullName: u.fullName,
            role: u.role as UserRole,
            department: u.department,
            shift: u.shift,
          }));

    res.json({
      stats,
      recentRecords,
      recentPrescriptions,
      recentAttendance,
      recentGrades,
      directoryPreview,
    });
  } catch (error) {
    console.error('Dashboard load failed:', error);
    res.status(500).json({ error: 'Unable to load dashboard summary.' });
  }
});

// ---------------------------------------------------------------------------
// Admin-Only ID Creation & User Management
// ---------------------------------------------------------------------------

app.get('/api/admin/users', requireAuth, requireDbUser, requireRole('admin'), async (_req, res) => {
  try {
    const list = await db.select().from(users).orderBy(desc(users.createdAt));
    res.json({ users: list });
  } catch (error) {
    console.error('Admin user list failed:', error);
    res.status(500).json({ error: 'Unable to load user directory.' });
  }
});

app.post('/api/admin/users', requireAuth, requireDbUser, requireRole('admin'), async (req: AuthRequest, res) => {
  const parsed = createAdminUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide valid user details including email, name, and role.' });
    return;
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  try {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing[0]) {
      res.status(409).json({ error: 'A hospital ID already exists for this email address.' });
      return;
    }

    const hospitalId =
      parsed.data.hospitalId && parsed.data.hospitalId.length >= 4
        ? parsed.data.hospitalId.toUpperCase()
        : await generateHospitalId(parsed.data.role);

    const [created] = await db
      .insert(users)
      .values({
        hospitalId,
        email: normalizedEmail,
        fullName: parsed.data.fullName,
        role: parsed.data.role,
        department: parsed.data.department,
        specialization: parsed.data.specialization,
        licenseNumber: parsed.data.licenseNumber,
        phone: parsed.data.phone,
        shift: parsed.data.shift,
        bio: parsed.data.bio,
        createdById: req.dbUser!.id,
        isActive: true,
      })
      .returning();

    res.status(201).json({ user: created });
  } catch (error) {
    console.error('Admin create user failed:', error);
    res.status(500).json({ error: 'Unable to create hospital ID. Please verify the ID is unique.' });
  }
});

app.patch('/api/admin/users/:id', requireAuth, requireDbUser, requireRole('admin'), async (req: AuthRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid user identifier.' });
    return;
  }
  const parsed = updateAdminUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile fields provided.' });
    return;
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  for (const [key, val] of Object.entries(parsed.data)) {
    if (val !== undefined) {
      updates[key] = val;
    }
  }

  try {
    const [updated] = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    res.json({ user: updated });
  } catch (error) {
    console.error('Admin update user failed:', error);
    res.status(500).json({ error: 'Unable to update user profile.' });
  }
});

app.delete('/api/admin/users/:id', requireAuth, requireDbUser, requireRole('admin'), async (req: AuthRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid user identifier.' });
    return;
  }
  if (id === req.dbUser!.id) {
    res.status(400).json({ error: 'Use Profile Settings to manage or remove your own account.' });
    return;
  }
  try {
    const [deleted] = await db.delete(users).where(eq(users.id, id)).returning({ id: users.id });
    if (!deleted) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    console.error('Admin delete user failed:', error);
    res.status(500).json({ error: 'Unable to delete user profile.' });
  }
});

// ---------------------------------------------------------------------------
// Patient Roster (Doctor & Admin; Nurse read-only summary)
// ---------------------------------------------------------------------------

app.get(
  '/api/patients',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'doctor', 'nurse'),
  async (_req, res) => {
    try {
      const patientList = await db
        .select({
          id: users.id,
          hospitalId: users.hospitalId,
          email: users.email,
          fullName: users.fullName,
          phone: users.phone,
          dateOfBirth: users.dateOfBirth,
          gender: users.gender,
          bloodGroup: users.bloodGroup,
          address: users.address,
          emergencyContact: users.emergencyContact,
          allergies: users.allergies,
          isActive: users.isActive,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.role, 'patient'))
        .orderBy(desc(users.createdAt));

      res.json({ patients: patientList });
    } catch (error) {
      console.error('Patient roster load failed:', error);
      res.status(500).json({ error: 'Unable to load patients.' });
    }
  },
);

// ---------------------------------------------------------------------------
// Medical Records & Reports (Patient own CRUD; Doctor & Admin view/create/update)
// ---------------------------------------------------------------------------

app.get(
  '/api/medical-records',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'doctor', 'patient'),
  async (req: AuthRequest, res) => {
    const caller = req.dbUser!;
    const filterPatientId = req.query.patientId ? parsePositiveId(String(req.query.patientId)) : null;

    try {
      const allUsers = await db
        .select({ id: users.id, fullName: users.fullName, hospitalId: users.hospitalId })
        .from(users);
      const userMap = new Map(allUsers.map((u) => [u.id, u]));

      let rows;
      if (caller.role === 'patient') {
        rows = await db
          .select()
          .from(medicalRecords)
          .where(eq(medicalRecords.patientId, caller.id))
          .orderBy(desc(medicalRecords.recordDate), desc(medicalRecords.id));
      } else if (filterPatientId) {
        rows = await db
          .select()
          .from(medicalRecords)
          .where(eq(medicalRecords.patientId, filterPatientId))
          .orderBy(desc(medicalRecords.recordDate), desc(medicalRecords.id));
      } else {
        rows = await db
          .select()
          .from(medicalRecords)
          .orderBy(desc(medicalRecords.recordDate), desc(medicalRecords.id));
      }

      const enriched = rows.map((r) => ({
        ...r,
        patientName: userMap.get(r.patientId)?.fullName ?? 'Unknown Patient',
        patientHospitalId: userMap.get(r.patientId)?.hospitalId ?? '',
      }));

      res.json({ records: enriched });
    } catch (error) {
      console.error('Fetch medical records failed:', error);
      res.status(500).json({ error: 'Unable to load medical records.' });
    }
  },
);

app.post(
  '/api/medical-records',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'doctor', 'patient'),
  async (req: AuthRequest, res) => {
    const caller = req.dbUser!;
    const parsed = medicalRecordCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required medical record fields.' });
      return;
    }

    const targetPatientId =
      caller.role === 'patient' ? caller.id : parsed.data.patientId ?? null;

    if (!targetPatientId) {
      res.status(400).json({ error: 'Please select a patient for this report.' });
      return;
    }

    try {
      const [patient] = await db
        .select({ id: users.id, fullName: users.fullName, hospitalId: users.hospitalId })
        .from(users)
        .where(and(eq(users.id, targetPatientId), eq(users.role, 'patient')))
        .limit(1);

      if (!patient) {
        res.status(404).json({ error: 'Selected patient profile not found.' });
        return;
      }

      const fileReference =
        parsed.data.fileReference ||
        `REC-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 8999))}`;

      const [created] = await db
        .insert(medicalRecords)
        .values({
          patientId: targetPatientId,
          recordType: parsed.data.recordType,
          title: parsed.data.title,
          diagnosis: parsed.data.diagnosis,
          findings: parsed.data.findings,
          recordDate: parsed.data.recordDate || getTodayIso(),
          doctorId: caller.role === 'doctor' ? caller.id : null,
          doctorName:
            parsed.data.doctorName || (caller.role === 'doctor' ? caller.fullName : 'Self-Reported'),
          fileReference,
          status: parsed.data.status,
          createdById: caller.id,
        })
        .returning();

      res.status(201).json({
        record: {
          ...created,
          patientName: patient.fullName,
          patientHospitalId: patient.hospitalId,
        },
      });
    } catch (error) {
      console.error('Create medical record failed:', error);
      res.status(500).json({ error: 'Unable to save medical record.' });
    }
  },
);

app.patch(
  '/api/medical-records/:id',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'doctor', 'patient'),
  async (req: AuthRequest, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid record identifier.' });
      return;
    }
    const parsed = medicalRecordUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid medical record updates.' });
      return;
    }

    try {
      const [existing] = await db
        .select()
        .from(medicalRecords)
        .where(eq(medicalRecords.id, id))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Medical record not found.' });
        return;
      }

      if (req.dbUser!.role === 'patient' && existing.patientId !== req.dbUser!.id) {
        res.status(403).json({ error: 'You can only edit your own medical records.' });
        return;
      }

      const updates: Record<string, unknown> = { updatedAt: new Date() };
      for (const [key, val] of Object.entries(parsed.data)) {
        if (val !== undefined) {
          updates[key] = val;
        }
      }

      const [updated] = await db
        .update(medicalRecords)
        .set(updates)
        .where(eq(medicalRecords.id, id))
        .returning();

      res.json({ record: updated });
    } catch (error) {
      console.error('Update medical record failed:', error);
      res.status(500).json({ error: 'Unable to update medical record.' });
    }
  },
);

app.delete(
  '/api/medical-records/:id',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'doctor', 'patient'),
  async (req: AuthRequest, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid record identifier.' });
      return;
    }

    try {
      const [existing] = await db
        .select()
        .from(medicalRecords)
        .where(eq(medicalRecords.id, id))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Medical record not found.' });
        return;
      }

      if (req.dbUser!.role === 'patient' && existing.patientId !== req.dbUser!.id) {
        res.status(403).json({ error: 'You can only delete your own medical records.' });
        return;
      }

      await db.delete(medicalRecords).where(eq(medicalRecords.id, id));
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete medical record failed:', error);
      res.status(500).json({ error: 'Unable to delete medical record.' });
    }
  },
);

// ---------------------------------------------------------------------------
// Prescriptions (Patient view own only; Doctor & Admin create/update/delete)
// ---------------------------------------------------------------------------

app.get(
  '/api/prescriptions',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'doctor', 'patient'),
  async (req: AuthRequest, res) => {
    const caller = req.dbUser!;
    const filterPatientId = req.query.patientId ? parsePositiveId(String(req.query.patientId)) : null;

    try {
      const allUsers = await db
        .select({ id: users.id, fullName: users.fullName, hospitalId: users.hospitalId })
        .from(users);
      const userMap = new Map(allUsers.map((u) => [u.id, u]));

      let rows;
      if (caller.role === 'patient') {
        rows = await db
          .select()
          .from(prescriptions)
          .where(eq(prescriptions.patientId, caller.id))
          .orderBy(desc(prescriptions.prescribedDate), desc(prescriptions.id));
      } else if (filterPatientId) {
        rows = await db
          .select()
          .from(prescriptions)
          .where(eq(prescriptions.patientId, filterPatientId))
          .orderBy(desc(prescriptions.prescribedDate), desc(prescriptions.id));
      } else {
        rows = await db
          .select()
          .from(prescriptions)
          .orderBy(desc(prescriptions.prescribedDate), desc(prescriptions.id));
      }

      const enriched = rows.map((p) => ({
        ...p,
        patientName: userMap.get(p.patientId)?.fullName ?? 'Unknown Patient',
        patientHospitalId: userMap.get(p.patientId)?.hospitalId ?? '',
        doctorName: userMap.get(p.doctorId)?.fullName ?? 'Physician',
      }));

      res.json({ prescriptions: enriched });
    } catch (error) {
      console.error('Fetch prescriptions failed:', error);
      res.status(500).json({ error: 'Unable to load prescriptions.' });
    }
  },
);

app.post(
  '/api/prescriptions',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'doctor'),
  async (req: AuthRequest, res) => {
    const parsed = prescriptionCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide all required prescription fields.' });
      return;
    }

    try {
      const [patient] = await db
        .select({ id: users.id, fullName: users.fullName, hospitalId: users.hospitalId })
        .from(users)
        .where(and(eq(users.id, parsed.data.patientId), eq(users.role, 'patient')))
        .limit(1);

      if (!patient) {
        res.status(404).json({ error: 'Selected patient not found.' });
        return;
      }

      const [created] = await db
        .insert(prescriptions)
        .values({
          patientId: parsed.data.patientId,
          doctorId: req.dbUser!.id,
          medicalRecordId: parsed.data.medicalRecordId ?? null,
          medication: parsed.data.medication,
          dosage: parsed.data.dosage,
          frequency: parsed.data.frequency,
          duration: parsed.data.duration,
          instructions: parsed.data.instructions,
          status: parsed.data.status,
          prescribedDate: parsed.data.prescribedDate,
        })
        .returning();

      res.status(201).json({
        prescription: {
          ...created,
          patientName: patient.fullName,
          patientHospitalId: patient.hospitalId,
          doctorName: req.dbUser!.fullName,
        },
      });
    } catch (error) {
      console.error('Create prescription failed:', error);
      res.status(500).json({ error: 'Unable to create prescription.' });
    }
  },
);

app.patch(
  '/api/prescriptions/:id',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'doctor'),
  async (req: AuthRequest, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid prescription identifier.' });
      return;
    }
    const parsed = prescriptionUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid prescription update fields.' });
      return;
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    for (const [key, val] of Object.entries(parsed.data)) {
      if (val !== undefined) {
        updates[key] = val;
      }
    }

    try {
      const [updated] = await db
        .update(prescriptions)
        .set(updates)
        .where(eq(prescriptions.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Prescription not found.' });
        return;
      }
      res.json({ prescription: updated });
    } catch (error) {
      console.error('Update prescription failed:', error);
      res.status(500).json({ error: 'Unable to update prescription.' });
    }
  },
);

app.delete(
  '/api/prescriptions/:id',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'doctor'),
  async (req: AuthRequest, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid prescription identifier.' });
      return;
    }
    try {
      const [deleted] = await db
        .delete(prescriptions)
        .where(eq(prescriptions.id, id))
        .returning({ id: prescriptions.id });
      if (!deleted) {
        res.status(404).json({ error: 'Prescription not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete prescription failed:', error);
      res.status(500).json({ error: 'Unable to delete prescription.' });
    }
  },
);

// ---------------------------------------------------------------------------
// Attendance Management (Teacher & Admin)
// ---------------------------------------------------------------------------

app.get(
  '/api/attendance',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'teacher'),
  async (_req, res) => {
    try {
      const allUsers = await db.select({ id: users.id, fullName: users.fullName }).from(users);
      const userMap = new Map(allUsers.map((u) => [u.id, u.fullName]));

      const rows = await db
        .select()
        .from(attendanceRecords)
        .orderBy(desc(attendanceRecords.sessionDate), desc(attendanceRecords.id));

      res.json({
        attendance: rows.map((a) => ({
          ...a,
          teacherName: userMap.get(a.teacherId) ?? 'Faculty',
        })),
      });
    } catch (error) {
      console.error('Fetch attendance failed:', error);
      res.status(500).json({ error: 'Unable to load attendance records.' });
    }
  },
);

app.post(
  '/api/attendance',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    const parsed = attendanceCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required attendance fields.' });
      return;
    }

    try {
      const [created] = await db
        .insert(attendanceRecords)
        .values({
          teacherId: req.dbUser!.id,
          studentName: parsed.data.studentName,
          studentCode: parsed.data.studentCode.toUpperCase(),
          courseName: parsed.data.courseName,
          sessionDate: parsed.data.sessionDate,
          status: parsed.data.status,
          notes: parsed.data.notes,
        })
        .returning();

      res.status(201).json({
        record: { ...created, teacherName: req.dbUser!.fullName },
      });
    } catch (error) {
      console.error('Create attendance failed:', error);
      res.status(500).json({ error: 'Unable to record attendance.' });
    }
  },
);

app.patch(
  '/api/attendance/:id',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid attendance identifier.' });
      return;
    }
    const parsed = attendanceUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid attendance updates.' });
      return;
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    for (const [key, val] of Object.entries(parsed.data)) {
      if (val !== undefined) {
        updates[key] = key === 'studentCode' && typeof val === 'string' ? val.toUpperCase() : val;
      }
    }

    try {
      const [updated] = await db
        .update(attendanceRecords)
        .set(updates)
        .where(eq(attendanceRecords.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Attendance record not found.' });
        return;
      }
      res.json({ record: updated });
    } catch (error) {
      console.error('Update attendance failed:', error);
      res.status(500).json({ error: 'Unable to update attendance.' });
    }
  },
);

app.delete(
  '/api/attendance/:id',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid attendance identifier.' });
      return;
    }
    try {
      const [deleted] = await db
        .delete(attendanceRecords)
        .where(eq(attendanceRecords.id, id))
        .returning({ id: attendanceRecords.id });
      if (!deleted) {
        res.status(404).json({ error: 'Attendance record not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete attendance failed:', error);
      res.status(500).json({ error: 'Unable to delete attendance record.' });
    }
  },
);

// ---------------------------------------------------------------------------
// Grades Management (Teacher & Admin, Single + Bulk CSV Upload)
// ---------------------------------------------------------------------------

app.get(
  '/api/grades',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'teacher'),
  async (_req, res) => {
    try {
      const allUsers = await db.select({ id: users.id, fullName: users.fullName }).from(users);
      const userMap = new Map(allUsers.map((u) => [u.id, u.fullName]));

      const rows = await db
        .select()
        .from(gradeRecords)
        .orderBy(desc(gradeRecords.createdAt), desc(gradeRecords.id));

      res.json({
        grades: rows.map((g) => ({
          ...g,
          teacherName: userMap.get(g.teacherId) ?? 'Faculty',
        })),
      });
    } catch (error) {
      console.error('Fetch grades failed:', error);
      res.status(500).json({ error: 'Unable to load grade entries.' });
    }
  },
);

app.post(
  '/api/grades',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    const parsed = gradeCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required grade fields.' });
      return;
    }

    const score = Math.round(parsed.data.score);
    const maxScore = Math.round(parsed.data.maxScore);
    if (score > maxScore) {
      res.status(400).json({ error: 'Score cannot exceed the maximum score.' });
      return;
    }

    try {
      const [created] = await db
        .insert(gradeRecords)
        .values({
          teacherId: req.dbUser!.id,
          studentName: parsed.data.studentName,
          studentCode: parsed.data.studentCode.toUpperCase(),
          courseName: parsed.data.courseName,
          assessmentTitle: parsed.data.assessmentTitle,
          term: parsed.data.term,
          score,
          maxScore,
          letterGrade: computeLetterGrade(score, maxScore),
          remarks: parsed.data.remarks,
        })
        .returning();

      res.status(201).json({
        grade: { ...created, teacherName: req.dbUser!.fullName },
      });
    } catch (error) {
      console.error('Create grade failed:', error);
      res.status(500).json({ error: 'Unable to save grade.' });
    }
  },
);

app.post(
  '/api/grades/bulk',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    const parsed = gradeBulkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid CSV rows. Check names, codes, courses, and scores.' });
      return;
    }

    try {
      const valuesToInsert = parsed.data.entries.map((entry) => {
        const maxScore = Math.round(entry.maxScore ?? 100);
        const score = Math.min(Math.round(entry.score), maxScore);
        return {
          teacherId: req.dbUser!.id,
          studentName: entry.studentName,
          studentCode: entry.studentCode.toUpperCase(),
          courseName: entry.courseName,
          assessmentTitle: entry.assessmentTitle,
          term: entry.term,
          score,
          maxScore,
          letterGrade: computeLetterGrade(score, maxScore),
          remarks: entry.remarks ?? '',
        };
      });

      const created = await db.insert(gradeRecords).values(valuesToInsert).returning();
      res.status(201).json({
        count: created.length,
        grades: created.map((g) => ({ ...g, teacherName: req.dbUser!.fullName })),
      });
    } catch (error) {
      console.error('Bulk grade upload failed:', error);
      res.status(500).json({ error: 'Unable to upload grade batch.' });
    }
  },
);

app.patch(
  '/api/grades/:id',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid grade identifier.' });
      return;
    }
    const parsed = gradeUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid grade update fields.' });
      return;
    }

    try {
      const [existing] = await db
        .select()
        .from(gradeRecords)
        .where(eq(gradeRecords.id, id))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Grade entry not found.' });
        return;
      }

      const nextScore = parsed.data.score !== undefined ? Math.round(parsed.data.score) : existing.score;
      const nextMax = parsed.data.maxScore !== undefined ? Math.round(parsed.data.maxScore) : existing.maxScore;
      if (nextScore > nextMax) {
        res.status(400).json({ error: 'Score cannot exceed the maximum score.' });
        return;
      }

      const updates: Record<string, unknown> = {
        updatedAt: new Date(),
        score: nextScore,
        maxScore: nextMax,
        letterGrade: computeLetterGrade(nextScore, nextMax),
      };
      if (parsed.data.studentName !== undefined) updates['studentName'] = parsed.data.studentName;
      if (parsed.data.studentCode !== undefined) updates['studentCode'] = parsed.data.studentCode.toUpperCase();
      if (parsed.data.courseName !== undefined) updates['courseName'] = parsed.data.courseName;
      if (parsed.data.assessmentTitle !== undefined) updates['assessmentTitle'] = parsed.data.assessmentTitle;
      if (parsed.data.term !== undefined) updates['term'] = parsed.data.term;
      if (parsed.data.remarks !== undefined) updates['remarks'] = parsed.data.remarks;

      const [updated] = await db
        .update(gradeRecords)
        .set(updates)
        .where(eq(gradeRecords.id, id))
        .returning();

      res.json({ grade: updated });
    } catch (error) {
      console.error('Update grade failed:', error);
      res.status(500).json({ error: 'Unable to update grade.' });
    }
  },
);

app.delete(
  '/api/grades/:id',
  requireAuth,
  requireDbUser,
  requireRole('admin', 'teacher'),
  async (req: AuthRequest, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid grade identifier.' });
      return;
    }
    try {
      const [deleted] = await db
        .delete(gradeRecords)
        .where(eq(gradeRecords.id, id))
        .returning({ id: gradeRecords.id });
      if (!deleted) {
        res.status(404).json({ error: 'Grade entry not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete grade failed:', error);
      res.status(500).json({ error: 'Unable to delete grade.' });
    }
  },
);

// ---------------------------------------------------------------------------
// Unknown /api fallback
// ---------------------------------------------------------------------------
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// ---------------------------------------------------------------------------
// Frontend Hosting (Vite dev middleware or static dist/)
// ---------------------------------------------------------------------------
async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Meridian Health HMS running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
