import { ActorType, AuditActionType } from "../types";

import {
  AuditLogResponseDtoSchema,
  AuditLogStatsSchema,
  PaginatedAuditLogsResponseSchema,
} from "./audit-log-response.dto";
import { CreateAuditLogDtoSchema, CreateAuditLogWithChangesSchema } from "./create-audit-log.dto";
import {
  QUERY_CONSTANTS,
  QueryAuditLogsDtoSchema,
  QueryAuditLogsDtoWithDateValidationSchema,
} from "./query-audit-logs.dto";

describe("DTO schemas coverage", () => {
  it("validates create audit log payload", () => {
    const payload = {
      actor: {
        id: "u-1",
        type: ActorType.USER,
        email: "user@example.com",
        metadata: { team: "sec" },
      },
      action: AuditActionType.CREATE,
      resource: {
        type: "user",
        id: "user-1",
        metadata: { source: "api" },
      },
      metadata: { requestType: "manual" },
      ipAddress: "127.0.0.1",
      userAgent: "jest",
      requestId: "r-1",
      sessionId: "s-1",
      idempotencyKey: "idem-1",
      reason: "seed",
    };

    const result = CreateAuditLogDtoSchema.safeParse(payload);
    expect(result.success).toBe(true);
  });

  it("validates create-with-changes payload", () => {
    const result = CreateAuditLogWithChangesSchema.safeParse({
      actor: { id: "sys", type: ActorType.SYSTEM },
      action: "CUSTOM_ACTION",
      resource: { type: "order", id: "ord-1" },
      before: { status: "pending" },
      after: { status: "approved" },
      options: {
        excludeFields: ["updatedAt"],
        maskFields: ["email"],
        maskStrategy: "partial",
        deepCompare: true,
      },
    });

    expect(result.success).toBe(true);
  });

  it("rejects invalid ip address in create schema", () => {
    const result = CreateAuditLogDtoSchema.safeParse({
      actor: { id: "u-1", type: ActorType.USER },
      action: AuditActionType.UPDATE,
      resource: { type: "user", id: "user-1" },
      ipAddress: "not-an-ip",
    });

    expect(result.success).toBe(false);
  });

  it("rejects invalid actor and invalid enum action in create schema", () => {
    const invalidActor = CreateAuditLogDtoSchema.safeParse({
      actor: { id: "u-1", type: "INVALID" },
      action: AuditActionType.UPDATE,
      resource: { type: "user", id: "user-1" },
    });
    expect(invalidActor.success).toBe(false);

    const invalidActionEnum = CreateAuditLogDtoSchema.safeParse({
      actor: { id: "u-1", type: ActorType.USER },
      action: 42,
      resource: { type: "user", id: "user-1" },
    });
    expect(invalidActionEnum.success).toBe(false);
  });

  it("validates audit log response and paginated response", () => {
    const item = {
      id: "log-1",
      timestamp: new Date(),
      actor: { id: "u-1", type: ActorType.USER },
      action: AuditActionType.UPDATE,
      resource: { type: "user", id: "user-1" },
      changes: { email: { from: "a@x.com", to: "b@x.com" } },
      metadata: { traceId: "t-1" },
    };

    expect(AuditLogResponseDtoSchema.safeParse(item).success).toBe(true);

    const pageResult = PaginatedAuditLogsResponseSchema.safeParse({
      data: [item],
      pagination: { page: 1, limit: 10, total: 1, pages: 1 },
    });
    expect(pageResult.success).toBe(true);

    const stringTimestampResult = AuditLogResponseDtoSchema.safeParse({
      ...item,
      timestamp: new Date().toISOString(),
    });
    expect(stringTimestampResult.success).toBe(true);
  });

  it("validates stats schema", () => {
    const result = AuditLogStatsSchema.safeParse({
      total: 10,
      byAction: { CREATE: 4, UPDATE: 6 },
      byActorType: { USER: 8, SYSTEM: 2 },
      byResourceType: { user: 10 },
      dateRange: {
        start: new Date().toISOString(),
        end: new Date().toISOString(),
      },
    });

    expect(result.success).toBe(true);
  });

  it("validates query dto defaults and constants", () => {
    const result = QueryAuditLogsDtoSchema.safeParse({});
    expect(result.success).toBe(true);

    if (!result.success) {
      return;
    }

    expect(result.data.page).toBe(1);
    expect(result.data.limit).toBe(QUERY_CONSTANTS.DEFAULT_PAGE_SIZE);
  });

  it("rejects invalid date range and invalid sort", () => {
    const dateValidation = QueryAuditLogsDtoWithDateValidationSchema.safeParse({
      startDate: "2026-04-10T10:00:00.000Z",
      endDate: "2026-04-09T10:00:00.000Z",
    });
    expect(dateValidation.success).toBe(false);

    const invalidSort = QueryAuditLogsDtoSchema.safeParse({ sort: "-invalid.field" });
    expect(invalidSort.success).toBe(false);
  });

  it("covers query dto valid sort and date branches", () => {
    const validSort = QueryAuditLogsDtoSchema.safeParse({ sort: "timestamp" });
    expect(validSort.success).toBe(true);

    const actorTypeInvalid = QueryAuditLogsDtoSchema.safeParse({ actorType: "invalid" });
    expect(actorTypeInvalid.success).toBe(false);

    const actionInvalid = QueryAuditLogsDtoSchema.safeParse({ action: 77 });
    expect(actionInvalid.success).toBe(false);

    const dateRangeValid = QueryAuditLogsDtoWithDateValidationSchema.safeParse({
      startDate: new Date("2026-04-09T10:00:00.000Z"),
      endDate: new Date("2026-04-10T10:00:00.000Z"),
    });
    expect(dateRangeValid.success).toBe(true);

    const singleDate = QueryAuditLogsDtoWithDateValidationSchema.safeParse({
      startDate: "2026-04-10T10:00:00.000Z",
    });
    expect(singleDate.success).toBe(true);
  });
});
