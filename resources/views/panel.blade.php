<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{{ $title }} · Suno Live</title>
<link rel="stylesheet" href="/panel/admin.css?v={{ filemtime(public_path('panel/admin.css')) }}">
<script defer src="/panel/admin.js?v={{ filemtime(public_path('panel/admin.js')) }}"></script></head>
<body>
@php
$super=auth()->user()->permits('*');
$groups=[
'Overview'=>['dashboard'=>['Dashboard','layout-dashboard'],'members'=>['Members','users'],'rooms'=>['Live rooms','radio'],'moderation'=>['Moderation','flag']],
'Community'=>['agencies'=>['Agencies','building-2'],'hosts'=>['Hosts','mic'],'transfers'=>['Transfers','arrow-right-left'],'discovery'=>['Discovery','compass']],
'Finance'=>['payments'=>['Payments','wallet'],'credits'=>['Coin management','coins'],'ledger'=>['Ledger','book-open'],'rates'=>['Country rates','landmark'],'store'=>['Store','gift']],
'Management'=>['report'=>['Reports','chart-column'],'content'=>['Events & policies','file-text'],'audit'=>['Audit log','scroll-text'],'operators'=>['Permissions','shield-check'],'settings'=>['Settings','settings']]
];
@endphp
<button class="veil" aria-label="Close menu" data-menu></button>
<aside id="sidebar">
@include('brand')
<nav>
@foreach($groups as $group=>$items)
@continue(!$super && $group!=='Overview')
<small>{{ $group }}</small>
@foreach($items as $key=>[$label,$glyph])
<a href="{{ match($key){'dashboard'=>'/admin','members','rooms','moderation','settings'=>'/admin?section='.$key,'report'=>'/ops/reports',default=>'/ops?section='.$key} }}" @if($section===$key)aria-current="page"@endif>
@include('icon',['icon'=>$glyph]){{ $label }}</a>
@endforeach
@endforeach
</nav>
<form method="post" action="/logout">@csrf<button class="plain">@include('icon',['icon'=>'log-out']) Sign out</button></form>
</aside>
<div class="workspace">
<header>
<button class="plain square" data-menu aria-label="Toggle navigation" aria-controls="sidebar">@include('icon',['icon'=>'panel-left'])</button>
<form class="search" action="/admin"><input type="hidden" name="section" value="members">@include('icon',['icon'=>'search'])<input type="search" maxlength="100" name="q" aria-label="Search members" placeholder="Search members or Suno ID…" value="{{ request('q') }}"><kbd>/</kbd></form>
<div class="push"></div>
<button type="button" class="plain square" title="Refresh data" aria-label="Refresh data" onclick="location.reload()">@include('icon',['icon'=>'refresh-cw'])</button>
<a class="plain square" title="Open reports" aria-label="Open reports" href="/admin?section=moderation">@include('icon',['icon'=>'bell'])</a>
<div class="account"><span class="avatar">{{ Str::upper(Str::substr(auth()->user()->name,0,1)) }}</span><div>{{ auth()->user()->name }}<small>{{ $super?'Super admin':'Admin' }}</small></div></div>
</header>
<main>
<div class="heading"><div><h1>{{ $title }}</h1>@isset($subtitle)<p>{{ $subtitle }}</p>@endisset</div>
<span class="date">@include('icon',['icon'=>'calendar-days']){{ now()->format('D, d M Y') }}</span></div>
@if(session('saved'))<p role="status" class="notice">{{ session('saved') }}</p>@endif
@foreach($errors->all() as $error)<p role="alert" class="error">{{ $error }}</p>@endforeach
@yield('content')
</main></div>
</body></html>
