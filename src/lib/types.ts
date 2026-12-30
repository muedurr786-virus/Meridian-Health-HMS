export type UserRole = 'admin' | 'staff' | 'nurse' | 'doctor' | 'teacher' | 'patient';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export type PrescriptionStatus = 'active' | 'completed' | 'discontinued';

export interface UserProfile {
  id: number;
  uid: string | null;
  hospitalId: string;
  email: string;
  fullName: string;
  role: UserRole;
  department: string;
  specialization: string;
  licenseNumber: string;
  phone: string;
  shift: string;
  bio: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup: string;
  address: string;
  emergencyContact: string;
  allergies: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MedicalRecordItem {
  id: number;
  patientId: number;
  patientName?: string;
  patientHospitalId?: string;
  recordType: string;
  title: string;
  diagnosis: string;
  findings: string;
  recordDate: string;
  doctorId: number | null;
  doctorName: string;
  fileReference: string;
  status: string;
  createdById: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PrescriptionItem {
  id: number;
  patientId: number;
  patientName?: string;
  patientHospitalId?: string;
  doctorId: number;
  doctorName?: string;
  medicalRecordId: number | null;
  medication: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
  status: PrescriptionStatus;
  prescribedDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceItem {
  id: number;
  teacherId: number;
  teacherName?: string;
  studentName: string;
  studentCode: string;
  courseName: string;
  sessionDate: string;
  status: AttendanceStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface GradeItem {
  id: number;
  teacherId: number;
  teacherName?: string;
  studentName: string;
  studentCode: string;
  courseName: string;
  assessmentTitle: string;
  term: string;
  score: number;
  maxScore: number;
  letterGrade: string;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardData {
  stats: {
    totalUsers: number;
    doctors: number;
    nurses: number;
    staff: number;
    teachers: number;
    patients: number;
    medicalRecords: number;
    activePrescriptions: number;
    attendanceSessions: number;
    attendanceRate: number;
    gradeEntries: number;
    averageScore: number;
  };
  recentRecords: MedicalRecordItem[];
  recentPrescriptions: PrescriptionItem[];
  recentAttendance: AttendanceItem[];
  recentGrades: GradeItem[];
  directoryPreview: Array<{
    id: number;
    hospitalId: string;
    fullName: string;
    role: UserRole;
    department: string;
    shift: string;
  }>;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  doctor: 'Doctor',
  nurse: 'Nurse',
  staff: 'Staff',
  teacher: 'Teacher',
  patient: 'Patient',
};

export function computeLetterGrade(score: number, maxScore = 100): string {
  const pct = maxScore > 0 ? (score / maxScore) * 100 : 0;
  if (pct >= 93) return 'A';
  if (pct >= 90) return 'A-';
  if (pct >= 87) return 'B+';
  if (pct >= 83) return 'B';
  if (pct >= 80) return 'B-';
  if (pct >= 77) return 'C+';
  if (pct >= 73) return 'C';
  if (pct >= 70) return 'C-';
  if (pct >= 65) return 'D';
  return 'F';
}
