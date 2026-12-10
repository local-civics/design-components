import {buildReport, describePerson, problemsToCsv, readRoster, reportHeadline} from "./roster"

const members = [{email: "here@school.test"}]
const file = (data: any[], fields = ["email", "givenName", "familyName"]) => ({data, meta: {fields}})

describe("readRoster", () => {
    it("keeps new students and records why each other row was left out", () => {
        const {toAdd, skipped, fileError} = readRoster([file([
            {email: "new@school.test", givenName: "Ana"},
            {email: "Here@School.test", givenName: "Ben"},
            {email: "cam.school.test", givenName: "Cam"},
            {email: null, givenName: "Dee", familyName: "Park"},
            {email: null, givenName: null, grade: 9},
        ])], members)

        expect(toAdd).toEqual([{email: "new@school.test", givenName: "Ana"}])
        expect(skipped).toEqual({
            alreadyInClass: 1,
            invalid: [
                {email: "cam.school.test", givenName: "Cam", familyName: "", row: 4},
                {email: "", givenName: "Dee", familyName: "Park", row: 5},
                {email: "", givenName: "", familyName: "", row: 6},
            ],
        })
        expect(fileError).toBeUndefined()
    })

    it("ignores empty rows", () => {
        const {toAdd, skipped} = readRoster([file([
            {email: null, givenName: null},
            {email: "", givenName: " "},
            {email: null, __parsed_extra: [null, null]},
            {email: "new@school.test"},
        ])], members)

        expect(toAdd).toHaveLength(1)
        expect(skipped).toEqual({alreadyInClass: 0, invalid: []})
    })

    it("trims spaces around an email instead of rejecting it", () => {
        expect(readRoster([file([{email: " new@school.test "}])], members).toAdd).toEqual([{email: "new@school.test"}])
    })

    it("reads several files as one upload", () => {
        const {toAdd} = readRoster([file([{email: "a@school.test"}]), file([{email: "b@school.test"}])], members)

        expect(toAdd.map((person) => person.email)).toEqual(["a@school.test", "b@school.test"])
    })

    it("says when the file has no email column", () => {
        expect(readRoster([file([{Email: "a@school.test"}], ["Email"])], members).fileError).toContain('no "email" column')
    })

    it("says when the file is empty", () => {
        expect(readRoster([file([])], members).fileError).toBe("That file has no students in it.")
    })
})

describe("buildReport", () => {
    const skipped = {alreadyInClass: 1, invalid: [{email: "", givenName: "Dee", familyName: "Park", row: 5}]}

    it("combines what was left out with what the app reports", () => {
        const report = buildReport(skipped, {
            added: 3,
            alreadyInClass: 2,
            invalid: [{email: "bad@school", givenName: "Eli", familyName: "Stone"}],
            failed: [{email: "unlucky@school.test", givenName: "Fay", familyName: "Wu"}],
        })

        expect(report.added).toBe(3)
        expect(report.alreadyInClass).toBe(3)
        expect(report.problems.map(({givenName, reason}) => [givenName, reason])).toEqual([
            ["Dee", "No email"],
            ["Eli", "Email not valid"],
            ["Fay", "Couldn't be saved, try again"],
        ])
    })

    it("works when nothing was sent to be added", () => {
        expect(buildReport(skipped)).toMatchObject({added: 0, alreadyInClass: 1})
    })
})

describe("reportHeadline", () => {
    const report = (added: number, problems = 0, fileError?: string) =>
        reportHeadline({added, alreadyInClass: 0, problems: Array(problems).fill({}), fileError})

    it("sums up the upload", () => {
        expect(report(3)).toBe("Roster uploaded")
        expect(report(3, 2)).toBe("Roster uploaded, but 2 rows weren't added")
        expect(report(0, 1)).toBe("1 row wasn't added")
        expect(report(0)).toBe("No new students")
        expect(report(0, 4, "no column")).toBe("No students were added")
    })
})

describe("describePerson", () => {
    const person = {email: "", givenName: "", familyName: "", reason: ""}

    it("uses whatever the row has", () => {
        expect(describePerson({...person, givenName: "Cam", familyName: "Reyes", email: "cam"})).toBe("Cam Reyes, cam")
        expect(describePerson({...person, givenName: "Dee"})).toBe("Dee")
        expect(describePerson({...person, row: 6})).toBe("Row 6")
    })
})

describe("problemsToCsv", () => {
    it("lists each person with the reason, under the same column names the upload reads", () => {
        expect(problemsToCsv([
            {email: "cam.school.test", givenName: "Cam", familyName: "Reyes", row: 4, reason: "Email not valid"},
            {email: "fay@school.test", givenName: "Fay", familyName: "Wu", reason: "Couldn't be saved, try again"},
        ])).toBe([
            "email,givenName,familyName,reason",
            "cam.school.test,Cam,Reyes,Email not valid",
            'fay@school.test,Fay,Wu,"Couldn\'t be saved, try again"',
        ].join("\r\n"))
    })

    it("stops a spreadsheet treating a cell as a formula", () => {
        expect(problemsToCsv([{email: "", givenName: "=1+1", familyName: "", reason: "No email"}])).toContain(`"'=1+1"`)
    })
})
