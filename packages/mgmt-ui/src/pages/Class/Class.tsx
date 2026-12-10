import {IconCloudUpload, IconDownload, IconLink, IconPlus, IconX} from "@tabler/icons";
import {ParseResult} from "papaparse";
import {useState} from "react";
import * as React from 'react';
import {
    Drawer,
    Button, TextInput,
    Group, Divider,
} from '@mantine/core';
import { Dropzone, MIME_TYPES } from '@mantine/dropzone';
import { useForm } from '@mantine/form';
import { showNotification } from '@mantine/notifications';
import * as papa from 'papaparse'
import {StatsGroup} from "../../components/data/StatsGroup/StatsGroup";
import {PageHeader} from "../../components/navigation/PageHeader/PageHeader";
import {Table, Item} from "./Table";
import {buildReport, isEmail, isOnRoster, ParsedFile, readRoster, RosterUploadResult} from "./roster";
import {Upload, UploadWindow} from "./UploadWindow";

/**
 * MemberItem
 */
export type MemberItem = Item

export type {RosterRow, RosterUploadResult} from "./roster"

/**
 * ClassProps
 */
export type ClassProps = {
    loading: boolean
    displayName: string
    description: string
    members: MemberItem[]
    percentageOfAccountsCreated: number
    numberOfBadgesEarned: number
    numberOfLessonsCompleted: number

    onBackClick: () => void;
    /**
     * Adds people to the class. For a file upload `onProgress` is passed too: the page then shows the progress
     * and, from the returned result, what happened. Without it (the manual form), the app reports the outcome.
     */
    onCreateMembers: (members: MemberItem[], onProgress?: (done: number, total: number) => void) => void | Promise<RosterUploadResult | void>;
    onDeleteMember: (student: MemberItem) => void;
    onChangeUserRole: (user: MemberItem, role: string | null) => void;
    onCopyLinkClick: () => void;
    onExportDataClick: () => void;

}

/**
 * Class. Chrome (header, actions, stat bar, table) is restyled to match the redesigned educator
 * sidebar/shell. Students are added from a drawer (CSV bulk upload or manual entry); a file upload
 * shows its progress and results in UploadWindow.
 * @param props
 * @constructor
 */
export const Class = (props: ClassProps) => {
    const [opened, setOpened] = useState(false);
    const [upload, setUpload] = useState<Upload | null>(null);

    const uploadFiles = async (files: ParsedFile<MemberItem>[]) => {
        const {toAdd, skipped, fileError} = readRoster(files, props.members)
        if (!toAdd.length) {
            setUpload({status: "finished", report: buildReport(skipped, undefined, fileError)})
            return
        }

        setUpload({status: "uploading", done: 0, total: toAdd.length})
        try {
            const result = await props.onCreateMembers(toAdd, (done, total) => setUpload({status: "uploading", done, total})) as RosterUploadResult | undefined
            // an app that returns nothing reports the outcome itself
            setUpload(result ? {status: "finished", report: buildReport(skipped, result)} : null)
        } catch (e) {
            setUpload({status: "error"})
        }
    }

    return (
        <>
            <Drawer
                opened={opened}
                onClose={() => setOpened(false)}
                title="Add students"
                padding="xl"
                size="xl"
            >
                <DropzoneButton {...props} close={() => setOpened(false)} onFiles={uploadFiles} />
            </Drawer>

            <UploadWindow upload={upload} onClose={() => setUpload(null)} />

            <div className="flex flex-col gap-5 px-4 py-8">
                <PageHeader
                    onBackClick={props.onBackClick}
                    title={props.displayName || "Class"}
                    description={props.description}
                    actions={!props.loading && (
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => setOpened(true)}
                                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                            >
                                <IconPlus size={13} stroke={2} />
                                Add students
                            </button>
                            <button
                                type="button"
                                onClick={props.onCopyLinkClick}
                                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                            >
                                <IconLink size={13} stroke={2} />
                                Copy class link
                            </button>
                            <button
                                type="button"
                                onClick={props.onExportDataClick}
                                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-gold-400 to-[#f5c300] px-3.5 py-2 text-xs font-bold text-dark-blue-400 shadow-[0_3px_12px_rgba(255,212,77,0.35)]"
                            >
                                <IconDownload size={13} stroke={2} />
                                Export data (.csv)
                            </button>
                        </div>
                    )}
                />

                <StatsGroup data={[
                    {
                        title: "# OF STUDENTS",
                        value: props.members.filter(a => !a.isAdmin).length,
                    },
                    {
                        title: "ACCOUNT CREATION",
                        value: props.percentageOfAccountsCreated,
                        unit: "%",
                    },
                    {
                        title: "BADGES EARNED",
                        value: props.numberOfBadgesEarned,
                    },
                    {
                        title: "LESSONS COMPLETED",
                        value: props.numberOfLessonsCompleted,
                    },
                ]}/>

                <Table
                    loading={props.loading}
                    items={props.members}
                    onDelete={props.onDeleteMember}
                    onRoleChange={props.onChangeUserRole}
                />
            </div>
        </>
    )
}

