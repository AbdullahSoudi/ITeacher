import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import AppShell from '../components/layout/AppShell';

// Pages
import LoginPage from '../pages/shared/LoginPage';
const DashboardPage = lazy(() => import('../pages/admin/DashboardPage'));
const StudentsPage = lazy(() => import('../pages/admin/StudentsPage'));
const StudentDetailPage = lazy(() => import('../pages/admin/StudentDetailPage'));
const AdminCoursesPage = lazy(() => import('../pages/admin/CoursesPage'));
const AdminCourseDetailPage = lazy(() => import('../pages/admin/CourseDetailPage'));
const MyCoursesPage = lazy(() => import('../pages/student/MyCoursesPage'));
const StudentCourseDetailPage = lazy(() => import('../pages/student/CourseDetailPage'));
const LessonPlayerPage = lazy(() => import('../pages/student/LessonPlayerPage'));

export default function AppRoutes() {
    return (
        <Suspense fallback={<div role="status" className="p-8 text-center">جاري تحميل الصفحة...</div>}>
        <Routes>
            {/* Public */}
            <Route path="/login" element={<LoginPage />} />

            {/* Admin routes */}
            <Route element={<ProtectedRoute role="admin" />}>
                <Route element={<AppShell />}>
                    <Route path="/admin/dashboard"   element={<DashboardPage />} />
                    <Route path="/admin/students"     element={<StudentsPage />} />
                    <Route path="/admin/students/:id" element={<StudentDetailPage />} />
                    <Route path="/admin/courses"      element={<AdminCoursesPage />} />
                    <Route path="/admin/courses/:id"  element={<AdminCourseDetailPage />} />
                </Route>
            </Route>

            {/* Student routes */}
            <Route element={<ProtectedRoute role="student" />}>
                <Route element={<AppShell />}>
                    <Route path="/student/courses"     element={<MyCoursesPage />} />
                    <Route path="/student/courses/:id" element={<StudentCourseDetailPage />} />
                    <Route path="/student/lessons/:id" element={<LessonPlayerPage />} />
                </Route>
            </Route>

            {/* Catch-all → login */}
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
        </Suspense>
    );
}
