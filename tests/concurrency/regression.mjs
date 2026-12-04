import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';

const ports = [8111, 8112, 8113, 8114];
if (process.env.GITHUB_ACTIONS !== 'true' || process.env.APP_ENV !== 'testing' ||
    process.env.DB_CONNECTION !== 'sqlite' || !process.env.DB_DATABASE?.endsWith('/iteacher-concurrency.sqlite')) {
    throw new Error('Only run against the isolated concurrency database.');
}

async function request(port, method, path, body, token) {
    const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch('http://127.0.0.1:' + port + '/api' + path, {
        method, headers, signal: AbortSignal.timeout(20000),
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: response.status === 204 ? null : await response.json() };
}

async function ok(method, path, body, token, status = 200) {
    const result = await request(ports[0], method, path, body, token);
    assert.equal(result.status, status, method + ' ' + path);
    return result.body;
}

async function parallel(label, count, method, path, body, token, expected) {
    const results = await Promise.all(Array.from({ length: count }, (_, index) =>
        request(ports[index % ports.length], method, path, body(index), token)));
    assert.deepEqual(results.map(result => result.status).sort((a, b) => a - b), expected,
        label + ': all requests must have expected status');
    console.log('PASS: ' + label + ' (' + count + ' requests on four workers)');
    return results;
}

const login = await ok('POST', '/auth/login', {
    identifier: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD,
});
const admin = login.token;

// Hold a real SQLite write reservation while dispatching the first batch.
const locker = spawn('php', ['-r', '$db=new PDO("sqlite:".getenv("DB_DATABASE"));$db->exec("PRAGMA busy_timeout=5000");$db->exec("BEGIN IMMEDIATE");echo "READY\\n";fflush(STDOUT);usleep(750000);$db->exec("COMMIT");'], {
    stdio: ['ignore', 'pipe', 'inherit'],
});
const lockerExit = once(locker, 'exit');
try {
    const [chunk] = await Promise.race([once(locker.stdout, 'data'), lockerExit.then(() => { throw new Error('Lock worker exited early'); })]);
    assert.equal(String(chunk).trim(), 'READY');
    const students = await parallel('student codes under write contention', 12, 'POST', '/admin/students',
        i => ({ name: 'Race Student ' + i, phone: '050900' + String(i).padStart(4, '0') }),
        admin, Array(12).fill(201));
    const codes = students.map(result => result.body.student.student_code);
    assert.equal(new Set(codes).size, 12);
    assert.deepEqual(codes.sort(), Array.from({ length: 12 }, (_, i) => 'STU-' + String(i + 1).padStart(4, '0')));
    const [code] = await lockerExit;
    assert.equal(code, 0);

    const duplicates = await parallel('duplicate live phone', 8, 'POST', '/admin/students',
        i => ({ name: 'Duplicate ' + i, phone: '0509999999' }), admin, [201, ...Array(7).fill(422)]);
    assert.ok(duplicates.filter(r => r.status === 422).every(r => r.body.errors?.phone));

    const student = students[0].body.student;
    const studentPassword = students[0].body.generated_password;
    const course = await ok('POST', '/admin/courses', { title: 'Race Course', is_active: true }, admin, 201);
    const anotherCourse = await ok('POST', '/admin/courses', { title: 'Other Course', is_active: true }, admin, 201);

    await parallel('idempotent bulk enrollment', 12, 'POST', '/admin/students/' + student.id + '/enroll',
        i => ({ course_ids: i % 2 ? [course.id, anotherCourse.id] : [anotherCourse.id, course.id] }),
        admin, Array(12).fill(201));
    const enrolled = await ok('GET', '/admin/students/' + student.id + '/enrollments', undefined, admin);
    assert.deepEqual(enrolled.map(c => c.id).sort((a, b) => a - b), [course.id, anotherCourse.id].sort((a, b) => a - b));

    const lessons = await parallel('automatic lesson order', 12, 'POST', '/admin/courses/' + course.id + '/lessons',
        i => ({ title: 'Race Lesson ' + i, youtube_url: 'https://youtu.be/abcdefghijk' }),
        admin, Array(12).fill(201));
    assert.deepEqual(lessons.map(r => r.body.order).sort((a,b) => a-b), Array.from({length:12}, (_, i) => i+1));

    const { token: studentToken } = await ok('POST', '/auth/login', {
        identifier: student.student_code, password: studentPassword,
    });
    const lessonId = lessons[0].body.id;
    const completions = await parallel('idempotent lesson completion', 12, 'POST',
        '/student/lessons/' + lessonId + '/complete', () => undefined, studentToken, Array(12).fill(200));
    assert.ok(completions.every(r => r.body.is_completed === true && r.body.completed_at === completions[0].body.completed_at));
    const summary = await ok('GET', '/student/courses', undefined, studentToken);
    const completed = summary.find(c => c.id === course.id);
    assert.deepEqual(completed.progress, { completed: 1, total: 12 });

    // Independent direct DB checks ensure API responses did not hide partial or duplicate rows.
    const counts = JSON.parse(execFileSync('php', ['-r', '$db=new PDO("sqlite:".getenv("DB_DATABASE"));$out=[];foreach(["students"=>"SELECT COUNT(*) FROM users WHERE role=\\x27student\\x27","duplicatePhone"=>"SELECT COUNT(*) FROM users WHERE phone=\\x270509999999\\x27","enrollments"=>"SELECT COUNT(*) FROM enrollments","lessons"=>"SELECT COUNT(*) FROM lessons","progress"=>"SELECT COUNT(*) FROM lesson_progress"] as $k=>$sql){$out[$k]=(int)$db->query($sql)->fetchColumn();}echo json_encode($out);'].map(x=>x.replaceAll('\\x27', "'")), { encoding: 'utf8' }));
    assert.deepEqual(counts, { students: 13, duplicatePhone: 1, enrollments: 2, lessons: 12, progress: 1 });
    console.log('PASS: direct SQLite invariant checks; 56 concurrent HTTP requests completed.');
} finally {
    if (locker.exitCode === null) locker.kill();
}
