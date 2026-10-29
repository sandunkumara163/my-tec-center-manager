import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import {
  Student,
  Enrollment,
  FeePayment,
  Expense,
  TeacherPayment,
  Course,
  Cohort,
  SessionGroup,
  ClassMeeting,
  Attendance,
  Exam,
  ExamResult,
  Certificate,
} from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

interface ReportPayload {
  id: string;
  title: string;
  category: string;
  generatedAt: string;
  summary: { label: string; value: string | number }[];
  columns: string[];
  rows: (string | number)[][];
}

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Access denied. Reports export is restricted to administrators." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const reportType = searchParams.get("type") || "fee_ledger";
    const format = searchParams.get("format") || "csv"; // "csv" | "json"

    await connectToDatabase();

    let reportData: ReportPayload;
    const nowStr = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    switch (reportType) {
      // 1. STUDENT ROSTER & COHORT ENROLLMENTS
      case "student_roster": {
        const students = await Student.find().sort({ studentNumber: 1 }).lean();
        const enrollments = await Enrollment.find()
          .populate({
            path: "cohortId",
            populate: { path: "courseId" },
          })
          .populate("sessionGroupId")
          .lean();

        const enrMap: Record<string, any> = {};
        enrollments.forEach((e: any) => {
          if (e.studentId) {
            enrMap[e.studentId.toString()] = e;
          }
        });

        const rows: (string | number)[][] = students.map((s: any) => {
          const enr = enrMap[s._id.toString()];
          const cohortCode = enr?.cohortId?.cohortCode || "Unassigned";
          const courseTitle = enr?.cohortId?.courseId?.title || "—";
          const day = enr?.sessionGroupId?.dayOfWeek || "Weekend";
          const time = enr?.sessionGroupId
            ? `${enr.sessionGroupId.startTime}-${enr.sessionGroupId.endTime}`
            : "TBD";
          const fee = enr?.courseFullFee || 30000;
          return [
            s.studentNumber,
            s.fullName,
            s.callingName || s.fullName.split(" ")[0],
            s.phone || "—",
            s.nic || "—",
            s.status?.toUpperCase() || "ACTIVE",
            cohortCode,
            courseTitle,
            `${day} (${time})`,
            fee.toLocaleString(),
          ];
        });

        const activeCount = students.filter((s: any) => s.status === "active").length;

        reportData = {
          id: "student_roster",
          title: "Student Roster & Cohort Enrollments",
          category: "Student Affairs",
          generatedAt: nowStr,
          summary: [
            { label: "Total Registered Students", value: students.length },
            { label: "Active Students", value: activeCount },
            { label: "Assigned Cohort Batches", value: Object.keys(enrMap).length },
            { label: "Unassigned Students", value: students.length - Object.keys(enrMap).length },
          ],
          columns: [
            "Student ID",
            "Full Name",
            "Calling Name",
            "Phone",
            "NIC",
            "Status",
            "Cohort",
            "Course",
            "Session Schedule",
            "Course Fee (LKR)",
          ],
          rows,
        };
        break;
      }

      // 2. STUDENT ATTENDANCE & PARTICIPATION REGISTER
      case "student_attendance": {
        const attendanceRecords = await Attendance.find()
          .populate({
            path: "classMeetingId",
            populate: {
              path: "sessionGroupId",
              populate: { path: "cohortId" },
            },
          })
          .populate("studentId")
          .sort({ markedAt: -1, createdAt: -1 })
          .limit(500)
          .lean();

        let presentCount = 0;
        let absentCount = 0;
        let lateCount = 0;

        const rows: (string | number)[][] = attendanceRecords.map((att: any) => {
          const meeting = att.classMeetingId as any;
          const student = att.studentId as any;
          const cohortCode = meeting?.sessionGroupId?.cohortId?.cohortCode || "Cohort";
          const topic = meeting?.lessonTopic || "Class Lecture & Practical";
          const date = att.markedAt
            ? new Date(att.markedAt).toISOString().split("T")[0]
            : meeting?.classDate
            ? new Date(meeting.classDate).toISOString().split("T")[0]
            : "—";

          if (att.status === "present") presentCount++;
          else if (att.status === "absent") absentCount++;
          else if (att.status === "late") lateCount++;

          return [
            date,
            cohortCode,
            topic,
            student?.studentNumber || "—",
            student?.fullName || "Student",
            att.status?.toUpperCase() || "PRESENT",
            att.remarks || "—",
          ];
        });

        const totalAtt = attendanceRecords.length;
        const presentRate = totalAtt > 0 ? Math.round((presentCount / totalAtt) * 100) : 100;

        reportData = {
          id: "student_attendance",
          title: "Student Attendance & Class Participation Log",
          category: "Student Affairs",
          generatedAt: nowStr,
          summary: [
            { label: "Total Attendance Entries", value: totalAtt },
            { label: "Present Count", value: presentCount },
            { label: "Average Attendance Rate", value: `${presentRate}%` },
            { label: "Absent / Late Entries", value: absentCount + lateCount },
          ],
          columns: [
            "Session Date",
            "Cohort",
            "Meeting / Topic",
            "Student ID",
            "Student Name",
            "Status",
            "Remarks",
          ],
          rows,
        };
        break;
      }

      // 3. COURSE CATALOG & COHORT CAPACITY SUMMARY
      case "course_catalog": {
        const courses = await Course.find().sort({ code: 1 }).lean();
        const cohorts = await Cohort.find().populate("courseId").lean();
        const enrollments = await Enrollment.find().lean();

        let totalTargetCapacity = 0;
        let totalEnrolled = enrollments.length;

        const rows: (string | number)[][] = courses.map((c: any) => {
          const courseCohorts = cohorts.filter(
            (ch: any) => ch.courseId?._id?.toString() === c._id.toString()
          );
          const activeCohorts = courseCohorts.filter((ch: any) => ch.status === "active");
          const cohortIds = courseCohorts.map((ch: any) => ch._id.toString());
          const enrolledInCourse = enrollments.filter((e: any) =>
            cohortIds.includes(e.cohortId?.toString())
          ).length;

          const courseCapacity = courseCohorts.reduce((sum: number, ch: any) => sum + (ch.targetIntake || 20), 0);
          totalTargetCapacity += courseCapacity;

          const utilization =
            courseCapacity > 0 ? `${Math.round((enrolledInCourse / courseCapacity) * 100)}%` : "N/A";

          return [
            c.title,
            c.code,
            `${c.durationWeeks || 16} Weeks`,
            (c.defaultFeeMinorUnits || 30000).toLocaleString(),
            (c.defaultCertificationFeeMinorUnits || 2500).toLocaleString(),
            activeCohorts.length,
            courseCapacity,
            enrolledInCourse,
            utilization,
            c.isActive ? "ACTIVE" : "INACTIVE",
          ];
        });

        reportData = {
          id: "course_catalog",
          title: "Courses & Cohort Capacity Summary",
          category: "Academic Affairs",
          generatedAt: nowStr,
          summary: [
            { label: "Registered Courses", value: courses.length },
            { label: "Active Cohorts", value: cohorts.filter((ch: any) => ch.status === "active").length },
            { label: "Total Student Enrollment", value: totalEnrolled },
            { label: "Total Planned Intake Capacity", value: totalTargetCapacity },
          ],
          columns: [
            "Course Title",
            "Code",
            "Duration",
            "Tuition Fee (LKR)",
            "Cert Fee (LKR)",
            "Active Cohorts",
            "Capacity",
            "Enrolled",
            "Capacity Rate",
            "Status",
          ],
          rows,
        };
        break;
      }

      // 4. EXAM ASSESSMENTS & RESULTS REGISTRY
      case "exam_results": {
        const results = await ExamResult.find()
          .populate({
            path: "examId",
            populate: {
              path: "cohortId",
              populate: { path: "courseId" },
            },
          })
          .populate("studentId")
          .sort({ createdAt: -1 })
          .lean();

        let passCount = 0;
        let failCount = 0;
        let pendingCount = 0;
        let totalMarks = 0;
        let markedCount = 0;

        const rows: (string | number)[][] = results.map((r: any) => {
          const exam = r.examId as any;
          const student = r.studentId as any;
          const cohortCode = exam?.cohortId?.cohortCode || "Cohort";
          const courseTitle = exam?.cohortId?.courseId?.title || "IT Course";
          const examDate = exam?.examDate
            ? new Date(exam.examDate).toISOString().split("T")[0]
            : "—";

          if (r.status === "pass") passCount++;
          else if (r.status === "fail") failCount++;
          else pendingCount++;

          if (r.marksObtained !== null && r.marksObtained !== undefined) {
            totalMarks += r.marksObtained;
            markedCount++;
          }

          const scoreText =
            r.marksObtained !== null && r.marksObtained !== undefined
              ? `${r.marksObtained} / ${exam?.maxMarks || 100}`
              : "Pending";

          return [
            exam?.title || "Assessment",
            courseTitle,
            cohortCode,
            examDate,
            student?.studentNumber || "—",
            student?.fullName || "Candidate",
            scoreText,
            r.status?.toUpperCase() || "PENDING",
            r.remarks || "—",
          ];
        });

        const passRate = results.length > 0 ? Math.round((passCount / results.length) * 100) : 0;
        const avgScore = markedCount > 0 ? Math.round(totalMarks / markedCount) : 0;

        reportData = {
          id: "exam_results",
          title: "Exam Assessments & Academic Performance Register",
          category: "Academic Affairs",
          generatedAt: nowStr,
          summary: [
            { label: "Total Candidates Evaluated", value: results.length },
            { label: "Passed Candidates", value: passCount },
            { label: "Overall Center Pass Rate", value: `${passRate}%` },
            { label: "Average Assessment Score", value: `${avgScore} / 100` },
          ],
          columns: [
            "Exam Title",
            "Course",
            "Cohort",
            "Exam Date",
            "Student ID",
            "Candidate Name",
            "Marks Obtained",
            "Result Status",
            "Remarks",
          ],
          rows,
        };
        break;
      }

      // 5. CERTIFICATE ISSUANCE & GRADUATE REGISTRY
      case "certificates_register": {
        const certs = await Certificate.find()
          .populate("studentId cohortId")
          .sort({ issueDate: -1, createdAt: -1 })
          .lean();

        let issuedCount = 0;
        let eligibleCount = 0;
        let pendingCount = 0;

        const rows: (string | number)[][] = certs.map((c: any) => {
          const student = c.studentId as any;
          const cohort = c.cohortId as any;
          const issueDate = c.issueDate
            ? new Date(c.issueDate).toISOString().split("T")[0]
            : "Not Issued";

          if (c.status === "issued") issuedCount++;
          else if (c.status === "eligible") eligibleCount++;
          else pendingCount++;

          return [
            c.certificateNumber || "—",
            student?.studentNumber || "—",
            student?.fullName || "Candidate",
            cohort?.cohortCode || "Cohort",
            c.status?.toUpperCase() || "ELIGIBLE",
            issueDate,
            c.eligibilityCheck?.examPassed ? "YES" : "NO",
            c.eligibilityCheck?.courseFeeSettled ? "YES" : "NO",
            c.eligibilityCheck?.certFeePaid ? "YES" : "NO",
            c.remarks || "—",
          ];
        });

        reportData = {
          id: "certificates_register",
          title: "Certificates Issuance & Graduate Directory",
          category: "Academic Affairs",
          generatedAt: nowStr,
          summary: [
            { label: "Total Certificates Records", value: certs.length },
            { label: "Officially Issued", value: issuedCount },
            { label: "Eligible for Issue", value: eligibleCount },
            { label: "Clearance In Progress", value: pendingCount },
          ],
          columns: [
            "Certificate No",
            "Student ID",
            "Candidate Name",
            "Cohort",
            "Status",
            "Issue Date",
            "Exam Passed",
            "Fee Settled",
            "Cert Fee Paid",
            "Remarks",
          ],
          rows,
        };
        break;
      }

      // 6. STUDENT FEE PAYMENTS & COLLECTIONS LEDGER
      case "fee_ledger": {
        const payments = await FeePayment.find()
          .populate("studentId", "fullName studentNumber")
          .sort({ paymentDate: -1 })
          .lean();

        let totalFee = 0;
        const rows: (string | number)[][] = payments.map((p: any) => {
          const sNum = p.studentId?.studentNumber || "TEC-000";
          const sName = p.studentId?.fullName || "Student";
          const date = p.paymentDate
            ? new Date(p.paymentDate).toISOString().split("T")[0]
            : "—";
          const recorded = `${p.recordedBy?.userName || "Staff"} (${p.recordedBy?.role || "Admin"})`;

          if (p.status !== "reversed") {
            totalFee += p.amount || 0;
          }

          return [
            p.receiptNumber,
            sNum,
            sName,
            p.paymentType,
            p.targetMonth || "—",
            (p.amount || 0).toLocaleString(),
            date,
            p.paymentMethod,
            p.referenceNumber || "—",
            recorded,
            p.status?.toUpperCase() || "VERIFIED",
          ];
        });

        reportData = {
          id: "fee_ledger",
          title: "Student Fee Payments & Collections Ledger",
          category: "Financial Accounts",
          generatedAt: nowStr,
          summary: [
            { label: "Total Fee Collections", value: `LKR ${totalFee.toLocaleString()}` },
            { label: "Total Receipts Issued", value: payments.length },
            {
              label: "Average Collection per Receipt",
              value: `LKR ${payments.length > 0 ? Math.round(totalFee / payments.length).toLocaleString() : 0}`,
            },
            {
              label: "Reversed Receipts",
              value: payments.filter((p: any) => p.status === "reversed").length,
            },
          ],
          columns: [
            "Receipt No",
            "Student ID",
            "Student Name",
            "Payment Type",
            "Target Month",
            "Amount (LKR)",
            "Date",
            "Method",
            "Reference",
            "Staff Audit",
            "Status",
          ],
          rows,
        };
        break;
      }

      // 7. OPERATIONAL EXPENSES & UTILITIES REPORT
      case "expense_summary": {
        const expenses = await Expense.find().sort({ expenseDate: -1 }).lean();

        let totalExp = 0;
        const catMap: Record<string, number> = {};

        const rows: (string | number)[][] = expenses.map((e: any) => {
          const date = e.expenseDate
            ? new Date(e.expenseDate).toISOString().split("T")[0]
            : "—";
          const amt = e.amount || 0;
          totalExp += amt;
          catMap[e.category] = (catMap[e.category] || 0) + amt;

          return [
            e.title,
            e.category,
            amt.toLocaleString(),
            date,
            e.vendorName || "—",
            e.paymentMethod,
            e.receiptReference || "—",
            e.notes || "—",
          ];
        });

        const topCat = Object.entries(catMap).sort((a, b) => b[1] - a[1])[0];

        reportData = {
          id: "expense_summary",
          title: "Center Operational Expenses & Utilities Register",
          category: "Financial Accounts",
          generatedAt: nowStr,
          summary: [
            { label: "Total Operational Expenditures", value: `LKR ${totalExp.toLocaleString()}` },
            { label: "Expense Records Logged", value: expenses.length },
            {
              label: "Primary Expenditure Category",
              value: topCat ? `${topCat[0]} (LKR ${topCat[1].toLocaleString()})` : "General",
            },
            {
              label: "Average Expense Entry",
              value: `LKR ${expenses.length > 0 ? Math.round(totalExp / expenses.length).toLocaleString() : 0}`,
            },
          ],
          columns: [
            "Expense Title",
            "Category",
            "Amount (LKR)",
            "Date",
            "Vendor / Payee",
            "Method",
            "Reference",
            "Notes",
          ],
          rows,
        };
        break;
      }

      // 8. TEACHER PAYMENTS & HONORARIUMS LEDGER
      case "teacher_payroll": {
        const payments = await TeacherPayment.find()
          .populate("teacherId", "name")
          .sort({ paymentDate: -1 })
          .lean();

        let totalPayroll = 0;
        const rows: (string | number)[][] = payments.map((p: any) => {
          const date = p.paymentDate
            ? new Date(p.paymentDate).toISOString().split("T")[0]
            : "—";
          const name = (p.teacherId as any)?.name || "Teacher / Faculty";
          const amt = p.amount || 0;
          totalPayroll += amt;

          return [
            name,
            p.periodDescription || "Teaching Honorarium",
            amt.toLocaleString(),
            date,
            p.paymentMethod,
            p.referenceNumber || "—",
            p.notes || "—",
          ];
        });

        reportData = {
          id: "teacher_payroll",
          title: "Teacher Payments & Honorariums Ledger",
          category: "Financial Accounts",
          generatedAt: nowStr,
          summary: [
            { label: "Total Honorariums Disbursed", value: `LKR ${totalPayroll.toLocaleString()}` },
            { label: "Disbursement Transactions", value: payments.length },
            {
              label: "Average Faculty Payment",
              value: `LKR ${payments.length > 0 ? Math.round(totalPayroll / payments.length).toLocaleString() : 0}`,
            },
            { label: "Center Instructors Covered", value: new Set(payments.map((p: any) => p.teacherId?._id?.toString())).size },
          ],
          columns: [
            "Faculty Member",
            "Period Description",
            "Amount (LKR)",
            "Date",
            "Method",
            "Reference",
            "Notes",
          ],
          rows,
        };
        break;
      }

      // 9. CONSOLIDATED FINANCIAL SUMMARY & CASH FLOW STATEMENT
      case "financial_pnl":
      default: {
        const feePayments = await FeePayment.find({ status: { $ne: "reversed" } }).lean();
        const expenses = await Expense.find().lean();
        const payrolls = await TeacherPayment.find().lean();

        const totalRevenue = feePayments.reduce((sum, p) => sum + (p.amount || 0), 0);
        const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
        const totalPayroll = payrolls.reduce((sum, p) => sum + (p.amount || 0), 0);
        const totalOutflow = totalExpenses + totalPayroll;
        const netCashFlow = totalRevenue - totalOutflow;
        const operatingMargin =
          totalRevenue > 0 ? Math.round((netCashFlow / totalRevenue) * 100) : 0;

        const rows: (string | number)[][] = [
          [
            "INFLOW / REVENUE",
            "Student Tuition, Down Payments & Certification Fees",
            feePayments.length,
            totalRevenue.toLocaleString(),
            "100.0%",
          ],
          [
            "OUTFLOW / OVERHEAD",
            "Operational Utilities, Rent, Wi-Fi & Office Expenses",
            expenses.length,
            totalExpenses.toLocaleString(),
            totalRevenue > 0 ? `${((totalExpenses / totalRevenue) * 100).toFixed(1)}%` : "N/A",
          ],
          [
            "OUTFLOW / PAYROLL",
            "Faculty Honorariums & Teaching Compensations",
            payrolls.length,
            totalPayroll.toLocaleString(),
            totalRevenue > 0 ? `${((totalPayroll / totalRevenue) * 100).toFixed(1)}%` : "N/A",
          ],
          [
            "TOTAL EXPENDITURES",
            "Combined Operational Overhead & Teacher Payroll",
            expenses.length + payrolls.length,
            totalOutflow.toLocaleString(),
            totalRevenue > 0 ? `${((totalOutflow / totalRevenue) * 100).toFixed(1)}%` : "N/A",
          ],
          [
            "NET CASH BALANCE",
            netCashFlow >= 0 ? "Operating Surplus / Net Profit" : "Operating Deficit / Net Loss",
            "—",
            netCashFlow.toLocaleString(),
            `${operatingMargin}%`,
          ],
        ];

        reportData = {
          id: "financial_pnl",
          title: "Center Executive Financial Statement & Cash Flow",
          category: "Executive Financial",
          generatedAt: nowStr,
          summary: [
            { label: "Total Revenue Inflow", value: `LKR ${totalRevenue.toLocaleString()}` },
            { label: "Total Overhead Outflow", value: `LKR ${totalOutflow.toLocaleString()}` },
            {
              label: "Net Operating Surplus",
              value: `LKR ${netCashFlow.toLocaleString()}`,
            },
            { label: "Operating Surplus Margin", value: `${operatingMargin}%` },
          ],
          columns: [
            "Financial Component",
            "Accounting Description",
            "Transactions",
            "Amount (LKR)",
            "% of Inflow",
          ],
          rows,
        };
        break;
      }
    }

    // Return JSON if requested for Print / PDF preview modal
    if (format === "json") {
      return NextResponse.json(reportData, { status: 200 });
    }

    // Otherwise return CSV file download
    const filename = `${reportData.id}_${new Date().toISOString().split("T")[0]}.csv`;
    const headerLine = reportData.columns.map((c) => `"${c.replace(/"/g, '""')}"`).join(",");
    const rowLines = reportData.rows.map((row) =>
      row
        .map((cell) => {
          if (typeof cell === "number") return cell;
          return `"${String(cell).replace(/"/g, '""')}"`;
        })
        .join(",")
    );

    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" +
      [`"MY TEC LEARNING CENTER - ${reportData.title.toUpperCase()}"`, `"Generated Date: ${reportData.generatedAt}"`, "", headerLine, ...rowLines].join("\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error: any) {
    console.error("GET /api/reports/export error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to export report" },
      { status: 500 }
    );
  }
}
