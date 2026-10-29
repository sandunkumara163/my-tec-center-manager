import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";

export const dynamic = "force-dynamic";
import { connectToDatabase } from "@/lib/db/mongodb";
import {
  User,
  Student,
  Course,
  Cohort,
  SessionGroup,
  Enrollment,
  FeePayment,
  Expense,
  TeacherPayment,
  Exam,
  ExamResult,
  Certificate,
  SystemSettings,
  AuditLog,
} from "@/lib/models";

export async function GET() {
  try {
    await connectToDatabase();

    // 1. Check if already seeded or clean setup
    // Clean existing records to allow repeatable seeding
    await Promise.all([
      User.deleteMany({}),
      Student.deleteMany({}),
      Course.deleteMany({}),
      Cohort.deleteMany({}),
      SessionGroup.deleteMany({}),
      Enrollment.deleteMany({}),
      FeePayment.deleteMany({}),
      Expense.deleteMany({}),
      TeacherPayment.deleteMany({}),
      Exam.deleteMany({}),
      ExamResult.deleteMany({}),
      Certificate.deleteMany({}),
      SystemSettings.deleteMany({}),
    ]);

    // 2. Seed Users (Admin & Teachers)
    const adminPasswordHash = await bcrypt.hash("admin123", 10);
    const teacherPasswordHash = await bcrypt.hash("teacher123", 10);

    const admin = await User.create({
      name: "Center Administrator",
      email: "admin@mytec.lk",
      passwordHash: adminPasswordHash,
      role: "admin",
      phone: "077 000 1111",
      isActive: true,
    });

    const teacherNuwan = await User.create({
      name: "Mr. Nuwan Perera",
      email: "nuwan@mytec.lk",
      passwordHash: teacherPasswordHash,
      role: "teacher",
      phone: "077 222 3333",
      isActive: true,
    });

    const teacherSanduni = await User.create({
      name: "Ms. Sanduni Silva",
      email: "sanduni@mytec.lk",
      passwordHash: teacherPasswordHash,
      role: "teacher",
      phone: "077 444 5555",
      isActive: true,
    });

    const teacherRuwan = await User.create({
      name: "Mr. Ruwan Perera",
      email: "ruwan@mytec.lk",
      passwordHash: teacherPasswordHash,
      role: "teacher",
      phone: "077 333 4444",
      isActive: true,
    });

    // 3. Seed Courses
    const courseDIT = await Course.create({
      title: "Diploma in Information Technology (DIT)",
      code: "DIT",
      description: "Comprehensive 6-month hands-on computer diploma program",
      defaultFeeMinorUnits: 30000,
      defaultCertificationFeeMinorUnits: 2500,
      durationWeeks: 24,
      isActive: true,
    });

    const courseCICA = await Course.create({
      title: "Certificate in Applied Computer Applications (CICA)",
      code: "CICA",
      description: "Practical certificate course covering MS Office, Graphics, and Internet",
      defaultFeeMinorUnits: 20000,
      defaultCertificationFeeMinorUnits: 2000,
      durationWeeks: 16,
      isActive: true,
    });

    // 4. Seed Cohorts (Target intake ~20 students)
    const cohortDIT = await Cohort.create({
      courseId: courseDIT._id,
      cohortCode: "DIT-2026-B1",
      startDate: new Date("2026-09-01"),
      endDate: new Date("2027-02-28"),
      targetIntake: 20,
      status: "active",
    });

    const cohortCICA = await Cohort.create({
      courseId: courseCICA._id,
      cohortCode: "CICA-2026-B2",
      startDate: new Date("2026-10-01"),
      endDate: new Date("2027-01-31"),
      targetIntake: 20,
      status: "active",
    });

    // 5. Seed Saturday & Sunday Session Groups (4 sessions per day, capacity 5)
    // Saturday Sessions for DIT
    const sat1 = await SessionGroup.create({
      cohortId: cohortDIT._id,
      dayOfWeek: "Saturday",
      startTime: "08:30 AM",
      endTime: "10:30 AM",
      teacherId: teacherNuwan._id,
      capacity: 5,
      room: "Lab 01",
    });

    const sat2 = await SessionGroup.create({
      cohortId: cohortDIT._id,
      dayOfWeek: "Saturday",
      startTime: "10:45 AM",
      endTime: "12:45 PM",
      teacherId: teacherNuwan._id,
      capacity: 5,
      room: "Lab 01",
    });

    const sat3 = await SessionGroup.create({
      cohortId: cohortDIT._id,
      dayOfWeek: "Saturday",
      startTime: "01:30 PM",
      endTime: "03:30 PM",
      teacherId: teacherSanduni._id,
      capacity: 5,
      room: "Lab 01",
    });

    const sat4 = await SessionGroup.create({
      cohortId: cohortDIT._id,
      dayOfWeek: "Saturday",
      startTime: "03:45 PM",
      endTime: "05:45 PM",
      teacherId: teacherSanduni._id,
      capacity: 5,
      room: "Lab 01",
    });

    // Sunday Sessions for CICA
    const sun1 = await SessionGroup.create({
      cohortId: cohortCICA._id,
      dayOfWeek: "Sunday",
      startTime: "08:30 AM",
      endTime: "10:30 AM",
      teacherId: teacherNuwan._id,
      capacity: 5,
      room: "Lab 01",
    });

    const sun2 = await SessionGroup.create({
      cohortId: cohortCICA._id,
      dayOfWeek: "Sunday",
      startTime: "10:45 AM",
      endTime: "12:45 PM",
      teacherId: teacherNuwan._id,
      capacity: 5,
      room: "Lab 01",
    });

    // Assign sessions to teachers
    teacherNuwan.assignedSessions = [sat1._id, sat2._id, sun1._id, sun2._id];
    await teacherNuwan.save();

    teacherSanduni.assignedSessions = [sat3._id, sat4._id];
    await teacherSanduni.save();

    teacherRuwan.assignedSessions = [sat1._id, sat2._id];
    await teacherRuwan.save();

    // 6. Seed Students
    const std1 = await Student.create({
      studentNumber: "TEC-2026-001",
      fullName: "Kasun Malinda Bandara",
      callingName: "Kasun",
      phone: "077 123 4567",
      whatsappPhone: "077 123 4567",
      nic: "200112345678",
      guardianName: "Sunil Bandara",
      guardianPhone: "071 987 6543",
      status: "active",
      registrationDate: new Date("2026-09-01"),
    });

    const std2 = await Student.create({
      studentNumber: "TEC-2026-002",
      fullName: "Chathurika Sewwandi Perera",
      callingName: "Chathurika",
      phone: "076 890 1234",
      whatsappPhone: "076 890 1234",
      status: "active",
      registrationDate: new Date("2026-09-02"),
    });

    const std3 = await Student.create({
      studentNumber: "TEC-2026-003",
      fullName: "Dilshan Ramesh Fernando",
      callingName: "Dilshan",
      phone: "075 554 3210",
      status: "active",
      registrationDate: new Date("2026-09-03"),
    });

    // 7. Seed Enrollments (With Course Full Fee and Certification Fee)
    const enr1 = await Enrollment.create({
      studentId: std1._id,
      cohortId: cohortDIT._id,
      sessionGroupId: sat1._id,
      courseFullFee: 30000,
      certificationFee: 2500,
      isCertFeeIncludedInBalance: false,
      status: "active",
    });

    const enr2 = await Enrollment.create({
      studentId: std2._id,
      cohortId: cohortDIT._id,
      sessionGroupId: sat1._id,
      courseFullFee: 30000,
      certificationFee: 2500,
      isCertFeeIncludedInBalance: false,
      status: "active",
    });

    const enr3 = await Enrollment.create({
      studentId: std3._id,
      cohortId: cohortDIT._id,
      sessionGroupId: sat2._id,
      courseFullFee: 30000,
      certificationFee: 2500,
      isCertFeeIncludedInBalance: false,
      status: "active",
    });

    // 8. Seed Payments (Down Payment, Monthly, Certification)
    // Kasun: Down Payment 10000, Monthly 6000, Monthly 6000, Certification 2500 -> Balance = 8000
    await FeePayment.create({
      receiptNumber: "REC-2026-0001",
      studentId: std1._id,
      enrollmentId: enr1._id,
      paymentType: "down_payment",
      amount: 10000,
      paymentDate: new Date("2026-09-01"),
      paymentMethod: "cash",
      referenceNumber: "CASH-REC-01",
      notes: "Registration down payment",
      recordedBy: {
        userId: admin._id,
        userName: admin.name,
        role: "admin",
      },
      status: "valid",
    });

    await FeePayment.create({
      receiptNumber: "REC-2026-0002",
      studentId: std1._id,
      enrollmentId: enr1._id,
      paymentType: "monthly_payment",
      targetMonth: "2026-09",
      amount: 6000,
      paymentDate: new Date("2026-09-20"),
      paymentMethod: "bank_transfer",
      referenceNumber: "BOC-992144",
      notes: "September installment",
      recordedBy: {
        userId: teacherNuwan._id,
        userName: teacherNuwan.name,
        role: "teacher",
      },
      status: "valid",
    });

    await FeePayment.create({
      receiptNumber: "REC-2026-0003",
      studentId: std1._id,
      enrollmentId: enr1._id,
      paymentType: "monthly_payment",
      targetMonth: "2026-10",
      amount: 6000,
      paymentDate: new Date("2026-10-18"),
      paymentMethod: "cash",
      referenceNumber: "CASH-REC-45",
      notes: "October installment",
      recordedBy: {
        userId: teacherNuwan._id,
        userName: teacherNuwan.name,
        role: "teacher",
      },
      status: "valid",
    });

    await FeePayment.create({
      receiptNumber: "REC-2026-0004",
      studentId: std1._id,
      enrollmentId: enr1._id,
      paymentType: "certification_payment",
      amount: 2500,
      paymentDate: new Date("2026-10-22"),
      paymentMethod: "cash",
      referenceNumber: "CERT-012",
      notes: "Certificate fee paid",
      recordedBy: {
        userId: admin._id,
        userName: admin.name,
        role: "admin",
      },
      status: "valid",
    });

    // Chathurika: Fully settled (Down 15000 + Monthly 15000 = 30000 -> Balance = 0, Cert paid)
    await FeePayment.create({
      receiptNumber: "REC-2026-0005",
      studentId: std2._id,
      enrollmentId: enr2._id,
      paymentType: "down_payment",
      amount: 15000,
      paymentDate: new Date("2026-09-02"),
      paymentMethod: "card",
      referenceNumber: "CARD-8831",
      notes: "Initial advance",
      recordedBy: {
        userId: admin._id,
        userName: admin.name,
        role: "admin",
      },
      status: "valid",
    });

    await FeePayment.create({
      receiptNumber: "REC-2026-0006",
      studentId: std2._id,
      enrollmentId: enr2._id,
      paymentType: "monthly_payment",
      targetMonth: "2026-10",
      amount: 15000,
      paymentDate: new Date("2026-10-15"),
      paymentMethod: "slip",
      referenceNumber: "COMM-7721",
      notes: "Final installment",
      recordedBy: {
        userId: teacherNuwan._id,
        userName: teacherNuwan.name,
        role: "teacher",
      },
      status: "valid",
    });

    await FeePayment.create({
      receiptNumber: "REC-2026-0007",
      studentId: std2._id,
      enrollmentId: enr2._id,
      paymentType: "certification_payment",
      amount: 2500,
      paymentDate: new Date("2026-10-15"),
      paymentMethod: "cash",
      referenceNumber: "CERT-013",
      notes: "Certificate fee settled",
      recordedBy: {
        userId: admin._id,
        userName: admin.name,
        role: "admin",
      },
      status: "valid",
    });

    // 9. Seed Operating Expenses
    await Expense.create({
      category: "electricity",
      title: "Monthly Electricity Bill - CEB",
      amount: 14500,
      expenseDate: new Date("2026-10-10"),
      vendorName: "Ceylon Electricity Board",
      paymentMethod: "bank_transfer",
      receiptReference: "CEB-OCT-099",
      recordedBy: admin._id,
    });

    await Expense.create({
      category: "internet",
      title: "SLT Fiber High-Speed Internet 100Mbps",
      amount: 6800,
      expenseDate: new Date("2026-10-05"),
      vendorName: "Sri Lanka Telecom",
      paymentMethod: "card",
      receiptReference: "SLT-OCT-441",
      recordedBy: admin._id,
    });

    await Expense.create({
      category: "rent",
      title: "Center Building Monthly Rent",
      amount: 45000,
      expenseDate: new Date("2026-10-01"),
      vendorName: "Building Landlord",
      paymentMethod: "bank_transfer",
      receiptReference: "RENT-OCT-001",
      recordedBy: admin._id,
    });

    // 10. Seed Teacher Payments
    await TeacherPayment.create({
      teacherId: teacherNuwan._id,
      periodDescription: "September 2026 (Saturday & Sunday Sessions)",
      amount: 35000,
      paymentDate: new Date("2026-10-02"),
      paymentMethod: "bank_transfer",
      referenceNumber: "BOC-SAL-019",
      notes: "32 teaching hours completed",
      recordedBy: admin._id,
    });

    // 11. Seed Exams & Exam Results
    const examMidterm = await Exam.create({
      title: "DIT Mid-Term Practical Evaluation",
      cohortId: cohortDIT._id,
      examDate: new Date("2026-10-12"),
      maxMarks: 100,
      passMarks: 50,
    });

    const examFinal = await Exam.create({
      title: "DIT Final Lab Assessment",
      cohortId: cohortDIT._id,
      examDate: new Date("2026-10-25"),
      maxMarks: 100,
      passMarks: 50,
    });

    await ExamResult.create({
      examId: examMidterm._id,
      studentId: std1._id,
      marksObtained: 78,
      status: "pass",
      remarks: "Good understanding of computers",
      updatedBy: teacherNuwan._id,
    });

    await ExamResult.create({
      examId: examFinal._id,
      studentId: std2._id,
      marksObtained: 92,
      status: "pass",
      remarks: "Distinction level practical project",
      updatedBy: teacherNuwan._id,
    });

    // 12. Seed Certificates
    await Certificate.create({
      studentId: std2._id,
      cohortId: cohortDIT._id,
      certificateNumber: "MYTEC-DIT-2026-0001",
      status: "issued",
      issueDate: new Date("2026-10-20"),
      eligibilityCheck: {
        examPassed: true,
        courseFeeSettled: true,
        certFeePaid: true,
      },
      issuedBy: admin._id,
      remarks: "Completed diploma with Distinction.",
    });

    await Certificate.create({
      studentId: std1._id,
      cohortId: cohortDIT._id,
      certificateNumber: "MYTEC-DIT-2026-0002",
      status: "prepared",
      issueDate: new Date("2026-10-24"),
      eligibilityCheck: {
        examPassed: true,
        courseFeeSettled: true,
        certFeePaid: true,
      },
      issuedBy: admin._id,
      remarks: "Passed final practical examination.",
    });

    // 13. Seed System Settings
    await SystemSettings.create({
      targetCohortSize: 20,
      defaultSessionCapacity: 5,
      bundleCertFee: false,
    });

    // 12. Write to AuditLog
    await AuditLog.create({
      userId: admin._id,
      userName: admin.name,
      userRole: "admin",
      action: "create",
      targetCollection: "all",
      details: "Initial MongoDB Atlas database seeding completed successfully",
    });

    return NextResponse.json({
      success: true,
      message: "Database successfully seeded into MongoDB Atlas!",
      data: {
        users: 3,
        courses: 2,
        cohorts: 2,
        sessions: 6,
        students: 3,
        payments: 7,
        expenses: 3,
        teacherPayments: 1,
      },
      accounts: [
        { role: "admin", email: "admin@mytec.lk", password: "admin123" },
        { role: "teacher", email: "nuwan@mytec.lk", password: "teacher123" },
        { role: "teacher", email: "sanduni@mytec.lk", password: "teacher123" },
      ],
    });
  } catch (error: any) {
    console.error("Database Seeding Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to seed database" },
      { status: 500 }
    );
  }
}
