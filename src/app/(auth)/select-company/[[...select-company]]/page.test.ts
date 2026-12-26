/** Creating a company must never lead to a second "create a company" form. */
import { beforeEach, expect, it, vi } from "vitest";

const TaskChooseOrganization = () => null;
const OrganizationList = () => null;
const auth = vi.fn();
const hasOpenCompany = vi.fn();
vi.mock("@clerk/nextjs", () => ({ TaskChooseOrganization, OrganizationList }));
vi.mock("@clerk/nextjs/server", () => ({ auth }));
vi.mock("@/auth/session", () => ({ hasOpenCompany }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));

const { default: SelectCompanyPage } = await import("./page");

beforeEach(() => vi.resetAllMocks());

it("asks a new user to name their company", async () => {
  auth.mockResolvedValue({ userId: "user_1", sessionStatus: "pending" });
  expect((await SelectCompanyPage()).type).toBe(TaskChooseOrganization);
});

it("goes straight to the app once the company exists, instead of asking again", async () => {
  auth.mockResolvedValue({ userId: "user_1", sessionStatus: "active" });
  hasOpenCompany.mockResolvedValue(true);
  await expect(SelectCompanyPage()).rejects.toThrow("redirect /app");
});

it("offers the list when the active company can't be opened", async () => {
  auth.mockResolvedValue({ userId: "user_1", sessionStatus: "active" });
  hasOpenCompany.mockResolvedValue(false);
  expect((await SelectCompanyPage()).type).toBe(OrganizationList);
});
