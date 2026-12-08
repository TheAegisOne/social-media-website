import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  MessageSquareWarning,
  Upload,
} from 'lucide-react';
import {
  assignEditingRequest,
  createEditingRequest,
  customerReviewEditingRequest,
  updateEditingStatus,
  uploadEditedVideoVersion,
} from '../../lib/firestoreService';
import type { EditingRequest, TaskStatus, UserProfile } from '../../types/domain';

interface VideoEditingWorkspaceProps {
  currentUser: UserProfile;
  editingRequests: EditingRequest[];
  editors: UserProfile[];
}

export const VideoEditingWorkspace: React.FC<VideoEditingWorkspaceProps> = ({
  currentUser,
  editingRequests,
  editors,
}) => {
  const isCustomer = currentUser.role === 'customer';
  const isOwnerOrManager =
    currentUser.role === 'owner' ||
    Boolean(currentUser.isSuperAdmin) ||
    currentUser.role === 'manager';
  const isEditor = currentUser.role === 'video_editor' || isOwnerOrManager;

  // Customer create state
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [deadline, setDeadline] = useState('');
  const [rawFiles, setRawFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Selected request detail
  const [selectedId, setSelectedId] = useState<string | null>(editingRequests[0]?.id ?? null);
  const selected = editingRequests.find((r) => r.id === selectedId) || editingRequests[0] || null;

  // Editor upload state
  const [editedFile, setEditedFile] = useState<File | null>(null);
  const [versionNotes, setVersionNotes] = useState('');
  const [uploadingVersion, setUploadingVersion] = useState(false);

  // Customer revision note
  const [revisionNote, setRevisionNote] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !instructions.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const created = await createEditingRequest({
        customer: currentUser,
        title,
        instructions,
        files: rawFiles,
        deadline,
      });
      setTitle('');
      setInstructions('');
      setDeadline('');
      setRawFiles([]);
      setSelectedId(created.id);
      setFeedback('Editing request saved and raw media uploaded securely.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to submit editing request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadFinalCut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !editedFile) return;
    setUploadingVersion(true);
    setFeedback(null);
    try {
      await uploadEditedVideoVersion({
        request: selected,
        file: editedFile,
        notes: versionNotes,
        actor: currentUser,
      });
      setEditedFile(null);
      setVersionNotes('');
      setFeedback('Offline-edited video uploaded for customer review.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to upload edited video.');
    } finally {
      setUploadingVersion(false);
    }
  };

  const handleCustomerDecision = async (approve: boolean) => {
    if (!selected) return;
    if (!approve && !revisionNote.trim()) {
      setFeedback('Please enter specific revision notes before requesting changes.');
      return;
    }
    setFeedback(null);
    try {
      await customerReviewEditingRequest({
        request: selected,
        approve,
        revisionNote,
        customer: currentUser,
      });
      setRevisionNote('');
      setFeedback(
        approve
          ? 'Video approved and marked Completed.'
          : 'Revision requested and logged for your assigned human editor.'
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save review decision.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4">
        <p className="text-xs font-medium text-cyan-400">
          Human Video Editing Department · Offline Production Workflow
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">Manual Video Editing &amp; Revisions</h1>
        <p className="mt-1 text-xs text-slate-400">
          All video edits are crafted manually offline by assigned human editors. Upload original
          footage, preview delivered cuts, and approve or request revisions with full version
          history.
        </p>
      </div>

      {feedback && (
        <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-4 py-2.5 text-xs text-cyan-200">
          {feedback}
        </div>
      )}

      {/* Customer New Request Form */}
      {isCustomer && (
        <form
          onSubmit={handleSubmitRequest}
          className="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:grid-cols-12"
        >
          <div className="lg:col-span-12">
            <h2 className="text-sm font-semibold text-white">Submit New Video Editing Request</h2>
          </div>

          <div className="lg:col-span-5">
            <label className="block text-xs font-medium text-slate-300">Reel / Video Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Skincare Routine Reel #12"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-300">
              Preferred Delivery Date
            </label>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-slate-300">
              Upload Original Videos / Photos
            </label>
            <input
              type="file"
              multiple
              accept="video/*,image/*,audio/*"
              onChange={(e) => setRawFiles(Array.from(e.target.files || []))}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-blue-600 file:px-2.5 file:py-1 file:text-xs file:text-white"
            />
          </div>

          <div className="lg:col-span-9">
            <label className="block text-xs font-medium text-slate-300">
              Editing Instructions (cuts, captions, pacing, music mood, references)
            </label>
            <textarea
              rows={3}
              required
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Include timestamps, Hinglish caption style, B-roll cues, or paste an Editor Brief from AI Content Studio..."
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] p-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-end lg:col-span-3">
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
            >
              <Upload className="h-4 w-4" />
              <span>{submitting ? 'Uploading...' : 'Submit Editing Request'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Request Queue + Detail Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Request List */}
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-4 lg:col-span-4">
          <h2 className="text-sm font-semibold text-white">
            Editing Queue ({editingRequests.length})
          </h2>
          {editingRequests.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No editing requests found.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {editingRequests.map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => setSelectedId(req.id)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    selected?.id === req.id
                      ? 'border-blue-500 bg-blue-950/30'
                      : 'border-white/10 bg-[#080C17] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-white">{req.title}</span>
                    <span className="shrink-0 text-[11px] font-medium text-cyan-300">
                      {req.status}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {req.customerName} · {req.assignedEditorName || 'Unassigned'}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                    {req.rawFiles?.length || 0} raw · {req.editedVersions?.length || 0} edited
                    versions
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Selected Request Inspector */}
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-8">
          {!selected ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              Select an editing request to inspect files, versions, and review controls.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-cyan-400">
                    <Film className="h-3.5 w-3.5" />
                    <span>{selected.status}</span>
                    <span aria-hidden="true">·</span>
                    <span>Customer: {selected.customerName}</span>
                  </div>
                  <h3 className="mt-1 text-xl font-bold text-white">{selected.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Assigned Human Editor: {selected.assignedEditorName || 'Awaiting Manager Assignment'}
                    {selected.deadline ? ` · Target Date: ${selected.deadline}` : ''}
                  </p>
                </div>

                {/* Owner / Manager Editor Assignment */}
                {isOwnerOrManager && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selected.assignedEditorId || ''}
                      onChange={(e) => {
                        const ed = editors.find((u) => u.uid === e.target.value);
                        if (!ed) return;
                        assignEditingRequest({
                          requestId: selected.id,
                          editorUid: ed.uid,
                          editorName: ed.displayName,
                          deadline: selected.deadline,
                          actor: currentUser,
                        });
                      }}
                      className="rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="">Assign Human Editor...</option>
                      {editors.map((ed) => (
                        <option key={ed.uid} value={ed.uid}>
                          {ed.displayName} ({ed.employeeId || 'Editor'})
                        </option>
                      ))}
                    </select>

                    <select
                      value={selected.status}
                      onChange={(e) =>
                        updateEditingStatus(selected.id, e.target.value as TaskStatus)
                      }
                      className="rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-cyan-300"
                    >
                      {[
                        'Pending',
                        'In Progress',
                        'Under Review',
                        'Revision Requested',
                        'Completed',
                        'Needs Attention',
                      ].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Instructions */}
              <div>
                <h4 className="text-xs font-semibold text-slate-300">Editing Instructions</h4>
                <p className="mt-1.5 whitespace-pre-wrap rounded-lg border border-white/[0.06] bg-[#080C17] p-3 text-sm text-slate-200">
                  {selected.instructions}
                </p>
              </div>

              {/* Original Raw Uploads */}
              <div>
                <h4 className="text-xs font-semibold text-slate-300">
                  Original Uploaded Media ({selected.rawFiles?.length || 0})
                </h4>
                {!selected.rawFiles?.length ? (
                  <p className="mt-1.5 text-xs text-slate-500">No raw files attached.</p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selected.rawFiles.map((f, idx) => (
                      <a
                        key={idx}
                        href={f.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-xs text-slate-200 hover:border-blue-500/50"
                      >
                        <Download className="h-3.5 w-3.5 text-blue-400" />
                        <span className="max-w-[200px] truncate">{f.name}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Offline-Edited Delivered Versions */}
              <div>
                <h4 className="text-xs font-semibold text-slate-300">
                  Human-Edited Delivered Versions ({selected.editedVersions?.length || 0})
                </h4>
                {!selected.editedVersions?.length ? (
                  <p className="mt-1.5 text-xs text-slate-500">
                    No edited cut uploaded yet. Once your human editor finishes offline editing, the
                    preview will appear here.
                  </p>
                ) : (
                  <div className="mt-2 space-y-3">
                    {selected.editedVersions.map((ver, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-white/10 bg-[#080C17] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-white">
                            Version v{ver.version || idx + 1} · {ver.name}
                          </span>
                          <span className="text-slate-400">
                            Uploaded by {ver.uploadedBy || 'Human Editor'} ·{' '}
                            {new Date(ver.uploadedAt).toLocaleString()}
                          </span>
                        </div>
                        {ver.notes && (
                          <p className="mt-1 text-xs text-slate-400">Editor notes: {ver.notes}</p>
                        )}
                        <video
                          controls
                          src={ver.url}
                          className="mt-3 max-h-80 w-full rounded-lg bg-black"
                        />
                        <div className="mt-2">
                          <a
                            href={ver.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:underline"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Download Final Video</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Editor Final Video Upload Form */}
              {isEditor && selected.status !== 'Completed' && (
                <form
                  onSubmit={handleUploadFinalCut}
                  className="space-y-3 rounded-lg border border-blue-500/25 bg-blue-950/15 p-4"
                >
                  <div className="text-xs font-semibold text-blue-200">
                    Human Editor Upload — Deliver Offline-Edited Video
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="file"
                      required
                      accept="video/*"
                      onChange={(e) => setEditedFile(e.target.files?.[0] || null)}
                      className="rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-slate-300"
                    />
                    <input
                      type="text"
                      value={versionNotes}
                      onChange={(e) => setVersionNotes(e.target.value)}
                      placeholder="Delivery notes (e.g. color graded + Hinglish captions)"
                      className="rounded-lg border border-white/10 bg-[#080C17] px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={uploadingVersion || !editedFile}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
                  >
                    {uploadingVersion ? 'Uploading Cut...' : 'Upload Edited Version for Review'}
                  </button>
                </form>
              )}

              {/* Customer Approval or Revision Request */}
              {isCustomer &&
                selected.editedVersions?.length > 0 &&
                selected.status !== 'Completed' && (
                  <div className="space-y-3 rounded-lg border border-purple-500/25 bg-purple-950/15 p-4">
                    <div className="text-xs font-semibold text-purple-200">
                      Customer Quality Review &amp; Approval
                    </div>
                    <textarea
                      rows={2}
                      value={revisionNote}
                      onChange={(e) => setRevisionNote(e.target.value)}
                      placeholder="If requesting a revision, specify exact timestamps or changes..."
                      className="w-full rounded-lg border border-white/10 bg-[#080C17] p-2.5 text-xs text-white"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleCustomerDecision(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-500"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve &amp; Mark Completed</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCustomerDecision(false)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/30 px-4 py-2 text-xs font-medium text-amber-200 hover:bg-amber-900/40"
                      >
                        <MessageSquareWarning className="h-3.5 w-3.5" />
                        <span>Request Revision</span>
                      </button>
                    </div>
                  </div>
                )}

              {/* Revision History */}
              {selected.revisionHistory?.length > 0 && (
                <div className="border-t border-white/10 pt-3">
                  <h4 className="text-xs font-semibold text-slate-300">Revision History</h4>
                  <div className="mt-2 space-y-2">
                    {selected.revisionHistory.map((rev, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-white/[0.06] bg-[#080C17] px-3 py-2 text-xs"
                      >
                        <div className="text-slate-200">{rev.note}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {rev.requestedBy} · {new Date(rev.createdAt).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
