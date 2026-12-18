import { describe, expect, it } from "vitest";
import { accountList, checkNewAccountName, pickAccount, DEFAULT_ACCOUNT, MAX_ACCOUNTS } from "../lib/accounts";
import { exportFilename } from "../lib/export";
import { celebrationKey } from "../lib/target";

describe("accountList", () => {
  it("always has Main Account first, even when nothing is saved yet", () => {
    expect(accountList([])).toEqual(["Main Account"]);
  });
  it("puts Main Account first, drops blanks and repeats, keeps the rest in order", () => {
    expect(accountList(["Account 2", "Main Account", "", "Account 2", "Account 3"])).toEqual(["Main Account", "Account 2", "Account 3"]);
  });
});

describe("checkNewAccountName", () => {
  const existing = ["Main Account"];
  it("tidies spaces", () => {
    expect(checkNewAccountName("  Account   2 ", existing)).toEqual({ name: "Account 2" });
  });
  it("refuses an empty name", () => {
    expect(checkNewAccountName("   ", existing)).toHaveProperty("error");
  });
  it("refuses a name that is already used, ignoring capitals", () => {
    expect(checkNewAccountName("main account", existing)).toHaveProperty("error");
  });
  it("refuses a very long name", () => {
    expect(checkNewAccountName("x".repeat(31), existing)).toHaveProperty("error");
  });
  it("refuses more than the maximum number of accounts", () => {
    const many = Array.from({ length: MAX_ACCOUNTS }, (_, i) => `A${i}`);
    expect(checkNewAccountName("One more", many)).toHaveProperty("error");
  });
});

describe("pickAccount", () => {
  const list = ["Main Account", "Account 2"];
  it("uses the remembered account when it still exists", () => expect(pickAccount("Account 2", list)).toBe("Account 2"));
  it("falls back to Main Account when it was never saved or no longer exists", () => {
    expect(pickAccount(null, list)).toBe(DEFAULT_ACCOUNT);
    expect(pickAccount("Gone", list)).toBe(DEFAULT_ACCOUNT);
  });
});

describe("per-account file name and celebration memory", () => {
  const day = new Date(2026, 10, 5);
  it("keeps the original file name for Main Account", () => expect(exportFilename(day)).toBe("daybook-export-2026-11-05.csv"));
  it("adds the account name for another account", () => expect(exportFilename(day, "Account 2")).toBe("daybook-export-account-2-2026-11-05.csv"));
  it("keeps Main Account's celebration key unchanged and gives other accounts their own", () => {
    expect(celebrationKey(2026, 10)).toBe("daybook-celebrated-2026-11");
    expect(celebrationKey(2026, 10, "Account 2")).toBe("daybook-celebrated-2026-11-Account 2");
  });
});
