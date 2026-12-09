import { summarizeHours } from "./HoursBreakdown";

const entry = (over: object) => ({
  status: "verified" as const,
  minutes: 60,
  activityType: "Internship",
  pathwayId: "arts",
  pathwayTitle: "Arts",
  ...over,
});

describe("summarizeHours: which categories the pathway requires (ENG-2282)", () => {
  it("marks only the categories the pathway requires", () => {
    const { byPathway } = summarizeHours([
      entry({ categoryId: "3a", categoryName: "Studio Hours", categoryRequired: true }),
      entry({ categoryId: "3b", categoryName: "Gallery Visits" }),
    ]);
    // Equal hours sort by name.
    expect(byPathway[0].requirements.map((r) => [r.label, !!r.required])).toEqual([
      ["Gallery Visits", false],
      ["Studio Hours", true],
    ]);
  });

  it("a pathway whose linked categories are all optional has no required row", () => {
    const { byPathway } = summarizeHours([entry({ categoryId: "3b", categoryName: "Gallery Visits" })]);
    expect(byPathway[0].requirements.some((r) => r.required)).toBe(false);
  });

  it("ignores a required flag on hours with no category, and labels them 'No specific category'", () => {
    const { byPathway } = summarizeHours([entry({ categoryRequired: true })]);
    expect(byPathway[0].requirements).toEqual([{ key: "none", label: "No specific category", approved: 60, pending: 0 }]);
  });

  it("names an unnamed category 'Category'", () => {
    const { byPathway } = summarizeHours([entry({ categoryId: "x" })]);
    expect(byPathway[0].requirements[0].label).toBe("Category");
  });
});
