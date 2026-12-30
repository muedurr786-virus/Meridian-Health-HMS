import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', [
  'admin',
  'staff',
  'nurse',
  'doctor',
  'teacher',
  'patient',
]);

export const attendanceStatusEnum = pgEnum('attendance_status', [
  'present',
  'absent',
  'late',
  'excused',
]);

export const prescriptionStatusEnum = pgEnum('prescription_status', [
  'active',
  'completed',
  'discontinued',
]);

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  hospitalId: text('hospital_id').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  role: userRoleEnum('role').notNull(),
  department: text('department').notNull().default(''),
  specialization: text('specialization').notNull().default(''),
  licenseNumber: text('license_number').notNull().default(''),
  phone: text('phone').notNull().default(''),
  shift: text('shift').notNull().default(''),
  bio: text('bio').notNull().default(''),
  dateOfBirth: text('date_of_birth').notNull().default(''),
  gender: text('gender').notNull().default(''),
  bloodGroup: text('blood_group').notNull().default(''),
  address: text('address').notNull().default(''),
  emergencyContact: text('emergency_contact').notNull().default(''),
  allergies: text('allergies').notNull().default(''),
  createdById: integer('created_by_id'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const medicalRecords = pgTable('medical_records', {
  id: serial('id').primaryKey(),
  patientId: integer('patient_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recordType: text('record_type').notNull(),
  title: text('title').notNull(),
  diagnosis: text('diagnosis').notNull().default(''),
  findings: text('findings').notNull(),
  recordDate: text('record_date').notNull(),
  doctorId: integer('doctor_id').references(() => users.id, { onDelete: 'set null' }),
  doctorName: text('doctor_name').notNull().default(''),
  fileReference: text('file_reference').notNull().default(''),
  status: text('status').notNull().default('Finalized'),
  createdById: integer('created_by_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const prescriptions = pgTable('prescriptions', {
  id: serial('id').primaryKey(),
  patientId: integer('patient_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  doctorId: integer('doctor_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  medicalRecordId: integer('medical_record_id').references(() => medicalRecords.id, {
    onDelete: 'set null',
  }),
  medication: text('medication').notNull(),
  dosage: text('dosage').notNull(),
  frequency: text('frequency').notNull(),
  duration: text('duration').notNull(),
  instructions: text('instructions').notNull().default(''),
  status: prescriptionStatusEnum('status').notNull().default('active'),
  prescribedDate: text('prescribed_date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const attendanceRecords = pgTable('attendance_records', {
  id: serial('id').primaryKey(),
  teacherId: integer('teacher_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  studentName: text('student_name').notNull(),
  studentCode: text('student_code').notNull(),
  courseName: text('course_name').notNull(),
  sessionDate: text('session_date').notNull(),
  status: attendanceStatusEnum('status').notNull().default('present'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gradeRecords = pgTable('grade_records', {
  id: serial('id').primaryKey(),
  teacherId: integer('teacher_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  studentName: text('student_name').notNull(),
  studentCode: text('student_code').notNull(),
  courseName: text('course_name').notNull(),
  assessmentTitle: text('assessment_title').notNull(),
  term: text('term').notNull(),
  score: integer('score').notNull(),
  maxScore: integer('max_score').notNull().default(100),
  letterGrade: text('letter_grade').notNull(),
  remarks: text('remarks').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  medicalRecords: many(medicalRecords),
  prescriptions: many(prescriptions),
  attendanceRecords: many(attendanceRecords),
  gradeRecords: many(gradeRecords),
}));
