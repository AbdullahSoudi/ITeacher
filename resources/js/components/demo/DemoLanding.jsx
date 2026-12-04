import { useState } from 'react';

const roles = [
    { role: 'admin', title: 'لوحة المعلم', english: 'Teacher dashboard', description: 'إدارة الطلاب والكورسات والدروس ومتابعة التسجيلات.', icon: 'M4 5h7v6H4z M13 5h7v6h-7z M4 13h7v6H4z M13 13h7v6h-7z' },
    { role: 'student', title: 'حساب الطالب', english: 'Student experience', description: 'استكشف الكورسات المسجلة، الدروس، وتقدم التعلم.', icon: 'M3 6l9-4 9 4-9 4-9-4z M6 8v8l6 4 6-4V8 M21 6v10' },
];

export default function DemoLanding({ onEnter, loading, error, onRetry, verificationFailed }) {
    const [pending, setPending] = useState(null);
    async function enter(role) {
        setPending(role);
        try { await onEnter(role); } finally { setPending(null); }
    }
    return (
        <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
            <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 flex items-center justify-between gap-3">
                <div dir="ltr" className="flex items-center gap-3">
                    <img src="/favicon.svg" alt="" width="36" height="36" />
                    <span className="text-xl font-extrabold tracking-tight">ITeacher</span>
                </div>
                <a href="https://github.com/AbdullahSoudi/ITeacher/tree/demo/railway-portfolio" className="text-sm font-semibold text-indigo-700 hover:underline">Source on GitHub ↗</a>
            </header>
            <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 lg:py-14">
                <section className="rounded-3xl bg-indigo-950 text-white px-6 py-9 sm:px-10 sm:py-12">
                    <div className="flex flex-wrap gap-2 items-center text-indigo-200 text-sm font-medium">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" /> نسخة عرض تفاعلية
                        <span dir="ltr" className="font-mono text-xs text-indigo-300">LIVE DEMO</span>
                    </div>
                    <h1 className="mt-5 text-3xl sm:text-5xl font-extrabold leading-tight">التعليم المنظم، في مكان واحد.</h1>
                    <p className="mt-4 max-w-xl text-base sm:text-lg leading-loose text-indigo-100">منصة تعليمية للمعلمين المستقلين. من إدارة حسابات الطلاب والكورسات إلى متابعة الدروس والتقدم.</p>
                    <p dir="ltr" className="mt-5 text-xs sm:text-sm font-medium tracking-wide text-indigo-300 text-right">Laravel · React · SQLite · Docker</p>
                </section>
                <section className="mt-9" aria-labelledby="demo-roles">
                    <div className="flex flex-wrap justify-between items-baseline gap-2 mb-5">
                        <h2 id="demo-roles" className="text-xl sm:text-2xl font-bold">اختر طريقة التجربة</h2>
                        <span className="text-sm text-slate-500">بدون تسجيل أو كلمة مرور</span>
                    </div>
                    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</p>}
                    {verificationFailed && <button type="button" disabled={loading} onClick={onRetry} className="mb-4 text-sm text-indigo-700 underline">إعادة التحقق من الجلسة</button>}
                    <div className="grid sm:grid-cols-2 gap-4">
                        {roles.map(item => <article key={item.role} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col">
                            <div className="flex items-start justify-between gap-3">
                                <div><h3 className="font-bold text-xl">{item.title}</h3><p dir="ltr" className="text-sm text-slate-500 text-right mt-1">{item.english}</p></div>
                                <div className="rounded-xl bg-indigo-50 text-indigo-700 p-3">
                                    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"><path d={item.icon} /></svg>
                                </div>
                            </div>
                            <p className="mt-5 mb-6 leading-relaxed text-sm text-slate-600 flex-1">{item.description}</p>
                            <button type="button" disabled={loading || pending !== null} onClick={() => enter(item.role)} className="w-full rounded-xl py-3 px-4 text-sm font-bold bg-indigo-600 hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 text-white disabled:opacity-60 disabled:cursor-not-allowed">
                                {pending === item.role ? 'جاري الدخول...' : item.role === 'admin' ? 'تجربة لوحة المعلم · Admin Demo' : 'تجربة حساب الطالب · Student Demo'}
                            </button>
                        </article>)}
                    </div>
                    <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
                        التطبيق يعمل بواجهة React وLaravel API حقيقي وقاعدة بيانات تجريبية. يمكنك استكشاف جميع الشاشات والنماذج، لكن حفظ التعديلات معطّل لحماية تجربة الزوار.
                    </div>
                </section>
            </main>
            <footer dir="ltr" className="mx-auto w-full max-w-6xl border-t border-slate-200 px-5 sm:px-8 py-5 text-sm text-slate-500 flex flex-wrap justify-between gap-3">
                <span>Portfolio project · Built by Abdullah Soudi</span><a className="font-medium hover:underline text-indigo-700" href="https://github.com/AbdullahSoudi">Developer profile ↗</a>
            </footer>
        </div>
    );
}
