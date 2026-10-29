export type Role = "admin" | "teacher";

export type StudentStatus = "active" | "paused" | "completed" | "withdrawn";

export type PaymentType = "down_payment" | "monthly_payment" | "certification_payment" | "other";

export type PaymentMethod = "cash" | "bank_transfer" | "card" | "slip";

export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export type ExamStatus = "pending" | "pass" | "fail";

export type CertificateStatus = "not_eligible" | "eligible" | "prepared" | "issued" | "reprint_requested";

export type ExpenseCategory = "electricity" | "internet" | "rent" | "supplies" | "equipment" | "maintenance" | "other";

export interface Student {
  id: string;
  studentNumber: string;
  fullName: string;
  callingName: string;
  phone: string;
  whatsappPhone?: string;
  nic?: string;
  guardianName?: string;
  guardianPhone?: string;
  status: StudentStatus;
  cohortId: string;
  cohortCode: string;
  sessionId: string;
  sessionDay: string;
  sessionTime: string;
  registrationDate: string;
  
  // Fee information
  courseFullFee: number;
  certificationFee: number;
  downPaymentPaid: number;
  monthlyPaymentsTotal: number;
  totalCourseFeePaid: number;
  courseBalance: number;
  certFeePaid: boolean;
}

export interface Cohort {
  id: string;
  courseTitle: string;
  cohortCode: string;
  startDate: string;
  endDate: string;
  targetCapacity: number;
  enrolledCount: number;
  status: "active" | "planning" | "completed";
}

export interface SessionGroup {
  id: string;
  cohortId: string;
  cohortCode: string;
  dayOfWeek: "Saturday" | "Sunday" | "Weekday";
  startTime: string;
  endTime: string;
  teacherId: string;
  teacherName: string;
  capacity: number; // default 5
  enrolledCount: number;
  room: string;
}

export interface PaymentRecord {
  id: string;
  receiptNumber: string;
  studentId: string;
  studentName: string;
  studentNumber: string;
  paymentType: PaymentType;
  targetMonth?: string; // e.g. "2026-10"
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  notes?: string;
  recordedBy: {
    name: string;
    role: Role;
  };
  status: "valid" | "reversed";
  reversalReason?: string;
}

export interface AttendanceRecord {
  id: string;
  classMeetingId: string;
  date: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  status: AttendanceStatus;
  markedBy: string;
  markedAt: string;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  vendor: string;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  recordedBy: string;
}

export interface TeacherPaymentRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  period: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
}

export interface ExamRecord {
  id: string;
  cohortCode: string;
  title: string;
  date: string;
  studentId: string;
  studentName: string;
  marks?: number;
  status: ExamStatus;
}

export interface CertificateRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentNumber: string;
  cohortCode: string;
  status: CertificateStatus;
  certificateNumber?: string;
  issueDate?: string;
  examPassed: boolean;
  courseFeeSettled: boolean;
  certFeeSettled: boolean;
}
