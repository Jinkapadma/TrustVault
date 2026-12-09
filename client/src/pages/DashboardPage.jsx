import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Share2 } from 'lucide-react';
import DashboardSidebar from '../components/DashboardSidebar';
import DashboardTopbar from '../components/DashboardTopbar';
import DashboardOverviewCard from '../components/DashboardOverviewCard';
import DocumentUploadCard from '../components/DocumentUploadCard';
import StorageUsageCard from '../components/StorageUsageCard';
import DocumentListCard from '../components/DocumentListCard';
import SharedWithMeCard from '../components/SharedWithMeCard';
import MySharesCard from '../components/MySharesCard';
import AuditLogCard from '../components/AuditLogCard';
import SecurityCenterCard from '../components/SecurityCenterCard';
import SettingsCard from '../components/SettingsCard';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import ShareDocumentModal from '../components/ShareDocumentModal';
import ChangePermissionModal from '../components/ChangePermissionModal';
import RevokeAccessModal from '../components/RevokeAccessModal';
import {
  logoutUser,
  listDocuments,
  listSharedWithMe,
  listMyShares,
  updateSharePermission,
  revokeShare,
  downloadDocumentBlob,
  deleteDocument,
  extractErrorMessage,
  extractSyncErrorMessage,
} from '../services/api';

const PAGE_HEADERS = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Overview of your secure workspace and recent activity',
  },
  'my-documents': {
    title: 'My Documents',
    subtitle: 'Manage your uploaded documents securely',
  },
  'shared-with-me': {
    title: 'Shared With Me',
    subtitle: 'Documents shared with your account using explicit permissions',
  },
  'my-shares': {
    title: 'My Shared Documents',
    subtitle: 'Control recipient permissions and revoke access immediately',
  },
  'audit-log': {
    title: 'Audit Log',
    subtitle: 'Immutable record of authentication and document events',
  },
  'security-center': {
    title: 'Security Center',
    subtitle: 'Isolated security testing and G1-G5 gate verification',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Account details, session protection, and storage configuration',
  },
};

