import type { NextFunction, Request, Response } from "express";
import {
  listNotifications,
  retryNotification,
} from "../services/notification.service";

export async function listNotificationsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
    const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 20;

    console.log("[NotificationController] listNotificationsController:", {
      status,
      page,
      limit,
    });
    const result = await listNotifications({ status, page, limit });
    console.log("[NotificationController] Returning count:", result.notifications.length);

    return res.status(200).json({
      success: true,
      message: "Notifications fetched successfully",
      data: result.notifications,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function retryNotificationController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const notificationId = Number(req.params.id);
    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid notification ID is required",
      });
    }

    console.log("[NotificationController] retryNotificationController for id:", notificationId);
    const result = await retryNotification(notificationId);
    console.log("[NotificationController] Retry succeeded:", result.message);

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result.notification,
    });
  } catch (error) {
    return next(error);
  }
}
