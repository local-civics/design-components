import {summarize} from "./Breakdown";
import {Item} from "./shared";

const item = (over: Partial<Item>): Item => ({
    entryId: "e", revision: 1, userId: "u", studentName: "Student", status: "verified", activityDate: "2026-11-01",
    hostName: "Host", activityType: "Internship", minutes: 60, ...over,
})

const civic = {pathwayId: "civic", pathwayTitle: "Civic Readiness"}

describe("summarize: which categories the pathway requires (ENG-2282)", () => {
    it("marks only the categories the pathway requires", () => {
        const {byPathway} = summarize([
            item({entryId: "1", ...civic, categoryId: "2b", categoryName: "Service-Learning", categoryRequired: true}),
            item({entryId: "2", ...civic, categoryId: "2d", categoryName: "Work-based Learning"}),
        ])
        const rows = byPathway[0].requirements
        expect(rows.map((r) => [r.label, !!r.required])).toEqual([["Service-Learning", true], ["Work-based Learning", false]])
    })

    it("a pathway whose linked categories are all optional has no required row", () => {
        const {byPathway} = summarize([item({...civic, categoryId: "2d", categoryName: "Work-based Learning"})])
        expect(byPathway[0].requirements.some((r) => r.required)).toBe(false)
    })

    it("one required entry marks the category even when other entries in it are not flagged", () => {
        const {byPathway} = summarize([
            item({entryId: "1", ...civic, categoryId: "2b", categoryName: "Service-Learning"}),
            item({entryId: "2", ...civic, categoryId: "2b", categoryName: "Service-Learning", categoryRequired: true, status: "pending"}),
        ])
        expect(byPathway[0].requirements).toEqual([
            {key: "2b", label: "Service-Learning", approved: 60, pending: 60, required: true},
        ])
    })

    it("ignores a required flag on hours that have no category, and labels them 'No specific category'", () => {
        const {byPathway} = summarize([item({...civic, categoryRequired: true})])
        expect(byPathway[0].requirements).toEqual([{key: "none", label: "No specific category", approved: 60, pending: 0}])
    })

    it("names an unnamed category 'Category'", () => {
        const {byPathway} = summarize([item({...civic, categoryId: "x"})])
        expect(byPathway[0].requirements[0].label).toBe("Category")
    })
})
