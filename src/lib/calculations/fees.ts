export interface FeeSummary {
  courseFullFee: number;
  downPaymentPaid: number;
  monthlyPaymentsTotal: number;
  totalCourseFeePaid: number;
  courseBalance: number;
  certificationFee: number;
  certFeePaidTotal: number;
  certFeePaid: boolean;
  overallBalance: number;
}

export function calculateStudentFees(
  courseFullFee: number,
  certificationFee: number,
  payments: Array<{
    paymentType: "down_payment" | "monthly_payment" | "certification_payment" | "other";
    amount: number;
    status: "valid" | "reversed";
  }>,
  isCertFeeIncludedInBalance: boolean = false
): FeeSummary {
  const validPayments = payments.filter((p) => p.status === "valid");

  const downPaymentPaid = validPayments
    .filter((p) => p.paymentType === "down_payment")
    .reduce((sum, p) => sum + p.amount, 0);

  const monthlyPaymentsTotal = validPayments
    .filter((p) => p.paymentType === "monthly_payment")
    .reduce((sum, p) => sum + p.amount, 0);

  const certFeePaidTotal = validPayments
    .filter((p) => p.paymentType === "certification_payment")
    .reduce((sum, p) => sum + p.amount, 0);

  // Core Formula
  const totalCourseFeePaid = downPaymentPaid + monthlyPaymentsTotal;
  const courseBalance = Math.max(0, courseFullFee - totalCourseFeePaid);
  const certFeePaid = certFeePaidTotal >= certificationFee;

  let overallBalance = courseBalance;
  if (isCertFeeIncludedInBalance) {
    const totalPayable = courseFullFee + certificationFee;
    const allPaid = totalCourseFeePaid + certFeePaidTotal;
    overallBalance = Math.max(0, totalPayable - allPaid);
  }

  return {
    courseFullFee,
    downPaymentPaid,
    monthlyPaymentsTotal,
    totalCourseFeePaid,
    courseBalance,
    certificationFee,
    certFeePaidTotal,
    certFeePaid,
    overallBalance,
  };
}