const readFile = (file: File) => new Promise<ParseResult<MemberItem>>((resolve, reject) => {
    papa.parse<MemberItem, File>(file, {
        header: true,
        dynamicTyping: true,
        // empty rows are ignored by readRoster, so that row numbers still match the file
        skipEmptyLines: false,
        worker: true,
        complete: resolve,
        error: reject,
    })
})

const DropzoneButton = (props: ClassProps & {close: () => void, onFiles: (files: ParsedFile<MemberItem>[]) => void}) => {
    const form = useForm({
        initialValues: {
            classId: '',
            userId: '',
            email: '',
            givenName: '',
            familyName: '',
            avatar: '',
            role: '',
            readonly: false,
            lastActivity: null,
            hasAccount: false,
            lessonsCompleted: 0,
            badgesEarned: 0,
            href: "",
            isAdmin: false,
        },

        validate: {
            email: (value) => {
                if (!isEmail(value)) {
                    return 'Invalid email'
                }
                return isOnRoster(value, props.members) ? 'Already in this class' : null
            },
        },
    });
    const openRef = React.useRef<() => void>(null);
    const [loading, setLoading] = React.useState(false)
    const onDrop = (acceptedFiles: File[]) => {
        setLoading(true)
        Promise.all(acceptedFiles.map(readFile))
            .then((files) => {
                setLoading(false)
                props.close()
                props.onFiles(files)
            })
            .catch(() => {
                setLoading(false)
                showNotification({
                    title: 'Unable to read that file.',
                    message: "Please check it and try again.",
                    autoClose: false,
                })
            })
    }

    return (
        <div className="flex flex-col gap-4">
            <Dropzone
                loading={loading}
                openRef={openRef}
                onDrop={onDrop}
                accept={[MIME_TYPES.csv]}
                maxSize={5 * 1024 ** 2}
            >
                <div style={{ pointerEvents: 'none' }}>
                    <Group position="center">
                        <IconCloudUpload size={50} stroke={1.5} />
                    </Group>

                    <p className="mt-6 text-center text-lg font-bold text-dark-blue-400">Upload multiple</p>
                    <p className="mt-2 text-center text-sm text-slate-400">
                        Drag&apos;n&apos;drop files here to upload. We can accept only <i>.csv</i> files that
                        are less than 5mb in size.
                    </p>
                </div>
            </Dropzone>

            <div className="flex justify-center">
                <button
                    type="button"
                    onClick={() => openRef.current?.()}
                    className="rounded-full bg-dark-blue-400 px-6 py-2.5 text-xs font-bold text-white"
                >
                    Select file
                </button>
            </div>

            <Divider label="or" labelPosition="center" my="md" variant="dashed"/>

            <form onSubmit={form.onSubmit(() => {
                const values = form.values
                form.reset()
                props.close()
                props.onCreateMembers && props.onCreateMembers([values])
            })}>
                <div className="flex flex-col gap-3">
                    <TextInput
                        withAsterisk
                        label="Email"
                        placeholder="Email"
                        {...form.getInputProps('email')}
                    />
                    <Group grow>
                        <TextInput
                            label="Given name"
                            placeholder="Given name"
                            {...form.getInputProps('givenName')}
                        />
                        <TextInput
                            label="Family name"
                            placeholder="Family name"
                            {...form.getInputProps('familyName')}
                        />
                    </Group>
                    <button
                        type="submit"
                        className="mt-2 rounded-lg bg-dark-blue-400 px-4 py-2.5 text-xs font-bold text-white"
                    >
                        Submit
                    </button>
                </div>
            </form>
        </div>
    );
}
