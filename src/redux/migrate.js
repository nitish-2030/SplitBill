import { nanoid } from "@reduxjs/toolkit";
import { CATEGORIES, SPLIT_TYPES, computeSplits, toLocalDateISO } from "../utils/settle";

export const V1_STORAGE_KEY = "splitbill:v1";
export const V2_STORAGE_KEY = "splitbill:v2";

export function createEmptyV2State() {
  return {
    version: 2,
    groups: {},
  };
}

/**
 * Validate a v2 state object.
 */
export function isValidV2State(data) {
  if (!data || typeof data !== "object" || data.version !== 2) return false;
  if (!data.groups || typeof data.groups !== "object" || Array.isArray(data.groups)) {
    return false;
  }

  for (const [key, group] of Object.entries(data.groups)) {
    if (!group || typeof group !== "object") return false;
    if (typeof group.id !== "string" || !group.id || group.id !== key) return false;
    if (typeof group.name !== "string") return false;
    if (typeof group.currency !== "string") return false;
    if (typeof group.createdAt !== "number" || !Number.isFinite(group.createdAt)) {
      return false;
    }

    if (!Array.isArray(group.members)) return false;
    const memberIds = new Set();
    for (const member of group.members) {
      if (!member || typeof member !== "object") return false;
      if (typeof member.id !== "string" || !member.id || memberIds.has(member.id)) {
        return false;
      }
      if (typeof member.name !== "string" || !member.name.trim()) return false;
      if (member.upi !== undefined && typeof member.upi !== "string") return false;
      memberIds.add(member.id);
    }

    if (!Array.isArray(group.expenses)) return false;
    for (const exp of group.expenses) {
      if (!exp || typeof exp !== "object") return false;
      if (typeof exp.id !== "string" || !exp.id) return false;
      if (typeof exp.description !== "string" || !exp.description.trim()) return false;
      if (!Number.isInteger(exp.amountPaise) || exp.amountPaise <= 0) return false;
      if (typeof exp.paidById !== "string" || !memberIds.has(exp.paidById)) return false;
      if (!SPLIT_TYPES.includes(exp.splitType)) return false;
      if (!CATEGORIES.includes(exp.category)) return false;
      if (typeof exp.date !== "string" || !exp.date) return false;
      if (typeof exp.createdAt !== "number" || typeof exp.updatedAt !== "number") {
        return false;
      }

      if (!exp.splits || typeof exp.splits !== "object" || Array.isArray(exp.splits)) {
        return false;
      }
      let splitSum = 0;
      const splitEntries = Object.entries(exp.splits);
      if (splitEntries.length === 0) return false;
      for (const [mid, share] of splitEntries) {
        if (!memberIds.has(mid)) return false;
        if (!Number.isInteger(share) || share < 0) return false;
        splitSum += share;
      }
      if (splitSum !== exp.amountPaise) return false;
    }

    if (!Array.isArray(group.payments)) return false;
    for (const payment of group.payments) {
      if (!payment || typeof payment !== "object") return false;
      if (typeof payment.id !== "string" || !payment.id) return false;
      if (typeof payment.fromId !== "string" || !memberIds.has(payment.fromId)) {
        return false;
      }
      if (typeof payment.toId !== "string" || !memberIds.has(payment.toId)) {
        return false;
      }
      if (payment.fromId === payment.toId) return false;
      if (!Number.isInteger(payment.amountPaise) || payment.amountPaise <= 0) return false;
      if (typeof payment.date !== "string" || !payment.date) return false;
      if (typeof payment.createdAt !== "number") return false;
    }
  }

  return true;
}

/**
 * Migrate Day 3 v1 state ({ groupName, members: string[], expenses }) to v2.
 */
export function migrateV1ToV2(old) {
  if (!old || typeof old !== "object" || !Array.isArray(old.members)) {
    return createEmptyV2State();
  }

  const members = [];
  const nameToId = new Map();
  const lowerNameToId = new Map();

  for (const rawName of old.members) {
    if (typeof rawName !== "string") continue;
    const trimmed = rawName.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (lowerNameToId.has(lower)) continue;

    const id = nanoid();
    members.push({ id, name: trimmed });
    nameToId.set(rawName, id);
    nameToId.set(trimmed, id);
    lowerNameToId.set(lower, id);
  }

  if (members.length === 0) {
    return createEmptyV2State();
  }

  const resolveMemberId = (name) => {
    if (typeof name !== "string") return undefined;
    return nameToId.get(name) ?? lowerNameToId.get(name.trim().toLowerCase());
  };

  const oldExpenses = Array.isArray(old.expenses) ? old.expenses : [];
  const expenses = [];
  let earliestTime = Date.now();

  for (const exp of oldExpenses) {
    if (!exp || typeof exp !== "object") continue;
    const description = String(exp.description ?? "").trim();
    const amountPaise = Math.round((Number(exp.amount) || 0) * 100);
    const paidById = resolveMemberId(exp.paidBy);
    if (!description || !Number.isInteger(amountPaise) || amountPaise <= 0 || !paidById) {
      continue;
    }

    const splitSet = new Set(
      (Array.isArray(exp.splitAmong) ? exp.splitAmong : [])
        .map(resolveMemberId)
        .filter(Boolean)
    );
    // Preserve member order as v1 computeBalances did
    const participants = members
      .map((m) => m.id)
      .filter((id) => splitSet.has(id));
    if (participants.length === 0) continue;

    const splitResult = computeSplits({
      amountPaise,
      splitType: "equal",
      participants,
    });
    if (!splitResult.ok) continue;

    const createdAt =
      typeof exp.createdAt === "number" && Number.isFinite(exp.createdAt)
        ? exp.createdAt
        : Date.now();
    if (createdAt < earliestTime) earliestTime = createdAt;

    expenses.push({
      id: typeof exp.id === "string" && exp.id ? exp.id : nanoid(),
      description,
      amountPaise,
      paidById,
      splitType: "equal",
      splits: splitResult.splits,
      category: "other",
      date: toLocalDateISO(createdAt),
      createdAt,
      updatedAt: createdAt,
    });
  }

  const groupId = nanoid();
  const groupName = String(old.groupName ?? "").trim() || "My Group";

  return {
    version: 2,
    groups: {
      [groupId]: {
        id: groupId,
        name: groupName,
        currency: "INR",
        createdAt: earliestTime,
        members,
        expenses,
        payments: [],
      },
    },
  };
}

/**
 * Load persisted state from localStorage inside try/catch.
 * Prefers splitbill:v2, falls back to migrating splitbill:v1 without deleting it.
 */
export function loadPersisted(storage) {
  try {
    const store = storage ?? globalThis?.localStorage;
    if (!store) return createEmptyV2State();

    const rawV2 = store.getItem(V2_STORAGE_KEY);
    if (rawV2) {
      const parsedV2 = JSON.parse(rawV2);
      if (isValidV2State(parsedV2)) {
        return parsedV2;
      }
    }

    const rawV1 = store.getItem(V1_STORAGE_KEY);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1);
      const migrated = migrateV1ToV2(parsedV1);
      if (isValidV2State(migrated)) {
        return migrated;
      }
    }

    return createEmptyV2State();
  } catch {
    return createEmptyV2State();
  }
}