export default function DashboardPage({ user, onLoggedOut, onOpenAuditDocs }) {
  const [activeTab, setActiveTab] = useState('my-documents');
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Owned Documents State
  const [documents, setDocuments] = useState([]);
  const [sortBy, setSortBy] = useState('newest');
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 8,
    total: 0,
    totalPages: 1,
  });
  const [storageInfo, setStorageInfo] = useState(null);
  const [isLoadingDocs, setIsLoadingDocs] = useState(true);

  // Shared With Me State
  const [sharedWithMe, setSharedWithMe] = useState([]);
  const [sharedWithMePagination, setSharedWithMePagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [isLoadingSharedWithMe, setIsLoadingSharedWithMe] = useState(true);

  // My Shares State
  const [myShares, setMyShares] = useState([]);
  const [mySharesSummary, setMySharesSummary] = useState({
    total: 0,
    active: 0,
    revoked: 0,
  });
  const [mySharesStatusFilter, setMySharesStatusFilter] = useState('ALL');
  const [isLoadingMyShares, setIsLoadingMyShares] = useState(true);

  const [docsError, setDocsError] = useState('');
  const [docsNotice, setDocsNotice] = useState('');

  // Modal & Action States
  const [previewState, setPreviewState] = useState({
    document: null,
    canDownload: true,
  });
  const [downloadingId, setDownloadingId] = useState('');
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState(null);
  const [deletingId, setDeletingId] = useState('');

  const [shareModalState, setShareModalState] = useState({
    isOpen: false,
    document: null,
  });
  const [permissionModalShare, setPermissionModalShare] = useState(null);
  const [isUpdatingPermission, setIsUpdatingPermission] = useState(false);
  const [revokeModalShare, setRevokeModalShare] = useState(null);
  const [isRevokingShare, setIsRevokingShare] = useState(false);

  const loadDocuments = useCallback(
    async (page = 1, nextSort = sortBy) => {
      setIsLoadingDocs(true);
      try {
        const data = await listDocuments({ page, limit: 8, sort: nextSort });
        setDocuments(data.documents || []);
        setPagination(
          data.pagination || { page, limit: 8, total: 0, totalPages: 1 }
        );
        setStorageInfo(data.storage || null);
      } catch (err) {
        setDocsError(
          extractSyncErrorMessage(err, 'Unable to load your documents.')
        );
      } finally {
        setIsLoadingDocs(false);
      }
    },
    [sortBy]
  );

  const loadSharedWithMe = useCallback(async (page = 1) => {
    setIsLoadingSharedWithMe(true);
    try {
      const data = await listSharedWithMe({ page, limit: 10 });
      setSharedWithMe(data.shares || []);
      setSharedWithMePagination(
        data.pagination || { page, limit: 10, total: 0, totalPages: 1 }
      );
    } catch (err) {
      setDocsError(
        extractSyncErrorMessage(err, 'Unable to load documents shared with you.')
      );
    } finally {
      setIsLoadingSharedWithMe(false);
    }
  }, []);

  const loadMyShares = useCallback(
    async (statusFilter = mySharesStatusFilter) => {
      setIsLoadingMyShares(true);
      try {
        const status = statusFilter === 'ALL' ? undefined : statusFilter;
        const data = await listMyShares({ page: 1, limit: 30, status });
        setMyShares(data.shares || []);
        if (data.summary) {
          setMySharesSummary(data.summary);
        }
      } catch (err) {
        setDocsError(
          extractSyncErrorMessage(err, 'Unable to load your shared documents.')
        );
      } finally {
        setIsLoadingMyShares(false);
      }
    },
    [mySharesStatusFilter]
  );

  useEffect(() => {
    loadDocuments(1, 'newest');
    loadSharedWithMe(1);
    loadMyShares('ALL');
  }, [loadDocuments, loadSharedWithMe, loadMyShares]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setDocsError('');
    if (tab === 'my-documents' || tab === 'dashboard') {
      loadDocuments(pagination.page, sortBy);
    }
    if (tab === 'shared-with-me' || tab === 'dashboard') {
      loadSharedWithMe(sharedWithMePagination.page);
    }
    if (tab === 'my-shares' || tab === 'dashboard') {
      loadMyShares(mySharesStatusFilter);
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setDocsError('');
    setIsLoggingOut(true);

    try {
      await logoutUser();
      onLoggedOut();
    } catch (err) {
      setDocsError(
        extractSyncErrorMessage(err, 'Failed to sign out. Please try again.')
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleDownload = async (doc) => {
    if (downloadingId) return;
    setDocsError('');
    setDocsNotice('');
    setDownloadingId(doc.id);

    try {
      const blob = await downloadDocumentBlob(doc.id);
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = doc.originalName || 'document';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (err) {
      const message = await extractErrorMessage(
        err,
        'Unable to download document.'
      );
      setDocsError(message);
    } finally {
      setDownloadingId('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteDoc || deletingId) return;
    const targetDoc = confirmDeleteDoc;
    setDocsError('');
    setDocsNotice('');
    setDeletingId(targetDoc.id);

    try {
      await deleteDocument(targetDoc.id);
      setConfirmDeleteDoc(null);
      setDocsNotice(`"${targetDoc.originalName}" was deleted permanently.`);
      const nextPage =
        documents.length === 1 && pagination.page > 1
          ? pagination.page - 1
          : pagination.page;
      await Promise.all([
        loadDocuments(nextPage, sortBy),
        loadMyShares(mySharesStatusFilter),
      ]);
    } catch (err) {
      setDocsError(
        extractSyncErrorMessage(err, 'Unable to delete document. Please try again.')
      );
    } finally {
      setDeletingId('');
    }
  };

  const handleShareSuccess = async (share) => {
    setDocsError('');
    setDocsNotice(
      `"${share.document?.originalName}" shared with ${share.sharedWith?.email} (${
        share.permission === 'VIEW_AND_DOWNLOAD' ? 'View and Download' : 'View Only'
      }).`
    );
    await loadMyShares(mySharesStatusFilter);
  };

  const handleConfirmPermissionChange = async (newPermission) => {
    if (!permissionModalShare || isUpdatingPermission) return;
    const docId = permissionModalShare.document?.id;
    const shareId = permissionModalShare.id;
    setDocsError('');
    setDocsNotice('');
    setIsUpdatingPermission(true);

    try {
      const updated = await updateSharePermission({
        documentId: docId,
        shareId,
        permission: newPermission,
      });
      setPermissionModalShare(null);
      setDocsNotice(
        `Permission for ${updated.sharedWith?.email} updated to ${
          updated.permission === 'VIEW_AND_DOWNLOAD'
            ? 'View and Download'
            : 'View Only'
        }.`
      );
      await loadMyShares(mySharesStatusFilter);
    } catch (err) {
      setDocsError(
        extractSyncErrorMessage(err, 'Unable to update sharing permission.')
      );
    } finally {
      setIsUpdatingPermission(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeModalShare || isRevokingShare) return;
    const docId = revokeModalShare.document?.id;
    const shareId = revokeModalShare.id;
    const recipientEmail = revokeModalShare.sharedWith?.email;
    setDocsError('');
    setDocsNotice('');
    setIsRevokingShare(true);

    try {
      await revokeShare({ documentId: docId, shareId });
      setRevokeModalShare(null);
      setDocsNotice(`Access revoked immediately for ${recipientEmail}.`);
      await loadMyShares(mySharesStatusFilter);
    } catch (err) {
      setDocsError(
        extractSyncErrorMessage(err, 'Unable to revoke document access.')
      );
    } finally {
      setIsRevokingShare(false);
    }
  };

  const activeShareCount = mySharesSummary.active;
  const headerMeta = PAGE_HEADERS[activeTab] || PAGE_HEADERS['my-documents'];

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-[#EAF2FA] text-[#102A43]">
      <DashboardSidebar
        activeTab={activeTab}
        onSelectTab={handleTabChange}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        <DashboardTopbar
          user={user}
          sharedCount={sharedWithMePagination.total}
          searchQuery={globalSearchQuery}
          onSearchChange={(val) => {
            setGlobalSearchQuery(val);
            if (activeTab !== 'audit-log' && val.trim().length > 0) {
              setActiveTab('audit-log');
            }
          }}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onSelectTab={handleTabChange}
          onLogout={handleLogout}
        />

        <div className="flex-1 overflow-y-auto">
          <main className="w-[94%] max-w-[1680px] mx-auto px-2 sm:px-4 lg:px-6 py-7 sm:py-9 flex flex-col gap-7">
          {activeTab !== 'audit-log' && activeTab !== 'security-center' && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h1 className="text-[32px] sm:text-[36px] font-extrabold text-[#071F3B] tracking-tight leading-tight">
                  {headerMeta.title}
                </h1>
                <p className="text-[15.5px] sm:text-[16.5px] text-[#52677D] font-medium">
                  {headerMeta.subtitle}
                </p>
              </div>

              {activeTab === 'my-shares' && (
                <button
                  type="button"
                  disabled={documents.length === 0}
                  onClick={() => setShareModalState({ isOpen: true, document: null })}
                  className="tv-btn-hover self-start sm:self-auto inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-full bg-[#00B8AD] hover:bg-[#009E95] text-white text-[15.5px] font-semibold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  <span>Share Document</span>
                </button>
              )}
            </div>
          )}

          {docsError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 shadow-xs"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span className="min-w-0 flex-1">{docsError}</span>
            </div>
          )}

          {docsNotice && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-[#8ACBC5] bg-[#EFF9F8] px-4 py-3 text-sm text-[#0B2240] shadow-xs"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#149184]" />
              <span className="min-w-0 flex-1">{docsNotice}</span>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardOverviewCard
              user={user}
              totalDocuments={isLoadingDocs ? null : pagination.total}
              sharedWithMeCount={isLoadingSharedWithMe ? null : sharedWithMePagination.total}
              activeSharesCount={isLoadingMyShares ? null : activeShareCount}
              storageInfo={storageInfo}
              onNavigate={handleTabChange}
            />
          )}

          {activeTab === 'my-documents' && (
            <>
              {/* Top Row: Upload Dropzone + Storage Usage Card (exact reference layout) */}
              <div className="w-full flex flex-col lg:flex-row items-stretch gap-5">
                <DocumentUploadCard
                  onUploadSuccess={() => {
                    setDocsNotice('');
                    loadDocuments(1, sortBy);
                  }}
                />
                <StorageUsageCard storageInfo={storageInfo} isLoading={isLoadingDocs} />
              </div>

              {/* 4-Column Document Grid */}
              <DocumentListCard
                documents={documents}
                pagination={pagination}
                sortBy={sortBy}
                isLoading={isLoadingDocs}
                downloadingId={downloadingId}
                deletingId={deletingId}
                onSortChange={(nextSort) => {
                  setSortBy(nextSort);
                  loadDocuments(1, nextSort);
                }}
                onPageChange={(nextPage) => loadDocuments(nextPage, sortBy)}
                onPreview={(doc) =>
                  setPreviewState({ document: doc, canDownload: true })
                }
                onDownload={handleDownload}
                onShare={(doc) =>
                  setShareModalState({ isOpen: true, document: doc })
                }
                onRequestDelete={(doc) => setConfirmDeleteDoc(doc)}
              />
            </>
          )}

          {activeTab === 'shared-with-me' && (
            <SharedWithMeCard
              shares={sharedWithMe}
              pagination={sharedWithMePagination}
              isLoading={isLoadingSharedWithMe}
              downloadingId={downloadingId}
              onPageChange={(nextPage) => loadSharedWithMe(nextPage)}
              onPreview={(doc, canDownload) =>
                setPreviewState({ document: doc, canDownload })
              }
              onDownload={handleDownload}
            />
          )}

          {activeTab === 'my-shares' && (
            <MySharesCard
              shares={myShares}
              summary={mySharesSummary}
              sharedWithMePreview={sharedWithMe}
              ownedDocuments={documents}
              statusFilter={mySharesStatusFilter}
              isLoading={isLoadingMyShares}
              downloadingId={downloadingId}
              onStatusFilterChange={(nextFilter) => {
                setMySharesStatusFilter(nextFilter);
                loadMyShares(nextFilter);
              }}
              onChangePermission={(share) => setPermissionModalShare(share)}
              onRevokeAccess={(share) => setRevokeModalShare(share)}
              onPreviewDocument={(doc, canDownload) =>
                setPreviewState({ document: doc, canDownload })
              }
              onDownloadDocument={handleDownload}
              onViewAllSharedWithMe={() => handleTabChange('shared-with-me')}
              onQuickShareSuccess={handleShareSuccess}
            />
          )}

          {activeTab === 'audit-log' && (
            <AuditLogCard
              user={user}
              externalSearch={globalSearchQuery}
              onClearExternalSearch={() => setGlobalSearchQuery('')}
              onOpenAuditDocs={onOpenAuditDocs}
            />
          )}

          {activeTab === 'security-center' && <SecurityCenterCard />}

          {activeTab === 'settings' && (
            <SettingsCard user={user} storageInfo={storageInfo} />
          )}
          </main>
        </div>
      </div>

      <DocumentPreviewModal
        documentItem={previewState.document}
        canDownload={previewState.canDownload}
        onClose={() => setPreviewState({ document: null, canDownload: true })}
        onDownload={handleDownload}
      />

      <DeleteConfirmModal
        documentItem={confirmDeleteDoc}
        isDeleting={Boolean(deletingId)}
        onCancel={() => setConfirmDeleteDoc(null)}
        onConfirm={handleConfirmDelete}
      />

      <ShareDocumentModal
        isOpen={shareModalState.isOpen}
        initialDocument={shareModalState.document}
        ownedDocuments={documents}
        onClose={() => setShareModalState({ isOpen: false, document: null })}
        onShared={handleShareSuccess}
      />

      <ChangePermissionModal
        shareItem={permissionModalShare}
        isUpdating={isUpdatingPermission}
        onCancel={() => setPermissionModalShare(null)}
        onConfirm={handleConfirmPermissionChange}
      />

      <RevokeAccessModal
        shareItem={revokeModalShare}
        isRevoking={isRevokingShare}
        onCancel={() => setRevokeModalShare(null)}
        onConfirm={handleConfirmRevoke}
      />
    </div>
  );
}
