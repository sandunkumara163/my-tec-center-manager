const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: '.env.local' });

async function seed() {
  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected! Starting database seeding...');

  const db = mongoose.connection;

  // Clean existing collections to ensure fresh consistent state
  await Promise.all([
    db.collection('users').deleteMany({}),
    db.collection('students').deleteMany({}),
    db.collection('courses').deleteMany({}),
    db.collection('cohorts').deleteMany({}),
    db.collection('sessiongroups').deleteMany({}),
    db.collection('enrollments').deleteMany({}),
    db.collection('feepayments').deleteMany({}),
    db.collection('expenses').deleteMany({}),
    db.collection('teacherpayments').deleteMany({}),
    db.collection('exams').deleteMany({}),
    db.collection('examresults').deleteMany({}),
    db.collection('certificates').deleteMany({}),
    db.collection('systemsettings').deleteMany({}),
  ]);

  const adminPass = await bcrypt.hash('admin123', 10);
  const teacherPass = await bcrypt.hash('teacher123', 10);

  // 1. Users
  const adminId = new mongoose.Types.ObjectId();
  const nuwanId = new mongoose.Types.ObjectId();
  const ruwanId = new mongoose.Types.ObjectId();
  const sanduniId = new mongoose.Types.ObjectId();

  // 2. Courses
  const ditCourseId = new mongoose.Types.ObjectId();
  const cicaCourseId = new mongoose.Types.ObjectId();

  await db.collection('courses').insertMany([
    {
      _id: ditCourseId,
      title: 'Diploma in Information Technology (DIT)',
      code: 'DIT',
      description: 'Comprehensive 6-month hands-on computer diploma program',
      defaultFeeMinorUnits: 30000,
      defaultCertificationFeeMinorUnits: 2500,
      durationWeeks: 24,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: cicaCourseId,
      title: 'Certificate in Applied Computer Applications (CICA)',
      code: 'CICA',
      description: 'Practical certificate course covering MS Office, Graphics, and Internet',
      defaultFeeMinorUnits: 20000,
      defaultCertificationFeeMinorUnits: 2000,
      durationWeeks: 16,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);

  // 3. Cohorts
  const cohortDitId = new mongoose.Types.ObjectId();
  const cohortCicaId = new mongoose.Types.ObjectId();

  await db.collection('cohorts').insertMany([
    {
      _id: cohortDitId,
      courseId: ditCourseId,
      cohortCode: 'DIT-2026-B1',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-02-28'),
      targetIntake: 20,
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: cohortCicaId,
      courseId: cicaCourseId,
      cohortCode: 'CICA-2026-B2',
      startDate: new Date('2026-10-01'),
      endDate: new Date('2027-01-31'),
      targetIntake: 20,
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);

  // 4. Weekend Session Groups
  const sat1 = new mongoose.Types.ObjectId();
  const sat2 = new mongoose.Types.ObjectId();
  const sat3 = new mongoose.Types.ObjectId();
  const sat4 = new mongoose.Types.ObjectId();
  const sun1 = new mongoose.Types.ObjectId();
  const sun2 = new mongoose.Types.ObjectId();

  await db.collection('sessiongroups').insertMany([
    {
      _id: sat1,
      cohortId: cohortDitId,
      dayOfWeek: 'Saturday',
      startTime: '08:30 AM',
      endTime: '10:30 AM',
      teacherId: nuwanId,
      capacity: 5,
      room: 'Lab 01',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: sat2,
      cohortId: cohortDitId,
      dayOfWeek: 'Saturday',
      startTime: '10:45 AM',
      endTime: '12:45 PM',
      teacherId: ruwanId,
      capacity: 5,
      room: 'Lab 01',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: sat3,
      cohortId: cohortDitId,
      dayOfWeek: 'Saturday',
      startTime: '01:30 PM',
      endTime: '03:30 PM',
      teacherId: sanduniId,
      capacity: 5,
      room: 'Lab 01',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: sat4,
      cohortId: cohortDitId,
      dayOfWeek: 'Saturday',
      startTime: '03:45 PM',
      endTime: '05:45 PM',
      teacherId: sanduniId,
      capacity: 5,
      room: 'Lab 01',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: sun1,
      cohortId: cohortCicaId,
      dayOfWeek: 'Sunday',
      startTime: '08:30 AM',
      endTime: '10:30 AM',
      teacherId: nuwanId,
      capacity: 5,
      room: 'Lab 01',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: sun2,
      cohortId: cohortCicaId,
      dayOfWeek: 'Sunday',
      startTime: '10:45 AM',
      endTime: '12:45 PM',
      teacherId: ruwanId,
      capacity: 5,
      room: 'Lab 01',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);

  // Insert Users with assigned sessions
  await db.collection('users').insertMany([
    {
      _id: adminId,
      name: 'Center Administrator',
      email: 'admin@mytec.lk',
      passwordHash: adminPass,
      role: 'admin',
      phone: '077 000 1111',
      isActive: true,
      assignedSessions: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: nuwanId,
      name: 'Mr. Nuwan Perera',
      email: 'nuwan@mytec.lk',
      passwordHash: teacherPass,
      role: 'teacher',
      phone: '077 222 3333',
      isActive: true,
      assignedSessions: [sat1, sun1],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: ruwanId,
      name: 'Mr. Ruwan Perera',
      email: 'ruwan@mytec.lk',
      passwordHash: teacherPass,
      role: 'teacher',
      phone: '077 333 4444',
      isActive: true,
      assignedSessions: [sat2, sun2],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: sanduniId,
      name: 'Ms. Sanduni Silva',
      email: 'sanduni@mytec.lk',
      passwordHash: teacherPass,
      role: 'teacher',
      phone: '077 444 5555',
      isActive: true,
      assignedSessions: [sat3, sat4],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);

  // 5. Students
  const std1Id = new mongoose.Types.ObjectId();
  const std2Id = new mongoose.Types.ObjectId();
  const std3Id = new mongoose.Types.ObjectId();

  await db.collection('students').insertMany([
    {
      _id: std1Id,
      studentNumber: 'TEC-2026-001',
      fullName: 'Kasun Malinda Bandara',
      callingName: 'Kasun',
      phone: '077 123 4567',
      whatsappPhone: '077 123 4567',
      nic: '200112345678',
      guardianName: 'Sunil Bandara',
      guardianPhone: '071 987 6543',
      status: 'active',
      registrationDate: new Date('2026-09-01'),
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: std2Id,
      studentNumber: 'TEC-2026-002',
      fullName: 'Chathurika Sewwandi Perera',
      callingName: 'Chathurika',
      phone: '076 890 1234',
      whatsappPhone: '076 890 1234',
      nic: '200256789123',
      guardianName: 'Kamal Perera',
      guardianPhone: '076 112 2334',
      status: 'active',
      registrationDate: new Date('2026-09-02'),
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: std3Id,
      studentNumber: 'TEC-2026-003',
      fullName: 'Dilshan Ramesh Fernando',
      callingName: 'Dilshan',
      phone: '075 554 3210',
      whatsappPhone: '075 554 3210',
      nic: '200078912345',
      guardianName: 'Anura Fernando',
      guardianPhone: '075 998 8776',
      status: 'active',
      registrationDate: new Date('2026-09-03'),
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);

  // 6. Enrollments
  const enr1Id = new mongoose.Types.ObjectId();
  const enr2Id = new mongoose.Types.ObjectId();
  const enr3Id = new mongoose.Types.ObjectId();

  await db.collection('enrollments').insertMany([
    {
      _id: enr1Id,
      studentId: std1Id,
      cohortId: cohortDitId,
      sessionGroupId: sat1,
      courseFullFee: 30000,
      certificationFee: 2500,
      isCertFeeIncludedInBalance: false,
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: enr2Id,
      studentId: std2Id,
      cohortId: cohortDitId,
      sessionGroupId: sat2,
      courseFullFee: 30000,
      certificationFee: 2500,
      isCertFeeIncludedInBalance: false,
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: enr3Id,
      studentId: std3Id,
      cohortId: cohortCicaId,
      sessionGroupId: sun1,
      courseFullFee: 20000,
      certificationFee: 2000,
      isCertFeeIncludedInBalance: false,
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);

  // 7. Payments
  await db.collection('feepayments').insertMany([
    {
      receiptNumber: 'REC-2026-0001',
      studentId: std1Id,
      enrollmentId: enr1Id,
      paymentType: 'down_payment',
      amount: 10000,
      paymentDate: new Date('2026-09-01'),
      paymentMethod: 'cash',
      referenceNumber: 'CASH-REC-01',
      notes: 'Registration down payment',
      recordedBy: { userId: adminId, userName: 'Center Administrator', role: 'admin' },
      status: 'valid',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      receiptNumber: 'REC-2026-0002',
      studentId: std1Id,
      enrollmentId: enr1Id,
      paymentType: 'monthly_payment',
      targetMonth: '2026-09',
      amount: 6000,
      paymentDate: new Date('2026-09-20'),
      paymentMethod: 'bank_transfer',
      referenceNumber: 'BOC-992144',
      notes: 'September installment',
      recordedBy: { userId: nuwanId, userName: 'Mr. Nuwan Perera', role: 'teacher' },
      status: 'valid',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      receiptNumber: 'REC-2026-0003',
      studentId: std2Id,
      enrollmentId: enr2Id,
      paymentType: 'down_payment',
      amount: 15000,
      paymentDate: new Date('2026-09-02'),
      paymentMethod: 'card',
      referenceNumber: 'CARD-8831',
      notes: 'Initial advance',
      recordedBy: { userId: adminId, userName: 'Center Administrator', role: 'admin' },
      status: 'valid',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      receiptNumber: 'REC-2026-0004',
      studentId: std2Id,
      enrollmentId: enr2Id,
      paymentType: 'monthly_payment',
      targetMonth: '2026-10',
      amount: 15000,
      paymentDate: new Date('2026-10-15'),
      paymentMethod: 'slip',
      referenceNumber: 'COMM-7721',
      notes: 'Final installment',
      recordedBy: { userId: ruwanId, userName: 'Mr. Ruwan Perera', role: 'teacher' },
      status: 'valid',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      receiptNumber: 'REC-2026-0005',
      studentId: std2Id,
      enrollmentId: enr2Id,
      paymentType: 'certification_payment',
      amount: 2500,
      paymentDate: new Date('2026-10-15'),
      paymentMethod: 'cash',
      referenceNumber: 'CERT-013',
      notes: 'Certificate fee settled',
      recordedBy: { userId: adminId, userName: 'Center Administrator', role: 'admin' },
      status: 'valid',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);

  // 8. Exams & Exam Results
  const exam1 = new mongoose.Types.ObjectId();
  const exam2 = new mongoose.Types.ObjectId();

  await db.collection('exams').insertMany([
    {
      _id: exam1,
      name: 'DIT Mid-Term Practical Evaluation',
      cohortId: cohortDitId,
      courseId: ditCourseId,
      examDate: new Date('2026-10-12'),
      totalMarks: 100,
      passMarks: 50,
      status: 'completed',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: exam2,
      name: 'DIT Final Lab Assessment',
      cohortId: cohortDitId,
      courseId: ditCourseId,
      examDate: new Date('2026-10-25'),
      totalMarks: 100,
      passMarks: 50,
      status: 'completed',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);

  await db.collection('examresults').insertMany([
    {
      examId: exam1,
      studentId: std1Id,
      cohortId: cohortDitId,
      marks: 78,
      result: 'pass',
      gradedBy: nuwanId,
      comments: 'Good understanding of computers',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      examId: exam2,
      studentId: std2Id,
      cohortId: cohortDitId,
      marks: 92,
      result: 'pass',
      gradedBy: ruwanId,
      comments: 'Distinction level project implementation',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);

  // 9. Certificates
  await db.collection('certificates').insertMany([
    {
      studentId: std2Id,
      cohortId: cohortDitId,
      certificateNumber: 'MYTEC-DIT-2026-0001',
      status: 'issued',
      issueDate: new Date('2026-10-20'),
      eligibilityCheck: {
        examPassed: true,
        courseFeeSettled: true,
        certFeePaid: true,
      },
      issuedBy: adminId,
      remarks: 'Completed diploma with Distinction.',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      studentId: std1Id,
      cohortId: cohortDitId,
      certificateNumber: 'MYTEC-DIT-2026-0002',
      status: 'prepared',
      issueDate: new Date('2026-10-24'),
      eligibilityCheck: {
        examPassed: true,
        courseFeeSettled: true,
        certFeePaid: true,
      },
      issuedBy: adminId,
      remarks: 'Passed final practical examination.',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);

  // 10. Expenses
  await db.collection('expenses').insertMany([
    {
      category: 'electricity',
      title: 'Monthly Electricity Bill - CEB',
      amount: 14500,
      expenseDate: new Date('2026-10-10'),
      vendorName: 'Ceylon Electricity Board',
      paymentMethod: 'bank_transfer',
      receiptReference: 'CEB-OCT-099',
      recordedBy: adminId,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      category: 'internet',
      title: 'SLT Fiber High-Speed Internet 100Mbps',
      amount: 6800,
      expenseDate: new Date('2026-10-05'),
      vendorName: 'Sri Lanka Telecom',
      paymentMethod: 'card',
      receiptReference: 'SLT-OCT-441',
      recordedBy: adminId,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);

  // 11. Settings
  await db.collection('systemsettings').insertOne({
    targetCohortSize: 20,
    defaultSessionCapacity: 5,
    bundleCertFee: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  console.log('Seeding completed successfully!');
  console.log('Summary:');
  console.log('- Users: admin@mytec.lk, nuwan@mytec.lk, ruwan@mytec.lk, sanduni@mytec.lk');
  console.log('- Courses: 2 (DIT, CICA)');
  console.log('- Cohorts: 2 (DIT-2026-B1, CICA-2026-B2)');
  console.log('- Sessions: 6 weekend slots (4 Sat, 2 Sun)');
  console.log('- Students: 3 (Kasun, Chathurika, Dilshan)');
  console.log('- Certificates: 2');
  console.log('- Exams: 2');

  await mongoose.disconnect();
}

seed().catch(err => {
  console.error('Seeding error:', err);
  process.exit(1);
});
