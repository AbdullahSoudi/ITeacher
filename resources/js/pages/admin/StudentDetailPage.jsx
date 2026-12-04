import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { fetchStudent } from '../../api/admin/students';
import { useLatestRequest } from '../../hooks/useLatestRequest.js';
import Card from '../../components/ui/Card';

export default function StudentDetailPage() {
    const { id } = useParams();
    return <StudentDetails key={id} id={id} />;
}

function StudentDetails({ id }) {
    const [student, setStudent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const begin = useLatestRequest();

    async function load() {
        const current = begin();
        setLoading(true);
        setError(null);
        try {
            const data = await fetchStudent(id);
            if (current()) setStudent(data);
        } catch (err) {
            if (current()) { setStudent(null); setError(err.message); }
        } finally {
            if (current()) setLoading(false);
        }
    }
    useEffect(() => { load(); }, [id]);

    return <div className="space-y-6" dir="rtl">
        <Link to="/admin/students" className="text-indigo-700 underline">العودة إلى الطلاب</Link>
        <h1 className="text-2xl font-bold">ملف الطالب</h1>
        {loading ? <p role="status">جاري تحميل الطالب...</p> : error ? (
            <div role="alert"><p>{error}</p><button type="button" onClick={load} className="text-indigo-700 underline">إعادة المحاولة</button></div>
        ) : student && <>
            <Card className="p-6 space-y-2">
                <h2 className="text-xl font-bold">{student.name}</h2>
                <p>الكود: <bdi>{student.student_code}</bdi></p>
                <p>الهاتف: <bdi>{student.phone}</bdi></p>
                <p>الحالة: {student.is_active ? 'نشط' : 'معطّل'}</p>
                <Link to="/admin/students" className="inline-block mt-3 text-indigo-700 underline">إدارة الطالب من قائمة الطلاب</Link>
            </Card>
            <Card className="p-6">
                <h2 className="font-bold mb-3">الكورسات المسجلة</h2>
                {student.enrollments?.some(item => item.course) ? (
                    <ul className="space-y-2">{student.enrollments.filter(item => item.course).map(item =>
                        <li key={item.id}><Link className="text-indigo-700 underline" to={'/admin/courses/' + item.course.id}>{item.course.title}</Link></li>
                    )}</ul>
                ) : <p className="text-gray-600">لا توجد كورسات مسجلة</p>}
            </Card>
        </>}
    </div>;
}
