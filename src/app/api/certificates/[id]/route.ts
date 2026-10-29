import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Certificate, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();
    const certificate = await Certificate.findById(params.id)
      .populate("studentId", "fullName studentNumber")
      .populate("cohortId", "cohortCode")
      .lean();

    if (!certificate) {
      return NextResponse.json({ error: "Certificate record not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, certificate });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch certificate" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Only administrators can edit certificates." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { certificateNumber, issueDate, status, remarks } = body;

    await connectToDatabase();

    const cert = await Certificate.findById(params.id);
    if (!cert) {
      return NextResponse.json({ error: "Certificate record not found" }, { status: 404 });
    }

    if (certificateNumber !== undefined) cert.certificateNumber = certificateNumber.trim();
    if (issueDate !== undefined) cert.issueDate = issueDate ? new Date(issueDate) : undefined;
    if (status !== undefined) cert.status = status;
    if (remarks !== undefined) cert.remarks = remarks.trim();

    await cert.save();

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "update",
      targetCollection: "certificates",
      targetId: cert._id,
      details: `Updated certificate #${cert.certificateNumber} (Status: ${cert.status})`,
    });

    return NextResponse.json({
      success: true,
      message: `Certificate #${cert.certificateNumber} updated successfully`,
      certificate: cert,
    });
  } catch (error: any) {
    console.error("PATCH /api/certificates/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update certificate" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Only administrators can delete certificate records." },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const cert = await Certificate.findById(params.id);
    if (!cert) {
      return NextResponse.json({ error: "Certificate record not found" }, { status: 404 });
    }

    await Certificate.findByIdAndDelete(params.id);

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "delete",
      targetCollection: "certificates",
      targetId: params.id,
      details: `Deleted certificate record #${cert.certificateNumber}`,
    });

    return NextResponse.json({
      success: true,
      message: `Certificate record #${cert.certificateNumber} deleted successfully`,
    });
  } catch (error: any) {
    console.error("DELETE /api/certificates/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete certificate" },
      { status: 500 }
    );
  }
}
