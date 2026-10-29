import { z } from "zod";
import { isValidSriLankanPhone, isValidEmail } from "@/lib/utils";

export const PhoneSchema = z
  .string()
  .refine((val) => isValidSriLankanPhone(val), {
    message: "Must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567 or 0112345678)",
  });

export const OptionalPhoneSchema = z
  .string()
  .optional()
  .refine((val) => !val || !val.trim() || isValidSriLankanPhone(val), {
    message: "Must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567)",
  });

export const EmailSchema = z
  .string()
  .refine((val) => isValidEmail(val), {
    message: "Must be a valid email address (e.g. user@domain.com)",
  });

export const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string().min(4, "Password must be at least 4 characters"),
});

export const StudentRegistrationSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  callingName: z.string().min(1, "Calling name is required"),
  phone: PhoneSchema,
  whatsappPhone: OptionalPhoneSchema,
  nic: z.string().optional(),
  guardianName: z.string().optional(),
  guardianPhone: OptionalPhoneSchema,
  cohortId: z.string().min(1, "Cohort selection is required"),
  sessionGroupId: z.string().min(1, "Session slot selection is required"),
  courseFullFee: z.number().min(1000, "Full course fee is required"),
  certificationFee: z.number().min(0).default(2500),
  initialDownPayment: z.number().min(0).default(0),
});

export const PaymentEntrySchema = z.object({
  studentId: z.string().min(1, "Student ID is required"),
  enrollmentId: z.string().min(1, "Enrollment ID is required"),
  paymentType: z.enum(["down_payment", "monthly_payment", "certification_payment", "other"]),
  targetMonth: z.string().optional(),
  amount: z.number().min(1, "Payment amount must be greater than 0"),
  paymentMethod: z.enum(["cash", "bank_transfer", "card", "slip"]).default("cash"),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
});

export const ReversalSchema = z.object({
  paymentId: z.string().min(1, "Payment ID is required"),
  reason: z.string().min(3, "Mandatory audit reason is required for reversal"),
});

export const AttendanceMarkSchema = z.object({
  classMeetingId: z.string().min(1),
  records: z.array(
    z.object({
      studentId: z.string().min(1),
      status: z.enum(["present", "absent", "late", "excused"]),
      remarks: z.string().optional(),
    })
  ),
});
