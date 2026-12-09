import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Card from '../../components/ui/Card';
import { fetchDashboard } from '../../api/admin/dashboard';
import { isDemoMode } from '../../utils/demo.js';

const cards = [
    { key: 'students', label: 'الطلاب', link: '/admin/students', path: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4 M16 3a4 4 0 0 1 0 8' },
    { key: 'courses', label: 'الكورسات', link: '/admin/courses', path: 'M4 19V5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1 0-4h14 M8 7h8' },
    { key: 'lessons', label: 'الدروس', path: 'M4 4h16v16H4z M10 8l6 4-6 4V8z' },
    { key: 'enrollments', label: 'التسجيلات', path: 'M8 6h13 M8 12h13 M8 18h13 M3 6h1 M3 12h1 M3 18h1' },
    { key: 'completions', label: 'الدروس المكتملة', path: 'M22 12a10 10 0 1 1-10-10 M9 11l3 3 8-8' },
];

export default function DashboardPage() {
    const [metrics, setMetrics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const demo = isDemoMode();

    useEffect(() => {
        let active = true;
        setLoading(true); setError(null);
        fetchDashboard()
            .then(data => { if (active) setMetrics(data); })
            .catch(err => { if (active) { setMetrics(null); setError(err.message || 'تعذر تحميل الإحصائيات'); } })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [attempt]);

    return <div className="space-y-6" dir="rtl">
        <div>
            <p className="text-sm font-medium text-indigo-700 mb-1">نظرة عامة</p>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">لوحة التحكم</h1>
            <p className="mt-2 text-sm text-slate-500">تابع الطلاب والكورسات ومؤشرات التعلم من مكان واحد.</p>
        </div>
        {error && <div role="alert" className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
            {error} <button type="button" className="mr-3 font-medium underline" onClick={() => setAttempt(n => n + 1)}>إعادة المحاولة</button>
        </div>}
        <p role="status" className="sr-only">{loading ? 'جاري تحميل الإحصائيات...' : ''}</p>
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4" aria-busy={loading}>
            {cards.map(card => {
                const content = <Card className={'p-4 h-full ' + (card.link ? 'hover:shadow-md transition-shadow' : '')}>
                    <div className="inline-flex p-2 rounded-lg bg-indigo-50 text-indigo-700 mb-3">
                        <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={card.path}/></svg>
                    </div>
                    <div className="text-3xl font-bold tabular-nums text-slate-900">{loading ? '…' : (metrics?.[card.key] ?? '—')}</div>
                    <div className="text-sm text-gray-600 mt-2 font-medium">{card.label}</div>
                </Card>;
                return card.link ? <Link key={card.key} to={card.link} className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">{content}</Link> : <div key={card.key}>{content}</div>;
            })}
        </div>
        <Card className="p-6">
            <h2 className="text-base font-semibold text-gray-800 mb-2">{demo ? 'استكشف الإدارة' : 'إجراءات سريعة'}</h2>
            <p className="text-sm text-gray-500 mb-4">عرض الحسابات والتسجيلات، وتنظيم الكورسات والدروس.</p>
            <div className="flex gap-3 flex-wrap">
                <Link className="inline-flex rounded-xl px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium" to="/admin/students">{demo ? 'عرض الطلاب' : 'إدارة الطلاب'}</Link>
                <Link className="inline-flex rounded-xl px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium" to="/admin/courses">{demo ? 'عرض الكورسات' : 'إدارة الكورسات'}</Link>
            </div>
        </Card>
    </div>;
}
