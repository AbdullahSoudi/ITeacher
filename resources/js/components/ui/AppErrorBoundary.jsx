import { Component } from 'react';

export default class AppErrorBoundary extends Component {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    render() {
        if (this.state.failed) return <main role="alert" dir="rtl" className="p-8 text-center">
            <h1 className="text-xl font-bold">حدث خطأ غير متوقع</h1>
            <button type="button" className="mt-4 text-indigo-700 underline" onClick={() => window.location.reload()}>إعادة تحميل الصفحة</button>
        </main>;
        return this.props.children;
    }
}
