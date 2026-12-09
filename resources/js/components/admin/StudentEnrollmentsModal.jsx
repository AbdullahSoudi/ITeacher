import { isDemoMode } from '../../utils/demo.js';
import { useDialogFocus } from '../../hooks/useDialogFocus.js';
import { useState, useEffect, useRef, useId } from 'react';
import {
  enrollStudentInCourses,
  revokeEnrollment
} from '../../api/admin/enrollments';
import { MAX_COURSES_PER_ENROLLMENT, canSelectCourse, toggleCourseSelection, retainAvailableSelections, createEnrollmentLoader } from './enrollmentState.js';
import Toast from '../ui/Toast';
import ConfirmDialog from '../ui/ConfirmDialog';

export default function StudentEnrollmentsModal({ student, isOpen, onClose, onEnrollmentChange }) {
  if (!isOpen || !student?.id) return null;
  return <EnrollmentPanel key={student.id} student={student} onClose={onClose} onEnrollmentChange={onEnrollmentChange} />;
}

function EnrollmentPanel({ student, onClose, onEnrollmentChange }) {
  const [enrolledCourses, setEnrolledCourses] = useState([]);
  const [availableCourses, setAvailableCourses] = useState([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [catalog, setCatalog] = useState({ loaded: 0, total: null, hasMore: false });
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(null);
  const [revoking, setRevoking] = useState(false);
  const [loadingEnroll, setLoadingEnroll] = useState(false);
  const [toast, setToast] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [loader] = useState(createEnrollmentLoader);
  const mounted = useRef(false);
  const moreFocus = useRef(null);
  const moreButton = useRef(null);
  const availableHeading = useRef(null);
  const selectionHelpId = useId();
  const catalogStatusId = useId();
  const courseListId = useId();

  const dialogRef = useDialogFocus(true, onClose, loadingEnroll || revoking || Boolean(confirmDialog));

  useEffect(() => {
    if (confirmDialog) {
      moreFocus.current = null;
      return;
    }
    if (loadingMore || loadingEnroll || revoking || !moreFocus.current) return;
    const { newIds, trigger } = moreFocus.current;
    moreFocus.current = null;
    // A completed page must not move focus after the user chose another
    // control. On the final page the trigger is removed from the DOM.
    if (document.activeElement !== trigger && (trigger.isConnected || document.activeElement !== document.body)) return;
    const firstNew = [...(dialogRef.current?.querySelectorAll('input[data-course-id]') || [])]
      .find(input => newIds.has(Number(input.dataset.courseId)) && !input.disabled);
    (firstNew || moreButton.current || availableHeading.current)?.focus();
  }, [availableCourses, loadingMore, loadingEnroll, revoking, confirmDialog]);

  // Load enrollments and available courses
  useEffect(() => {
    mounted.current = true;
    loadData();
    return () => {
      mounted.current = false;
      loader.cancel();
    };
  }, [student.id, loader]);

  const showData = ({ enrolled, available, catalog: nextCatalog }) => {
    setEnrolledCourses(enrolled);
    setAvailableCourses(available);
    setCatalog(nextCatalog);
    setSelectedCourseIds(previous => retainAvailableSelections(previous, available));
  };

  const loadData = async () => {
    if (!mounted.current) return;
    const request = loader.load(student.id);
    moreFocus.current = null;
    setLoading(true);
    setLoadError(null);
    setLoadingMore(false);
    setMoreError(null);
    try {
      const data = await request.promise;
      if (!request.isCurrent()) return;
      showData(data);
    } catch (error) {
      if (request.isCurrent() && error.name !== 'AbortError') {
        setLoadError(error.message || 'فشل تحميل البيانات');
      }
    } finally {
      if (request.isCurrent()) setLoading(false);
    }
  };

  const loadMore = async () => {
    if (loadingMore || loadingEnroll || revoking) return;
    const request = loader.loadMore();
    if (!request) return;
    moreFocus.current = null;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const data = await request.promise;
      if (!request.isCurrent()) return;
      const previousIds = new Set(availableCourses.map(course => course.id));
      if (document.activeElement === moreButton.current) {
        moreFocus.current = {
          trigger: moreButton.current,
          newIds: new Set(data.available.filter(course => !previousIds.has(course.id)).map(course => course.id)),
        };
      }
      showData(data);
    } catch (error) {
      if (request.isCurrent() && error.name !== 'AbortError') {
        if (document.activeElement === moreButton.current) moreFocus.current = { trigger: moreButton.current, newIds: new Set() };
        setMoreError(error.message || 'تعذر تحميل المزيد من الكورسات');
      }
    } finally {
      if (request.isCurrent()) setLoadingMore(false);
    }
  };

  const handleSelectCourse = (courseId) => {
    setSelectedCourseIds(prev => toggleCourseSelection(prev, courseId));
  };

  const handleEnrollCourses = async () => {
    if (selectedCourseIds.length === 0) {
      setToast({
        type: 'warning',
        message: 'اختر كورس واحد على الأقل'
      });
      return;
    }

    setLoadingEnroll(true);
    try {
      await enrollStudentInCourses(student.id, selectedCourseIds);
      if (!mounted.current) return;
      setToast({
        type: 'success',
        message: 'تم تسجيل الكورسات بنجاح'
      });
      // Reload enrollments
      await loadData();
      if (!mounted.current) return;
      if (onEnrollmentChange) {
        onEnrollmentChange();
      }
    } catch (error) {
      if (!mounted.current) return;
      setToast({
        type: 'error',
        message: error.message || 'فشل تسجيل الكورسات'
      });
    } finally {
      if (mounted.current) setLoadingEnroll(false);
    }
  };

  const handleRevokeEnrollment = (course) => {
    setConfirmDialog({
      title: 'إلغاء تسجيل كورس',
      message: `هل تريد إلغاء تسجيل الطالب من كورس "${course.title}"؟`,
      onConfirm: async () => {
        setRevoking(true);
        try {
          await revokeEnrollment(student.id, course.id);
          if (!mounted.current) return;
          setToast({
            type: 'success',
            message: 'تم إلغاء التسجيل'
          });
          await loadData();
          if (!mounted.current) return;
          if (onEnrollmentChange) {
            onEnrollmentChange();
          }
          setConfirmDialog(null);
        } catch (error) {
          if (!mounted.current) return;
          setToast({
            type: 'error',
            message: error.message || 'فشل إلغاء التسجيل'
          });
        } finally {
          if (mounted.current) setRevoking(false);
        }
      },
      onCancel: () => setConfirmDialog(null),
      isDangerous: true
    });
  };

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-40"
        onClick={loadingEnroll || revoking || confirmDialog ? undefined : onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
        <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="تسجيل الكورسات" className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="sticky top-0 bg-white border-b border-gray-200 p-6 flex justify-between items-center">
            <h2 className="text-2xl font-bold text-gray-900 text-right">
              تسجيل الكورسات - {student?.name}
            </h2>
            <button
              onClick={loadingEnroll || revoking || confirmDialog ? undefined : onClose}
              aria-label="إغلاق التسجيل" className="text-gray-500 hover:text-gray-700 text-2xl"
            >
              ✕
            </button>
          </div>

          {/* Content */}
          <div className="p-6 space-y-8">
            {loading ? (
              <div role="status" className="flex items-center justify-center gap-3 py-8">
                <div aria-hidden="true" className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
                <p>جاري تحميل الكورسات...</p>
              </div>
            ) : loadError ? (
              <div role="alert" className="text-center py-8">
                <p className="text-red-700">{loadError}</p>
                <button type="button" onClick={loadData} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg">إعادة المحاولة</button>
              </div>
            ) : (
              <>
                {/* Enrolled Courses Section */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 text-right">
                    الكورسات المسجلة ({enrolledCourses.length})
                  </h3>
                  {enrolledCourses.length === 0 ? (
                    <p className="text-gray-500 text-center py-4">
                      لم يتم تسجيل الطالب في أي كورس بعد
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {enrolledCourses.map(course => (
                        <div
                          key={course.id}
                          className="flex items-center justify-between bg-gray-50 p-4 rounded-lg border border-gray-200"
                        >
                          <button
                            onClick={() => handleRevokeEnrollment(course)}
                            className="px-3 py-1 bg-red-50 text-red-600 rounded hover:bg-red-100 text-sm font-medium"
                          >
                            إلغاء التسجيل
                          </button>
                          <div className="text-right flex-1 mr-4">
                            <p className="font-medium text-gray-900">{course.title}</p>
                            {course.description && (
                              <p className="text-sm text-gray-600 line-clamp-1">
                                {course.description}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Available Courses Section */}
                <div className="border-t pt-8">
                  <h3 ref={availableHeading} tabIndex={-1} className="text-lg font-semibold text-gray-900 mb-4 text-right">
                    الكورسات المتاحة المعروضة ({availableCourses.length})
                  </h3>
                  <p id={selectionHelpId} role="status" className="mb-4 text-sm text-gray-600 text-right">
                    اختر حتى {MAX_COURSES_PER_ENROLLMENT} كورس في الطلب الواحد. المحدد: {selectedCourseIds.length} / {MAX_COURSES_PER_ENROLLMENT}
                  </p>
                  <p id={catalogStatusId} role="status" className="mb-4 text-sm text-gray-600 text-right">
                    {catalog.total === null ? `تم عرض ${catalog.loaded} كورس من القائمة.` : `تم عرض ${catalog.loaded} من ${catalog.total} كورس من القائمة.`}
                    {' '}تُستبعد الكورسات المسجلة من الاختيارات.
                    {catalog.hasMore && ' توجد كورسات أخرى يمكنك عرضها.'}
                  </p>
                  <div id={courseListId}>
                  {availableCourses.length === 0 ? (
                    <p className="text-gray-500 text-center py-4">
                      {catalog.hasMore ? 'لا توجد كورسات جديدة في الجزء المعروض. استخدم «عرض المزيد من الكورسات» لاستعراض البقية.' : 'لا توجد كورسات أخرى للتسجيل.'}
                    </p>
                  ) : (
                      <div className="space-y-2 mb-4">
                        {availableCourses.map(course => (
                          <label
                            key={course.id}
                            className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              data-course-id={course.id}
                              checked={selectedCourseIds.includes(course.id)}
                              disabled={loadingEnroll || revoking || !canSelectCourse(selectedCourseIds, course.id)}
                              aria-describedby={selectionHelpId}
                              onChange={() => handleSelectCourse(course.id)}
                              className="h-4 w-4 text-blue-600 rounded focus:ring-blue-500"
                            />
                            <div className="text-right flex-1 mr-4">
                              <p className="font-medium text-gray-900">{course.title}</p>
                              {course.description && (
                                <p className="text-sm text-gray-600 line-clamp-1">
                                  {course.description}
                                </p>
                              )}
                            </div>
                          </label>
                        ))}
                      </div>
                  )}
                  </div>
                  {moreError && <p role="alert" className="mb-3 text-sm text-red-700">{moreError}</p>}
                  {catalog.hasMore && <button
                    type="button"
                    ref={moreButton}
                    onClick={loadMore}
                    disabled={loadingEnroll || revoking}
                    aria-disabled={loadingMore || loadingEnroll || revoking}
                    aria-describedby={catalogStatusId}
                    aria-controls={courseListId}
                    className="w-full mb-4 py-2 px-4 border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50 aria-disabled:opacity-50 aria-disabled:cursor-not-allowed"
                  >
                    {moreError ? 'إعادة تحميل المزيد من الكورسات' : 'عرض المزيد من الكورسات'}
                  </button>}
                  <p role="status" className={loadingMore ? 'mb-4 text-sm text-gray-600' : 'sr-only'}>
                    {loadingMore ? 'جاري تحميل المزيد من الكورسات...' : ''}
                  </p>
                  {availableCourses.length > 0 && (
                      <button
                        onClick={handleEnrollCourses}
                        disabled={selectedCourseIds.length === 0 || loadingEnroll || isDemoMode()}
                        className="w-full py-2 px-4 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors text-right"
                      >
                        {loadingEnroll ? 'جاري التسجيل...' : `تسجيل (${selectedCourseIds.length})`}
                      </button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 p-6 flex justify-end gap-3">
            <button
              onClick={loadingEnroll || revoking || confirmDialog ? undefined : onClose}
              className="px-6 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 font-medium"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <Toast
          toasts={[{ id: 'page-toast', ...toast }]}
          onRemove={() => setToast(null)}
        />
      )}

      {/* Confirm Dialog */}
      {confirmDialog && <ConfirmDialog isOpen={true} {...confirmDialog} isLoading={revoking} />}
    </>
  );
}
