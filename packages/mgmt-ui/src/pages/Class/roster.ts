/**
 * The rules for uploading a class roster: which rows of a file can be added, why the others can't, and the
 * report that is shown, and downloaded, afterwards.
 */
import * as papa from "papaparse"

/**
 * One person in a roster
 */
export type RosterRow = {
    email: string
    givenName: string
    familyName: string
}

/**
 * What the app did with the people it was asked to add
 */
export type RosterUploadResult = {
    added: number
    alreadyInClass: number
    /** people whose email was not accepted */
    invalid: RosterRow[]
    /** people who could not be saved; uploading them again may work */
    failed: RosterRow[]
}

/**
 * Rows left out before the app saw them
 */
export type SkippedRows = {
    alreadyInClass: number
    /** rows with a missing or invalid email, and where each one is in the file */
    invalid: (RosterRow & { row: number })[]
}

/**
 * A person who was not added, and why
 */
export type RosterProblem = RosterRow & { row?: number, reason: string }

/**
 * Everything that happened to an upload
 */
export type RosterReport = {
    added: number
    alreadyInClass: number
    problems: RosterProblem[]
    /** set when nothing could be read from the file */
    fileError?: string
}

type Row = { email?: unknown, givenName?: unknown, familyName?: unknown }

/**
 * A CSV file as read
 */
export type ParsedFile<T extends Row = Row> = { data: T[], meta: { fields?: string[] } }

// the CSV reader turns a number-like cell into a number and an empty one into null
const text = (value: unknown) => value === null || value === undefined ? "" : String(value).trim()

// spreadsheets often export an empty row as ",,,"
const isBlank = (value: unknown): boolean => Array.isArray(value) ? value.every(isBlank) : text(value) === ""

export const isEmail = (value: string) => /^\S+@\S+$/.test(value)

export const isOnRoster = (email: string, members: { email: string }[]) =>
    members.some((member) => member.email?.toLowerCase() === email.toLowerCase())

/**
 * Splits the rows of the chosen files into those to add and those to leave out
 */
export const readRoster = <T extends Row>(files: ParsedFile<T>[], members: { email: string }[]) => {
    const toAdd: (T & { email: string })[] = []
    const skipped: SkippedRows = {alreadyInClass: 0, invalid: []}

    files.forEach((file) => file.data.forEach((row, index) => {
        if (Object.values(row).every(isBlank)) {
            return
        }

        const email = text(row.email)
        if (!isEmail(email)) {
            // row 1 of the file is the column names
            skipped.invalid.push({email, givenName: text(row.givenName), familyName: text(row.familyName), row: index + 2})
        } else if (isOnRoster(email, members)) {
            skipped.alreadyInClass += 1
        } else {
            toAdd.push({...row, email})
        }
    }))

    let fileError: string | undefined
    if (!toAdd.length && !skipped.alreadyInClass && !skipped.invalid.length) {
        fileError = "That file has no students in it."
    } else if (!files.some((file) => file.meta.fields?.includes("email"))) {
        fileError = 'That file has no "email" column. Its first row should name the columns: email, givenName, familyName.'
    }

    return {toAdd, skipped, fileError}
}

const NOTHING_SENT: RosterUploadResult = {added: 0, alreadyInClass: 0, invalid: [], failed: []}

/**
 * Combines the rows that were left out with what the app says happened to the rest
 */
export const buildReport = (skipped: SkippedRows, result = NOTHING_SENT, fileError?: string): RosterReport => ({
    added: result.added,
    alreadyInClass: skipped.alreadyInClass + result.alreadyInClass,
    problems: [
        ...skipped.invalid.map((person) => ({...person, reason: person.email ? "Email not valid" : "No email"})),
        ...result.invalid.map((person) => ({...person, reason: "Email not valid"})),
        ...result.failed.map((person) => ({...person, reason: "Couldn't be saved, try again"})),
    ],
    fileError,
})

export const reportHeadline = ({added, problems, fileError}: RosterReport) => {
    if (fileError) {
        return "No students were added"
    }
    if (problems.length) {
        const missed = problems.length === 1 ? "1 row wasn't added" : `${problems.length} rows weren't added`
        return added ? `Roster uploaded, but ${missed}` : missed
    }
    return added ? "Roster uploaded" : "No new students"
}

export const describePerson = ({email, givenName, familyName, row}: RosterProblem) =>
    [[givenName, familyName].filter(Boolean).join(" "), email].filter(Boolean).join(", ") || `Row ${row}`

/**
 * The people who were not added, as a file that can be corrected and uploaded again
 */
export const problemsToCsv = (problems: RosterProblem[]) => papa.unparse(
    problems.map(({email, givenName, familyName, reason}) => ({email, givenName, familyName, reason})),
    // stops a spreadsheet running a cell that starts with "=" as a formula
    {escapeFormulae: true},
)
