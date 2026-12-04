<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="ITeacher — Arabic learning management system for independent teachers.">
    <meta name="theme-color" content="#312e81">
    <link rel="icon" type="image/svg+xml" href="/favicon.svg">
    <title>ITeacher{{ config('demo.enabled') ? ' | Live Demo' : '' }}</title>
    <meta name="iteacher-demo" content="{{ config('demo.enabled') ? 'true' : 'false' }}">
    @if(config('demo.enabled'))<meta name="robots" content="noindex,nofollow">@endif

    <!-- Cairo Font -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&display=swap" rel="stylesheet">

    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.jsx'])
</head>
<body>
    <div id="root"></div>
</body>
</html>
