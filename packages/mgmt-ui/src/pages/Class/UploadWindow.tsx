import * as React from "react";
import {Modal, Progress} from "@mantine/core";
import {IconAlertTriangle, IconCircleCheck, IconCircleX, IconDownload} from "@tabler/icons";
import {describePerson, problemsToCsv, reportHeadline, RosterProblem, RosterReport} from "./roster";

/**
 * Where a roster upload has got to
 */
export type Upload =
    | { status: "uploading", done: number, total: number }
    | { status: "finished", report: RosterReport }
    | { status: "error" }

const students = (count: number) => `${count} student${count === 1 ? "" : "s"}`

const downloadProblems = (problems: RosterProblem[]) => {
    // the leading byte order mark makes Excel read accented names correctly
    const url = URL.createObjectURL(new Blob(["﻿" + problemsToCsv(problems)], {type: "text/csv;charset=utf-8;"}))
    const link = document.createElement("a")
    link.href = url
    link.download = "students-not-added.csv"
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
}

const Heading = ({upload}: { upload: Upload }) => {
    let icon = null
    let label = "Uploading your roster"

    if (upload.status === "error") {
        icon = <IconCircleX size={26} className="shrink-0 text-red-600"/>
        label = "The upload didn't finish"
    }
    if (upload.status === "finished") {
        icon = upload.report.problems.length || upload.report.fileError
            ? <IconAlertTriangle size={26} className="shrink-0 text-amber-600"/>
            : <IconCircleCheck size={26} className="shrink-0 text-green-600"/>
        label = reportHeadline(upload.report)
    }

    return <span className="flex items-center gap-2.5 text-lg font-extrabold text-dark-blue-400">{icon}{label}</span>
}

const DoneButton = ({onClick}: { onClick: () => void }) => (
    <button type="button" onClick={onClick} className="rounded-lg bg-dark-blue-400 px-6 py-2.5 text-xs font-bold text-white">
        Done
    </button>
)

const Count = ({value, label, tone}: { value: number, label: string, tone: string }) => (
    <div className={`rounded-lg px-3 py-2.5 ${tone}`}>
        <p className="m-0 text-2xl font-extrabold">{value}</p>
        <p className="m-0 text-xs font-bold">{label}</p>
    </div>
)

const Uploading = ({done, total}: { done: number, total: number }) => (
    <div className="flex flex-col gap-3" role="status">
        {/* a sliver of bar before the first update, so it doesn't look stuck */}
        <Progress value={Math.max(5, total ? (done / total) * 100 : 0)} size="lg" radius="xl" striped animate/>
        <p className="m-0 text-sm font-bold text-dark-blue-400">{done} of {students(total)}</p>
        <p className="m-0 text-sm text-slate-500">Keep this page open until it finishes.</p>
    </div>
)

const Results = ({report, onClose}: { report: RosterReport, onClose: () => void }) => {
    const {added, alreadyInClass, problems, fileError} = report
    const missed = !fileError && problems.length > 0

    return (
        <div className="flex flex-col gap-4">
            {fileError ? <p className="m-0 text-sm text-slate-600">{fileError}</p> : (
                <div className="grid grid-cols-3 gap-2">
                    <Count value={added} label="Added" tone="bg-green-50 text-green-700"/>
                    <Count value={alreadyInClass} label="Already in class" tone="bg-slate-100 text-slate-600"/>
                    <Count value={problems.length} label="Not added" tone={missed ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}/>
                </div>
            )}

            {missed && (
                <>
                    <ul className="m-0 max-h-60 list-none overflow-y-auto rounded-lg border border-solid border-slate-200 p-0">
                        {problems.map((problem, index) => (
                            <li key={index} className="flex justify-between gap-3 border-0 border-b border-solid border-slate-100 px-3 py-2 text-sm last:border-b-0">
                                <span className="break-all text-dark-blue-400">{describePerson(problem)}</span>
                                <span className="shrink-0 text-slate-500">{problem.reason}</span>
                            </li>
                        ))}
                    </ul>
                    <p className="m-0 text-sm text-slate-500">Download these rows, correct them, then upload that file.</p>
                </>
            )}

            <div className="flex justify-end gap-2">
                {missed && (
                    <button
                        type="button"
                        onClick={() => downloadProblems(problems)}
                        className="flex items-center gap-1.5 rounded-lg border border-solid border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                        <IconDownload size={14} stroke={2}/>
                        Download CSV
                    </button>
                )}
                <DoneButton onClick={onClose}/>
            </div>
        </div>
    )
}

/**
 * UploadWindow. Opens when a roster file is chosen: shows progress while the students are added, then what
 * happened, with a download of anyone who wasn't added.
 */
export const UploadWindow = (props: { upload: Upload | null, onClose: () => void }) => {
    const {upload, onClose} = props
    if (!upload) {
        return null
    }

    const uploading = upload.status === "uploading"

    return (
        <Modal
            opened
            onClose={onClose}
            centered
            size="lg"
            title={<Heading upload={upload}/>}
            withCloseButton={!uploading}
            closeOnEscape={!uploading}
            // a stray click shouldn't throw away the results
            closeOnClickOutside={false}
        >
            {upload.status === "uploading" && <Uploading done={upload.done} total={upload.total}/>}
            {upload.status === "finished" && <Results report={upload.report} onClose={onClose}/>}
            {upload.status === "error" && (
                <div className="flex flex-col gap-4">
                    <p className="m-0 text-sm text-slate-600">
                        Some students may not have been added. Check the class list, then upload the file again. Nobody
                        will be added twice.
                    </p>
                    <div className="flex justify-end"><DoneButton onClick={onClose}/></div>
                </div>
            )}
        </Modal>
    )
}
