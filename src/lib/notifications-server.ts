import { prisma } from "@/lib/prisma";

export type NotificationType =
  | "MESSAGE"
  | "JOB_APPLICATION"
  | "APPLICATION_STATUS"
  | "URGENT_BROADCAST"
  | "SYSTEM";

export type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  titleNe: string;
  message: string;
  messageNe: string;
  createdAt: string;
  isRead: boolean;
  link?: string | null;
  conversationId?: string;
  senderName?: string;
  senderPhoto?: string | null;
  senderRole?: string;
  senderPhone?: string | null;
  senderVerified?: boolean;
  jobId?: string;
  jobTitle?: string;
  proposedRate?: number | null;
};

export async function fetchUserNotificationsForUser(userId: string): Promise<{
  notifications: NotificationItem[];
  unreadCount: number;
}> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        workerProfile: { select: { id: true } },
      },
    });

    if (!user) {
      return { notifications: [], unreadCount: 0 };
    }

    const items: NotificationItem[] = [];
    const isWorkerUser = user.role === "WORKER" || !!user.workerProfile;

    const [recentMessages, applicationsOnMyJobs, myApplications, urgentJobs, stored] =
      await Promise.all([
        // 1. Text Messages received by this user (exclude audioUrl base64 blobs)
        prisma.message.findMany({
          where: { receiverId: user.id },
          orderBy: { createdAt: "desc" },
          take: 15,
          select: {
            id: true,
            content: true,
            isRead: true,
            createdAt: true,
            conversationId: true,
            sender: {
              select: {
                role: true,
                phone: true,
                email: true,
                workerProfile: {
                  select: { name: true, profilePhotoUrl: true, kycStatus: true },
                },
                recruiterProfile: {
                  select: { name: true, profilePhotoUrl: true, kycStatus: true },
                },
              },
            },
            conversation: {
              select: {
                jobId: true,
                job: { select: { title: true } },
              },
            },
          },
        }),

        // 2. Job Applications (For Recruiters)
        prisma.application.findMany({
          where: {
            job: { recruiterId: user.id },
          },
          orderBy: { createdAt: "desc" },
          take: 12,
          select: {
            id: true,
            jobId: true,
            status: true,
            proposedRate: true,
            createdAt: true,
            job: { select: { title: true, budget: true } },
            worker: {
              select: {
                email: true,
                workerProfile: { select: { name: true } },
              },
            },
          },
        }),

        // 3. Application Status Updates (For Workers)
        isWorkerUser
          ? prisma.application.findMany({
              where: {
                workerId: user.id,
                status: { not: "APPLIED" },
              },
              orderBy: { updatedAt: "desc" },
              take: 10,
              select: {
                id: true,
                jobId: true,
                status: true,
                updatedAt: true,
                job: { select: { title: true } },
              },
            })
          : Promise.resolve([]),

        // 4. Urgent Gigs Broadcasted in Nepal
        isWorkerUser
          ? prisma.job.findMany({
              where: {
                urgency: "URGENT",
                status: "OPEN",
                createdAt: {
                  gte: new Date(Date.now() - 48 * 60 * 60 * 1000),
                },
              },
              orderBy: { createdAt: "desc" },
              take: 4,
              select: {
                id: true,
                title: true,
                address: true,
                budget: true,
                createdAt: true,
              },
            })
          : Promise.resolve([]),

        // 5. Stored Notification records from DB
        prisma.notification
          .findMany({
            where: { userId: user.id },
            orderBy: { createdAt: "desc" },
            take: 100,
            select: {
              id: true,
              type: true,
              title: true,
              titleNe: true,
              message: true,
              messageNe: true,
              isRead: true,
              link: true,
              createdAt: true,
            },
          })
          .catch(() => []),
      ]);

    const readMarkerPrefix = `marker:${user.id}:`;
    const readMarkerIds = new Set<string>();
    for (const st of stored) {
      if (st.isRead) {
        if (st.id.startsWith(readMarkerPrefix)) {
          readMarkerIds.add(st.id.slice(readMarkerPrefix.length));
        } else {
          readMarkerIds.add(st.id);
        }
      }
    }

    for (const m of recentMessages) {
      const senderName =
        m.sender.workerProfile?.name ||
        m.sender.recruiterProfile?.name ||
        m.sender.email.split("@")[0] ||
        "User";
      const senderPhoto =
        m.sender.workerProfile?.profilePhotoUrl ||
        m.sender.recruiterProfile?.profilePhotoUrl ||
        null;
      const isVerified =
        m.sender.workerProfile?.kycStatus === "VERIFIED" ||
        m.sender.recruiterProfile?.kycStatus === "VERIFIED";

      items.push({
        id: `msg-${m.id}`,
        type: "MESSAGE",
        title: `Message from ${senderName}`,
        titleNe: `${senderName} बाट नयाँ सन्देश`,
        message: m.content || "🎙️ Voice note",
        messageNe: m.content || "🎙️ भ्वाइस नोट",
        createdAt: m.createdAt.toISOString(),
        isRead: m.isRead,
        conversationId: m.conversationId,
        senderName,
        senderPhoto,
        senderPhone: m.sender.phone,
        senderRole: m.sender.role,
        senderVerified: isVerified,
        link: "/dashboard",
        jobId: m.conversation?.jobId || undefined,
        jobTitle: m.conversation?.job?.title || undefined,
      });
    }

    for (const app of applicationsOnMyJobs) {
      const workerName =
        app.worker.workerProfile?.name ||
        app.worker.email.split("@")[0] ||
        "Skilled Worker";

      const isRead = app.status !== "APPLIED" || readMarkerIds.has(`app-${app.id}`);

      items.push({
        id: `app-${app.id}`,
        type: "JOB_APPLICATION",
        title: `New Applicant: ${app.job.title}`,
        titleNe: `नयाँ आवेदन: ${app.job.title}`,
        message: `${workerName} applied with proposed rate Rs. ${app.proposedRate || app.job.budget || "Negotiable"}.`,
        messageNe: `${workerName} ले रु. ${app.proposedRate || app.job.budget || "सहमति अनुसार"} मा आवेदन दिनुभयो।`,
        createdAt: app.createdAt.toISOString(),
        isRead,
        jobId: app.jobId,
        jobTitle: app.job.title,
        proposedRate: app.proposedRate,
        link: "/dashboard",
      });
    }

    for (const app of myApplications) {
      const isAccepted = app.status === "ACCEPTED";
      const isRead = readMarkerIds.has(`app-status-${app.id}`);

      items.push({
        id: `app-status-${app.id}`,
        type: "APPLICATION_STATUS",
        title: isAccepted ? "Application Accepted! 🎉" : `Application Status: ${app.status}`,
        titleNe: isAccepted ? "आवेदन स्वीकृत भयो! 🎉" : `आवेदन स्थिति: ${app.status}`,
        message: isAccepted
          ? `Your proposal for "${app.job.title}" was accepted by recruiter! Tap to coordinate.`
          : `Your application for "${app.job.title}" has been updated to ${app.status.toLowerCase()}.`,
        messageNe: isAccepted
          ? `"${app.job.title}" को लागि तपाईंको आवेदन स्वीकृत भयो! अब कुरा सुरु गर्नुहोस्।`
          : `"${app.job.title}" को आवेदन स्थिति: ${app.status}`,
        createdAt: app.updatedAt.toISOString(),
        isRead,
        jobId: app.jobId,
        jobTitle: app.job.title,
        link: "/dashboard",
      });
    }

    for (const job of urgentJobs) {
      const isRead = readMarkerIds.has(`urgent-${job.id}`);

      items.push({
        id: `urgent-${job.id}`,
        type: "URGENT_BROADCAST",
        title: `🚨 Urgent Gig: ${job.title}`,
        titleNe: `🚨 आपतकालीन काम: ${job.title}`,
        message: `Location: ${job.address} • Budget Rs. ${job.budget || "Negotiable"}`,
        messageNe: `स्थान: ${job.address} • बजेट रु. ${job.budget || "सहमति अनुसार"}`,
        createdAt: job.createdAt.toISOString(),
        isRead,
        jobId: job.id,
        jobTitle: job.title,
        link: "/jobs",
      });
    }

    for (const st of stored) {
      if (
        st.id.startsWith("marker:") ||
        st.id.startsWith("app-") ||
        st.id.startsWith("urgent-")
      ) {
        continue;
      }
      if (st.type === "MESSAGE") {
        continue;
      }
      if (
        st.type === "JOB_APPLICATION" &&
        (st.title === "New Job Applicant! 💼" ||
          st.titleNe === "नयाँ कामदारको आवेदन! 💼")
      ) {
        continue;
      }
      if (
        st.type === "APPLICATION_STATUS" &&
        (st.title === "Application Accepted! 🎉" ||
          st.title === "Application Update")
      ) {
        continue;
      }
      if (
        st.type === "URGENT_BROADCAST" &&
        !st.title.includes("Urgent Gig Alert")
      ) {
        continue;
      }

      items.push({
        id: st.id,
        type: st.type as NotificationType,
        title: st.title,
        titleNe: st.titleNe || st.title,
        message: st.message,
        messageNe: st.messageNe || st.message,
        createdAt: st.createdAt.toISOString(),
        isRead: st.isRead,
        link: st.link,
      });
    }

    items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const uniqueMap = new Map<string, NotificationItem>();
    for (const item of items) {
      if (!uniqueMap.has(item.id)) {
        uniqueMap.set(item.id, item);
      }
    }

    const uniqueList = Array.from(uniqueMap.values()).slice(0, 30);
    const unreadCount = uniqueList.filter((i) => !i.isRead).length;

    return {
      notifications: uniqueList,
      unreadCount,
    };
  } catch (err) {
    console.error("Error fetching notifications:", err);
    return { notifications: [], unreadCount: 0 };
  }
}
